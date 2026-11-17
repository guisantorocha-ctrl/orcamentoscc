import { useState } from 'react';
import { DndContext, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors, useDraggable, useDroppable, type DragEndEvent } from '@dnd-kit/core';
import { GripVertical, CalendarClock, Building2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { CrmLead, LeadStatus, LEAD_STATUS_LABEL, STORE_UNIT_LABEL, LEAD_SEGMENT_LABEL } from '@/hooks/useCrmLeads';
import { OFFICIAL_STAGES, isOverdue, pipelineStatus } from '@/lib/crmFlow';
import { cn } from '@/lib/utils';

interface Props {
  leads: CrmLead[];
  onOpen: (id: string) => void;
  onMove: (id: string, status: LeadStatus) => Promise<boolean>;
}

function LeadCard({ lead, onOpen, onMove, busy }: { lead: CrmLead; onOpen: Props['onOpen']; onMove: Props['onMove']; busy: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id, disabled: busy });
  const overdue = isOverdue(lead);
  return (
    <article ref={setNodeRef} className={cn('rounded-lg border bg-card p-3 space-y-3', overdue ? 'border-destructive/50' : 'border-border', isDragging && 'opacity-40')}>
      <div className="flex items-start gap-1">
        <Button variant="link" className="h-auto p-0 text-foreground whitespace-normal text-left justify-start flex-1 min-w-0 font-bold break-words" onClick={() => onOpen(lead.id)}>{lead.companyName}</Button>
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 touch-none cursor-grab" aria-label={`Mover ${lead.companyName}`} disabled={busy} {...attributes} {...listeners}><GripVertical /></Button>
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">
        <p>{STORE_UNIT_LABEL[lead.unit]}</p>
        <p className="flex gap-1 items-center"><Building2 className="w-3 h-3" />{LEAD_SEGMENT_LABEL[lead.segment]}</p>
        {lead.city && <p className="flex gap-1 items-center"><MapPin className="w-3 h-3" />{lead.city}</p>}
        {lead.lastContactAt && <p>Último contato: {new Date(lead.lastContactAt).toLocaleDateString('pt-BR')}</p>}
        {lead.nextContactAt && <p className={cn('flex gap-1 items-center', overdue && 'text-destructive font-bold')}><CalendarClock className="w-3 h-3" />{overdue ? 'Atrasado: ' : 'Retorno: '}{new Date(`${lead.nextContactAt}T12:00:00`).toLocaleDateString('pt-BR')}</p>}
      </div>
      <Select value={pipelineStatus(lead.status)} onValueChange={s => void onMove(lead.id, s as LeadStatus)} disabled={busy}>
        <SelectTrigger className="h-8 text-xs" aria-label={`Etapa de ${lead.companyName}`}><SelectValue /></SelectTrigger>
        <SelectContent>{OFFICIAL_STAGES.map(s => <SelectItem key={s} value={s}>{LEAD_STATUS_LABEL[s]}</SelectItem>)}</SelectContent>
      </Select>
    </article>
  );
}

function Column({ status, leads, onOpen, onMove, busy }: Props & { status: LeadStatus; busy: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} aria-label={LEAD_STATUS_LABEL[status]} className={cn('w-[270px] shrink-0 border-t-2 pt-3 min-h-[350px]', isOver ? 'border-primary bg-primary/5' : 'border-border')}>
      <div className="flex items-start justify-between gap-2 mb-3 px-1 min-h-10"><h2 className="text-sm font-bold">{LEAD_STATUS_LABEL[status]}</h2><span className="text-xs text-muted-foreground">{leads.length}</span></div>
      <div className="space-y-2">{leads.map(lead => <LeadCard key={lead.id} lead={lead} onOpen={onOpen} onMove={onMove} busy={busy} />)}</div>
      {!leads.length && <p className="text-xs text-muted-foreground text-center py-8">Sem oportunidades</p>}
    </section>
  );
}

export function CrmPipeline({ leads, onOpen, onMove }: Props) {
  const [busy, setBusy] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }), useSensor(KeyboardSensor));
  const move = async (id: string, status: LeadStatus) => {
    if (busy || pipelineStatus(leads.find(l => l.id === id)?.status ?? 'novo') === status) return false;
    setBusy(true);
    try { return await onMove(id, status); } finally { setBusy(false); }
  };
  const end = ({ active, over }: DragEndEvent) => {
    if (over && OFFICIAL_STAGES.includes(over.id as LeadStatus)) void move(String(active.id), over.id as LeadStatus);
  };
  return (
    <DndContext sensors={sensors} onDragEnd={end}>
      <div className="flex gap-4 overflow-x-auto pb-5" aria-label="Pipeline comercial">
        {OFFICIAL_STAGES.map(status => <Column key={status} status={status} leads={leads.filter(l => pipelineStatus(l.status) === status)} onOpen={onOpen} onMove={move} busy={busy} />)}
      </div>
    </DndContext>
  );
}