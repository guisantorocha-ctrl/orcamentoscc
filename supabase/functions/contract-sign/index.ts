import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { buildContractTerms } from '../_shared/contractTerms.ts';
import { isValidCpfCnpj, SIGN_LINK_DAYS } from '../_shared/signRules.ts';

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
const tokenSchema = z.string().uuid();
const publicSchema = z.object({ action: z.enum(['view','sign']), token: tokenSchema, hash: z.string().length(64).optional(), name: z.string().trim().min(3).max(200).optional(), doc: z.string().max(25).optional(), image: z.string().max(1_500_000).optional(), selfie: z.string().max(7_000_000).optional(), accepted: z.literal(true).optional() });
const canonical = (v: any): string => Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v);
const digest = async (v: unknown) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(v))))).map(n => n.toString(16).padStart(2,'0')).join('');
function decodeImage(value: string, max: number, pngOnly = false) {
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!m || (pngOnly && m[1] !== 'png')) throw new Error('Envie uma imagem JPEG ou PNG válida.');
  const bytes = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
  if (bytes.length < 100 || bytes.length > max) throw new Error('A imagem ultrapassa o limite permitido.');
  const valid = m[1] === 'png' ? bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!valid) throw new Error('Arquivo de imagem inválido.');
  return { bytes, mime: `image/${m[1]}`, ext: m[1] === 'png' ? 'png' : 'jpg' };
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (!['GET','POST'].includes(req.method)) return reply({ error:'Método não permitido' },405);
  try {
    if (Number(req.headers.get('content-length') || 0) > 9_000_000) return reply({ error:'Imagens muito grandes' },413);
    const body = req.method === 'GET' ? { action: 'view', token: new URL(req.url).searchParams.get('token') } : await req.json();
    const url = Deno.env.get('SUPABASE_URL'); const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'); const anon = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !key || !anon) throw new Error('Serviço indisponível.');
    const admin = createClient(url, key);
    if (body.action === 'issue') {
      const parsed = z.object({ action: z.literal('issue'), contractId: z.string().uuid(), regenerate: z.boolean().default(false) }).safeParse(body);
      if (!parsed.success) return reply({ error:'Contrato inválido.' },400);
      const authorization = req.headers.get('Authorization');
      if (!authorization?.startsWith('Bearer ')) return reply({ error:'Entre na sua conta.' },401);
      const db = createClient(url,anon,{global:{headers:{Authorization:authorization}}});
      const { data: claims, error: authError } = await db.auth.getClaims(authorization.slice(7));
      if (authError || !claims?.claims?.sub) return reply({ error:'Entre na sua conta.' },401);
      const { data: c, error } = await db.from('contracts').select('*').eq('id',parsed.data.contractId).eq('user_id',claims.claims.sub).single();
      if (error || !c) return reply({ error:'Contrato não encontrado.' },404);
      if (c.signed_at || c.deleted_at || c.status !== 'ativo') return reply({ error:'Este contrato não aceita nova assinatura.' },409);
      if (!parsed.data.regenerate && c.sign_token && c.signed_snapshot && new Date(c.sign_token_expires_at).getTime() > Date.now()) return reply({ token:c.sign_token, expires:c.sign_token_expires_at });
      const [{ data: items, error: itemsError }, { data: store, error: storeError }] = await Promise.all([
        db.from('contract_items').select('id,equipment_snapshot,period,qty,unit_price,subtotal,discount_percent').eq('contract_id',c.id).order('sort_order'),
        db.from('store_settings').select('store_name,whatsapp_number,logo_url').eq('user_id',c.user_id).limit(1).maybeSingle(),
      ]);
      if (itemsError || storeError) throw new Error('Não foi possível preparar o contrato.');
      if (!items?.length) return reply({ error:'Adicione equipamentos antes de enviar o contrato.' },400);
      const safeClient = c.client_snapshot || {};
      const client_snapshot = Object.fromEntries(['name','legalName','cpf','cnpj','phone','email','address'].map(k => [k, safeClient[k] ?? null]));
      const documentTerms = buildContractTerms(c.terms_config_snapshot, {
        phone:store?.whatsapp_number || '', storeName:store?.store_name || 'Locadora',
        rental:items.some(i=>i.period!=='venda'), interest:Number(c.interest_rate), total:Number(c.total), number:c.number,
      });
      const snapshot = {
        store:{storeName:store?.store_name || 'Locadora',whatsappNumber:store?.whatsapp_number || '',logoUrl:store?.logo_url || ''},
        contract:Object.fromEntries(['number','start_date','end_date','work_name','work_address','work_contact','work_phone','work_lat','work_lng','total','items_total','delivery_cost','pickup_cost','interest_rate','payment_method','observations','created_at','rental_timing'].map(k=>[k,c[k]]).concat([['client_snapshot',client_snapshot]])),
        items:items.map(i=>({...i,equipment_snapshot:{name:i.equipment_snapshot?.name || 'Equipamento',code:i.equipment_snapshot?.code || '',unit:i.equipment_snapshot?.unit || ''}})),
        terms:documentTerms.terms,
        promissory:documentTerms.promissory,
      };
      const token = crypto.randomUUID(); const expires = new Date(Date.now()+SIGN_LINK_DAYS*86400000).toISOString();
      const hash = await digest(snapshot);
      const { data: updated, error: updateError } = await db.from('contracts').update({ sign_token:token,sign_token_expires_at:expires,signed_snapshot:snapshot,signed_content_hash:hash }).eq('id',c.id).is('signed_at',null).select('id').maybeSingle();
      if (updateError || !updated) return reply({ error:'O contrato foi alterado. Atualize a página.' },409);
      return reply({ token, expires });
    }
    const parsed = publicSchema.safeParse(body);
    if (!parsed.success) return reply({ error:'Confira os dados enviados.' },400);
    const p = parsed.data;
    const { data:c,error } = await admin.from('contracts').select('id,user_id,status,deleted_at,signed_at,sign_token_expires_at,signed_snapshot,signed_content_hash').eq('sign_token',p.token).maybeSingle();
    if (error) throw new Error('Serviço indisponível.');
    if (!c || c.signed_at || c.deleted_at || c.status!=='ativo' || !c.signed_snapshot || !c.sign_token_expires_at || new Date(c.sign_token_expires_at).getTime() <= Date.now()) return reply({ error:'Link indisponível, já utilizado ou expirado. Solicite um novo link à loja.' },410);
    const hash = await digest(c.signed_snapshot);
    if (hash !== c.signed_content_hash) return reply({ error:'O contrato foi alterado. Solicite um novo link à loja.' },409);
    if (p.action === 'view') return reply({ snapshot:c.signed_snapshot,hash,expires:c.sign_token_expires_at });
    if (!p.name || !p.doc || !isValidCpfCnpj(p.doc) || !p.image || !p.selfie || !p.accepted || p.hash!==hash) return reply({ error:'Confira nome, CPF/CNPJ, selfie, assinatura e aceite das cláusulas.' },400);
    decodeImage(p.image,1_000_000,true);
    const selfie = decodeImage(p.selfie,5_000_000);
    const path = `${c.user_id}/${c.id}/${crypto.randomUUID()}.${selfie.ext}`;
    const { error:uploadError } = await admin.storage.from('contract-signatures').upload(path,selfie.bytes,{contentType:selfie.mime,upsert:false});
    if (uploadError) throw new Error('Não foi possível guardar a foto. Tente novamente.');
    // Trusted platform proxy headers only; IP is supplementary evidence, not identity verification.
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim().slice(0,100) || null;
    const { error:saveError } = await admin.rpc('finish_contract_signature',{_token:p.token,_name:p.name,_doc:p.doc.replace(/\D/g,''),_image:p.image,_selfie:path,_ip:ip,_agent:(req.headers.get('user-agent')||'').slice(0,500),_hash:hash});
    if (saveError) { await admin.storage.from('contract-signatures').remove([path]); return reply({error:'Link indisponível ou alterado. A assinatura não foi concluída; consulte a loja.'},409); }
    return reply({ success:true });
  } catch (e) { return reply({ error:e instanceof Error ? e.message : 'Não foi possível concluir. Tente novamente.' },400); }
});
