import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useOrganization, Organization } from '@/hooks/useOrganization';
import { accessFor, PLANS } from '@/lib/subscription';
import { formatCurrency } from '@/lib/utils';
import { STATUS_LABEL } from './PlanPage';

const fmt = (d?: string | null) => (d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR') : '—');
const addMonth = (from?: string | null) => {
  const today = new Date(); const base = from && new Date(from + 'T12:00:00') > today ? new Date(from + 'T12:00:00') : today;
  base.setMonth(base.getMonth() + 1); return base.toISOString().slice(0, 10);
};

export default function PlatformAdminPage() {
  const { isPlatformAdmin, loading, settings, refresh } = useOrganization();
  const { toast } = useToast();
  const [orgs, setOrgs] = useState<(Organization & { members: number })[]>([]);
  const [pix, setPix] = useState({ key: '', name: '', city: '', basico: '', profissional: '', completo: '' });

  const load = async () => {
    const [{ data: o }, { data: m }] = await Promise.all([
      supabase.from('organizations').select('*').order('created_at', { ascending: false }),
      supabase.from('organization_members').select('org_id'),
    ]);
    setOrgs(((o || []) as Organization[]).map(x => ({ ...x, members: (m || []).filter(r => r.org_id === x.id).length })));
  };
  useEffect(() => { if (isPlatformAdmin) load(); }, [isPlatformAdmin]);
  useEffect(() => {
    if (settings) setPix({ key: settings.pix_key || '', name: settings.pix_name || '', city: settings.pix_city || '',
      basico: String(settings.prices?.basico ?? ''), profissional: String(settings.prices?.profissional ?? ''), completo: String(settings.prices?.completo ?? '') });
  }, [settings]);

  const mrr = useMemo(() => orgs.filter(o => o.status === 'active' && accessFor(o).state !== 'blocked')
    .reduce((s, o) => s + Number(settings?.prices?.[o.plan] || 0), 0), [orgs, settings]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>;
  if (!isPlatformAdmin) return <Navigate to="/" replace />;

  const update = async (o: Organization, patch: { status?: string; paid_until?: string; trial_ends_at?: string }, ok: string) => {
    const { error } = await supabase.rpc('platform_update_org', { _org: o.id, _status: patch.status ?? null, _paid_until: patch.paid_until ?? null, _trial_ends_at: patch.trial_ends_at ?? null, _plan: null } as any);
    if (error) return toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    toast({ title: ok }); load();
  };
  const saveSettings = async () => {
    const { error } = await supabase.rpc('platform_update_settings', { _pix_key: pix.key, _pix_name: pix.name, _pix_city: pix.city,
      _prices: { basico: Number(pix.basico) || 0, profissional: Number(pix.profissional) || 0, completo: Number(pix.completo) || 0 } });
    if (error) return toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    toast({ title: 'Configurações salvas' }); refresh();
  };

  const count = (s: string) => orgs.filter(o => o.status === s).length;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Link to="/"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
          <h1 className="text-xl font-black uppercase">Painel da plataforma</h1>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[['Locadoras', orgs.length], ['Em teste', count('trial')], ['Ativas', count('active')], ['Bloqueadas', count('blocked')], ['Receita mensal', formatCurrency(mrr)]].map(([l, v]) => (
            <Card key={l as string} className="p-3"><div className="text-xs text-muted-foreground">{l}</div><div className="text-xl font-black">{v}</div></Card>
          ))}
        </div>

        <Card className="p-4 space-y-2">
          <h2 className="font-bold">Locadoras assinantes</h2>
          <div className="space-y-2">
            {orgs.map(o => {
              const a = accessFor(o);
              return (
                <div key={o.id} className="border border-border rounded-lg p-3 flex flex-col lg:flex-row lg:items-center gap-2 justify-between">
                  <div className="text-sm">
                    <div className="font-bold">{o.name} {o.cnpj && <span className="text-xs text-muted-foreground">— {o.cnpj}</span>}</div>
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-2 items-center">
                      <Badge variant={a.state === 'blocked' ? 'destructive' : 'secondary'}>{STATUS_LABEL[o.status]}{a.state === 'blocked' && o.status !== 'blocked' ? ' (vencida)' : ''}</Badge>
                      <span>{PLANS.find(p => p.key === o.plan)?.label}</span>
                      <span>{o.members} usuário(s)</span>
                      <span>{o.status === 'trial' ? `Teste até ${fmt(o.trial_ends_at)}` : `Pago até ${fmt(o.paid_until)}`}</span>
                      {o.payment_notified_at && <Badge>Informou pagamento em {fmt(o.payment_notified_at)}</Badge>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => update(o, { status: 'active', paid_until: addMonth(o.status === 'active' ? o.paid_until : null) }, 'Pagamento confirmado: +1 mês')}>Confirmar pagamento (+1 mês)</Button>
                    <Button size="sm" variant="outline" onClick={() => { const d = new Date(Math.max(Date.now(), new Date(o.trial_ends_at).getTime()) + 7 * 86400000); update(o, { status: 'trial', trial_ends_at: d.toISOString() }, 'Teste estendido em 7 dias'); }}>+7 dias de teste</Button>
                    {o.status === 'blocked'
                      ? <Button size="sm" variant="outline" onClick={() => update(o, { status: o.paid_until ? 'active' : 'trial' }, 'Locadora liberada')}>Liberar</Button>
                      : <Button size="sm" variant="destructive" onClick={() => update(o, { status: 'blocked' }, 'Locadora bloqueada')}>Bloquear</Button>}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-4 space-y-3">
          <h2 className="font-bold">Recebimento e preços</h2>
          <div className="grid sm:grid-cols-3 gap-2">
            <div><Label>Chave Pix</Label><Input value={pix.key} onChange={e => setPix({ ...pix, key: e.target.value })} placeholder="CNPJ, e-mail, celular ou aleatória" /></div>
            <div><Label>Nome do recebedor</Label><Input value={pix.name} onChange={e => setPix({ ...pix, name: e.target.value })} /></div>
            <div><Label>Cidade</Label><Input value={pix.city} onChange={e => setPix({ ...pix, city: e.target.value })} /></div>
            {PLANS.map(p => (
              <div key={p.key}><Label>Preço {p.label} (R$/mês)</Label><Input type="number" value={(pix as any)[p.key]} onChange={e => setPix({ ...pix, [p.key]: e.target.value })} /></div>
            ))}
          </div>
          <Button onClick={saveSettings}>Salvar</Button>
        </Card>
      </div>
    </div>
  );
}
