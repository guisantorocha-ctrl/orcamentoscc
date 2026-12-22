import { logisticsClientMessage } from '@/lib/operationalMessages';
import { waLink } from '@/lib/contractFlow';
import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { normalizeLogisticsSettings } from '@/lib/storeConfiguration';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ArrowLeft, MessageCircle, Plus, Printer, Truck, XCircle, PackageCheck } from 'lucide-react';
import { db, fmtDate, localToday, mapsLink, STATUS_LABEL, TIME_WINDOWS, type PickupRequest } from '@/lib/pickups';
import { printPickupTerm } from '@/components/pickups/printPickupTerm';

const sel = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

interface LineDraft { contract_item_id: string; equipment_name: string; asset_codes: string; max: number; qty: number; checked: boolean }

async function contractLines(contractId: string): Promise<LineDraft[]> {
  const { data: items, error } = await db.from('contract_items').select('id, qty, period, equipment_snapshot, sort_order').eq('contract_id', contractId).order('sort_order');
  if (error) throw error;
  const rental = (items ?? []).filter((i: any) => i.period !== 'venda');
  if (!rental.length) return [];
  const ids = rental.map((i: any) => i.id);
  const [returnsResult, allocResult, requestsResult] = await Promise.all([
    db.from('return_items').select('contract_item_id, qty_returned, returns!inner(status)').in('contract_item_id', ids).neq('returns.status', 'cancelada'),
    db.from('contract_asset_allocations').select('contract_item_id, returned_at, equipment_assets(asset_code, serial_number)').in('contract_item_id', ids).is('returned_at', null),
    db.from('pickup_request_items').select('contract_item_id,qty_planned,pickup_requests!inner(kind,status)').in('contract_item_id',ids).eq('pickup_requests.kind','retirada').in('pickup_requests.status',['pendente','em_rota']),
  ]);
  for (const result of [returnsResult, allocResult, requestsResult]) if (result.error) throw result.error;
  const returned = returnsResult.data; const allocs = allocResult.data;
  return rental.map((i: any) => {
    const back = (returned ?? []).filter((r: any) => r.contract_item_id === i.id).reduce((s: number, r: any) => s + Number(r.qty_returned), 0);
    const requested = (requestsResult.data ?? []).filter((r: any) => r.contract_item_id === i.id).reduce((s: number, r: any) => s + Number(r.qty_planned),0);
    const max = Math.max(0, Number(i.qty) - back - requested);
    const codes = (allocs ?? []).filter((a: any) => a.contract_item_id === i.id).map((a: any) => [a.equipment_assets?.asset_code, a.equipment_assets?.serial_number].filter(Boolean).join(' / ')).join(', ');
    return { contract_item_id: i.id, equipment_name: i.equipment_snapshot?.name ?? 'Equipamento', asset_codes: codes, max, qty: max, checked: max > 0 };
  }).filter((l: LineDraft) => l.max > 0);
}

export default function PickupRequestsPage() {
  const { user } = useAuth();
  const { data: storeSettings } = useStoreConfiguration();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'abertas';
  const [open, setOpen] = useState(false);

  const { data: requests = [], isLoading, error: loadError } = useQuery({
    queryKey: ['pickup-requests', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db.from('pickup_requests').select('*, pickup_request_items(*)').order('scheduled_date', { ascending: false }).limit(300);
      if (error) throw error;
      return data as PickupRequest[];
    },
  });
  const { data: drivers = [] } = useQuery({ queryKey: ['org-drivers'], enabled: !!user, queryFn: async () => (await db.rpc('list_org_drivers')).data ?? [] });
  const { data: storeName = 'Locadora' } = useQuery({ queryKey: ['store-name', user?.id], enabled: !!user, queryFn: async () => (await db.from('store_settings').select('store_name').eq('user_id', user!.id).maybeSingle()).data?.store_name || 'Locadora' });
  const driverEmail = (id: string | null) => drivers.find((d: any) => d.id === id)?.email ?? (id ? 'Motorista' : 'Sem motorista');

  const filtered = useMemo(() => requests.filter(r => status === 'todas' ? true : status === 'abertas' ? r.status === 'pendente' || r.status === 'em_rota' : r.status === status), [requests, status]);
  const refresh = () => qc.invalidateQueries({ queryKey: ['pickup-requests'] });

  const cancel = async (r: PickupRequest) => {
    if (!confirm(`Cancelar a ordem ${r.number}?`)) return;
    const { error } = await db.from('pickup_requests').update({ status: 'cancelada' }).eq('id', r.id);
    if (error) return toast.error(error.message);
    toast.success('Ordem cancelada'); refresh();
  };
  const reassign = async (r: PickupRequest, driver_id: string) => {
    const { error } = await db.from('pickup_requests').update({ driver_id: driver_id || null }).eq('id', r.id);
    if (error) return toast.error(error.message);
    toast.success('Motorista atualizado'); refresh();
  };
  const whatsapp = (r: PickupRequest) => {
    const items = (r.pickup_request_items ?? []).map(i => `• ${i.qty_planned}x ${i.equipment_name}${i.asset_codes ? ` (${i.asset_codes})` : ''}`).join('\n');
    const link = mapsLink(r.work_lat, r.work_lng, r.work_address);
    const text = `*${r.kind === 'entrega' ? 'Entrega' : 'Retirada'} ${r.number}*\nData: ${fmtDate(r.scheduled_date)} — ${r.time_window || ''}\nCliente: ${r.client_name}\nObra: ${r.work_name || ''}\nEndereço: ${r.work_address || ''}\nContato: ${r.site_contact || ''} ${r.site_phone || ''}\n\nEquipamentos:\n${items}${r.instructions ? `\n\nInstruções: ${r.instructions}` : ''}${link ? `\n\nRota: ${link}` : ''}\n\nApp do motorista: ${window.location.origin}/motorista`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 bg-background border-b border-border px-4 py-3 flex items-center gap-3 flex-wrap">
        <Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Voltar"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <Truck className="h-5 w-5 text-primary" />
        <h1 className="font-black uppercase tracking-tight">Solicitações de retirada</h1>
        <Button className="ml-auto" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Nova solicitação</Button>
      </header>
      <main className="max-w-5xl mx-auto p-4 space-y-4">
        {drivers.length === 0 && (
          <Card className="p-3 text-sm text-muted-foreground">Nenhum motorista cadastrado. Em <Link className="underline" to="/usuarios">Usuários</Link>, dê o perfil <b>motorista</b> a uma conta da empresa para que ela acesse apenas o app do motorista.</Card>
        )}
        <div className="flex gap-2 flex-wrap">
          {[['abertas', 'Em aberto'], ['concluida', 'Concluídas'], ['cancelada', 'Canceladas'], ['todas', 'Todas']].map(([v, l]) => (
            <Button key={v} size="sm" variant={status === v ? 'default' : 'outline'} onClick={() => setParams({ status: v })}>{l}</Button>
          ))}
        </div>
        {loadError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar as solicitações. Atualize a página.</p>}
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : filtered.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">Nenhuma solicitação nesta lista.</Card>
        ) : filtered.map(r => (
          <Card key={r.id} className="p-4 space-y-3">
            <div className="flex items-start gap-2 flex-wrap">
              <div className="flex-1 min-w-[220px]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold">{r.number}</span>
                  <Badge variant={r.kind === 'entrega' ? 'secondary' : 'default'}>{r.kind === 'entrega' ? 'Entrega' : 'Retirada'}</Badge>
                  <Badge variant="outline">{STATUS_LABEL[r.status]}</Badge>
                </div>
                <p className="text-sm">{r.client_name} · contrato {r.contract_number}</p>
                <p className="text-xs text-muted-foreground">{r.work_address || 'Endereço não informado'}</p>
                <p className="text-xs text-muted-foreground">{fmtDate(r.scheduled_date)} · {r.time_window || 'Sem horário'}</p>
              </div>
              <div className="w-56">
                <Label className="text-xs">Motorista</Label>
                <select className={sel} value={r.driver_id ?? ''} disabled={r.status === 'concluida' || r.status === 'cancelada'} onChange={e => reassign(r, e.target.value)} aria-label={`Motorista da ordem ${r.number}`}>
                  <option value="">Sem motorista (atribuir depois)</option>
                  {drivers.map((d: any) => <option key={d.id} value={d.id}>{d.email}</option>)}
                </select>
              </div>
            </div>
            <ul className="text-sm space-y-0.5">
              {(r.pickup_request_items ?? []).map(i => (
                <li key={i.id}>{i.qty_planned}x {i.equipment_name}{i.asset_codes ? <span className="text-muted-foreground"> — {i.asset_codes}</span> : null}{i.qty_done != null && <span className="text-primary"> · feito: {i.qty_done}</span>}</li>
              ))}
            </ul>
            {r.status === 'concluida' && <p className="text-xs text-muted-foreground">Assinado por {r.receiver_name}{r.receiver_doc ? ` (${r.receiver_doc})` : ''} · {r.photos?.length ?? 0} foto(s) · motorista {driverEmail(r.driver_id)}</p>}
            <div className="flex gap-2 flex-wrap">
              <Button size="sm" variant="outline" onClick={async () => { if (!(await printPickupTerm(r, storeName))) toast.error('Permita janelas pop-up para imprimir'); }}><Printer className="h-4 w-4 mr-1" /> Termo / PDF</Button>
              {r.status !== 'cancelada' && (r.status !== 'concluida' || r.kind === 'entrega') && <Button size="sm" variant="outline" disabled={!storeSettings || !r.site_phone} onClick={() => window.open(waLink(r.site_phone, logisticsClientMessage(r, storeSettings)), '_blank', 'noopener,noreferrer')}><MessageCircle className="h-4 w-4 mr-1" />{r.status === 'concluida' ? 'Confirmar entrega ao cliente' : 'Avisar cliente no WhatsApp'}</Button>}
              {r.status !== 'concluida'  && r.status !== 'cancelada' && <>
                <Button size="sm" variant="outline" onClick={() => whatsapp(r)}><MessageCircle className="h-4 w-4 mr-1" /> Enviar no WhatsApp</Button>
                <Button size="sm" variant="ghost" onClick={() => cancel(r)}><XCircle className="h-4 w-4 mr-1" /> Cancelar</Button>
              </>}
              {r.status === 'concluida' && r.kind === 'retirada' && <Button asChild size="sm"><Link to="/devolucoes"><PackageCheck className="h-4 w-4 mr-1" /> Dar baixa na devolução</Link></Button>}
            </div>
          </Card>
        ))}
      </main>
      {open && <NewRequestDialog drivers={drivers} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); refresh(); }} />}
    </div>
  );
}

function NewRequestDialog({ drivers, onClose, onSaved }: { drivers: any[]; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const [contractId, setContractId] = useState('');
  const [kind, setKind] = useState<'retirada' | 'entrega'>('retirada');
  const [date, setDate] = useState(localToday());
  const { data: configuration } = useStoreConfiguration();
  const logistics = normalizeLogisticsSettings(configuration?.logisticsSettings);
  const [selectedWindow, setTimeWindow] = useState<string | null>(null);
  const timeWindow = selectedWindow && logistics.timeWindows.includes(selectedWindow) ? selectedWindow : logistics.defaultTimeWindow;
  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [instructions, setInstructions] = useState('');
  const [driverId, setDriverId] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: contracts = [] } = useQuery({
    queryKey: ['pickup-contracts', user?.id], enabled: !!user,
    queryFn: async () => (await db.from('contracts').select('id, number, client_snapshot, work_name, work_address, work_contact, work_phone, work_lat, work_lng, end_date').eq('status', 'ativo').is('deleted_at', null).order('end_date')).data ?? [],
  });
  const contract = contracts.find((c: any) => c.id === contractId);

  const pick = async (id: string) => {
    setContractId(id);
    const c = contracts.find((x: any) => x.id === id);
    setContact(c?.work_contact || c?.client_snapshot?.name || ''); setPhone(c?.work_phone || c?.client_snapshot?.phone || '');
    if (c?.end_date && kind === 'retirada') setDate(c.end_date);
    try { setLines(id ? await contractLines(id) : []); } catch (e: any) { toast.error(e.message); }
  };
  const setLine = (i: number, patch: Partial<LineDraft>) => setLines(ls => ls.map((l, j) => j === i ? { ...l, ...patch } : l));

  const save = async () => {
    const chosen = lines.filter(l => l.checked && l.qty > 0);
    if (!contract) return toast.error('Escolha o contrato');
    if (!chosen.length) return toast.error('Selecione ao menos um equipamento');
    setSaving(true);
    try {
      const { error } = await db.rpc('create_pickup_request', {
        _contract: contract.id, _kind: kind, _date: date, _window: timeWindow,
        _contact: contact || null, _phone: phone || null, _instructions: instructions || null,
        _driver: driverId || null, _items: chosen.map(l => ({ contract_item_id: l.contract_item_id, qty: l.qty })),
      });
      if (error) throw error;
      toast.success(driverId ? 'Ordem emitida e enviada ao motorista' : 'Ordem emitida — atribua um motorista para ele ver');
      onSaved();
    } catch (e: any) { toast.error(e.message || 'Erro ao salvar'); } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Nova solicitação</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label htmlFor="pk-contract">Contrato ativo</Label>
            <select id="pk-contract" className={sel} value={contractId} onChange={e => pick(e.target.value)}>
              <option value="">Selecione…</option>
              {contracts.map((c: any) => <option key={c.id} value={c.id}>{c.number} — {c.client_snapshot?.name} {c.work_name ? `· ${c.work_name}` : ''}</option>)}
            </select>
            {contract && <p className="text-xs text-muted-foreground mt-1">{contract.work_address || 'Obra sem endereço — o motorista não terá rota automática'}</p>}
          </div>
          <div><Label htmlFor="pk-kind">Tipo</Label>
            <select id="pk-kind" className={sel} value={kind} onChange={e => setKind(e.target.value as any)}><option value="retirada">Retirada</option><option value="entrega">Entrega</option></select></div>
          <div><Label htmlFor="pk-driver">Motorista</Label>
            <select id="pk-driver" className={sel} value={driverId} onChange={e => setDriverId(e.target.value)}>
              <option value="">Sem motorista (atribuir depois)</option>{drivers.map((d: any) => <option key={d.id} value={d.id}>{d.email}</option>)}</select></div>
          <div><Label htmlFor="pk-date">Data</Label><Input id="pk-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
          <div><Label htmlFor="pk-window">Horário</Label>
            <select id="pk-window" className={sel} value={timeWindow} onChange={e => setTimeWindow(e.target.value)}>{logistics.timeWindows.map(w => <option key={w}>{w}</option>)}</select></div>
          <div><Label htmlFor="pk-contact">Responsável na obra</Label><Input id="pk-contact" value={contact} onChange={e => setContact(e.target.value)} /></div>
          <div><Label htmlFor="pk-phone">Telefone na obra</Label><Input id="pk-phone" value={phone} onChange={e => setPhone(e.target.value)} /></div>
          <div className="sm:col-span-2"><Label htmlFor="pk-instr">Instruções para o motorista</Label>
            <Textarea id="pk-instr" rows={2} placeholder={logistics.defaultInstructions || "Ex.: entrar pela portaria lateral, procurar encarregado Carlos"} value={instructions} onChange={e => setInstructions(e.target.value)} /></div>
        </div>
        {contractId && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Saldos descontam devoluções e outras retiradas em aberto.</p>
            <div className="flex items-center justify-between"><Label>Equipamentos na obra</Label>
              <Button type="button" size="sm" variant="ghost" onClick={() => setLines(ls => ls.map(l => ({ ...l, checked: true, qty: l.max })))}>Retirada total</Button></div>
            {lines.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum equipamento disponível para solicitar neste contrato.</p> : lines.map((l, i) => (
              <div key={l.contract_item_id} className="flex items-center gap-2 rounded border border-border p-2">
                <input type="checkbox" aria-label={`Incluir ${l.equipment_name}`} checked={l.checked} onChange={e => setLine(i, { checked: e.target.checked })} />
                <div className="flex-1 text-sm">{l.equipment_name}{l.asset_codes && <div className="text-xs text-muted-foreground">{l.asset_codes}</div>}</div>
                <Input type="number" className="w-20" min={1} max={l.max} value={l.qty} aria-label={`Quantidade de ${l.equipment_name}`} onChange={e => setLine(i, { qty: Math.min(l.max, Math.max(0, Number(e.target.value))) })} />
                <span className="text-xs text-muted-foreground">de {l.max}</span>
              </div>
            ))}
          </div>
        )}
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancelar</Button><Button onClick={save} disabled={saving}>{saving ? 'Emitindo…' : 'Emitir e despachar'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
