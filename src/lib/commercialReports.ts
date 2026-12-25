import { formatCurrency } from './utils';

export interface Report {
  start: string; end: string; days: number;
  finance?: { received: number; previous_received: number; paid_count: number };
  sales?: { contracted: number; previous_contracted: number; contracts: number; quotes: number; converted: number };
  series?: { day: string; total: number }[];
  ranking?: { key: string; name: string; contracts: number; units: number; contracted: number }[];
  funnel?: { stage: string; count: number; overdue: number }[];
}
export interface RecoveryClient {
  id: string; name: string; phone: string | null; company: string | null;
  total: number; last_date: string; inactive_days: number;
  contract_id: string; contract_number: string; equipment: string | null; lead_id: string | null;
}
export interface RecoveryPage { total: number; rows: RecoveryClient[] }
export function percentage(part: number, total: number) { return total > 0 ? part / total * 100 : 0; }
export function average(total: number, count: number) { return count > 0 ? total / count : 0; }
export function comparison(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 'Sem variação' : 'Sem base anterior';
  const change = (current - previous) / previous * 100;
  return `${change > 0 ? '+' : ''}${change.toFixed(1).replace('.', ',')}% vs. período anterior`;
}
export function recoveryWhatsApp(client: RecoveryClient, store: string) {
  const digits = (client.phone ?? '').replace(/\D/g, '');
  const full = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  if (!/^55\d{10,11}$/.test(full)) return null;
  const text = `Olá, ${client.name}! Aqui é da ${store || 'locadora'}. Tudo bem?${client.equipment ? ` Na sua última locação você utilizou ${client.equipment}.` : ''} Estamos à disposição para ajudar com equipamentos para sua próxima obra. Precisa de um orçamento?`;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}
// Neutralize spreadsheet formulas as well as quote separators and newlines.
export function reportCsv(rows: (string | number | null)[][]) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    let text = String(value ?? '');
    if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  }).join(';')).join('\r\n');
}
export function downloadReport(name: string, rows: (string | number | null)[][]) {
  const url = URL.createObjectURL(new Blob([reportCsv(rows)], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function rankingRows(report: Report) {
  return [['Equipamento', 'Contratos', 'Unidades locadas', 'Valor contratado dos itens'], ...(report.ranking ?? []).map(r => [r.name, r.contracts, r.units, formatCurrency(r.contracted)])];
}
export function recoveryRows(rows: RecoveryClient[]) {
  return [['Cliente', 'Telefone', 'Último contrato', 'Última data', 'Dias sem locação ativa', 'Equipamento', 'Total contratado histórico'], ...rows.map(r => [r.name, r.phone, r.contract_number, r.last_date, r.inactive_days, r.equipment, formatCurrency(r.total)])];
}