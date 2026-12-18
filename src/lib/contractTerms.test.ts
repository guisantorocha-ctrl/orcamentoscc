import { describe, expect, it } from 'vitest';
import {
  buildContractTerms,
  DEFAULT_CONTRACT_CLAUSES,
  DEFAULT_PROMISSORY_TEMPLATE,
  normalizeContractTermsConfiguration,
} from './contractSignature';

const context = { phone: '+55 41 99999-9999', storeName: 'Locadora Teste', rental: true, interest: 1.5, total: 1234.5, number: 'CTR-0042' };

describe('termos personalizáveis do contrato', () => {
  it('mantém as quatro cláusulas padrão e substitui os dados dinâmicos', () => {
    const result = buildContractTerms(null, context);
    expect(result.terms).toHaveLength(4);
    expect(result.terms[0]).toContain('1,50%');
    expect(result.terms[2]).toContain(context.phone);
    expect(result.promissory).toBe('Pagarei por esta única via de NOTA PROMISSÓRIA a Locadora Teste a quantia de R$ 1.234,50.');
  });

  it('usa as cláusulas personalizadas na ordem escolhida e preenche todas as variáveis', () => {
    const result = buildContractTerms({ clauses: ['Contrato {contrato} da {loja}.', 'Devolução: {telefone}; juros de {juros}%.'], promissoryTemplate: '{loja}: {total}, contrato {contrato}.' }, context);
    expect(result.terms).toEqual(['Contrato CTR-0042 da Locadora Teste.', 'Devolução: +55 41 99999-9999; juros de 1,50%.']);
    expect(result.promissory).toBe('Locadora Teste: R$ 1.234,50, contrato CTR-0042.');
  });

  it('não mostra cláusulas de locação em um contrato somente de venda', () => {
    expect(buildContractTerms({ clauses: ['Cláusula personalizada'] }, { ...context, rental: false }).terms).toEqual([]);
  });

  it('restaura o modelo padrão quando a configuração está vazia ou incompleta', () => {
    expect(normalizeContractTermsConfiguration({ clauses: [], promissoryTemplate: '' })).toEqual({ clauses: DEFAULT_CONTRACT_CLAUSES, promissoryTemplate: DEFAULT_PROMISSORY_TEMPLATE });
  });
});
