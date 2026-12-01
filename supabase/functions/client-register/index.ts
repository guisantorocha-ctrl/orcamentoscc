import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { registrationSchema, validateDocument } from './validation.ts';
const headers = { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const paths: string[] = [];
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  try {
    if (req.method !== 'POST') return reply({ error: 'Método inválido' }, 405);
    const multipart = req.headers.get('content-type')?.includes('multipart/form-data');
    const form = multipart ? await req.formData() : null;
    const body = form ? JSON.parse(String(form.get('payload'))) : await req.json();
    if (body.action === 'link') {
      const auth = req.headers.get('Authorization') ?? '';
      if (!auth.startsWith('Bearer ')) return reply({ error: 'Faça login' }, 401);
      const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: auth } } });
      const { data, error } = await db.auth.getClaims(auth.slice(7));
      const uid = data?.claims?.sub;
      if (error || !uid) return reply({ error: 'Faça login novamente' }, 401);
      const { data: roles } = await db.from('user_roles').select('role').eq('user_id', uid);
      if (!roles?.some(r => ['admin', 'vendedor'].includes(r.role))) return reply({ error: 'Acesso não autorizado' }, 403);
      const { data: store, error: storeError } = await db.from('store_settings').select('registration_token').eq('user_id', uid).single();
      if (storeError || !store) return reply({ error: 'Configurações da loja indisponíveis' }, 400);
      return reply({ token: store.registration_token });
    }
    if (!uuid.test(body.token ?? '')) return reply({ error: 'Link indisponível' }, 404);
    const { data: store } = await admin.from('store_settings').select('user_id,store_name,logo_url').eq('registration_token', body.token).single();
    if (!store) return reply({ error: 'Link indisponível' }, 404);
    if (body.action === 'info') return reply({ name: store.store_name, logo: store.logo_url });
    if (body.action !== 'submit' || !form || !uuid.test(body.id ?? '')) return reply({ error: 'Solicitação inválida' }, 400);
    const parsed = registrationSchema.safeParse(body.data);
    if (!parsed.success) return reply({ error: parsed.error.issues[0]?.message ?? 'Confira os dados' }, 400);
    const entries = [...form.entries()].filter(([k]) => k !== 'payload');
    if (entries.length > 12) return reply({ error: 'Envie até 12 arquivos' }, 400);
    const files: { type: string; file: File; bytes: Uint8Array }[] = [];
    let total = 0;
    for (const [type, file] of entries) {
      if (!(file instanceof File) || !validateDocument(type, parsed.data.person_type, file.size, file.type)) return reply({ error: 'Arquivo inválido: use JPG, PNG, WebP ou PDF até 5 MB; selfies devem ser fotos.' }, 400);
      total += file.size;
      if (total > 30 * 1024 * 1024) return reply({ error: 'Os arquivos devem somar até 30 MB' }, 400);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const signature = file.type === 'application/pdf' ? String.fromCharCode(...bytes.slice(0,5)) === '%PDF-'
        : file.type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : file.type === 'image/png' ? bytes.slice(0,8).join(',') === '137,80,78,71,13,10,26,10'
        : String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP';
      if (!signature) return reply({ error: 'Conteúdo do arquivo não corresponde ao formato informado' }, 400);
      files.push({ type, file, bytes });
    }
    const { data: existing } = await admin.from('clients').select('id').eq('id', body.id).eq('user_id', store.user_id).eq('registration_source', 'digital').maybeSingle();
    if (existing) return reply({ success: true });
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${body.token}:${ip}`));
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
    const { data: allowed, error: rateError } = await admin.rpc('claim_registration_attempt', { _key: hash });
    if (rateError || !allowed) return reply({ error: 'Limite de envios atingido. Tente novamente em uma hora.' }, 429);
    const docs = [];
    for (let i = 0; i < files.length; i++) {
      const { type, file, bytes } = files[i];
      const path = `${store.user_id}/${body.id}/${i}_${crypto.randomUUID()}`;
      const { error } = await admin.storage.from('client-documents').upload(path, bytes, { contentType: file.type });
      if (error) throw new Error('upload');
      paths.push(path);
      docs.push({ doc_type: type, file_name: file.name.slice(0,255), storage_path: path, file_size: file.size, mime_type: file.type });
    }
    const { consent, website, ...fields } = parsed.data;
    const data = Object.fromEntries(Object.entries(fields).map(([k,v]) => [k, v === '' ? null : v]));
    const { error } = await admin.rpc('submit_digital_registration', { _token: body.token, _id: body.id, _data: data, _docs: docs });
    if (error) throw new Error('save');
    return reply({ success: true });
  } catch {
    if (paths.length) await admin.storage.from('client-documents').remove(paths);
    return reply({ error: 'Não foi possível enviar. Confira os dados e tente novamente.' }, 400);
  }
});
