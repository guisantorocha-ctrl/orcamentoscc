# Emissão direta de contrato

Nova tela para emitir contrato para o cliente sem precisar criar orçamento antes, com endereço da obra no mapa, itens de locação e venda, período e descontos.

## Botão no topo

Na barra superior da tela principal (e no Dashboard) entra o botão **Emitir contrato**, levando para `/contratos/novo`.

## Tela "Emitir contrato"

Um fluxo em blocos, tudo na mesma página:

1. **Cliente** — buscar cliente já cadastrado ou cadastrar rapidamente (nome, telefone, CPF/CNPJ, endereço).
2. **Obra / residência** — nome da obra, contato e telefone no local, endereço completo com busca por CEP e campo de busca de endereço no Google Maps; mapa interativo onde é possível arrastar o marcador para ajustar o ponto exato. As coordenadas ficam salvas e aparecem no contrato, igual ao modelo enviado.
3. **Equipamentos** — busca no catálogo, com abas Locação e Venda. Para locação: quantidade e período (Diária, Semana, Quinzena, Mensal). Para venda: quantidade na forma de cobrança do item (unidade, mm, cm, m). Mostra o estoque disponível no período escolhido.
4. **Descontos** — desconto em porcentagem por item, direto na linha, mais um desconto geral do contrato. O preço final aparece já com desconto aplicado.
5. **Período e valores** — data de início e fim, período de cobrança, deslocamento de entrega e retirada, forma de pagamento, juros por atraso e observações. Resumo lateral com Subtotal locação, Total venda, deslocamentos e Total geral.
6. **Emitir** — gera o contrato numerado (CTR-ANO-0000), reserva os itens e abre a visualização do contrato.

## Contrato gerado (modelo baseado no PDF enviado)

Documento em duas vias (Via Loja e Via Cliente), com: cabeçalho da loja com logo, dados e horário; número do contrato, data e responsável; dados do cliente; quadro do endereço da obra com coordenadas; tabela de itens com código, descrição, valor unitário e total; bloco de totais; juros e correção monetária; cláusulas de recebimento e responsabilidade do locatário; observações e forma de pagamento; campos de assinatura do locatário e da locadora; e nota promissória no rodapé. Botões para imprimir/salvar em PDF e enviar por WhatsApp.

Os textos fixos do contrato (cláusulas, juros, correção, avisos) ficam editáveis em Configurações, para cada loja ajustar ao seu negócio.

## Lista de contratos

Tela `/contratos` com os contratos emitidos, busca, filtros por situação (ativo, finalizado, cancelado) e acesso ao documento.

## Detalhes técnicos

- Migração: adicionar em `contracts` os campos de obra (nome, contato, telefone, endereço, latitude, longitude), `discount_percent`, `delivery_cost`, `pickup_cost`, `payment_method`, `billing_period`, `interest_rate`, `observations`; em `contract_items`, `discount_percent`. GRANTs e RLS por `user_id` seguindo o padrão atual.
- Novo hook `useContracts` (listar, criar contrato direto com itens, atualizar situação) reaproveitando a RPC `next_doc_number` com prefixo `CTR`.
- Novos arquivos: `src/pages/ContractNewPage.tsx`, `src/pages/ContractsPage.tsx`, `src/components/ContractPDFModal.tsx`, `src/hooks/useContracts.ts`; rotas protegidas em `App.tsx` com `RoleGuard`.
- Google Maps: conectar o conector Google Maps Platform; autocomplete e geocodificação por função de backend, mapa renderizado com a chave de navegador.
- Disponibilidade dos itens via RPC `equipment_reserved_qty` já existente.
