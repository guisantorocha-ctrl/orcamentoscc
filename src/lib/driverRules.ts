/** Logistics is an exclusive role so drivers never inherit office access. */
export function isDriverOnly(roles: readonly string[]): boolean {
  return roles.length > 0 && roles.every(role => role === 'motorista');
}
/** Confirmed quantity cannot exceed the dispatched quantity. Zero means not collected. */
export function validDriverQuantity(actual: number, planned: number): boolean {
  return Number.isFinite(actual) && actual >= 0 && actual <= planned;
}

export function driverEvidenceError(requirements: import('./storeConfiguration').DriverRequirements, evidence: { document: string; signature: string | null; photoCount: number }): string | null {
  if (requirements.requireSignature && !evidence.signature) return 'Colete a assinatura do responsável';
  if (requirements.requireReceiverDocument && !evidence.document.trim()) return 'Informe o documento do responsável';
  if (evidence.photoCount < requirements.minimumPhotos) return `Anexe ao menos ${requirements.minimumPhotos} foto(s) para concluir`;
  return null;
}
