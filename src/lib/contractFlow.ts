import type { ContractRecord } from '@/hooks/useContracts';

export function daysToEnd(c: Pick<ContractRecord, 'end_date'>): number | null {
  if (!c.end_date) return null;
  const end = new Date(c.end_date + 'T00:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - today.getTime()) / 86400000);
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

export function dueMessage(c: ContractRecord): string {
  const name = c.client_snapshot?.name || 'cliente';
  const end = c.end_date ? new Date(c.end_date + 'T00:00:00').toLocaleDateString('pt-BR') : '';
  return `Olá ${name}, o contrato ${c.number} vence em ${end}. Deseja renovar a locação ou agendar a devolução dos equipamentos?`;
}
