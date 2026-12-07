import { describe, it, expect } from 'vitest';
import { isDriverOnly, validDriverQuantity } from './driverRules';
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
