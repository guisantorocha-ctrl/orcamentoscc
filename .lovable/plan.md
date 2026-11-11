# Atendimento WhatsApp por loja

## Objetivo
Conversar com clientes em uma tela lateral, mantendo o catálogo disponível e enviando equipamentos diretamente para a conversa. Cada loja terá seu próprio número WhatsApp Business e histórico privado.

**Escopo atual: somente planejamento.** Não conectar números, atualizar o aplicativo ou implementar antes de um novo pedido explícito.

## Experiência prevista
- Botão de atendimento no catálogo abre uma lateral com clientes, busca, mensagens e campo de resposta.
- A conversa permanece aberta enquanto o atendente consulta equipamentos.
- Ação em cada equipamento prepara foto, descrição técnica e preço para envio à conversa selecionada; prévia e confirmação evitam envios acidentais.
- Locação e venda usam suas mensagens, períodos e unidades de cobrança atuais. Descontos seguem as configurações da loja e mostram somente o valor final.
- Histórico com estados de envio, entrega e leitura quando confirmados pelo WhatsApp; falhas ficam visíveis sem indicar sucesso indevido.
- Em telas pequenas, alternância entre catálogo e conversa, preservando a mensagem em edição e o cliente selecionado.

## Etapas de implementação futura
1. **Preparação:** revisar isolamento por loja, permissões atuais, alertas de segurança e mensagens existentes; definir a identidade da loja para seus atendentes.
2. **Atualização do aplicativo:** atualizar para a estrutura compatível com recebimento de mensagens, preservando catálogo, configurações, contratos e navegação. Esta etapa tem uma aprovação própria.
3. **Autorização pela Meta:** configurar integração própria e fluxo no qual cada loja autoriza seu número Business; armazenar credenciais apenas no servidor. Confirmar requisitos de verificação e aprovação antes de prometer ativação.
4. **Recebimento e histórico:** preparar recebimento seguro de mensagens e confirmações de entrega; vincular cada número à loja correta, impedir mensagens duplicadas e proteger dados entre lojas.
5. **Tela lateral:** implementar lista de conversas, busca, mensagens, respostas e atualização do histórico.
6. **Envio pelo catálogo:** preparar e confirmar texto e foto dos equipamentos, mantendo todas as regras atuais de preços, locação e venda.
7. **Validação real:** testar duas lojas sem acesso cruzado; receber uma mensagem real, responder, enviar um equipamento e conferir confirmação de entrega. Verificar computador e celular.

## Regras e limitações
- Respostas livres dependem da janela de 24 horas após a mensagem do cliente. Fora dela, o envio exige modelo aprovado pela Meta.
- Marketing é pago; custos e condições de outras categorias devem ser confirmados com a Meta na ativação.
- A loja pode continuar utilizando o WhatsApp Business no telefone quando sua configuração for compatível; confirmar isso para cada número.
- Não prometer importação de todo o histórico. Disponibilidade depende da modalidade de conexão e das regras da Meta.
- Aprovação e funcionamento real não são garantidos apenas pela criação da interface.

## Detalhes técnicos
- O projeto atual é React/Vite; recebimento WhatsApp pela integração suportada exige a atualização para TanStack Start.
- Não existe App User Connector WhatsApp disponível no catálogo consultado. O conector de workspace não substitui autorização independente das lojas; a opção planejada é OAuth/onboarding próprio pela Meta, sujeito a escolha explícita futura.
- Chamadas e credenciais ficam no servidor; nunca confiar em um identificador de loja enviado pelo navegador para autorizar acesso.
- Usar verificação de assinatura, processamento idempotente, persistência por loja e eventos de status para comprovar entrega.
- A integração própria deve ser validada contra a documentação vigente da Meta antes de definir endpoints, permissões e armazenamento de tokens.

## Dependências para começar
Novo pedido para implementar; aprovação da atualização do aplicativo; configuração e aprovação da integração Meta; autorização dos números de cada loja e disponibilidade de dois números para os testes de isolamento.