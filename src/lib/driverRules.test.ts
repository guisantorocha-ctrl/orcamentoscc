import { describe, it, expect } from 'vitest';
import { driverEvidenceError, isDriverOnly, validDriverQuantity } from './driverRules';
describe('acesso exclusivo do motorista', () => {
  it('restringe o perfil motorista', () => expect(isDriverOnly(['motorista'])).toBe(true));
  it('não confunde equipe ou permissões ausentes com motorista', () => {
    expect(isDriverOnly(['admin'])).toBe(false);
    expect(isDriverOnly([])).toBe(false);
  });
});
describe('conferência de retirada e entrega', () => {
  it('permite quantidade parcial e zero', () => {
    expect(validDriverQuantity(2, 3)).toBe(true);
    expect(validDriverQuantity(0, 3)).toBe(true);
  });
  it('não permite quantidade maior que a ordem ou inválida', () => {
    expect(validDriverQuantity(4, 3)).toBe(false);
    expect(validDriverQuantity(-1, 3)).toBe(false);
    expect(validDriverQuantity(NaN, 3)).toBe(false);
  });
});

describe('exigências congeladas do motorista', () => {
  const requirements = { requireSignature: false, requireReceiverDocument: false, minimumPhotos: 0, requireCheckinGps: false, requireCompletionGps: false };
  const evidence = { signature: null, document: '', photoCount: 0 };
  it('permite assinatura opcional', () => expect(driverEvidenceError(requirements, evidence)).toBeNull());
  it('impede conclusão sem assinatura quando exigida', () => expect(driverEvidenceError({ ...requirements, requireSignature: true }, evidence)).toMatch('assinatura'));
  it('impede conclusão sem documento quando exigido', () => expect(driverEvidenceError({ ...requirements, requireReceiverDocument: true }, evidence)).toMatch('documento'));
  it('exige a quantidade mínima de fotos', () => {
    expect(driverEvidenceError({ ...requirements, minimumPhotos: 2 }, { ...evidence, photoCount: 1 })).toMatch('2 foto');
    expect(driverEvidenceError({ ...requirements, minimumPhotos: 2 }, { ...evidence, photoCount: 2 })).toBeNull();
  });
});
