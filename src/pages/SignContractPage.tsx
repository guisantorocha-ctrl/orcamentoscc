import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, FileSignature, Camera, PenLine, ShieldCheck, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { SignaturePad } from '@/components/contracts/SignaturePad';
import { signatureRequest, SignatureSnapshot } from '@/lib/contractSignature';
import { isValidCpfCnpj } from '@/lib/signLink';
import { formatCurrency } from '@/lib/utils';
import { rentalTimingText } from '@/lib/rentalTiming';
import { PRICE_PERIODS } from '@/types/equipment';

async function preparePhoto(file: File): Promise<string> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Envie uma foto JPEG, PNG ou WebP.');
  if (file.size > 8 * 1024 * 1024) throw new Error('A foto precisa ter até 8 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width*scale); canvas.height = Math.round(bitmap.height*scale);
  const ctx = canvas.getContext('2d'); if (!ctx) { bitmap.close(); throw new Error('Não foi possível preparar a foto.'); }
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height); bitmap.close();
  return canvas.toDataURL('image/jpeg',0.85);
}
const fmt = (s: string) => s ? new Date(s.length===10? s+'T12:00:00':s).toLocaleDateString('pt-BR') : '—';
export default function SignContractPage() {
  const { token } = useParams();
  const { data, error, isLoading } = useQuery({ queryKey:['sign-contract',token], queryFn:()=>signatureRequest<{ snapshot:SignatureSnapshot; hash:string; expires:string }>({action:'view',token}), retry:false, staleTime:0, refetchOnMount:'always', refetchOnWindowFocus:false });
  const [name,setName] = useState(''); const [doc,setDoc] = useState('');
  const [photo,setPhoto] = useState(''); const [image,setImage] = useState('');
  const [accepted,setAccepted] = useState(false); const [pad,setPad] = useState(false);
  const [busy,setBusy] = useState(false); const [photoBusy,setPhotoBusy] = useState(false); const [done,setDone] = useState(false); const [failure,setFailure] = useState('');
  useEffect(()=>{ if(data) { const c=data.snapshot.contract.client_snapshot; setName(c?.legalName||c?.name||''); setDoc(c?.cpf||c?.cnpj||''); } },[data]);
  useEffect(()=>{ const meta=document.createElement('meta'); meta.name='referrer'; meta.content='no-referrer'; document.head.appendChild(meta); return ()=>meta.remove(); },[]);
  async function finish() {
    if (!data || !token || busy) return;
    if (name.trim().length<3 || !isValidCpfCnpj(doc) || !photo || !image || !accepted) { setFailure('Confira todos os dados e aceite as cláusulas antes de finalizar.'); return; }
    setBusy(true); setFailure('');
    try { await signatureRequest({action:'sign',token,hash:data.hash,name:name.trim(),doc,image,selfie:photo,accepted:true}); setDone(true); setPhoto(''); setImage(''); }
    catch(e) { setFailure(e instanceof Error?e.message:'Não foi possível concluir.'); } finally { setBusy(false); }
  }
  if(isLoading) return <main className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Carregando contrato" /></main>;
  if(error || !data) return <main className="min-h-screen bg-background flex items-center justify-center p-6"><div className="max-w-md text-center space-y-3"><FileSignature className="h-10 w-10 mx-auto text-primary" /><h1 className="text-2xl font-bold">Link indisponível</h1><p className="text-muted-foreground">{error instanceof Error?error.message:'Solicite um novo link à loja.'}</p></div></main>;
  const {snapshot:s} = data; const c=s.contract;
  return <div className="min-h-screen bg-background text-foreground">
    <header className="border-b border-border"><div className="max-w-3xl mx-auto px-5 py-5 flex items-center gap-3">{s.store.logoUrl?<img src={s.store.logoUrl} referrerPolicy="no-referrer" alt={s.store.storeName} className="w-12 h-12 object-contain" />:<FileSignature className="w-9 h-9 text-primary shrink-0" />}<div className="min-w-0"><h1 className="text-xl font-bold break-words">{s.store.storeName}</h1><p className="text-sm text-muted-foreground">Contrato {c.number}</p></div></div></header>
    {done ? <main className="max-w-3xl mx-auto px-5 py-16 text-center space-y-4"><CheckCircle2 className="w-14 h-14 text-primary mx-auto" /><h2 className="text-2xl font-bold">Contrato assinado com sucesso</h2><p className="text-muted-foreground">A loja recebeu sua assinatura. Solicite sua via final do contrato pelo WhatsApp.</p><p className="text-sm">{name} · Contrato {c.number}</p></main> : <main className="max-w-3xl mx-auto px-5 py-8 space-y-8">
      <section className="space-y-4"><div className="flex justify-between flex-wrap gap-2"><h2 className="text-xl font-bold">Seu contrato</h2><span className="text-sm text-muted-foreground">Link válido até {fmt(data.expires)}</span></div><dl className="grid sm:grid-cols-2 gap-3 text-sm"><div><dt className="text-muted-foreground">Cliente</dt><dd>{c.client_snapshot?.legalName||c.client_snapshot?.name}</dd></div><div><dt className="text-muted-foreground">Período</dt><dd>{fmt(c.start_date)} a {fmt(c.end_date)}</dd></div><div className="sm:col-span-2"><dt className="text-muted-foreground">Obra / residência</dt><dd>{[c.work_name,c.work_address].filter(Boolean).join(' · ')||'—'}</dd>{c.work_lat!=null&&c.work_lng!=null&&<a className="text-primary underline" href={`https://www.google.com/maps?q=${c.work_lat},${c.work_lng}`} target="_blank" rel="noopener noreferrer">Ver localização</a>}</div></dl>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-muted-foreground text-left border-b border-border"><th className="py-2">Equipamento</th><th className="px-2">Quantidade</th><th className="px-2">Preço</th><th className="text-right">Total</th></tr></thead><tbody>{s.items.map(i=><tr key={i.id} className="border-b border-border"><td className="py-3 min-w-32">{i.equipment_snapshot.name}<p className="text-xs text-muted-foreground">{i.period==='venda'?'Venda':PRICE_PERIODS.find(p=>p.key===i.period)?.label||i.period}</p></td><td className="px-2">{i.qty} {i.period==='venda'?i.equipment_snapshot.unit:''}</td><td className="px-2 whitespace-nowrap">{formatCurrency(i.unit_price*(1-Number(i.discount_percent||0)/100))}</td><td className="text-right whitespace-nowrap">{formatCurrency(i.subtotal)}</td></tr>)}</tbody></table></div>
        <div className="flex justify-between flex-wrap gap-2 text-sm"><span>Entrega: {formatCurrency(c.delivery_cost)} · Retirada: {formatCurrency(c.pickup_cost)}</span><span>Pagamento: {c.payment_method||'—'}</span></div><div className="flex justify-between items-center border-t border-border pt-4"><span className="font-semibold">Total contratado</span><strong className="text-2xl text-primary">{formatCurrency(c.total)}</strong></div>{c.observations&&<p className="text-sm">Observações: {c.observations}</p>}
      </section>
      {rentalTimingText(c.rental_timing) && <p className="text-sm">{rentalTimingText(c.rental_timing)}</p>}
      <section className="space-y-3"><h2 className="text-lg font-bold">Cláusulas e condições</h2><div tabIndex={0} aria-label="Cláusulas do contrato" className="max-h-72 overflow-y-auto border-y border-border py-4 space-y-4 text-sm leading-relaxed">{s.terms.map((t,i)=><p key={i}>{t}</p>)}<h3 className="font-bold">Nota promissória — {c.number}</h3><p>{s.promissory}</p></div></section>
      <section className="space-y-5 border-t border-border pt-6"><h2 className="text-lg font-bold">Identificação e assinatura</h2><div className="grid sm:grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="sign-name">Nome completo de quem assina</Label><Input id="sign-name" value={name} maxLength={200} onChange={e=>{setName(e.target.value);setImage('');}} /></div><div className="space-y-2"><Label htmlFor="sign-doc">CPF / CNPJ</Label><Input id="sign-doc" value={doc} maxLength={25} inputMode="numeric" onChange={e=>{setDoc(e.target.value);setImage('');}} />{doc&&!isValidCpfCnpj(doc)&&<p className="text-xs text-destructive">Informe um CPF ou CNPJ válido.</p>}</div></div>
        <div className="space-y-3"><Label htmlFor="sign-selfie" className="flex items-center gap-2"><Camera className="w-4 h-4 text-primary" />Selfie segurando seu documento</Label><p className="text-sm text-muted-foreground">Seu rosto e o documento devem estar nítidos e legíveis. A foto será guardada de forma privada para comprovação da assinatura.</p><Input id="sign-selfie" type="file" accept="image/jpeg,image/png,image/webp" capture="user" disabled={photoBusy||busy} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setPhotoBusy(true);setFailure('');try{setPhoto(await preparePhoto(file));}catch(err){setFailure(err instanceof Error?err.message:'Foto inválida.');}finally{setPhotoBusy(false);}}} />{photoBusy&&<p className="text-sm">Preparando foto…</p>}{photo&&<img src={photo} alt="Prévia da selfie com documento" className="max-h-64 max-w-full object-contain rounded-md border border-border" />}</div>
        <div className="space-y-3"><Button variant="outline" className="gap-2" disabled={name.trim().length<3||!isValidCpfCnpj(doc)} onClick={()=>setPad(true)}><PenLine className="w-4 h-4" />{image?'Refazer assinatura':'Assinar na tela'}</Button>{image&&<img src={image} alt="Sua assinatura" className="h-28 max-w-full border border-border rounded-md object-contain" />}</div>
        <div className="flex items-start gap-3"><Checkbox id="sign-accept" checked={accepted} onCheckedChange={v=>setAccepted(v===true)} /><Label htmlFor="sign-accept" className="text-sm leading-relaxed">Li e concordo com todas as cláusulas, valores e nota promissória. Confirmo que os dados e a foto são meus e autorizo seu uso para registrar esta assinatura.</Label></div>
        {failure&&<p role="alert" className="text-sm text-destructive">{failure}</p>}
        <Button className="w-full gap-2" disabled={busy||photoBusy||!accepted||!photo||!image||name.trim().length<3||!isValidCpfCnpj(doc)} onClick={finish}>{busy?<Loader2 className="w-4 h-4 animate-spin"/>:<ShieldCheck className="w-4 h-4"/>}{busy?'Registrando assinatura…':'Finalizar assinatura'}</Button>
      </section><p className="text-xs text-muted-foreground text-center">{s.store.storeName} · Assinatura eletrônica · Dados utilizados para execução do contrato e registro de autoria.</p>
      <SignaturePad open={pad} defaultName={name} defaultDoc={doc} onClose={()=>setPad(false)} onSave={async v=>{if(!isValidCpfCnpj(v.doc)){setFailure('CPF/CNPJ inválido.');return;}setName(v.name);setDoc(v.doc);setImage(v.image);setPad(false);}} />
    </main>}
  </div>;
}
