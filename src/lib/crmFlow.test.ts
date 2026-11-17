import { describe, expect, it } from 'vitest';
import { agendaLeads, isOverdue, OFFICIAL_STAGES, pipelineStatus, validContact } from './crmFlow';
import type { CrmLead } from '@/hooks/useCrmLeads';

const lead = (id: string, date: string, status: CrmLead['status'] = 'novo'): CrmLead => ({
  id, nextContactAt: date, status, userId: 'user', unit: 'matinhos', companyName: id,
  segment: 'construtora', createdAt: '2026-11-01',
});
describe('CRM comercial', () => {
  it('mantém as dez etapas oficiais sem perder a etapa legada', () => {
    expect(OFFICIAL_STAGES).toEqual(['novo', 'primeiro_contato_pendente', 'primeiro_contato_realizado', 'qualificado', 'em_negociacao', 'orcamento_enviado', 'aguardando_retorno', 'convertido', 'perdido', 'inativo']);
    expect(pipelineStatus('em_prospeccao')).toBe('em_negociacao');
  });
  it('não conclui contato sem resultado e resumo', () => {
    expect(validContact('Conversa', '   ')).toBe(false);
    expect(validContact('', 'Solicitou orçamento')).toBe(false);
    expect(validContact('Conversa', 'Solicitou orçamento')).toBe(true);
  });
  it('separa hoje, atrasados e os próximos 7, 15 e 30 dias', () => {
    const now = new Date('2026-11-17T12:00:00');
    const leads = [lead('ontem', '2026-11-16'), lead('hoje', '2026-11-17'), lead('7', '2026-11-24'), lead('15', '2026-12-02'), lead('30', '2026-12-17'), lead('31', '2026-12-18')];
    expect(agendaLeads(leads, 'overdue', now).map(l => l.id)).toEqual(['ontem']);
    expect(agendaLeads(leads, 'today', now).map(l => l.id)).toEqual(['hoje']);
    expect(agendaLeads(leads, '7', now).map(l => l.id)).toEqual(['7']);
    expect(agendaLeads(leads, '15', now).map(l => l.id)).toEqual(['7', '15']);
    expect(agendaLeads(leads, '30', now).map(l => l.id)).toEqual(['7', '15', '30']);
  });
  it('exclui convertidos, perdidos e inativos dos contatos pendentes', () => {
    for (const status of ['convertido', 'perdido', 'inativo'] as const) {
      const l = lead(status, '2026-11-16', status);
      expect(isOverdue(l, '2026-11-17')).toBe(false);
      expect(agendaLeads([l], 'overdue', new Date('2026-11-17T12:00:00'))).toEqual([]);
    }
  });
});