import { brazilToday } from '@/lib/rentalTiming';
import { operationalMessage } from '@/lib/operationalMessages';
import type { StoreSettings } from '@/types/equipment';
import type { ContractRecord } from '@/hooks/useContracts';

export function calendarDaysUntil(date: string | null | undefined, now = new Date()): number | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const end = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(end)) return null;
  return Math.round((end - Date.parse(`${brazilToday(now)}T00:00:00Z`)) / 86400000);
}

export function reminderCutoff(days: number, now = new Date()): string {
  return new Date(Date.parse(`${brazilToday(now)}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

export function daysToEnd(c: Pick<ContractRecord, 'end_date'>): number | null {
  return calendarDaysUntil(c.end_date);
}

export function dueLabel(d: number | null): string {
  if (d === null) return 'Sem vencimento';
  if (d < 0) return `Vencido há ${-d} dia(s)`;
  if (d === 0) return 'Vence hoje';
  return `Vence em ${d} dia(s)`;
}

export function waLink(phone: string | undefined | null, text: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits && !digits.startsWith('55')) digits = '55' + (digits.length <= 9 ? '41' + digits : digits);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function dueMessage(c: ContractRecord, settings?: StoreSettings): string {
  const name = c.client_snapshot?.name || 'cliente';
  const end = c.end_date ? new Date(c.end_date + 'T00:00:00').toLocaleDateString('pt-BR') : '';
  if (settings) return operationalMessage('contractDue', settings, { cliente: name, contrato: c.number, vencimento: end });
  return `Olá ${name}, o contrato ${c.number} vence em ${end}. Deseja renovar a locação ou agendar a devolução dos equipamentos?`;
}

const fmtDate = (d?: string | null) => (d ? new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-BR') : '');
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function returnReminderMessage(name: string, number: string, end?: string | null, settings?: StoreSettings): string {
  if (settings) return operationalMessage('returnReminder', settings, { cliente: name || 'cliente', contrato: number, vencimento: fmtDate(end) });
  return `Olá ${name || 'cliente'}, a devolução dos equipamentos do contrato ${number} está prevista para ${fmtDate(end)}. Podemos confirmar o horário da retirada/devolução?`;
}

export function invoiceChargeMessage(inv: { client_snapshot?: any; invoice_number: string; amount: number; due_date?: string | null; boleto_line?: string | null; boleto_url?: string | null; status?: string }): string {
  const name = inv.client_snapshot?.name || 'cliente';
  const late = inv.status === 'vencido';
  let msg = `Olá ${name}, ${late ? 'identificamos em aberto' : 'segue para pagamento'} a fatura ${inv.invoice_number} no valor de ${brl(Number(inv.amount) || 0)}${inv.due_date ? `, vencimento ${fmtDate(inv.due_date)}` : ''}.`;
  if (inv.boleto_line) msg += `\nLinha digitável: ${inv.boleto_line}`;
  if (inv.boleto_url) msg += `\nBoleto: ${inv.boleto_url}`;
  return msg + '\nQualquer dúvida estamos à disposição.';
}

export function paymentConfirmedMessage(name: string, invoiceNumber: string, amount: number): string {
  return `Olá ${name || 'cliente'}, confirmamos o recebimento de ${brl(amount)} referente à fatura ${invoiceNumber}. Obrigado!`;
}

export function returnConfirmedMessage(name: string, number: string): string {
  return `Olá ${name || 'cliente'}, confirmamos a devolução dos equipamentos do contrato ${number}. Obrigado pela parceria!`;
}
