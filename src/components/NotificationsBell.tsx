import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Bell, AlertTriangle, CalendarClock, DollarSign, PackageX, Loader2, RefreshCw } from 'lucide-react';
import { formatCurrency, cn } from '@/lib/utils';
import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { normalizeOperationalMessages } from '@/lib/operationalMessages';
import { calendarDaysUntil, reminderCutoff } from '@/lib/contractFlow';
import { reminderRows } from '@/lib/reminderData';

const client = supabase as any;

type Severity = 'critical' | 'warning' | 'info';

interface Notif {
  id: string;
  severity: Severity;
  icon: 'invoice' | 'contract' | 'damage';
  title: string;
  detail: string;
  link: string;
  order: number; // lower = higher priority
}

const SEVERITY_STYLE: Record<Severity, string> = {
  critical: 'border-red-500/40 bg-red-500/10 text-red-400',
  warning: 'border-amber-500/40 bg-amber-500/10 text-amber-400',
  info: 'border-primary/40 bg-primary/10 text-primary',
};

export function NotificationsBell() {
  const { user } = useAuth();
  const { data: settings, isError: settingsError } = useStoreConfiguration();
  const reminders = normalizeOperationalMessages(settings?.operationalMessages);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);

  const load = useCallback(async () => {
    if (!user || !settings) return;
    setLoading(true);
    setLoadError(false);
    try {
      try { await client.rpc('mark_overdue_invoices'); } catch { /* ignore */ }

      const contractCutoff = reminderCutoff(reminders.contractLeadDays);
      const invoiceCutoff = reminderCutoff(reminders.invoiceLeadDays);
      const [invoices, contracts, damages] = await Promise.all([
        reminderRows<any>((offset, end) => client.from('invoices')
          .select('id, invoice_number, amount, due_date, status, client_snapshot')
          .in('status', ['pendente', 'vencido']).lte('due_date', invoiceCutoff)
          .order('due_date').order('id').range(offset, end)),
        reminderRows<any>((offset, end) => client.from('contracts')
          .select('id, number, end_date, status, client_snapshot').eq('status', 'ativo')
          .is('deleted_at', null).not('end_date', 'is', null).lte('end_date', contractCutoff)
          .order('end_date').order('id').range(offset, end)),
        reminderRows<any>((offset, end) => client.from('damage_charges')
          .select('id, amount, description').is('invoice_id', null)
          .order('created_at', { ascending: false }).order('id').range(offset, end)),
      ]);

      const list: Notif[] = [];

      for (const inv of invoices) {
        const clientName = inv.client_snapshot?.name || 'Cliente';
        const days = calendarDaysUntil(inv.due_date);
        if (days !== null && days < 0) {
          list.push({
            id: `inv-${inv.id}`,
            severity: 'critical',
            icon: 'invoice',
            title: `Fatura ${inv.invoice_number} vencida`,
            detail: `${clientName} · ${formatCurrency(Number(inv.amount))}${inv.due_date ? ` · venceu em ${inv.due_date.slice(5).split('-').reverse().join('/')}` : ''}`,
            link: '/financeiro',
            order: 0,
          });
        } else if (days !== null && days <= reminders.invoiceLeadDays) {
          list.push({
            id: `inv-${inv.id}`,
            severity: days <= 2 ? 'warning' : 'info',
            icon: 'invoice',
            title: `Fatura ${inv.invoice_number} vence ${days === 0 ? 'hoje' : `em ${days}d`}`,
            detail: `${clientName} · ${formatCurrency(Number(inv.amount))}`,
            link: '/financeiro',
            order: 10 + days,
          });
        }
      }

      for (const c of contracts) {
        const clientName = c.client_snapshot?.name || 'Cliente';
        const days = calendarDaysUntil(c.end_date);
        if (days === null || days > reminders.contractLeadDays) continue;
        list.push({
          id: `ctr-${c.id}`,
          severity: days < 0 ? 'critical' : days <= 2 ? 'warning' : 'info',
          icon: 'contract',
          title: days < 0
            ? `Contrato ${c.number ?? ''} atrasado ${Math.abs(days)}d`
            : `Contrato ${c.number ?? ''} encerra ${days === 0 ? 'hoje' : `em ${days}d`}`,
          detail: `${clientName} · fim ${c.end_date.split('-').reverse().join('/')}`,
          link: `/contratos/${c.id}`,
          order: days < 0 ? 5 : 20 + days,
        });
      }

      if (damages.length > 0) {
        const total = damages.reduce((s: number, d: any) => s + Number(d.amount || 0), 0);
        list.push({
          id: 'dmg-summary',
          severity: 'warning',
          icon: 'damage',
          title: `${damages.length} cobrança${damages.length > 1 ? 's' : ''} de avaria sem fatura`,
          detail: `Total ${formatCurrency(total)} — gerar fatura no financeiro`,
          link: '/financeiro',
          order: 30,
        });
      }

      list.sort((a, b) => a.order - b.order);
      setNotifs(list);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [user, settings, reminders.contractLeadDays, reminders.invoiceLeadDays]);

  useEffect(() => { load(); }, [load]);

  // Auto-refresh every 5 min while mounted
  useEffect(() => {
    if (!user) return;
    const t = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [user, load]);

  const criticalCount = useMemo(() => notifs.filter(n => n.severity === 'critical').length, [notifs]);
  const total = notifs.length;

  const iconFor = (i: Notif['icon']) => {
    if (i === 'invoice') return <DollarSign className="w-4 h-4" />;
    if (i === 'contract') return <CalendarClock className="w-4 h-4" />;
    return <PackageX className="w-4 h-4" />;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          title="Notificações"
          aria-label="Notificações"
        >
          <Bell className={cn('w-4 h-4', total > 0 && 'text-primary')} />
          {total > 0 && (
            <span
              className={cn(
                'absolute -top-0.5 -right-0.5 text-[9px] font-black rounded-full min-w-[16px] h-[16px] px-1 flex items-center justify-center border-2 border-background shadow-lg',
                criticalCount > 0 ? 'bg-red-500 text-white' : 'bg-primary text-primary-foreground',
              )}
            >
              {total > 9 ? '9+' : total}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[360px] p-0 max-h-[70vh] overflow-hidden flex flex-col">
        <div className="p-3 border-b border-white/5 flex items-center justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-widest">Notificações</p>
            <p className="text-[10px] text-muted-foreground">
              {loadError || settingsError ? 'Avisos indisponíveis' : total === 0 ? 'Tudo em dia' : `${total} ${total === 1 ? 'alerta' : 'alertas'}`}
              {criticalCount > 0 && ` · ${criticalCount} crítico${criticalCount > 1 ? 's' : ''}`}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={load} disabled={loading} aria-label="Atualizar notificações" className="h-7 w-7">
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          </Button>
        </div>

        <div className="overflow-y-auto flex-1">
          {(loadError || settingsError) && <p role="alert" className="p-3 text-xs text-destructive">Não foi possível atualizar os avisos. Tente novamente.</p>}
          {loading && notifs.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
            </div>
          ) : notifs.length === 0 && !loadError && !settingsError ? (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center gap-2 text-muted-foreground">
              <Bell className="w-8 h-8 opacity-30" />
              <p className="text-xs">Nenhum alerta no momento.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/5">
              {notifs.map(n => (
                <li key={n.id}>
                  <Link
                    to={n.link}
                    onClick={() => setOpen(false)}
                    className="flex gap-3 px-3 py-3 hover:bg-muted/30 transition-colors"
                  >
                    <div className={cn('w-8 h-8 rounded-md border flex items-center justify-center flex-shrink-0', SEVERITY_STYLE[n.severity])}>
                      {n.severity === 'critical' ? <AlertTriangle className="w-4 h-4" /> : iconFor(n.icon)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-tight truncate">{n.title}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{n.detail}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
