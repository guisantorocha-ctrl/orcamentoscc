import { describe, it, expect } from 'vitest';
import { accessFor } from './subscription';
import { buildPixCode, crc16 } from './pix';

const now = new Date('2026-11-25T12:00:00');

describe('acesso da assinatura', () => {
  it('teste grátis vencido bloqueia', () => {
    expect(accessFor({ status: 'trial', trial_ends_at: '2026-11-24T12:00:00', paid_until: null }, now).state).toBe('blocked');
  });
  it('teste com 2 dias restantes avisa', () => {
    expect(accessFor({ status: 'trial', trial_ends_at: '2026-11-27T12:00:00', paid_until: null }, now).state).toBe('warning');
  });
  it('mensalidade vencida há 3 dias ainda libera (carência de 5 dias)', () => {
    expect(accessFor({ status: 'active', trial_ends_at: now.toISOString(), paid_until: '2026-11-22' }, now).state).toBe('warning');
  });
  it('mensalidade vencida há 7 dias bloqueia', () => {
    expect(accessFor({ status: 'active', trial_ends_at: now.toISOString(), paid_until: '2026-11-18' }, now).state).toBe('blocked');
  });
  it('empresa bloqueada manualmente fica bloqueada mesmo paga', () => {
    expect(accessFor({ status: 'blocked', trial_ends_at: now.toISOString(), paid_until: '2027-01-01' }, now).state).toBe('blocked');
  });
});

describe('pix copia e cola', () => {
  it('CRC16 confere com o padrão do Banco Central', () => {
    expect(crc16('123456789')).toBe('29B1');
  });
  it('inclui chave, valor e CRC válido', () => {
    const code = buildPixCode({ key: 'teste@pix.com', name: 'Loja', city: 'Curitiba', amount: 249 });
    expect(code).toContain('teste@pix.com');
    expect(code).toContain('5406249.00');
    expect(code.slice(-4)).toBe(crc16(code.slice(0, -4)));
  });
  it('nome curto do recebedor é mantido inteiro', () => {
    const code = buildPixCode({ key: '01390998916', name: 'Loja', city: 'Curitiba', amount: 149 });
    expect(code).toContain('5904LOJA');
  });
  it('nome do recebedor acima de 25 caracteres não é cortado no meio da palavra', () => {
    const code = buildPixCode({
      key: '01390998916',
      name: 'Sistema operacional - Locação de equipamentos GSA',
      city: 'Curitiba',
      amount: 149,
    });
    expect(code).toContain('5919SISTEMA OPERACIONAL');
    expect(code).not.toContain('LOCAC');
    expect(code.slice(-4)).toBe(crc16(code.slice(0, -4)));
  });
  it('cidade acima de 15 caracteres dispensa o conector em vez de cortar a palavra', () => {
    const code = buildPixCode({ key: '01390998916', name: 'Loja', city: 'Pontal do Paraná', amount: 149 });
    expect(code).toContain('6013PONTAL PARANA');
    expect(code).not.toContain('PONTAL DO');
  });
});
