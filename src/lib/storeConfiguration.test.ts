import { describe, expect, it } from 'vitest';
import { validateCompanyProfile, validatePaymentPreferences, validateRentalRules } from './storeConfiguration';

describe('configurações opcionais da locadora', () => {
  it('aceita os dados vazios das lojas existentes', () => {
    expect(validateCompanyProfile({})).toBeNull();
    expect(validatePaymentPreferences({})).toBeNull();
  });
  it('não aceita apenas uma coordenada', () => {
    expect(validateCompanyProfile({ depotLat: '-25.5' })).toBeTruthy();
  });
  it('não aceita coordenadas fora do mapa', () => {
    expect(validateCompanyProfile({ depotLat: '91', depotLng: '-48' })).toBeTruthy();
  });
  it('aceita as coordenadas completas do depósito', () => {
    expect(validateCompanyProfile({ depotLat: '-25.5', depotLng: '-48.5' })).toBeNull();
  });
  it('exige os dados do recebedor quando há chave Pix', () => {
    expect(validatePaymentPreferences({ pixType: 'cnpj', pixKey: '12345678000199' })).toBeTruthy();
  });
  it('aceita um Pix CNPJ completo', () => {
    expect(validatePaymentPreferences({ pixType: 'cnpj', pixKey: '12345678000199', pixName: 'Locadora teste', pixCity: 'Pontal' })).toBeNull();
  });
  it('recusa chave de telefone sem formato internacional', () => {
    expect(validatePaymentPreferences({ pixType: 'phone', pixKey: '41999999999', pixName: 'Locadora teste', pixCity: 'Pontal' })).toBeTruthy();
  });
  it('permite dados bancários sem Pix', () => {
    expect(validatePaymentPreferences({ bank: 'Banco de teste', account: '123-4' })).toBeNull();
  });
});
describe('regras sugeridas de locação', () => {
  it('aceita valores vazios sem impor cobrança', () => expect(validateRentalRules({})).toBeNull());
  it('aceita horário, minutos inteiros e valores brasileiros', () => expect(validateRentalRules({ returnCutoff: '18:00', toleranceMinutes: '60', lateFinePercent: '2', monthlyInterestPercent: '1', cleaningFee: '50,00', depositAmount: '300.00' })).toBeNull());
  it('recusa horários inexistentes', () => expect(validateRentalRules({ returnCutoff: '25:00' })).toMatch(/horário/));
  it('recusa tolerância fracionada', () => expect(validateRentalRules({ toleranceMinutes: '1.5' })).toMatch(/minutos inteiros/));
  it('recusa taxas negativas', () => expect(validateRentalRules({ cleaningFee: '-1' })).toMatch(/não negativos/));
  it('recusa percentuais acima de cem', () => expect(validateRentalRules({ lateFinePercent: '101' })).toMatch(/entre 0 e 100/));
});
