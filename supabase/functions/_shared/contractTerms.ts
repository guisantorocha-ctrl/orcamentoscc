export function contractTerms(phone: string, rental: boolean, interest: number): string[] {
  if (!rental) return [];
  return [
    `Juros Moratórios: ${Number(interest || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% ao Mês. Correção monetária: IPCA`,
    "O LOCATÁRIO recebe neste ato, ou na entrega, por si mesmo ou seu preposto, o(s) bem(ns) móvel(is) referido(s) no presente instrumento, e declara: a) Tê-lo(s) testado(s) e aprovado(s) e afirma que conhece sua correta utilização e funcionamento, pelo que se obriga a devolvê-los em idênticas condições de funcionamento, limpeza e segurança, no final desta locação ou na hipótese de rescisão do presente contrato; b) que assina a nota promissória como garantia pela não devolução e/ou danos causados ao equipamento; c) Que recebeu o(s) manual(is) de instrução de uso e segurança e se compromete a repassá-las a quem for utilizar o(s) mesmo(s); d) Que somente permitirá o uso do(s) equipamento(s), por profissional(is) qualificado(s) e capacitado(s) para operar; e) Que fará uso de todos os equipamentos de segurança (EPI's) necessários na utilização do(s) bem(ns) móvel(is) alugado(s), bem como das normas de segurança pertinentes;",
    `f) Ter ciência de que a renovação do CONTRATO é automática e por igual período sucessivamente; g) Ter ciência de que o equipamento deverá ser devolvido na loja ou que deverá protocolar a solicitação de retirada através do telefone ${phone || 'informado pela locadora'}; h) Que tem ciência de que seus dados pessoais são tratados em conformidade com a LGPD, e que sua coleta é necessária para a execução do presente Contrato, nos termos do art. 7º, V da LGPD.`,
    'Atenção, antes da utilização leia o manual de uso e especificações técnicas deste equipamento.',
  ];
}
