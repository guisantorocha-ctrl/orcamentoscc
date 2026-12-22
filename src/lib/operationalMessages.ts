import type { StoreSettings } from '@/types/equipment';
import type { PickupRequest } from '@/lib/pickups';

export const MESSAGE_DEFINITIONS = [
  { key: 'contractDue', label: 'Contrato a vencer', variables: ['cliente', 'contrato', 'vencimento', 'loja'], template: 'Olá {cliente}, o contrato {contrato} vence em {vencimento}. Deseja renovar a locação ou agendar a devolução dos equipamentos?\n{loja}' },
  { key: 'invoiceCollection', label: 'Cobrança de fatura', variables: ['cliente', 'fatura', 'valor', 'vencimento', 'descricao', 'loja'], template: 'Olá {cliente}, segue a fatura {fatura} da {loja}.\n{descricao}\nValor: {valor}\nVencimento: {vencimento}' },
  { key: 'returnReminder', label: 'Lembrete de devolução', variables: ['cliente', 'contrato', 'vencimento', 'loja'], template: 'Olá {cliente}, a devolução dos equipamentos do contrato {contrato} está prevista para {vencimento}. Podemos confirmar o horário da retirada/devolução?\n{loja}' },
  { key: 'deliveryScheduled', label: 'Agendamento de entrega', variables: ['cliente', 'contrato', 'ordem', 'data', 'horario', 'obra', 'endereco', 'itens', 'loja'], template: 'Olá {cliente}, a entrega da ordem {ordem}, contrato {contrato}, está agendada para {data}, {horario}.\nObra: {obra}\nEndereço: {endereco}\nEquipamentos:\n{itens}\n{loja}' },
  { key: 'pickupScheduled', label: 'Agendamento de retirada', variables: ['cliente', 'contrato', 'ordem', 'data', 'horario', 'obra', 'endereco', 'itens', 'loja'], template: 'Olá {cliente}, a retirada da ordem {ordem}, contrato {contrato}, está agendada para {data}, {horario}.\nObra: {obra}\nEndereço: {endereco}\nEquipamentos:\n{itens}\n{loja}' },
  { key: 'deliveryCompleted', label: 'Confirmação de entrega', variables: ['cliente', 'contrato', 'ordem', 'data', 'obra', 'itens', 'loja'], template: 'Olá {cliente}, confirmamos a conclusão da entrega da ordem {ordem}, contrato {contrato}, em {data}.\nObra: {obra}\nEquipamentos entregues:\n{itens}\n{loja}' },
] as const;
export type OperationalMessageKey = typeof MESSAGE_DEFINITIONS[number]['key'];
export interface OperationalMessages {
  templates?: Partial<Record<OperationalMessageKey, string>>;
  contractLeadDays?: number;
  invoiceLeadDays?: number;
}
export function normalizeOperationalMessages(value?: OperationalMessages | null): Required<OperationalMessages> {
  const lead = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 30 ? n : 7;
  return { contractLeadDays: lead(value?.contractLeadDays), invoiceLeadDays: lead(value?.invoiceLeadDays), templates: Object.fromEntries(MESSAGE_DEFINITIONS.map(d => [d.key, typeof value?.templates?.[d.key] === 'string' && value.templates[d.key].trim() ? value.templates[d.key] : d.template])) };
}
export function validateOperationalMessages(value: OperationalMessages): string | null {
  for (const [key, label] of [['contractLeadDays', 'contratos'], ['invoiceLeadDays', 'faturas']] as const) {
    const n = value[key];
    if (n !== undefined && (!Number.isInteger(n) || n < 0 || n > 30)) return `A antecedência de ${label} deve ser de 0 a 30 dias inteiros.`;
  }
  for (const [key, text] of Object.entries(value.templates ?? {})) {
    const definition = MESSAGE_DEFINITIONS.find(d => d.key === key);
    if (!definition) return 'Modelo operacional desconhecido.';
    if (typeof text !== 'string' || text.trim().length < 3 || text.length > 3000) return `${definition.label}: use de 3 a 3.000 caracteres.`;
    const allowed: readonly string[] = definition.variables;
    const tokens = [...text.matchAll(/\{([^{}]*)\}/g)];
    if (tokens.some(m => !allowed.includes(m[1])) || /[{}]/.test(text.replace(/\{([^{}]*)\}/g, ''))) return `${definition.label}: há uma variável inválida. Use somente as variáveis indicadas.`;
  }
  return null;
}
export function operationalMessage(key: OperationalMessageKey, settings: Pick<StoreSettings, 'storeName' | 'operationalMessages'> | undefined, values: Record<string, string | undefined | null>): string {
  const template = normalizeOperationalMessages(settings?.operationalMessages).templates[key]!;
  const allowed: readonly string[] = MESSAGE_DEFINITIONS.find(d => d.key === key)!.variables;
  // One substitution pass: client-supplied braces are literal, never evaluated as variables.
  return template.replace(/\{([^{}]*)\}/g, (_, variable: string) => allowed.includes(variable) ? (variable === 'loja' ? settings?.storeName || 'Locadora' : values[variable] || 'Não informado') : '').trim();
}
export function logisticsClientMessage(request: PickupRequest, settings?: StoreSettings): string {
  if (request.status === 'cancelada' || (request.status === 'concluida' && request.kind !== 'entrega')) return '';
  const completed = request.status === 'concluida';
  const date = completed && request.completed_at ? new Date(request.completed_at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : request.scheduled_date.split('-').reverse().join('/');
  return operationalMessage(completed ? 'deliveryCompleted' : request.kind === 'entrega' ? 'deliveryScheduled' : 'pickupScheduled', settings, {
    cliente: request.client_name, contrato: request.contract_number, ordem: request.number, data: date, horario: request.time_window,
    obra: request.work_name, endereco: request.work_address,
    itens: (request.pickup_request_items ?? []).filter(i => !completed || Number(i.qty_done) > 0).map(i => `${completed ? i.qty_done : i.qty_planned}x ${i.equipment_name}`).join('\n'),
  });
}
