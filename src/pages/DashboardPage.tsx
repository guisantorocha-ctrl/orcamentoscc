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
import { ContractsDueCard } from '@/components/ContractsDueCard';
import { DailyCenter } from '@/components/daily/DailyCenter';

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

  const { data } = useQuery({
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

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/">
              <Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button>
            </Link>
            <div className="min-w-0">
              <h1 className="text-lg font-black uppercase tracking-tight truncate">Dashboard</h1>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground truncate">Relatórios & Indicadores</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/contratos/novo">
              <Button size="sm" className="gap-1 font-bold"><FileText className="w-4 h-4" /><span className="hidden sm:inline">Emitir contrato</span></Button>
            </Link>
            <NotificationsBell />
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-secondary/70 border border-border">
              {([7, 30, 90] as Range[]).map(r => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`px-3 h-8 rounded-md text-xs font-bold uppercase tracking-wider transition-colors ${
                    range === r
                      ? 'bg-primary text-primary-foreground shadow-[var(--shadow-glow)]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {r}d
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-4">
        <DailyCenter />
        <ContractsDueCard />
        {/* KPI cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard
            icon={<DollarSign className="w-4 h-4" />}
            label="Faturamento"
            value={formatCurrency(stats.revenue)}
            hint={`Últimos ${range} dias`}
            accent="text-emerald-500"
            tint="bg-emerald-500"
          />
          <StatCard
            icon={<TrendingUp className="w-4 h-4" />}
            label="A receber"
            value={formatCurrency(stats.pending)}
            hint="Faturas pendentes"
            accent="text-amber-500"
            tint="bg-amber-500"
          />
          <StatCard
            icon={<AlertTriangle className="w-4 h-4" />}
            label="Inadimplência"
            value={formatCurrency(stats.overdue)}
            hint={`${stats.overdueCount} vencida(s)`}
            accent="text-red-500"
            tint="bg-red-500"
          />
          <StatCard
            icon={<FileText className="w-4 h-4" />}
            label="Contratos ativos"
            value={String(stats.activeContracts)}
            hint={`${stats.totalContracts} no total`}
            accent="text-primary"
            tint="bg-primary"
          />
        </div>

        {/* Mini stats strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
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

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <Card className="card-equipment p-4 lg:col-span-2">
            <SectionTitle title="Faturamento por dia" hint={`pago nos últimos ${range} dias`} />
            <div className="h-56">
              {revenueSeries.every(d => d.total === 0) ? (
                <EmptyState icon={<DollarSign className="w-5 h-5" />} text="Nenhum pagamento registrado no período." />
              ) : (
                <ResponsiveContainer>
                  <BarChart data={revenueSeries} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="barFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary-glow))" stopOpacity={1} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="2 6" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd"
                      tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))"
                    />
                    <YAxis
                      tickLine={false} axisLine={false} width={56}
                      tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))"
                    />
                    <Tooltip
                      cursor={{ fill: 'hsl(var(--primary) / 0.08)' }}
                      contentStyle={{
                        background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))',
                        borderRadius: 10, fontSize: 12,
                      }}
                      labelStyle={{ color: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                      formatter={(v: any) => [formatCurrency(Number(v)), 'Recebido']}
                    />
                    <Bar dataKey="total" fill="url(#barFill)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card className="card-equipment p-4">
            <SectionTitle title="Faturas por status" />
            <div className="h-56">
              {statusData.length === 0 ? (
                <EmptyState icon={<ClipboardList className="w-5 h-5" />} text="Nenhuma fatura no período." />
              ) : (
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={statusData} dataKey="value" nameKey="name"
                      outerRadius={78} innerRadius={48} paddingAngle={3} stroke="none"
                    >
                      {statusData.map((e) => (
                        <Cell key={e.name} fill={STATUS_COLORS[e.name] || '#888'} />
                      ))}
                    </Pie>
                    <Legend
                      iconType="circle" iconSize={8}
                      wrapperStyle={{ fontSize: 11, textTransform: 'capitalize' }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))',
                        borderRadius: 10, fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </div>

        {/* Top equipamentos */}
        <Card className="card-equipment p-4">
          <SectionTitle title="Equipamentos mais locados" hint="por quantidade em contratos" />
          {topEquipments.length === 0 ? (
            <div className="py-8">
              <EmptyState icon={<Package className="w-5 h-5" />} text="Nenhum contrato registrado ainda." />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
              {topEquipments.map((e, i) => {
                const max = topEquipments[0].qty || 1;
                const pct = (e.qty / max) * 100;
                return (
                  <div key={i} className="flex items-center gap-3 text-sm">
                    <span className="w-6 h-6 rounded-md bg-secondary flex items-center justify-center text-[11px] font-black text-muted-foreground flex-shrink-0">
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-2 mb-1.5">
                        <span className="truncate font-medium">{e.name}</span>
                        <span className="text-xs text-muted-foreground flex-shrink-0 tabular-nums">
                          {e.qty}× · {formatCurrency(e.revenue)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, background: 'var(--gradient-brand)' }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 mb-4">
      <h2 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
        <span className="w-1 h-4 rounded-full bg-primary inline-block" />
        {title}
      </h2>
      {hint && <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{hint}</span>}
    </div>
  );
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
      <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center opacity-70">{icon}</div>
      <span className="text-xs">{text}</span>
    </div>
  );
}

function StatCard({ icon, label, value, hint, accent, tint }: {
  icon: React.ReactNode; label: string; value: string; hint?: string; accent?: string; tint?: string;
}) {
  return (
    <Card className="card-equipment relative overflow-hidden p-4">
      <div className={`absolute inset-x-0 top-0 h-0.5 ${tint || 'bg-primary'} opacity-70`} />
      <div className="flex items-center gap-2">
        <div className={`w-8 h-8 rounded-lg bg-secondary flex items-center justify-center ${accent || 'text-primary'}`}>
          {icon}
        </div>
        <span className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">{label}</span>
      </div>
      <div className="mt-3 text-2xl font-black tracking-tight tabular-nums">{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wide">{hint}</div>}
    </Card>
  );
}

function MiniStat({ icon, label, value, accent }: {
  icon: React.ReactNode; label: string; value: string; accent?: string;
}) {
  return (
    <Card className="card-equipment p-3 flex items-center gap-3">
      <div className={`w-9 h-9 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0 ${accent || 'text-primary'}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{label}</div>
        <div className="text-base font-black truncate tabular-nums">{value}</div>
      </div>
    </Card>
  );
}

