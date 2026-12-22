import { describe, expect, it } from 'vitest';
import { logisticsClientMessage, normalizeOperationalMessages, operationalMessage, validateOperationalMessages } from './operationalMessages';
import { calendarDaysUntil, dueLabel, dueMessage, reminderCutoff, returnReminderMessage } from './contractFlow';
import { invoiceCollectionMessage } from './storeDocuments';
import { reminderRows } from './reminderData';
import type { StoreSettings } from '@/types/equipment';
import type { PickupRequest } from './pickups';
import type { ContractRecord } from '@/hooks/useContracts';
import type { InvoiceRecord } from '@/hooks/useInvoices';
const settings: StoreSettings = { storeName: 'Loja teste', whatsappNumber: '', currency: 'R$', operationalMessages: { templates: { contractDue: '{cliente}: contrato {contrato}, {vencimento}, {loja}', returnReminder: '{contrato}: devolver em {vencimento}', invoiceCollection: '{fatura}: {valor}, {cliente}, {loja}', deliveryScheduled: '{cliente}: entrega {ordem} em {data}, {horario}', pickupScheduled: '{cliente}: retirada {ordem} em {data}', deliveryCompleted: 'Entrega {ordem} concluída em {data}: {itens}' } } };
const contract = { number: 'CT-1', end_date: '2026-12-30', client_snapshot: { name: 'Cliente' } } as ContractRecord;
const invoice = { invoice_number: 'FT-1', amount: 123.45, status: 'pendente', due_date: '2026-12-30', client_snapshot: { name: 'Cliente' }, boleto_line: '123 456', boleto_url: 'https://example.com/boleto' } as InvoiceRecord;
const order = { number: 'OR-1', contract_number: 'CT-1', kind: 'entrega', status: 'pendente', scheduled_date: '2026-12-30', time_window: 'Manhã', client_name: 'Cliente', pickup_request_items: [{ qty_planned: 2, qty_done: 1, equipment_name: 'Betoneira' }] } as PickupRequest;
describe('modelos operacionais', () => {
  it('mantém sete dias por padrão e aceita zero sem substituir pelo padrão', () => {
    expect(normalizeOperationalMessages().contractLeadDays).toBe(7);
    expect(normalizeOperationalMessages({ contractLeadDays: 0, invoiceLeadDays: 0 }).invoiceLeadDays).toBe(0);
  });
  it.each([-1, 31, 1.5, NaN])('recusa antecedência inválida %s', n => expect(validateOperationalMessages({ contractLeadDays: n })).toContain('0 a 30'));
  it('recusa variável que não pertence ao modelo e modelo vazio', () => {
    expect(validateOperationalMessages({ templates: { contractDue: '{fatura}' } })).toContain('variável inválida');
    expect(validateOperationalMessages({ templates: { contractDue: ' ' } })).toContain('3 a 3.000');
    expect(validateOperationalMessages({ templates: { contractDue: '{cliente' } })).toContain('variável inválida');
    expect(validateOperationalMessages(normalizeOperationalMessages())).toBeNull();
  });
  it('resolve contrato e lembrete com o modelo da loja, sem substituir o nome do cliente duas vezes', () => {
    expect(dueMessage(contract, settings)).toBe('Cliente: contrato CT-1, 30/12/2026, Loja teste');
    expect(returnReminderMessage('Cliente', 'CT-1', '2026-12-30', settings)).toBe('CT-1: devolver em 30/12/2026');
    expect(operationalMessage('contractDue', settings, { cliente: '{loja}', contrato: 'CT-1', vencimento: 'hoje' })).toBe('{loja}: contrato CT-1, hoje, Loja teste');
  });
  it('cobrança personalizada mantém o valor salvo e o boleto, sem cálculos de taxas', () => {
    const text = invoiceCollectionMessage(invoice, settings).replace(/\u00a0/g, ' ');
    expect(text).toContain('FT-1: R$ 123,45, Cliente, Loja teste');
    expect(text).toContain('Linha digitável: 123 456');
    expect(text).toContain('https://example.com/boleto');
  });
  it.each(['pago', 'cancelado'] as const)('nunca cobra fatura %s com um modelo personalizado', status => {
    expect(invoiceCollectionMessage({ ...invoice, status }, settings)).toBe('');
  });
  it('usa o modelo correto de agendamento e só confirma equipamentos entregues', () => {
    expect(logisticsClientMessage(order, settings)).toBe('Cliente: entrega OR-1 em 30/12/2026, Manhã');
    expect(logisticsClientMessage({ ...order, kind: 'retirada' }, settings)).toContain('retirada OR-1');
    expect(logisticsClientMessage({ ...order, status: 'concluida', completed_at: '2026-12-31T01:00:00Z' }, settings)).toBe('Entrega OR-1 concluída em 30/12/2026: 1x Betoneira');
    expect(logisticsClientMessage({ ...order, status: 'cancelada' }, settings)).toBe('');
    expect(logisticsClientMessage({ ...order, status: 'concluida', kind: 'retirada' }, settings)).toBe('');
  });
});
describe('avisos por data de Brasília', () => {
  const now = new Date('2026-12-23T01:59:00Z'); // still December 22 in Brasília
  it('hoje nunca aparece atrasado, mesmo após a meia-noite UTC', () => {
    expect(calendarDaysUntil('2026-12-22', now)).toBe(0);
    expect(dueLabel(calendarDaysUntil('2026-12-22', now))).toBe('Vence hoje');
    expect(calendarDaysUntil('2026-12-21', now)).toBe(-1);
  });
  it('inclui exatamente o sétimo dia e usa o mesmo corte para contratos e faturas', () => {
    expect(reminderCutoff(7, now)).toBe('2026-12-29');
    expect(calendarDaysUntil('2026-12-29', now)).toBe(7);
    expect(calendarDaysUntil('2026-12-30', now)).toBe(8);
    expect(reminderCutoff(0, now)).toBe('2026-12-22');
  });
  it('calcula a virada do ano sem depender do fuso do dispositivo', () => {
    expect(reminderCutoff(7, new Date('2026-12-31T12:00:00Z'))).toBe('2027-01-07');
  });
});
describe('leitura completa dos avisos', () => {
  it('continua depois de uma página curta e não duplica registros', async () => {
    const offsets: number[] = [];
    const result = await reminderRows<number>(async offset => { offsets.push(offset); return { data: [1, 2, 3].slice(offset, offset + 1), error: null }; });
    expect(result).toEqual([1, 2, 3]);
    expect(offsets).toEqual([0, 1, 2, 3]);
  });
  it('propaga uma falha em vez de aparentar que não há avisos', async () => {
    await expect(reminderRows(async () => ({ data: null, error: { message: 'Falha de leitura' } }))).rejects.toThrow('Falha de leitura');
  });
});
