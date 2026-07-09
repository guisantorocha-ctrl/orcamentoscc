import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
// @ts-ignore
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import {
  ArrowLeft, DollarSign, FileText, Package, AlertTriangle,
  TrendingUp, Users, PackageCheck, ClipboardList, Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { subDays, format, startOfDay, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { NotificationsBell } from '@/components/NotificationsBell';

type Range = 7 | 30 | 90;

const client = supabase as any;

const STATUS_COLORS: Record<string, string> = {
  pago: '#10b981',
  pendente: '#f59e0b',
  vencido: '#ef4444',
  cancelado: '#6b7280',
};

async function fetchDashboardData() {
  try { await client.rpc('mark_overdue_invoices'); } catch {}
  const [inv, ctr, ci, eq, ret, cli] = await Promise.all([
    client.from('invoices').select('*').order('created_at', { ascending: false }),
    client.from('contracts').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    client.from('contract_items').select('*'),
    client.from('equipments').select('id, name, stock_quantity, item_type'),
    client.from('returns').select('*').order('created_at', { ascending: false }),
    client.from('clients').select('id', { count: 'exact', head: true }),
  ]);
  return {
    invoices: inv.data ?? [],
    contracts: ctr.data ?? [],
    contractItems: ci.data ?? [],
    equipments: eq.data ?? [],
    returns: ret.data ?? [],
    clientsCount: cli.count ?? 0,
  };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [range, setRange] = useState<Range>(30);

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-data', user?.id],
    queryFn: fetchDashboardData,
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const invoices = data?.invoices ?? [];
  const contracts = data?.contracts ?? [];
  const contractItems = data?.contractItems ?? [];
  const equipments = data?.equipments ?? [];
  const returns = data?.returns ?? [];
  const clientsCount = data?.clientsCount ?? 0;
  const loading = isLoading && !data;

  const since = useMemo(() => startOfDay(subDays(new Date(), range - 1)), [range]);

  const inRange = useMemo(
    () => invoices.filter(i => parseISO(i.created_at) >= since),
    [invoices, since],
  );

  const stats = useMemo(() => {
    const paid = inRange.filter(i => i.status === 'pago');
    const pending = inRange.filter(i => i.status === 'pendente');
    const overdue = inRange.filter(i => i.status === 'vencido');
    return {
      revenue: paid.reduce((s, i) => s + Number(i.amount || 0), 0),
      pending: pending.reduce((s, i) => s + Number(i.amount || 0), 0),
      overdue: overdue.reduce((s, i) => s + Number(i.amount || 0), 0),
      overdueCount: overdue.length,
      activeContracts: contracts.filter(c => c.status === 'ativo').length,
      totalContracts: contracts.length,
    };
  }, [inRange, contracts]);

  // Faturamento por dia
  const revenueSeries = useMemo(() => {
    const days: { date: string; label: string; total: number }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const d = startOfDay(subDays(new Date(), i));
      days.push({
        date: format(d, 'yyyy-MM-dd'),
        label: format(d, range > 30 ? 'dd/MM' : 'dd/MM', { locale: ptBR }),
        total: 0,
      });
    }
    const map = new Map(days.map(d => [d.date, d]));
    invoices.filter(i => i.status === 'pago' && i.paid_at).forEach(i => {
      const key = format(startOfDay(parseISO(i.paid_at)), 'yyyy-MM-dd');
      const bucket = map.get(key);
      if (bucket) bucket.total += Number(i.amount || 0);
    });
    return days;
  }, [invoices, range]);

  // Status distribution
  const statusData = useMemo(() => {
    const groups: Record<string, number> = { pago: 0, pendente: 0, vencido: 0, cancelado: 0 };
    inRange.forEach(i => { groups[i.status] = (groups[i.status] || 0) + 1; });
    return Object.entries(groups)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value }));
  }, [inRange]);

  // Top equipamentos por número de locações (contract_items)
  const topEquipments = useMemo(() => {
    const counts = new Map<string, { name: string; qty: number; revenue: number }>();
    contractItems.forEach(it => {
      const name = it.equipment_snapshot?.name || 'Item removido';
      const key = it.equipment_id || name;
      const prev = counts.get(key) || { name, qty: 0, revenue: 0 };
      prev.qty += Number(it.qty || 0);
      prev.revenue += Number(it.subtotal || 0);
      counts.set(key, prev);
    });
    return Array.from(counts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);
  }, [contractItems]);

  const damageTotal = useMemo(
    () => returns.reduce((s, r) => s + Number(r.damage_total || 0), 0),
    [returns],
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-primary">
        <Loader2 className="w-10 h-10 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/">
              <Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button>
            </Link>
            <div>
              <h1 className="text-lg font-black uppercase tracking-tight">Dashboard</h1>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Relatórios & Indicadores</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <div className="flex gap-1">
              {([7, 30, 90] as Range[]).map(r => (
                <Button
                  key={r}
                  size="sm"
                  variant={range === r ? 'default' : 'ghost'}
                  onClick={() => setRange(r)}
                >
                  {r}d
                </Button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* KPI cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard
            icon={<DollarSign className="w-4 h-4" />}
            label="Faturamento"
            value={formatCurrency(stats.revenue)}
            hint={`Últimos ${range} dias`}
            accent="text-emerald-500"
          />
          <StatCard
            icon={<TrendingUp className="w-4 h-4" />}
            label="A receber"
            value={formatCurrency(stats.pending)}
            hint="Faturas pendentes"
            accent="text-amber-500"
          />
          <StatCard
            icon={<AlertTriangle className="w-4 h-4" />}
            label="Inadimplência"
            value={formatCurrency(stats.overdue)}
            hint={`${stats.overdueCount} vencida(s)`}
            accent="text-red-500"
          />
          <StatCard
            icon={<FileText className="w-4 h-4" />}
            label="Contratos ativos"
            value={String(stats.activeContracts)}
            hint={`${stats.totalContracts} no total`}
            accent="text-primary"
          />
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-4 lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold uppercase tracking-wide">Faturamento por dia</h2>
              <span className="text-[10px] text-muted-foreground">pago em cada dia</span>
            </div>
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={revenueSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', fontSize: 12 }}
                    formatter={(v: any) => formatCurrency(Number(v))}
                  />
                  <Bar dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-bold uppercase tracking-wide mb-3">Faturas por status</h2>
            <div className="h-64">
              {statusData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                  Nenhuma fatura no período.
                </div>
              ) : (
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" outerRadius={80} innerRadius={40}>
                      {statusData.map((e) => (
                        <Cell key={e.name} fill={STATUS_COLORS[e.name] || '#888'} />
                      ))}
                    </Pie>
                    <Legend wrapperStyle={{ fontSize: 11, textTransform: 'capitalize' }} />
                    <Tooltip
                      contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </div>

        {/* Top + secondary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-4 lg:col-span-2">
            <h2 className="text-sm font-bold uppercase tracking-wide mb-3">Equipamentos mais locados</h2>
            {topEquipments.length === 0 ? (
              <div className="text-xs text-muted-foreground py-6 text-center">
                Nenhum contrato registrado ainda.
              </div>
            ) : (
              <div className="space-y-2">
                {topEquipments.map((e, i) => {
                  const max = topEquipments[0].qty || 1;
                  const pct = (e.qty / max) * 100;
                  return (
                    <div key={i} className="flex items-center gap-3 text-sm">
                      <span className="w-5 text-xs font-bold text-muted-foreground">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between gap-2 mb-1">
                          <span className="truncate font-medium">{e.name}</span>
                          <span className="text-xs text-muted-foreground flex-shrink-0">
                            {e.qty}× · {formatCurrency(e.revenue)}
                          </span>
                        </div>
                        <div className="h-1.5 bg-muted rounded overflow-hidden">
                          <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
            <MiniStat icon={<Users className="w-4 h-4" />} label="Clientes" value={String(clientsCount)} />
            <MiniStat icon={<Package className="w-4 h-4" />} label="Equipamentos" value={String(equipments.length)} />
            <MiniStat icon={<ClipboardList className="w-4 h-4" />} label="Faturas" value={String(invoices.length)} />
            <MiniStat
              icon={<PackageCheck className="w-4 h-4" />}
              label="Avarias"
              value={formatCurrency(damageTotal)}
              accent="text-red-500"
            />
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, hint, accent }: {
  icon: React.ReactNode; label: string; value: string; hint?: string; accent?: string;
}) {
  return (
    <Card className="p-4">
      <div className={`flex items-center gap-2 text-xs uppercase font-bold tracking-wider ${accent || 'text-muted-foreground'}`}>
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-2 text-2xl font-black tracking-tight">{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wide">{hint}</div>}
    </Card>
  );
}

function MiniStat({ icon, label, value, accent }: {
  icon: React.ReactNode; label: string; value: string; accent?: string;
}) {
  return (
    <Card className="p-3 flex items-center gap-3">
      <div className={`w-9 h-9 rounded-lg bg-muted flex items-center justify-center ${accent || 'text-primary'}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">{label}</div>
        <div className="text-base font-black truncate">{value}</div>
      </div>
    </Card>
  );
}
