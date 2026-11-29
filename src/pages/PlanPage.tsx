import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Copy, Check, Loader2, UserPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useOrganization } from '@/hooks/useOrganization';
import { PLANS, PlanKey } from '@/lib/subscription';
import { buildPixCode } from '@/lib/pix';
import { formatCurrency, cn } from '@/lib/utils';

export const STATUS_LABEL: Record<string, string> = { trial: 'Teste grátis', active: 'Ativa', past_due: 'Atrasada', blocked: 'Bloqueada' };
const fmt = (d?: string | null) => (d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR') : '—');

export default function PlanPage() {
  const { org, isOwner, settings, access, refresh, loading } = useOrganization();
  const { toast } = useToast();
  const [plan, setPlan] = useState<PlanKey>('profissional');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(''); const [cnpj, setCnpj] = useState('');
  const [email, setEmail] = useState('');
  const [members, setMembers] = useState<{ user_id: string; role: string }[]>([]);
  const [invites, setInvites] = useState<{ id: string; email: string }[]>([]);

  useEffect(() => { if (org) { setPlan(org.plan as PlanKey); setName(org.name); setCnpj(org.cnpj || ''); } }, [org]);
  const loadTeam = async () => {
    if (!org) return;
    const [m, i] = await Promise.all([
      supabase.from('organization_members').select('user_id, role').eq('org_id', org.id),
      supabase.from('organization_invites').select('id, email').eq('org_id', org.id),
    ]);
    setMembers(m.data || []); setInvites(i.data || []);
  };
  useEffect(() => { loadTeam(); }, [org?.id]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>;
  if (!org) return <div className="p-8 text-center">Nenhuma empresa vinculada a este login.</div>;

  const price = Number(settings?.prices?.[plan] || 0);
  const pix = settings?.pix_key ? buildPixCode({ key: settings.pix_key, name: settings.pix_name || 'Sistema', city: settings.pix_city || 'Brasil', amount: price, description: `Plano ${plan}` }) : null;

  const run = async (fn: () => PromiseLike<{ error: any }>, ok: string) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) return toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    toast({ title: ok }); refresh(); loadTeam();
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Link to="/"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
          <h1 className="text-xl font-black uppercase">Meu plano</h1>
        </div>

        <Card className="p-4 grid sm:grid-cols-4 gap-3 text-sm">
          <div><div className="text-muted-foreground text-xs">Empresa</div><div className="font-bold">{org.name}</div></div>
          <div><div className="text-muted-foreground text-xs">Situação</div><Badge variant={access?.state === 'blocked' ? 'destructive' : 'secondary'}>{STATUS_LABEL[org.status]}</Badge></div>
          <div><div className="text-muted-foreground text-xs">{org.status === 'trial' ? 'Teste termina em' : 'Pago até'}</div><div className="font-bold">{org.status === 'trial' ? fmt(org.trial_ends_at) : fmt(org.paid_until)}</div></div>
          <div><div className="text-muted-foreground text-xs">Plano</div><div className="font-bold">{PLANS.find(p => p.key === org.plan)?.label}</div></div>
        </Card>

        <div className="grid sm:grid-cols-3 gap-3">
          {PLANS.map(p => (
            <button key={p.key} onClick={() => setPlan(p.key)} className={cn('text-left rounded-xl border p-4 bg-card transition-colors', plan === p.key ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-primary/50')}>
              <div className="font-black uppercase">{p.label}</div>
              <div className="text-2xl font-black text-primary">{formatCurrency(Number(settings?.prices?.[p.key] || 0))}<span className="text-xs text-muted-foreground font-normal">/mês</span></div>
              <ul className="mt-2 text-xs text-muted-foreground space-y-1">{p.features.map(f => <li key={f}>• {f}</li>)}</ul>
            </button>
          ))}
        </div>

        <Card className="p-4 space-y-3">
          <h2 className="font-bold">Pagar com Pix</h2>
          {!pix ? <p className="text-sm text-muted-foreground">A chave Pix de recebimento ainda não foi configurada pelo responsável do sistema.</p> : (
            <div className="flex flex-col sm:flex-row gap-4 items-center">
              <div className="bg-white p-3 rounded-lg"><QRCodeSVG value={pix} size={180} /></div>
              <div className="flex-1 space-y-2 w-full">
                <div className="text-sm">Valor: <strong>{formatCurrency(price)}</strong> — plano {PLANS.find(p => p.key === plan)?.label}</div>
                <div className="text-xs text-muted-foreground">Recebedor: {settings?.pix_name || 'não informado'}{settings?.pix_city ? ` — ${settings.pix_city}` : ''}{settings?.pix_key ? ` · Chave: ${settings.pix_key}` : ''}</div>
                <Input readOnly value={pix} className="text-xs" />
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" className="gap-2" onClick={() => { navigator.clipboard.writeText(pix); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}Copiar código
                  </Button>
                  <Button disabled={busy} onClick={() => run(() => supabase.rpc('notify_org_payment', { _plan: plan }), 'Pagamento informado. A liberação é feita após a conferência.')}>Já paguei</Button>
                </div>
                {org.payment_notified_at && <p className="text-xs text-muted-foreground">Pagamento informado em {fmt(org.payment_notified_at)}, aguardando conferência.</p>}
              </div>
            </div>
          )}
        </Card>

        {isOwner && (
          <Card className="p-4 space-y-3">
            <h2 className="font-bold">Dados da empresa</h2>
            <div className="grid sm:grid-cols-2 gap-2">
              <div><Label>Nome</Label><Input value={name} onChange={e => setName(e.target.value)} /></div>
              <div><Label>CNPJ</Label><Input value={cnpj} onChange={e => setCnpj(e.target.value)} /></div>
            </div>
            <Button size="sm" disabled={busy} onClick={() => run(() => supabase.rpc('update_my_org', { _name: name, _cnpj: cnpj }), 'Dados salvos')}>Salvar</Button>
          </Card>
        )}

        {isOwner && (
          <Card className="p-4 space-y-3">
            <h2 className="font-bold">Equipe</h2>
            <p className="text-xs text-muted-foreground">Convide pelo e-mail. A pessoa cria a conta em "Criar conta" na tela de entrada com esse mesmo e-mail e entra direto na sua empresa.</p>
            <div className="flex gap-2">
              <Input placeholder="email@funcionario.com" value={email} onChange={e => setEmail(e.target.value)} />
              <Button className="gap-2" disabled={busy || !email.includes('@')} onClick={() => run(() => supabase.rpc('invite_member', { _email: email }), 'Convite registrado').then(() => setEmail(''))}><UserPlus className="w-4 h-4" />Convidar</Button>
            </div>
            <div className="text-sm space-y-1">
              <div className="text-muted-foreground text-xs">{members.length} usuário(s) na empresa</div>
              {invites.map(i => (
                <div key={i.id} className="flex items-center justify-between border border-border rounded px-2 py-1">
                  <span>{i.email} <span className="text-xs text-muted-foreground">(convite pendente)</span></span>
                  <Button size="icon" variant="ghost" onClick={() => run(() => supabase.rpc('cancel_invite', { _id: i.id }), 'Convite cancelado')}><X className="w-4 h-4" /></Button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
