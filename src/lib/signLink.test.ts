import { describe, it, expect } from 'vitest';
import { linkState, isValidCpfCnpj } from './signLink';

const now = new Date('2026-11-29T12:00:00Z');
describe('link de assinatura', () => {
  it('válido dentro do prazo', () => {
    expect(linkState({ sign_token: 't', sign_token_expires_at: '2026-12-01T00:00:00Z' }, now)).toBe('valid');
  });
  it('expirado após o prazo', () => {
    expect(linkState({ sign_token: 't', sign_token_expires_at: '2026-11-28T00:00:00Z' }, now)).toBe('expired');
  });
  it('já assinado não pode ser usado de novo', () => {
    expect(linkState({ sign_token: 't', sign_token_expires_at: '2026-12-01T00:00:00Z', signed_at: '2026-11-29T10:00:00Z' }, now)).toBe('signed');
  });
  it('sem link gerado', () => {
    expect(linkState({}, now)).toBe('none');
  });
});
describe('CPF/CNPJ', () => {
  it('aceita CPF e CNPJ válidos', () => {
    expect(isValidCpfCnpj('013.909.989-16')).toBe(true);
    expect(isValidCpfCnpj('11.222.333/0001-81')).toBe(true);
  });
  it('recusa inválidos', () => {
    expect(isValidCpfCnpj('111.111.111-11')).toBe(false);
    expect(isValidCpfCnpj('013.909.989-17')).toBe(false);
    expect(isValidCpfCnpj('123')).toBe(false);
  });
});
