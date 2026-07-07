import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Bell, AlertTriangle, CalendarClock, DollarSign, PackageX, Loader2, RefreshCw } from 'lucide-react';
import { formatCurrency, cn } from '@/lib/utils';
import { format, differenceInCalendarDays } from 'date-fns';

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
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      try { await client.rpc('mark_overdue_invoices'); } catch { /* ignore */ }

      const today = new Date();
      const in7 = new Date(); in7.setDate(in7.getDate() + 7);
      const todayIso = today.toISOString().slice(0, 10);
      const in7Iso = in7.toISOString().slice(0, 10);

      const [invRes, ctrRes, dmgRes] = await Promise.all([
        client.from('invoices')
          .select('id, invoice_number, amount, due_date, status, client_snapshot')
          .in('status', ['pendente', 'vencido'])
          .order('due_date', { ascending: true }),
        client.from('contracts')
          .select('id, contract_number, end_date, status, client_snapshot')
          .eq('status', 'ativo')
          .is('deleted_at', null)
          .not('end_date', 'is', null)
          .lte('end_date', in7Iso)
          .order('end_date', { ascending: true }),
        client.from('damage_charges')
          .select('id, amount, description')
          .is('invoice_id', null)
          .order('created_at', { ascending: false }),
      ]);

      const list: Notif[] = [];

      for (const inv of (invRes.data ?? [])) {
        const clientName = inv.client_snapshot?.name || 'Cliente';
        if (inv.status === 'vencido') {
          list.push({
            id: `inv-${inv.id}`,
            severity: 'critical',
            icon: 'invoice',
            title: `Fatura ${inv.invoice_number} vencida`,
            detail: `${clientName} · ${formatCurrency(Number(inv.amount))}${inv.due_date ? ` · venceu em ${format(new Date(inv.due_date), 'dd/MM')}` : ''}`,
            link: '/financeiro',
            order: 0,
          });
        } else if (inv.due_date && inv.due_date <= in7Iso && inv.due_date >= todayIso) {
          const days = differenceInCalendarDays(new Date(inv.due_date), today);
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

      for (const c of (ctrRes.data ?? [])) {
        const clientName = c.client_snapshot?.name || 'Cliente';
        const days = differenceInCalendarDays(new Date(c.end_date), today);
        list.push({
          id: `ctr-${c.id}`,
          severity: days < 0 ? 'critical' : days <= 2 ? 'warning' : 'info',
          icon: 'contract',
          title: days < 0
            ? `Contrato ${c.contract_number ?? ''} atrasado ${Math.abs(days)}d`
            : `Contrato ${c.contract_number ?? ''} encerra ${days === 0 ? 'hoje' : `em ${days}d`}`,
          detail: `${clientName} · fim ${format(new Date(c.end_date), 'dd/MM/yyyy')}`,
          link: '/orcamentos',
          order: days < 0 ? 5 : 20 + days,
        });
      }

      const damages = dmgRes.data ?? [];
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
    } finally {
      setLoading(false);
    }
  }, [user]);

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
              {total === 0 ? 'Tudo em dia' : `${total} ${total === 1 ? 'alerta' : 'alertas'}`}
              {criticalCount > 0 && ` · ${criticalCount} crítico${criticalCount > 1 ? 's' : ''}`}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={load} disabled={loading} className="h-7 w-7">
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          </Button>
        </div>

        <div className="overflow-y-auto flex-1">
          {loading && notifs.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
            </div>
          ) : notifs.length === 0 ? (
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
