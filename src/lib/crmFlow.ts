import { addDays, format } from 'date-fns';
import type { CrmLead, LeadStatus } from '@/hooks/useCrmLeads';

export const PIPELINE_STAGES: LeadStatus[] = [
  'novo', 'primeiro_contato_pendente', 'primeiro_contato_realizado', 'qualificado',
  'em_negociacao', 'em_prospeccao', 'orcamento_enviado', 'aguardando_retorno',
  'convertido', 'perdido', 'inativo',
];

// The previous "Em prospecção" stage remains readable and maps to negotiation.
export const OFFICIAL_STAGES: LeadStatus[] = PIPELINE_STAGES.filter(s => s !== 'em_prospeccao');
export function pipelineStatus(status: LeadStatus): LeadStatus {
  return status === 'em_prospeccao' ? 'em_negociacao' : status;
}
export function isOpenLead(status: LeadStatus) {
  return !['convertido', 'perdido', 'inativo'].includes(status);
}
export function isOverdue(lead: CrmLead, today = format(new Date(), 'yyyy-MM-dd')) {
  return isOpenLead(lead.status) && Boolean(lead.nextContactAt && lead.nextContactAt < today);
}
export type AgendaPeriod = 'overdue' | 'today' | '7' | '15' | '30';
export function agendaLeads(leads: CrmLead[], period: AgendaPeriod, now = new Date()) {
  const today = format(now, 'yyyy-MM-dd');
  const end = format(addDays(now, Number(period) || 0), 'yyyy-MM-dd');
  return leads.filter(l => {
    if (!isOpenLead(l.status) || !l.nextContactAt) return false;
    if (period === 'overdue') return l.nextContactAt < today;
    if (period === 'today') return l.nextContactAt === today;
    return l.nextContactAt > today && l.nextContactAt <= end;
  }).sort((a, b) => (a.nextContactAt ?? '').localeCompare(b.nextContactAt ?? ''));
}
export function validContact(summary: string, result: string) {
  return Boolean(summary.trim() && result.trim());
}