import type { SignatureEvidence, SignatureSnapshot } from './contractSignature';

/** Never substitute live fields for a missing or incomplete accepted document. */
export function acceptedContractSnapshot(evidence: SignatureEvidence | null): SignatureSnapshot | null {
  if (evidence?.signature_method !== 'link' || !evidence.signed_at) return null;
  const s = evidence.signed_snapshot;
  if (!s || !s.store || !s.contract || !Array.isArray(s.items) || !Array.isArray(s.terms)) return null;
  if (typeof s.store.storeName !== 'string' || typeof s.store.whatsappNumber !== 'string' ||
      typeof s.contract.number !== 'string' || !s.contract.client_snapshot ||
      typeof s.promissory !== 'string' || !s.terms.every(t => typeof t === 'string')) return null;
  if (!['total', 'items_total', 'delivery_cost', 'pickup_cost', 'interest_rate'].every(k =>
    Number.isFinite(Number(s.contract[k])) && s.contract[k] != null)) return null;
  if (!s.items.every(i => i && i.equipment_snapshot && typeof i.equipment_snapshot.name === 'string' &&
    ['qty', 'unit_price', 'subtotal'].every(k => i[k] != null && Number.isFinite(Number(i[k]))))) return null;
  return s;
}