import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, UserPlus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

const FN = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/client-register`;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const call = async (body: BodyInit, json: boolean) => {
  const r = await fetch(FN, { method: 'POST', body, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, ...(json ? { 'Content-Type': 'application/json' } : {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Erro ao enviar');
  return data;
};
const DOCS: Record<"pf" | "pj", [string, string, number][]> = {
  pf: [['rg', 'Documento com foto (RG/CNH)', 1], ['selfie_doc', 'Selfie segurando o documento ao lado do rosto', 1], ['comprovante_endereco', 'Comprovante de residência', 1]],
  pj: [['cartao_cnpj', 'Cartão CNPJ', 1], ['contrato_social', 'Contrato social', 1], ['doc_socio', 'Documento pessoal dos sócios', 4], ['selfie_socio', 'Selfie dos sócios com documento', 4]],
};
const FIELDS: Record<'pf' | 'pj', [string, string][]> = {
  pf: [['name', 'Nome completo *'], ['cpf', 'CPF'], ['rg', 'RG'], ['birth_date', 'Data de nascimento']],
  pj: [['legal_name', 'Razão social *'], ['trade_name', 'Nome fantasia'], ['cnpj', 'CNPJ *'], ['state_registration', 'Inscrição estadual'], ['name', 'Nome do responsável *'], ['contact_person_cpf', 'CPF do responsável']],
};
const ADDR: [string, string][] = [['address_zip', 'CEP'], ['address_street', 'Rua'], ['address_number', 'Número'], ['address_complement', 'Complemento'], ['address_neighborhood', 'Bairro'], ['address_city', 'Cidade'], ['address_state', 'UF']];

export default function RegisterClientPage() {
  const { token = '' } = useParams();
  const id = useMemo(() => crypto.randomUUID(), []);
  const [type, setType] = useState<'pf' | 'pj'>('pf');
  const [f, setF] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const info = useQuery({ queryKey: ['reg-info', token], retry: false, queryFn: () => call(JSON.stringify({ action: 'info', token }), true) });
  const set = (k: string, v: string) => setF(p => ({ ...p, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (!consent) return setError('Marque o consentimento para continuar.');
    const fd = new FormData();
    const data = { person_type: type, consent: true, website: '', ...f, address_state: (f.address_state || '').toUpperCase().slice(0, 2) };
    fd.append('payload', JSON.stringify({ action: 'submit', token, id, data }));
    DOCS[type].forEach(([k]) => (files[k] || []).forEach(file => fd.append(k, file)));
    setSending(true);
    try { await call(fd, false); setDone(true); } catch (err) { setError((err as Error).message); } finally { setSending(false); }
  };

  if (info.isLoading) return <div className="min-h-screen grid place-items-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (info.isError) return <div className="min-h-screen grid place-items-center p-6 text-center"><p>Link de cadastro indisponível. Peça um novo link à loja.</p></div>;
  if (done) return (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div className="space-y-3 max-w-sm"><CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
        <h1 className="text-xl font-bold">Cadastro enviado!</h1>
        <p className="text-muted-foreground">{info.data?.name || 'A loja'} vai analisar seus dados e entrar em contato.</p></div>
    </div>
  );
  return (
    <form onSubmit={submit} className="min-h-screen max-w-xl mx-auto p-4 pb-16 space-y-6">
      <header className="text-center space-y-2 pt-4">
        {info.data?.logo ? <img src={info.data.logo} alt={info.data.name} className="h-16 mx-auto object-contain" /> : <UserPlus className="w-10 h-10 mx-auto text-primary" />}
        <h1 className="text-2xl font-black">Cadastro de cliente</h1>
        <p className="text-sm text-muted-foreground">{info.data?.name}</p>
      </header>
      <div className="grid grid-cols-2 gap-2">
        {(['pf', 'pj'] as const).map(t => <Button key={t} type="button" variant={type === t ? 'default' : 'outline'} onClick={() => setType(t)}>{t === 'pf' ? 'Pessoa física' : 'Empresa'}</Button>)}
      </div>
      <section className="space-y-3">
        {[...FIELDS[type], ['phone', 'WhatsApp / telefone *'], ['email', 'E-mail']].map(([k, l]) => (
          <div key={k}><Label htmlFor={k}>{l}</Label>
            <Input id={k} type={k === 'birth_date' ? 'date' : k === 'email' ? 'email' : 'text'} inputMode={['cpf', 'cnpj', 'phone', 'contact_person_cpf'].includes(k) ? 'numeric' : undefined} value={f[k] || ''} onChange={e => set(k, e.target.value)} /></div>
        ))}
      </section>
      <section className="space-y-3"><h2 className="font-bold">Endereço</h2>
        <div className="grid grid-cols-2 gap-3">{ADDR.map(([k, l]) => <div key={k} className={k === 'address_street' ? 'col-span-2' : ''}><Label htmlFor={k}>{l}</Label><Input id={k} value={f[k] || ''} onChange={e => set(k, e.target.value)} /></div>)}</div>
      </section>
      <section className="space-y-3"><h2 className="font-bold">Documentos <span className="text-xs font-normal text-muted-foreground">(opcionais — JPG, PNG, WebP ou PDF até 5 MB)</span></h2>
        {DOCS[type].map(([k, l, max]) => (
          <label key={k} className="flex items-center gap-3 border border-dashed rounded-lg p-3 cursor-pointer">
            <Upload className="w-5 h-5 text-primary shrink-0" />
            <span className="flex-1 text-sm">{l}<span className="block text-xs text-muted-foreground">{(files[k] || []).map(x => x.name).join(', ') || 'Toque para enviar'}</span></span>
            <input type="file" className="sr-only" multiple={max > 1} accept={k.startsWith('selfie') ? 'image/*' : 'image/*,application/pdf'} capture={k.startsWith('selfie') ? 'user' : undefined}
              onChange={e => setFiles(p => ({ ...p, [k]: Array.from(e.target.files || []).slice(0, max) }))} />
          </label>
        ))}
      </section>
      <label className="flex gap-3 text-sm items-start"><Checkbox checked={consent} onCheckedChange={v => setConsent(!!v)} className="mt-0.5" />
        Autorizo o uso destes dados e documentos para análise cadastral e contratação, conforme a LGPD.</label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full h-12 font-bold" disabled={sending}>{sending ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Enviar cadastro'}</Button>
    </form>
  );
}
