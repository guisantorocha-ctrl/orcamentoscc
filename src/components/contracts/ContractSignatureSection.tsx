import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle, Copy, RefreshCw, CheckCircle2, ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { signatureRequest, SignatureEvidence, signatureDate } from '@/lib/contractSignature';
import { linkState, signUrl } from '@/lib/signLink';
import { waLink } from '@/lib/contractFlow';

export function ContractSignatureSection({ contractId, phone, onSigned }: {contractId:string;phone?:string;onSigned:()=>void}) {
  const { toast } = useToast(); const [busy,setBusy] = useState(false); const [showPhoto,setShowPhoto] = useState(false);
  const {data:c,refetch} = useQuery({queryKey:['signature-evidence',contractId],queryFn:async()=>{
    const {data,error}=await supabase.from('contracts').select('signature_data,signer_name,signer_doc,signed_at,signature_method,signer_selfie_path,signer_ip,signer_user_agent,signed_content_hash,sign_token,sign_token_expires_at').eq('id',contractId).single();if(error)throw error;return data as SignatureEvidence;
  },refetchInterval:15000,refetchOnWindowFocus:true});
  const {data:photo,error:photoError} = useQuery({queryKey:['signature-photo',c?.signer_selfie_path],enabled:showPhoto&&!!c?.signer_selfie_path,queryFn:async()=>{const path=c?.signer_selfie_path;if(!path)return '';const {data,error}=await supabase.storage.from('contract-signatures').createSignedUrl(path,300);if(error)throw error;return data.signedUrl;},staleTime:120000});
  useEffect(()=>{if(c?.signed_at)onSigned();},[c?.signed_at]);
  async function link(regenerate=false) {
    const result=await signatureRequest<{token:string;expires:string}>({action:'issue',contractId,regenerate});await refetch();return signUrl(result.token);
  }
  async function perform(mode:'send'|'copy'|'new') {
    if(mode==='new'&&!window.confirm('Gerar um novo link? O link anterior deixará de funcionar.'))return;
    const whatsapp=mode==='send'?window.open('about:blank','_blank'):null;
    setBusy(true);
    try {const url=await link(mode==='new'); if(mode==='send') {const message=`Olá! Confira e assine seu contrato pelo link seguro:\n${url}\n\nVocê poderá confirmar seus dados, enviar a selfie com documento e assinar na tela.`;if(whatsapp){whatsapp.opener=null;whatsapp.location.href=waLink(phone,message);}else{await navigator.clipboard.writeText(url);toast({title:'Link copiado',description:'O navegador bloqueou o WhatsApp. Cole o link na conversa.'});}}else if(mode==='copy'){await navigator.clipboard.writeText(url);toast({title:'Link copiado'});}else{toast({title:'Novo link gerado',description:'O link anterior não pode mais ser usado.'});}}catch(e){whatsapp?.close();toast({title:'Não foi possível enviar',description:e instanceof Error?e.message:'Tente novamente.',variant:'destructive'});}finally{setBusy(false);}
  }
  const state=linkState(c||{});
  return <section className="border-y border-border py-5 space-y-4">
    <div className="flex items-center justify-between gap-3 flex-wrap"><h2 className="font-semibold text-lg">Assinatura do cliente</h2><Badge variant={state==='signed'?'default':state==='expired'?'destructive':'secondary'}>{state==='signed'?'Assinado':state==='expired'?'Link expirado':state==='valid'?'Aguardando assinatura':'Ainda não enviado'}</Badge></div>
    {state==='signed'?<div className="space-y-3 text-sm"><p className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary"/>{c?.signer_name} · {c?.signer_doc}</p>{c?.signed_at&&<p className="text-muted-foreground">{signatureDate(c.signed_at)} (Brasília) · {c.signature_method==='link'?'Assinado pelo link':'Assinado na loja'}</p>}{c?.signature_data&&<img src={c.signature_data} alt="Assinatura registrada" className="h-24 max-w-full object-contain rounded-md border border-border"/>}{c?.signer_selfie_path&&<><Button size="sm" variant="outline" onClick={()=>setShowPhoto(!showPhoto)} className="gap-2"><ImageIcon className="w-4 h-4"/>{showPhoto?'Ocultar foto':'Ver selfie com documento'}</Button>{showPhoto&&photo&&<img src={photo} referrerPolicy="no-referrer" alt="Selfie privada do signatário" className="max-h-72 max-w-full object-contain rounded-md"/>}{showPhoto&&photoError&&<p role="alert" className="text-destructive">Não foi possível abrir a foto.</p>}</>}{c?.signed_content_hash&&<p className="text-xs text-muted-foreground break-all">SHA-256: {c.signed_content_hash}</p>}</div>:<><div className="flex gap-2 flex-wrap"><Button disabled={busy} className="gap-2 h-auto min-h-10 whitespace-normal" onClick={()=>perform('send')}><MessageCircle className="w-4 h-4 shrink-0"/>Enviar para o cliente assinar</Button><Button disabled={busy} variant="outline" className="gap-2" onClick={()=>perform('copy')}><Copy className="w-4 h-4"/>Copiar link</Button>{c?.sign_token&&<Button disabled={busy} variant="ghost" className="gap-2" onClick={()=>perform('new')}><RefreshCw className="w-4 h-4"/>Gerar novo link</Button>}</div>{state==='valid'&&c?.sign_token_expires_at&&<p className="text-xs text-muted-foreground">Válido até {signatureDate(c.sign_token_expires_at)} (Brasília).</p>}</>}
  </section>;
}
