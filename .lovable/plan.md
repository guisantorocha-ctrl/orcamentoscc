# Fluxo completo de locação

Objetivo: transformar as telas que já existem em um caminho único, passo a passo, do cadastro do cliente até o equipamento voltar ao estoque.

## Situação atual (revisada)

| Etapa | Já existe | Falta |
|---|---|---|
| 1. Cadastro do cliente | Página Clientes (PF/PJ, documentos, análise) | Atalho "Novo orçamento" a partir do cliente |
| 2. Orçamento | Página Orçamentos, status, botão Aprovar | Gerar contrato direto do orçamento aprovado com todos os dados (obra, período, descontos) |
| 3. Contrato | Emitir contrato direto + PDF com cláusulas | Abrir PDF ao converter orçamento; tela de detalhes do contrato |
| 4. Fatura / boleto | Financeiro: criar fatura, forma "boleto" | Gerar fatura automaticamente ao emitir contrato; anexar linha digitável/link do boleto |
| 5. Pagamento e baixa | Botão "Registrar pagamento" | Mostrar status de pagamento dentro do contrato |
| 6. Acompanhar vencimento | Dashboard geral | Painel "Contratos a vencer" (vencidos, hoje, 7 dias) |
| 7. Contato renovar/devolver | — | Botões WhatsApp "Avisar vencimento", "Renovar" (novo período + nova fatura) |
| 8. Devolução | Página Devoluções com inspeção e fotos | Iniciar devolução a partir do contrato |
| 9. Baixa e estoque | Devolução total finaliza contrato; estoque calculado por contratos ativos | Confirmar que avarias geram cobrança e que o estoque libera na hora |

## O que vamos construir

### Fase 1 — Linha do tempo do contrato (base de tudo)
- Nova página de detalhes do contrato com uma barra de etapas: Orçamento → Contrato → Fatura → Pago → Em uso → Vencimento → Devolvido → Encerrado.
- Cada etapa mostra o próximo botão a apertar (ex.: "Emitir fatura", "Registrar pagamento", "Registrar devolução").
- Lista de Contratos ganha status de pagamento e dias para vencer.

### Fase 2 — Orçamento → Contrato sem redigitar
- Ao aprovar o orçamento, botão "Gerar contrato" copia cliente, obra, itens, período e descontos e abre o contrato pronto para imprimir/enviar.
- Na ficha do cliente, botão "Novo orçamento".

### Fase 3 — Fatura e boleto
- Ao emitir o contrato, opção "Gerar fatura agora" com valor e vencimento preenchidos.
- Na fatura: escolher forma de pagamento; se boleto, campo para colar linha digitável/link e enviar por WhatsApp.
- Baixa de pagamento atualiza a linha do tempo do contrato.

### Fase 4 — Painel de vencimentos e renovação
- Bloco no Dashboard: Vencidos, Vencem hoje, Próximos 7 dias, com cliente, telefone e equipamentos.
- Ações: "Avisar no WhatsApp" (mensagem pronta), "Renovar" (estende período pelo mesmo prazo e cria nova fatura), "Agendar devolução".
- Sino de notificações avisa contratos a vencer.

### Fase 5 — Devolução e encerramento
- Botão "Registrar devolução" dentro do contrato abre a devolução já preenchida.
- Devolução total encerra o contrato e libera o estoque; avarias geram fatura de cobrança automaticamente.

## Detalhes técnicos
- Nova rota `/contratos/:id` (ContractDetailPage) usando `useContracts`, `useInvoices`, `useReturns`.
- Banco: adicionar em `contracts` os campos `renewed_from uuid`, `renewal_count int`; em `invoices` os campos `boleto_line text`, `boleto_url text`, `period_start/period_end date`. Status de pagamento derivado das faturas do contrato.
- `useQuotes.convertToContract` passa a copiar obra/coordenadas/descontos/cobrança para os novos campos de contrato.
- Renovação: atualiza `end_date` (+ duração original), incrementa `renewal_count`, cria fatura do novo período.
- Painel de vencimentos: consulta contratos `ativo` por `end_date`, sem nova tabela.
- Boleto bancário automático (registrado no banco) exige integração com um provedor de cobrança; nesta etapa fica manual (colar linha/link) e pode ser automatizado depois.

## Ordem de entrega
Fase 1 e 2 primeiro (nesta rodada), depois 3, 4 e 5, testando cada uma antes de seguir.
