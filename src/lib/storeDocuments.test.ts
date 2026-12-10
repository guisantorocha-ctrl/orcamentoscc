import { describe, expect, it } from 'vitest';
import { companyDocumentLines, invoicePixCode, invoiceCollectionMessage } from './storeDocuments';
import type { InvoiceRecord } from '@/hooks/useInvoices';
import type { StoreSettings } from '@/types/equipment';
const settings: StoreSettings = { storeName: 'Locadora teste', whatsappNumber: '', currency: 'R$', paymentPreferences: { pixType: 'cnpj', pixKey: '12345678000199', pixName: 'Empresa teste', pixCity: 'Pontal', bank: 'Banco teste' } };
const invoice = { invoice_number: 'FAT-2026-001', amount: 123.45, status: 'pendente', due_date: '2026-12-12', client_snapshot: { name: 'Cliente teste' } } as InvoiceRecord;
describe('recebimento da locadora', () => {
  it('gera o Pix com o valor exato da fatura, sem juros adicionais', () => {
    const code = invoicePixCode(invoice, settings)!;
    expect(code).toContain('5406123.45');
    expect(code).toContain('12345678000199');
  });
  it.each(['pago', 'cancelado'] as const)('não gera cobrança para fatura %s', status => {
    expect(invoicePixCode({ ...invoice, status }, settings)).toBeNull();
    expect(invoiceCollectionMessage({ ...invoice, status }, settings)).toBe('');
  });
  it('não gera Pix com recebedor incompleto', () => {
    expect(invoicePixCode(invoice, { ...settings, paymentPreferences: { pixKey: '12345678000199' } })).toBeNull();
  });
  it('não gera Pix quando o valor não é positivo', () => {
    expect(invoicePixCode({ ...invoice, amount: 0 }, settings)).toBeNull();
  });
  it('omite campos legais que a loja não preencheu', () => {
    expect(companyDocumentLines({ storeName: 'Loja', whatsappNumber: '', currency: 'R$' })).toEqual([]);
  });
});