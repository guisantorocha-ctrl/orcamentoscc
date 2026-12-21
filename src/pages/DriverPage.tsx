import { normalizeDriverRequirements } from '@/lib/storeConfiguration';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Camera, CheckCircle2, LogOut, MapPin, Navigation, Phone, Truck, X } from 'lucide-react';
import { SignaturePad } from '@/components/pickups/SignaturePad';
import { driverEvidenceError, validDriverQuantity } from '@/lib/driverRules';
import { compressImage, CONDITION_LABEL, db, fmtDate, fmtDateTime, getPosition, mapsLink, STATUS_LABEL, type PickupRequest } from '@/lib/pickups';

const sel = 'h-10 w-full rounded-md border border-input bg-background px-2 text-sm';

export default function DriverPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('aba') || 'pendentes';
  const [activeId, setActiveId] = useState<string | null>(null);
  const { data: list = [], isLoading, refetch, error: loadError } = useQuery({
    queryKey: ['driver-orders', user?.id], enabled: !!user, refetchOnWindowFocus: true, staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await db.from('pickup_requests').select('*, pickup_request_items(*)').eq('driver_id', user!.id).neq('status', 'cancelada').order('scheduled_date').limit(200);
      if (error) throw error;
      return data as PickupRequest[];
    },
  });
  const shown = list.filter(r => tab === 'pendentes' ? r.status === 'pendente' : tab === 'andamento' ? r.status === 'em_rota' : r.status === 'concluida');
  const active = list.find(r => r.id === activeId);

  if (active) return <OrderFlow order={active} onClose={() => { setActiveId(null); refetch(); }} />;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-4 py-3 flex items-center gap-2">
        <Truck className="h-5 w-5 text-primary" /><h1 className="font-black uppercase tracking-tight">App do motorista</h1>
        <Button variant="ghost" size="icon" className="ml-auto" aria-label="Sair" onClick={() => supabase.auth.signOut()}><LogOut className="h-4 w-4" /></Button>
      </header>
      <main className="max-w-xl mx-auto p-4 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {[['pendentes', 'Pendentes'], ['andamento', 'Em andamento'], ['concluidas', 'Concluídas']].map(([v, l]) => (
            <Button key={v} variant={tab === v ? 'default' : 'outline'} size="sm" onClick={() => setParams({ aba: v })}>{l}</Button>
          ))}
        </div>
        {loadError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar suas ordens.</p>}
        <Button variant="ghost" size="sm" onClick={() => refetch()}>Atualizar ordens</Button>
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : shown.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">Nenhuma ordem aqui.</Card>
        ) : shown.map(r => (
          <Card key={r.id} className="p-4 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className={r.kind === 'entrega' ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-black'}>{r.kind === 'entrega' ? 'Entrega' : 'Retirada'}</Badge>
              <span className="font-bold">{r.number}</span>
              <span className="text-xs text-muted-foreground ml-auto">{fmtDate(r.scheduled_date)} · {r.time_window}</span>
            </div>
            <p className="font-semibold">{r.client_name}{r.work_name ? ` — ${r.work_name}` : ''}</p>
            <p className="text-sm text-muted-foreground flex gap-1"><MapPin className="h-4 w-4 shrink-0" />{r.work_address || 'Endereço não informado'}</p>
            <p className="text-sm">{(r.pickup_request_items ?? []).map(i => `${i.qty_planned}x ${i.equipment_name}`).join(' · ')}</p>
            {r.status === 'concluida'
              ? <p className="text-xs text-muted-foreground">Concluída {fmtDateTime(r.completed_at)} · assinado por {r.receiver_name}</p>
              : <Button className="w-full" onClick={() => setActiveId(r.id)}>{r.status === 'em_rota' ? 'Continuar atendimento' : 'Abrir ordem'}</Button>}
          </Card>
        ))}
      </main>
    </div>
  );
}

function OrderFlow({ order, onClose }: { order: PickupRequest; onClose: () => void }) {
  const qc = useQueryClient();
  const items = (order.pickup_request_items ?? []).slice().sort((a, b) => a.sort_order - b.sort_order);
  const [checks, setChecks] = useState(items.map(i => ({ id: i.id, qty_done: Number(i.qty_planned), condition: 'ok', notes: '' })));
  const [photos, setPhotos] = useState<{ path: string; preview: string }[]>([]);
  const [receiver, setReceiver] = useState(order.site_contact ?? '');
  const [doc, setDoc] = useState('');
  const [notes, setNotes] = useState('');
  const [signature, setSignature] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkedIn, setCheckedIn] = useState(!!order.checkin_at);
  const route = mapsLink(order.work_lat, order.work_lng, order.work_address);
  const requirements = normalizeDriverRequirements(order.driver_requirements);
  const verb = order.kind === 'entrega' ? 'entregue' : 'retirada';

  const checkin = async () => {
    setBusy(true);
    const p = await getPosition();
    if (!p && requirements.requireCheckinGps) { setBusy(false); return toast.error('Ative a localização para registrar a chegada'); }
    if (!p) toast.warning('Localização indisponível — chegada registrada sem GPS');
    const { error } = await db.rpc('driver_checkin', { _id: order.id, _lat: p?.lat ?? null, _lng: p?.lng ?? null });
    setBusy(false);
    if (error) return toast.error(error.message);
    setCheckedIn(true); toast.success('Chegada registrada');
  };
  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    if (photos.length + files.length > 12) return toast.error('Limite de 12 fotos por ordem');
    if (Array.from(files).some(f => !f.type.startsWith('image/') || f.size > 10 * 1024 * 1024)) return toast.error('Use apenas imagens com até 10 MB');
    setBusy(true);
    for (const f of Array.from(files)) {
      const blob = await compressImage(f).catch(() => f);
      const path = `${order.id}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from('pickup-photos').upload(path, blob, { contentType: 'image/jpeg' });
      if (error) { toast.error('Falha ao enviar foto'); continue; }
      setPhotos(ps => [...ps, { path, preview: URL.createObjectURL(blob) }]);
    }
    setBusy(false);
  };
  const finish = async () => {
    if (checks.some((c, idx) => !validDriverQuantity(c.qty_done, Number(items[idx].qty_planned)))) return toast.error('Quantidade inválida: confira o limite previsto na ordem');
    if (!receiver.trim()) return toast.error('Informe o nome de quem acompanhou');
    const evidenceError = driverEvidenceError(requirements, { document: doc, signature, photoCount: photos.length });
    if (evidenceError) return toast.error(evidenceError);
    setBusy(true);
    const p = await getPosition();
    if (!p && requirements.requireCompletionGps) { setBusy(false); return toast.error('Ative a localização para concluir esta ordem'); }
    const { error } = await db.rpc('driver_complete_pickup', { _id: order.id, _lat: p?.lat ?? null, _lng: p?.lng ?? null, _receiver: receiver.trim(), _doc: doc.trim() || null, _signature: signature, _photos: photos.map(x => x.path), _notes: notes.trim() || null, _items: checks });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success('Ordem concluída e comprovante registrado');
    qc.invalidateQueries({ queryKey: ['driver-orders'] });
    onClose();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-4 py-3 flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Voltar" onClick={() => { if (!signature && !photos.length || confirm("Sair sem concluir? As informações ainda não confirmadas serão perdidas.")) onClose(); }}><X className="h-4 w-4" /></Button>
        <h1 className="font-bold">{order.kind === 'entrega' ? 'Entrega' : 'Retirada'} {order.number}</h1>
        <Badge variant="outline" className="ml-auto">{STATUS_LABEL[checkedIn ? 'em_rota' : order.status]}</Badge>
      </header>
      <main className="max-w-xl mx-auto p-4 space-y-4 pb-24">
        <Card className="p-4 space-y-2">
          <p className="font-semibold">{order.client_name}{order.work_name ? ` — ${order.work_name}` : ''}</p>
          <p className="text-sm text-muted-foreground">{order.work_address || 'Endereço não informado'}</p>
          <p className="text-sm">{fmtDate(order.scheduled_date)} · {order.time_window}</p>
          {order.site_contact && <p className="text-sm">Responsável: {order.site_contact}</p>}
          {order.instructions && <p className="text-sm rounded bg-muted p-2"><b>Instruções:</b> {order.instructions}</p>}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {route ? <Button asChild variant="outline"><a href={route} target="_blank" rel="noreferrer"><Navigation className="h-4 w-4 mr-1" />Navegar</a></Button> : <Button variant="outline" disabled>Sem endereço</Button>}
            {order.site_phone ? <Button asChild variant="outline"><a href={`tel:${order.site_phone}`}><Phone className="h-4 w-4 mr-1" />Ligar</a></Button> : <Button variant="outline" disabled>Sem telefone</Button>}
          </div>
        </Card>

        {!checkedIn ? (
          <Button className="w-full h-12 text-base" onClick={checkin} disabled={busy}><MapPin className="h-5 w-5 mr-2" />Cheguei na obra</Button>
        ) : <>
          <Card className="p-4 space-y-3">
            <h2 className="font-bold">Conferência dos equipamentos</h2>
            {items.map((i, idx) => (
              <div key={i.id} className="space-y-2 border-b border-border pb-3 last:border-0">
                <p className="text-sm font-medium">{i.equipment_name}{i.asset_codes && <span className="block text-xs text-muted-foreground">{i.asset_codes}</span>}</p>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label className="text-xs" htmlFor={`q-${i.id}`}>Qtd. {verb} (prevista {i.qty_planned})</Label>
                    <Input id={`q-${i.id}`} type="number" inputMode="numeric" min={0} max={Number(i.qty_planned)} value={checks[idx].qty_done} onChange={e => setChecks(c => c.map((x, j) => j === idx ? { ...x, qty_done: Math.max(0, Number(e.target.value)) } : x))} /></div>
                  <div><Label className="text-xs" htmlFor={`c-${i.id}`}>Estado</Label>
                    <select id={`c-${i.id}`} className={sel} value={checks[idx].condition} onChange={e => setChecks(c => c.map((x, j) => j === idx ? { ...x, condition: e.target.value } : x))}>
                      {Object.entries(CONDITION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
                </div>
                <Input placeholder="Observação (ex.: falta cabo)" aria-label={`Observação de ${i.equipment_name}`} value={checks[idx].notes} onChange={e => setChecks(c => c.map((x, j) => j === idx ? { ...x, notes: e.target.value } : x))} />
              </div>
            ))}
          </Card>
          <Card className="p-4 space-y-3">
            <h2 className="font-bold">Fotos</h2><p className="text-xs text-muted-foreground">{requirements.minimumPhotos ? `Mínimo obrigatório: ${requirements.minimumPhotos} foto(s).` : "Fotos opcionais nesta ordem."}</p>
            <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border text-sm">
              <Camera className="h-5 w-5" />Tirar / anexar fotos
              <input type="file" accept="image/*" capture="environment" multiple className="sr-only" aria-label="Tirar / anexar fotos" disabled={busy} onChange={e => { addPhotos(e.target.files); e.target.value = ''; }} />
            </label>
            {photos.length > 0 && <div className="grid grid-cols-3 gap-2">{photos.map(p => <img key={p.path} src={p.preview} alt="Foto do equipamento" className="aspect-square w-full rounded object-cover" />)}</div>}
          </Card>
          <Card className="p-4 space-y-3">
            <h2 className="font-bold">Assinatura do responsável na obra</h2><p className="text-xs text-muted-foreground">{requirements.requireSignature ? "Assinatura obrigatória." : "Assinatura opcional nesta ordem."}{requirements.requireReceiverDocument ? " RG ou CPF obrigatório." : ""}</p>
            <div className="grid grid-cols-2 gap-2">
              <div><Label htmlFor="rcv">Nome completo</Label><Input id="rcv" value={receiver} onChange={e => setReceiver(e.target.value)} /></div>
              <div><Label htmlFor="rdoc">RG ou CPF</Label><Input id="rdoc" value={doc} onChange={e => setDoc(e.target.value)} /></div>
            </div>
            <SignaturePad onChange={setSignature} />
            <div><Label htmlFor="dnotes">Observações gerais</Label><Textarea id="dnotes" rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></div>
          </Card>
          <Button className="w-full h-12 text-base" onClick={finish} disabled={busy}><CheckCircle2 className="h-5 w-5 mr-2" />{busy ? 'Salvando…' : 'Concluir e registrar'}</Button>
        </>}
      </main>
    </div>
  );
}
