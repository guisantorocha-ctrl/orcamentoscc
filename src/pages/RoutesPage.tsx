import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { depotPoint } from '@/lib/storeConfiguration';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ArrowDown, ArrowLeft, ArrowUp, Crosshair, MapPin, Navigation, Route, Truck } from 'lucide-react';
import { optimizeRoute, routeDistanceKm, mapsLegs, type Point } from '@/lib/routeOptimizer';

const db = supabase as any;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

interface RouteStop { id: string; kind: 'entrega' | 'retirada'; contractId: string; number: string; client: string; phone?: string; address: string; workName?: string; lat: number | null; lng: number | null }

async function fetchStops(date: string): Promise<RouteStop[]> {
  const { data, error } = await db.from('contracts')
    .select('id, number, start_date, end_date, client_snapshot, work_name, work_address, work_phone, work_lat, work_lng')
    .eq('status', 'ativo').is('deleted_at', null).or(`start_date.eq.${date},end_date.eq.${date}`);
  if (error) throw error;
  const out: RouteStop[] = [];
  for (const c of data ?? []) {
    const base = { contractId: c.id, number: c.number, client: c.client_snapshot?.name ?? 'Cliente', phone: c.work_phone || c.client_snapshot?.phone, address: c.work_address || 'Endereço não informado', workName: c.work_name, lat: c.work_lat != null ? Number(c.work_lat) : null, lng: c.work_lng != null ? Number(c.work_lng) : null };
    if (c.start_date === date) out.push({ ...base, id: `${c.id}-e`, kind: 'entrega' });
    if (c.end_date === date) out.push({ ...base, id: `${c.id}-r`, kind: 'retirada' });
  }
  return out;
}

export default function RoutesPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const date = params.get('data') || today();
  const { data: stops = [], isLoading } = useQuery({ queryKey: ['driver-route', user?.id, date], queryFn: () => fetchStops(date), enabled: !!user });
  const { data: configuration } = useStoreConfiguration();
  const depot = depotPoint(configuration?.companyProfile);
  const [position, setOrigin] = useState<Point | null>(null);
  const origin = useMemo(() => position ?? depot, [position, depot?.lat, depot?.lng]);
  const [order, setOrder] = useState<string[]>([]);

  const located = useMemo(() => stops.filter(s => s.lat != null && s.lng != null), [stops]);
  const missing = useMemo(() => stops.filter(s => s.lat == null || s.lng == null), [stops]);
  const optimize = () => setOrder(optimizeRoute(origin, located.map(s => ({ ...s, lat: s.lat!, lng: s.lng! }))).map(s => s.id));
  useEffect(optimize, [located, origin]); // eslint-disable-line react-hooks/exhaustive-deps

  const route = order.map(id => located.find(s => s.id === id)).filter(Boolean) as RouteStop[];
  const pts = route.map(s => ({ lat: s.lat!, lng: s.lng! }));
  const km = routeDistanceKm(origin, pts);
  const legs = pts.length ? mapsLegs(origin, pts) : [];

  const move = (i: number, dir: -1 | 1) => setOrder(o => { const n = [...o]; const j = i + dir; if (j < 0 || j >= n.length) return o; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const locate = () => {
    if (!navigator.geolocation) return toast.error('Seu aparelho não permite localização');
    navigator.geolocation.getCurrentPosition(p => { setOrigin({ lat: p.coords.latitude, lng: p.coords.longitude }); toast.success('Rota recalculada a partir da sua posição'); },
      () => toast.error('Não foi possível obter sua localização'));
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-4 py-3 flex items-center gap-3">
        <Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Voltar"><ArrowLeft className="w-5 h-5" /></Link></Button>
        <Truck className="w-5 h-5 text-primary" /><h1 className="font-black uppercase text-lg">Rota do motorista</h1>
      </header>
      <main className="max-w-3xl mx-auto p-4 space-y-4">
        <Card className="p-4 flex flex-wrap items-end gap-3">
          <div><label htmlFor="route-date" className="text-xs text-muted-foreground">Data</label>
            <Input id="route-date" type="date" value={date} onChange={e => setParams({ data: e.target.value })} /></div>
          <Button variant="outline" onClick={locate} className="gap-2"><Crosshair className="w-4 h-4" />{position ? 'Atualizar minha posição' : 'Sair da minha posição'}</Button>
          {depot && <Button variant="outline" onClick={() => setOrigin(null)} disabled={!position}>Sair do depósito</Button>}
          <Button variant="outline" onClick={optimize} className="gap-2" disabled={located.length < 2}><Route className="w-4 h-4" />Reotimizar rota</Button>
        </Card>

        {isLoading ? <p className="text-sm text-muted-foreground">Carregando paradas…</p> : stops.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">Nenhuma entrega ou retirada para esta data.</Card>
        ) : (
          <>
            <Card className="p-4 flex flex-wrap items-center gap-3">
              <div className="flex-1"><p className="font-bold">{route.length} parada(s) na rota</p><p className="text-xs text-muted-foreground">≈ {km.toFixed(1)} km em linha reta{position ? ' a partir da sua posição' : depot ? ' a partir do depósito' : ', começando pela 1ª parada'}</p></div>
              {legs.map((url, i) => (
                <Button key={url} asChild className="gap-2"><a href={url} target="_blank" rel="noreferrer"><Navigation className="w-4 h-4" />{legs.length > 1 ? `Abrir trecho ${i + 1} no Maps` : 'Abrir rota no Maps'}</a></Button>
              ))}
            </Card>
            <ol className="space-y-2">
              {route.map((s, i) => (
                <li key={s.id}><Card className="p-3 flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-primary text-primary-foreground font-black flex items-center justify-center shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2"><Badge variant={s.kind === 'entrega' ? 'default' : 'secondary'}>{s.kind === 'entrega' ? 'Entrega' : 'Retirada'}</Badge>
                      <Link to={`/contratos/${s.contractId}`} className="text-sm font-semibold truncate hover:underline">{s.number} · {s.client}</Link></div>
                    <p className="text-xs text-muted-foreground truncate">{s.workName ? `${s.workName} — ` : ''}{s.address}</p>
                  </div>
                  <div className="flex flex-col">
                    <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Subir parada" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Descer parada" disabled={i === route.length - 1} onClick={() => move(i, 1)}><ArrowDown className="w-4 h-4" /></Button>
                  </div>
                </Card></li>
              ))}
            </ol>
            {missing.length > 0 && (
              <Card className="p-3 space-y-2 border-destructive/40">
                <p className="text-sm font-semibold flex items-center gap-2"><MapPin className="w-4 h-4 text-destructive" />Sem localização no mapa ({missing.length}) — fora da rota</p>
                {missing.map(s => <Link key={s.id} to={`/contratos/${s.contractId}`} className="block text-xs hover:underline">{s.kind === 'entrega' ? 'Entrega' : 'Retirada'} · {s.number} · {s.client} — {s.address}</Link>)}
              </Card>
            )}
          </>
        )}
      </main>
    </div>
  );
}
