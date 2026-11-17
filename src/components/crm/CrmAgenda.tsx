import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarClock, Check, Pencil, List, CalendarDays } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CrmLead, LEAD_STATUS_LABEL, STORE_UNIT_LABEL } from '@/hooks/useCrmLeads';
import { agendaLeads, AgendaPeriod, isOpenLead, isOverdue } from '@/lib/crmFlow';
import { cn } from '@/lib/utils';

interface Props {
  leads: CrmLead[];
  onOpen: (id: string) => void;
  onReschedule: (id: string, date: string) => Promise<boolean>;
}
const PERIODS: { value: AgendaPeriod; label: string }[] = [
  { value: 'overdue', label: 'Atrasados' }, { value: 'today', label: 'Hoje' },
  { value: '7', label: '7 dias' }, { value: '15', label: '15 dias' }, { value: '30', label: '30 dias' },
];
export function CrmAgenda({ leads, onOpen, onReschedule }: Props) {
  const [period, setPeriod] = useState<AgendaPeriod>('today');
  const [calendar, setCalendar] = useState(false);
  const [day, setDay] = useState<Date | undefined>(new Date());
  const [editing, setEditing] = useState<CrmLead | null>(null);
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);
  const scheduled = useMemo(() => leads.filter(l => isOpenLead(l.status) && l.nextContactAt), [leads]);
  const visible = calendar ? scheduled.filter(l => l.nextContactAt === (day ? format(day, 'yyyy-MM-dd') : '')) : agendaLeads(leads, period);
  const save = async () => {
    if (!editing || !date || saving) return;
    setSaving(true);
    try { if (await onReschedule(editing.id, date)) setEditing(null); } finally { setSaving(false); }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {!calendar && PERIODS.map(p => <Button key={p.value} size="sm" variant={period === p.value ? 'default' : 'outline'} onClick={() => setPeriod(p.value)}>{p.label} <span className="text-xs">{agendaLeads(leads, p.value).length}</span></Button>)}
        <div className="flex gap-1 ml-auto">
          <Button size="icon" variant={!calendar ? 'secondary' : 'ghost'} aria-label="Agenda em lista" title="Lista" onClick={() => setCalendar(false)}><List /></Button>
          <Button size="icon" variant={calendar ? 'secondary' : 'ghost'} aria-label="Agenda em calendário" title="Calendário" onClick={() => setCalendar(true)}><CalendarDays /></Button>
        </div>
      </div>
      <div className={cn(calendar && 'grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]')}>
        {calendar && <div className="min-w-0"><Calendar mode="single" selected={day} onSelect={setDay} locale={ptBR} modifiers={{ scheduled: scheduled.map(l => new Date(`${l.nextContactAt}T12:00:00`)) }} modifiersClassNames={{ scheduled: 'underline decoration-primary decoration-2 underline-offset-4' }} /></div>}
        <div className="space-y-2 min-w-0">
          {calendar && <h2 className="text-sm font-bold">{day ? format(day, "dd 'de' MMMM", { locale: ptBR }) : 'Contatos'}</h2>}
          {!visible.length && <div className="text-center text-muted-foreground py-12"><CalendarClock className="mx-auto mb-2" /><p>Nenhum contato programado neste período.</p></div>}
          {visible.map(l => <article key={l.id} className="rounded-lg border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 min-w-0">
              <Button variant="link" className="p-0 h-auto text-foreground font-bold whitespace-normal break-words text-left" onClick={() => onOpen(l.id)}>{l.companyName}</Button>
              <p className="text-xs text-muted-foreground mt-1">{STORE_UNIT_LABEL[l.unit]} · {LEAD_STATUS_LABEL[l.status]}</p>
              <p className={cn('text-xs mt-1', isOverdue(l) ? 'text-destructive font-bold' : 'text-muted-foreground')}>{new Date(`${l.nextContactAt}T12:00:00`).toLocaleDateString('pt-BR')}{isOverdue(l) ? ' · Contato atrasado' : ''}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => { setEditing(l); setDate(l.nextContactAt ?? ''); }}><Pencil />Reagendar</Button>
              <Button size="sm" onClick={() => onOpen(l.id)}><Check />Registrar contato</Button>
            </div>
          </article>)}
        </div>
      </div>
      <Dialog open={Boolean(editing)} onOpenChange={open => { if (!open && !saving) setEditing(null); }}>
        <DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Reagendar contato</DialogTitle></DialogHeader>
          <p className="text-sm font-bold break-words">{editing?.companyName}</p>
          <Label htmlFor="crm-reschedule">Nova data</Label><Input id="crm-reschedule" type="date" value={date} onChange={e => setDate(e.target.value)} />
          <Button onClick={save} disabled={!date || saving}>{saving ? 'Salvando...' : 'Salvar data'}</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}