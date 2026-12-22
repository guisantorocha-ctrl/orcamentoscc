import type { StoreSettings } from '@/types/equipment';
import type { InvoiceRecord } from '@/hooks/useInvoices';
import { validatePaymentPreferences } from '@/lib/storeConfiguration';
import { buildPixCode } from '@/lib/pix';
import { operationalMessage } from '@/lib/operationalMessages';
import { formatCurrency } from '@/lib/utils';

export function companyDocumentLines(settings: StoreSettings): string[] {
  const p = settings.companyProfile ?? {};
  const address = [p.street, p.number, p.complement, p.neighborhood, [p.city, p.state].filter(Boolean).join(' / '), p.zip && `CEP ${p.zip}`].filter(Boolean).join(', ');
  return [p.legalName, [p.cnpj && `CNPJ: ${p.cnpj}`, p.stateRegistration && `IE: ${p.stateRegistration}`].filter(Boolean).join(' · '), address, [p.phone && `Telefone: ${p.phone}`, settings.whatsappNumber && `WhatsApp: ${settings.whatsappNumber}`, p.email].filter(Boolean).join(' · ')].filter(Boolean) as string[];
}

export function bankDocumentLines(settings: StoreSettings): string[] {
  const p = settings.paymentPreferences ?? {};
  return [p.bank && `Banco: ${p.bank}`, [p.agency && `Agência: ${p.agency}`, p.account && `Conta: ${p.account}`, p.accountType].filter(Boolean).join(' · '), [p.holder && `Titular: ${p.holder}`, p.holderDocument].filter(Boolean).join(' · ')].filter(Boolean) as string[];
}

export const isInvoiceCollectible = (invoice: Pick<InvoiceRecord, 'status' | 'amount'>) =>
  ['pendente', 'vencido'].includes(invoice.status) && Number.isFinite(Number(invoice.amount)) && Number(invoice.amount) > 0;

export function invoicePixCode(invoice: Pick<InvoiceRecord, 'status' | 'amount' | 'invoice_number'>, settings: StoreSettings): string | null {
  const p = settings.paymentPreferences ?? {};
  if (!isInvoiceCollectible(invoice) || !p.pixKey?.trim() || validatePaymentPreferences(p)) return null;
  return buildPixCode({ key: p.pixKey.trim(), name: p.pixName!, city: p.pixCity!, amount: Number(invoice.amount), txid: invoice.invoice_number });
}

export function invoiceCollectionMessage(invoice: InvoiceRecord, settings: StoreSettings): string {
  if (!isInvoiceCollectible(invoice)) return '';
  const pix = invoicePixCode(invoice, settings);
  const date = invoice.due_date?.split('-').reverse().join('/');
  if (settings.operationalMessages?.templates?.invoiceCollection) return [
    operationalMessage('invoiceCollection', settings, { cliente: invoice.client_snapshot?.name || 'cliente', fatura: invoice.invoice_number, valor: formatCurrency(Number(invoice.amount)), vencimento: date, descricao: invoice.description }),
    invoice.boleto_line && `Linha digitável: ${invoice.boleto_line}`, invoice.boleto_url && `Boleto: ${invoice.boleto_url}`,
    pix && `Pix copia e cola:\n${pix}`, ...bankDocumentLines(settings),
    'Após o pagamento, envie o comprovante à locadora para conferência.',
  ].filter(Boolean).join('\n');
  return [
    `Olá${invoice.client_snapshot?.name ? `, ${invoice.client_snapshot.name}` : ''}!`,
    `Segue a fatura ${invoice.invoice_number} da ${settings.storeName || 'locadora'}.`,
    invoice.description, `Valor: ${formatCurrency(Number(invoice.amount))}`, date && `Vencimento: ${date}`,
    invoice.boleto_line && `Linha digitável: ${invoice.boleto_line}`, invoice.boleto_url && `Boleto: ${invoice.boleto_url}`,
    pix && `Pix copia e cola:\n${pix}`, ...bankDocumentLines(settings),
    'Após o pagamento, envie o comprovante à locadora para conferência.',
  ].filter(Boolean).join('\n');
}