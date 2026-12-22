import { normalizeOperationalMessages } from '@/lib/operationalMessages';
import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MessageCircle, CalendarClock } from 'lucide-react';
import { useContracts } from '@/hooks/useContracts';
import { daysToEnd, dueLabel, dueMessage, waLink } from '@/lib/contractFlow';
import { cn } from '@/lib/utils';

export function ContractsDueCard() {
  const { data: settings } = useStoreConfiguration();
  const { contracts } = useContracts();
  const leadDays = normalizeOperationalMessages(settings?.operationalMessages).contractLeadDays;
  const groups = useMemo(() => {
    const act = contracts.filter(c => c.status === 'ativo' && c.end_date)
      .map(c => ({ c, d: daysToEnd(c)! })).sort((a, b) => a.d - b.d);
    return [
      { key: 'v', label: 'Vencidos', list: act.filter(x => x.d < 0), tone: 'text-destructive' },
      { key: 'h', label: 'Vencem hoje', list: act.filter(x => x.d === 0), tone: 'text-primary' },
      { key: 's', label: leadDays === 1 ? 'Próximo dia' : `Próximos ${leadDays} dias`, list: act.filter(x => x.d > 0 && x.d <= leadDays), tone: '' },
    ];
  }, [contracts, leadDays]);

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-2">
        <CalendarClock className="w-4 h-4 text-primary" />
        <h2 className="font-black uppercase tracking-tight text-sm">Contratos a vencer</h2>
        <Link to="/contratos" className="ml-auto text-xs text-primary">Ver todos</Link>
      </div>
      <div className="grid md:grid-cols-3 gap-3">
        {groups.map(g => (
          <div key={g.key} className="rounded-lg border border-border p-3 space-y-2">
            <p className={cn('text-xs font-bold uppercase', g.tone)}>{g.label} ({g.list.length})</p>
            {g.list.length === 0 ? <p className="text-xs text-muted-foreground">Nenhum.</p> : g.list.slice(0, 6).map(({ c, d }) => (
              <div key={c.id} className="flex items-center gap-2 text-sm">
                <Link to={`/contratos/${c.id}`} className="min-w-0 flex-1">
                  <div className="font-semibold truncate">{c.client_snapshot?.name || 'Sem cliente'}</div>
                  <div className="text-[11px] text-muted-foreground">{c.number} · {dueLabel(d)}</div>
                </Link>
                <Button size="icon" variant="ghost" aria-label="Avisar no WhatsApp"
                  onClick={() => window.open(waLink(c.client_snapshot?.phone, dueMessage(c, settings)), '_blank')}>
                  <MessageCircle className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Card>
  );
}
