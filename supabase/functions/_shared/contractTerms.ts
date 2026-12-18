export interface ContractTermsConfiguration {
  clauses?: string[];
  promissoryTemplate?: string;
}

export interface ContractTermsContext {
  phone: string;
  storeName: string;
  rental: boolean;
  interest: number;
  total: number;
  number: string;
}

export interface ResolvedContractTerms {
  terms: string[];
  promissory: string;
}

export const DEFAULT_CONTRACT_CLAUSES = [
  'Juros Moratórios: {juros}% ao Mês. Correção monetária: IPCA',
  "O LOCATÁRIO recebe neste ato, ou na entrega, por si mesmo ou seu preposto, o(s) bem(ns) móvel(is) referido(s) no presente instrumento, e declara: a) Tê-lo(s) testado(s) e aprovado(s) e afirma que conhece sua correta utilização e funcionamento, pelo que se obriga a devolvê-los em idênticas condições de funcionamento, limpeza e segurança, no final desta locação ou na hipótese de rescisão do presente contrato; b) que assina a nota promissória como garantia pela não devolução e/ou danos causados ao equipamento; c) Que recebeu o(s) manual(is) de instrução de uso e segurança e se compromete a repassá-las a quem for utilizar o(s) mesmo(s); d) Que somente permitirá o uso do(s) equipamento(s), por profissional(is) qualificado(s) e capacitado(s) para operar; e) Que fará uso de todos os equipamentos de segurança (EPI's) necessários na utilização do(s) bem(ns) móvel(is) alugado(s), bem como das normas de segurança pertinentes;",
  'f) Ter ciência de que a renovação do CONTRATO é automática e por igual período sucessivamente; g) Ter ciência de que o equipamento deverá ser devolvido na loja ou que deverá protocolar a solicitação de retirada através do telefone {telefone}; h) Que tem ciência de que seus dados pessoais são tratados em conformidade com a LGPD, e que sua coleta é necessária para a execução do presente Contrato, nos termos do art. 7º, V da LGPD.',
  'Atenção, antes da utilização leia o manual de uso e especificações técnicas deste equipamento.',
];

export const DEFAULT_PROMISSORY_TEMPLATE = 'Pagarei por esta única via de NOTA PROMISSÓRIA a {loja} a quantia de {total}.';

export const CONTRACT_TERM_VARIABLES = ['loja', 'telefone', 'juros', 'contrato', 'total'] as const;

export function normalizeContractTermsConfiguration(config?: ContractTermsConfiguration | null): Required<ContractTermsConfiguration> {
  const clauses = Array.isArray(config?.clauses)
    ? config.clauses.filter((clause): clause is string => typeof clause === 'string').map(clause => clause.trim()).filter(Boolean)
    : [];
  return {
    clauses: clauses.length ? clauses : [...DEFAULT_CONTRACT_CLAUSES],
    promissoryTemplate: typeof config?.promissoryTemplate === 'string' && config.promissoryTemplate.trim()
      ? config.promissoryTemplate.trim()
      : DEFAULT_PROMISSORY_TEMPLATE,
  };
}

export function buildContractTerms(config: ContractTermsConfiguration | null | undefined, context: ContractTermsContext): ResolvedContractTerms {
  const normalized = normalizeContractTermsConfiguration(config);
  const variables: Record<(typeof CONTRACT_TERM_VARIABLES)[number], string> = {
    loja: context.storeName || 'LOCADORA',
    telefone: context.phone || 'informado pela locadora',
    juros: Number(context.interest || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
    contrato: context.number,
    total: Number(context.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
  };
  const interpolate = (template: string) => template.replace(/\{(loja|telefone|juros|contrato|total)\}/g, (_, key: keyof typeof variables) => variables[key]);
  return {
    terms: context.rental ? normalized.clauses.map(interpolate) : [],
    promissory: interpolate(normalized.promissoryTemplate),
  };
}

// Compatibility for legacy contracts, which have no frozen configuration.
export function contractTerms(phone: string, rental: boolean, interest: number): string[] {
  return buildContractTerms(null, { phone, storeName: 'LOCADORA', rental, interest, total: 0, number: '' }).terms;
}
