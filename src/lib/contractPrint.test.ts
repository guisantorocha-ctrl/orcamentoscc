import { describe, expect, it } from 'vitest';
import { acceptedContractSnapshot } from './contractPrint';
import type { SignatureSnapshot, SignatureEvidence } from './contractSignature';
const snapshot = {
  store: { storeName: 'Loja aceita', whatsappNumber: '41999999999' },
  contract: { number: 'CT-ACEITO', client_snapshot: { name: 'Cliente aceito' }, start_date: '2026-10-01', end_date: '2026-10-31', total: 100, items_total: 100, delivery_cost: 0, pickup_cost: 0, interest_rate: 0 },
  items: [{ id: 'i', equipment_snapshot: { name: 'Máquina aceita' }, qty: 1, period: 'monthly', unit_price: 100, subtotal: 100, discount_percent: 0 }],
  terms: ['Cláusula aceita'], promissory: 'Promessa aceita',
} as SignatureSnapshot;
const evidence: SignatureEvidence = { signature_method: 'link', signed_at: '2026-10-01', signed_snapshot: snapshot };
describe('cópia aceita do contrato', () => {
  it('preserva integralmente o conteúdo aceito sem recalcular datas, máquinas ou valores', () => {
    expect(acceptedContractSnapshot(evidence)).toBe(snapshot);
    expect(acceptedContractSnapshot(evidence)?.contract.end_date).toBe('2026-10-31');
    expect(acceptedContractSnapshot(evidence)?.items[0].equipment_snapshot.name).toBe('Máquina aceita');
  });
  it('não usa um rascunho de link que ainda não foi assinado', () => {
    expect(acceptedContractSnapshot({ ...evidence, signed_at: null })).toBeNull();
    expect(acceptedContractSnapshot({ ...evidence, signature_method: 'loja' })).toBeNull();
  });
  it.each([null, {}, { ...snapshot, terms: null }, { ...snapshot, items: [{}] }, { ...snapshot, promissory: null }])('bloqueia versões indisponíveis ou incompletas', value => {
    expect(acceptedContractSnapshot({ ...evidence, signed_snapshot: value as SignatureSnapshot })).toBeNull();
  });
});
