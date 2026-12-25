import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, Download, RefreshCw, MessageCircle, Target, Users, Package, TrendingUp, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { NotificationsBell } from '@/components/NotificationsBell';
import { useCommercialReports, fetchRecoveryExport } from '@/hooks/useCommercialReports';
import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { useUserRole } from '@/hooks/useUserRole';
import { useToast } from '@/hooks/use-toast';
import { LEAD_STATUS_LABEL, type LeadStatus } from '@/hooks/useCrmLeads';
import { average, comparison, downloadReport, percentage, rankingRows, recoveryRows, recoveryWhatsApp } from '@/lib/commercialReports';
import { formatCurrency } from '@/lib/utils';

function Metric({ title, value, detail, icon: Icon }: { title: string; value: string; detail: string; icon: typeof Users }) {
  return <Card className="p-5"><div className="flex items-center justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</p><Icon className="h-4 w-4 text-primary" /></div><p className="mt-3 text-2xl font-black tracking-tight">{value}</p><p className="mt-2 text-xs text-muted-foreground">{detail}</p></Card>;
}
const dateLabel = (date: string) => date.split('-').reverse().join('/');

export default function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const { canAccess } = useUserRole();
  const { toast } = useToast();
  const settings = useStoreConfiguration();
  const [exporting, setExporting] = useState(false);
  const days = [30, 60, 90, 180].includes(Number(params.get('period'))) ? Number(params.get('period')) : 30;
  const inactive = [30, 60, 90].includes(Number(params.get('inactive'))) ? Number(params.get('inactive')) : 60;
  const page = Math.max(0, Math.floor(Number(params.get('page')) || 0));
  const search = (params.get('search') ?? '').slice(0, 200);
  const recoveryTab = params.get('tab') === 'recovery' && canAccess('crm');
  const { report, recovery } = useCommercialReports(days, inactive, search, page);
  const data = report.data;
  const change = (key: string, value: string, resetPage = false) => setParams(previous => {
    const next = new URLSearchParams(previous); next.set(key, value); if (resetPage) next.delete('page'); return next;
  });
  const exportClients = async () => {
    setExporting(true);
    try { const rows = await fetchRecoveryExport(inactive, search); downloadReport('clientes-para-recuperacao.csv', recoveryRows(rows)); }
    catch { toast({ title: 'Não foi possível exportar a lista completa. Tente novamente.', variant: 'destructive' }); }
    finally { setExporting(false); }
  };
  const maxUnits = Math.max(1, ...(data?.ranking ?? []).map(r => r.units));
  return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-8">
        <Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Voltar ao início"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <BarChart3 className="h-5 w-5 shrink-0 text-primary" /><h1 className="min-w-0 flex-1 truncate text-sm font-black uppercase tracking-tight sm:text-base">Relatórios e recuperação</h1>
        <NotificationsBell /><Button size="icon" variant="outline" aria-label="Atualizar relatórios" disabled={report.isFetching || recovery.isFetching} onClick={() => { report.refetch(); if (canAccess('crm')) recovery.refetch(); }}><RefreshCw className="h-4 w-4" /></Button>
      </div>
    </header>
    <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Inteligência comercial</p><h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Entenda os resultados. Retome contatos.</h2><p className="mt-2 text-sm text-muted-foreground">Dados da sua loja. Nenhuma mensagem é enviada automaticamente.</p></div>
        <div className="w-40 space-y-2"><Label htmlFor="report-period">Período dos indicadores</Label><Select value={String(days)} onValueChange={v => change('period', v)}><SelectTrigger id="report-period"><SelectValue /></SelectTrigger><SelectContent>{[30, 60, 90, 180].map(d => <SelectItem key={d} value={String(d)}>Últimos {d} dias</SelectItem>)}</SelectContent></Select></div>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Visões do relatório"><Button variant={!recoveryTab ? 'default' : 'outline'} onClick={() => change('tab', 'overview')}>Indicadores comerciais</Button>{canAccess('crm') && <Button variant={recoveryTab ? 'default' : 'outline'} onClick={() => change('tab', 'recovery')}><Users className="mr-2 h-4 w-4" />Recuperar clientes</Button>}</div>
      {!recoveryTab ? <>
        {report.isPending && <Card className="p-8 text-center text-muted-foreground" role="status">Carregando indicadores…</Card>}
        {report.isError && <Card className="p-8 text-center"><p role="alert">Não foi possível carregar os indicadores.</p><Button className="mt-3" onClick={() => report.refetch()}>Tentar novamente</Button></Card>}
        {data && <>
          <p className="text-xs text-muted-foreground">{dateLabel(data.start)} a {dateLabel(data.end)} · Calendário de Brasília · Comparação com os {days} dias anteriores</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.finance && <Metric title="Recebido" value={formatCurrency(data.finance.received)} detail={comparison(data.finance.received, data.finance.previous_received)} icon={DollarSign} />}
            {data.sales && <><Metric title="Valor contratado" value={formatCurrency(data.sales.contracted)} detail={comparison(data.sales.contracted, data.sales.previous_contracted)} icon={TrendingUp} /><Metric title="Ticket médio por contrato" value={formatCurrency(average(data.sales.contracted, data.sales.contracts))} detail={`${data.sales.contracts} contratos emitidos no período`} icon={Package} /><Metric title="Conversão de orçamentos" value={`${percentage(data.sales.converted, data.sales.quotes).toFixed(1).replace('.', ',')}%`} detail={`${data.sales.converted} convertidos de ${data.sales.quotes} orçamentos não rascunhos`} icon={Target} /></>}
            {data.finance && !data.sales && <Metric title="Faturas recebidas" value={String(data.finance.paid_count)} detail="Pagas no período selecionado" icon={Package} />}
          </div>
          <Card className="p-4 text-xs leading-relaxed text-muted-foreground">Recebido considera a data do pagamento. Valor contratado e ticket consideram a emissão de contratos não cancelados, inclusive renovações. Conversão acompanha os orçamentos criados no período que geraram contrato válido, mesmo depois do período. O funil mostra a situação atual, não apenas o período.</Card>
          {data.finance && <Card className="p-5"><h3 className="font-bold">Recebimentos por dia</h3><p className="mt-1 text-xs text-muted-foreground">Somente faturas pagas, pela data efetiva do recebimento.</p><div className="mt-6 h-64" role="img" aria-label="Gráfico de recebimentos por dia"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.series}><CartesianGrid stroke="hsl(var(--border))" vertical={false} /><XAxis dataKey="day" tickFormatter={d => dateLabel(d).slice(0, 5)} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} minTickGap={24} /><YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} /><Tooltip labelFormatter={d => dateLabel(String(d))} formatter={(v: number) => [formatCurrency(v), 'Recebido']} contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: 8 }} /><Bar dataKey="total" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>}
          {data.sales && <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
            <Card className="min-w-0 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">Equipamentos mais alugados</h3><p className="mt-1 text-xs text-muted-foreground">Unidades e valor dos itens contratados; não representa recebimento. Exclui vendas.</p></div><Button variant="outline" size="sm" disabled={!data.ranking?.length} onClick={() => downloadReport(`ranking-${days}-dias.csv`, rankingRows(data))}><Download className="mr-2 h-4 w-4" />Exportar ranking</Button></div>
              {!data.ranking?.length ? <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma locação emitida neste período.</p> : <div className="mt-4 max-h-[640px] overflow-auto"><table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-3 pr-4">Equipamento</th><th className="px-2 text-right">Contratos</th><th className="px-2 text-right">Unidades</th><th className="pl-3 text-right">Valor contratado</th></tr></thead><tbody>{data.ranking.map((r, i) => <tr key={`${r.key}:${r.name}`} className="border-t border-border"><td className="min-w-40 py-4 pr-4"><span className="mr-2 text-xs text-primary">{String(i + 1).padStart(2, '0')}</span><span className="font-semibold">{r.name}</span><div className="mt-2 h-1 rounded-full bg-secondary"><div className="h-1 rounded-full bg-primary" style={{ width: `${r.units / maxUnits * 100}%` }} /></div></td><td className="px-2 text-right">{r.contracts}</td><td className="px-2 text-right">{r.units}</td><td className="whitespace-nowrap pl-3 text-right">{formatCurrency(r.contracted)}</td></tr>)}</tbody></table></div>}
            </Card>
            <Card className="p-5"><div className="flex items-center justify-between"><h3 className="font-bold">Funil comercial atual</h3><Button asChild variant="ghost" size="sm"><Link to="/crm">Abrir CRM</Link></Button></div><p className="mt-1 text-xs text-muted-foreground">{data.funnel?.reduce((n, f) => n + f.overdue, 0) ?? 0} contatos atrasados · Datas de Brasília</p>{!data.funnel?.length ? <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma oportunidade cadastrada.</p> : <div className="mt-4 space-y-3">{data.funnel.map(f => <div key={f.stage} className="flex items-center justify-between gap-3 border-b border-border pb-3 text-sm"><span>{LEAD_STATUS_LABEL[f.stage as LeadStatus] ?? f.stage}</span><span className="font-bold">{f.count}{f.overdue > 0 && <span className="ml-2 text-xs text-destructive">{f.overdue} atrasados</span>}</span></div>)}</div>}</Card>
          </div>}
        </>}
      </> : <>
        <Card className="p-5"><div className="flex flex-wrap items-end gap-4"><div className="w-52 space-y-2"><Label htmlFor="inactive-period">Tempo sem locação ativa</Label><Select value={String(inactive)} onValueChange={v => change('inactive', v, true)}><SelectTrigger id="inactive-period"><SelectValue /></SelectTrigger><SelectContent>{[30, 60, 90].map(d => <SelectItem key={d} value={String(d)}>{d} dias ou mais</SelectItem>)}</SelectContent></Select></div><div className="min-w-48 flex-1 space-y-2"><Label htmlFor="recovery-search">Buscar cliente</Label><Input id="recovery-search" placeholder="Nome, empresa ou telefone" maxLength={200} value={search} onChange={e => change('search', e.target.value, true)} /></div><Button variant="outline" disabled={exporting || recovery.isPending || recovery.isError || !recovery.data?.total} onClick={exportClients}><Download className="mr-2 h-4 w-4" />{exporting ? 'Exportando…' : 'Exportar clientes'}</Button></div><p className="mt-4 text-xs leading-relaxed text-muted-foreground">Clientes com histórico de contratos válidos e nenhum contrato ativo. Conta a partir da última data final contratada (ou inicial/emissão quando ausente); não é a data real da devolução. Clientes nunca locados não entram nesta lista.</p></Card>
        {recovery.isPending && <p role="status">Carregando clientes…</p>}
        {recovery.isError && <Card className="p-8 text-center"><p role="alert">Não foi possível carregar os clientes.</p><Button className="mt-3" onClick={() => recovery.refetch()}>Tentar novamente</Button></Card>}
        {recovery.data && <><div className="flex items-center justify-between gap-3"><h3 className="font-bold">{recovery.data.total} clientes para retomar contato</h3><span className="text-xs text-muted-foreground">Página {page + 1}</span></div>
          {!recovery.data.rows.length ? <Card className="p-10 text-center text-sm text-muted-foreground">Nenhum cliente encontrado com estes filtros.</Card> : <div className="grid gap-4 lg:grid-cols-2">{recovery.data.rows.map(c => {
            const wa = recoveryWhatsApp(c, settings.data?.storeName ?? '');
            return <Card key={c.id} className="p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h4 className="break-words font-bold">{c.name}</h4><p className="mt-1 text-xs text-muted-foreground">{c.company || 'Cliente cadastrado'}{c.phone && ` · ${c.phone}`}</p></div><span className="shrink-0 rounded-md bg-primary/10 px-2 py-1 text-xs font-bold text-primary">{c.inactive_days} dias</span></div><dl className="mt-4 grid grid-cols-2 gap-3 text-xs"><div><dt className="text-muted-foreground">Último contrato</dt><dd className="mt-1 font-semibold"><Link className="underline underline-offset-4" to={`/contratos/${c.contract_id}`}>{c.contract_number}</Link> · {dateLabel(c.last_date)}</dd></div><div><dt className="text-muted-foreground">Total contratado histórico</dt><dd className="mt-1 font-semibold">{formatCurrency(c.total)}</dd></div><div className="col-span-2"><dt className="text-muted-foreground">Equipamento da última locação</dt><dd className="mt-1 font-semibold">{c.equipment ?? 'Sem equipamento de locação registrado'}</dd></div></dl><div className="mt-5 flex flex-wrap gap-2">{wa ? <Button asChild size="sm"><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />Abrir mensagem no WhatsApp</a></Button> : <Button size="sm" disabled>Telefone inválido ou não informado</Button>}<Button asChild variant="outline" size="sm"><Link to={c.lead_id ? `/crm?lead=${encodeURIComponent(c.lead_id)}` : `/crm?search=${encodeURIComponent(c.name)}`}><Target className="mr-2 h-4 w-4" />{c.lead_id ? 'Acompanhar no CRM' : 'Buscar no CRM'}</Link></Button></div></Card>;
          })}</div>}
          <div className="flex justify-end gap-2"><Button variant="outline" disabled={page === 0} onClick={() => change('page', String(page - 1))}>Anterior</Button><Button variant="outline" disabled={(page + 1) * 25 >= recovery.data.total} onClick={() => change('page', String(page + 1))}>Próxima</Button></div>
        </>}
      </>}
    </main>
  </div>;
}