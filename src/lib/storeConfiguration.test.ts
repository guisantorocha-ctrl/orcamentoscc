import { describe, expect, it } from 'vitest';
import { validateCompanyProfile, validateContractTerms, validatePaymentPreferences, validateRentalRules } from './storeConfiguration';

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

describe('modelo de contratos e promissória', () => {
  it('aceita cláusulas e promissória com variáveis conhecidas', () => expect(validateContractTerms({ clauses: ['Devolução pelo telefone {telefone}.'], promissoryTemplate: '{loja} receberá {total} do contrato {contrato}.' })).toBeNull());
  it('exige loja e total na promissória', () => expect(validateContractTerms({ clauses: ['Cláusula válida.'], promissoryTemplate: 'Valor de {total}.' })).toMatch(/\{loja\}/));
  it('recusa uma variável desconhecida', () => expect(validateContractTerms({ clauses: ['Cliente {cliente}.' ], promissoryTemplate: '{loja}: {total}.' })).toMatch(/não é suportada/));
  it('não permite apagar todas as cláusulas ou salvar uma cláusula vazia', () => {
    expect(validateContractTerms({ clauses: [], promissoryTemplate: '{loja}: {total}.' })).toMatch(/entre 1 e 30/);
    expect(validateContractTerms({ clauses: [''], promissoryTemplate: '{loja}: {total}.' })).toMatch(/entre 3 e 5.000/);
  });
});
