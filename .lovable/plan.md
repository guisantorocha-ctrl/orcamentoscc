# Transformar o sistema em SaaS (assinatura para locadoras)

## Objetivo
Vender acesso mensal ao sistema para outras locadoras de equipamentos. Cada locadora tem sua empresa, seus usuários e seus dados separados.

## Etapas

### 1. Empresas (base de tudo)
- Cada cadastro novo cria uma **empresa** (locadora) com nome, CNPJ e logo.
- O dono convida funcionários (vendedor, financeiro, operacional) para a mesma empresa.
- Clientes, contratos, faturas, CRM, preços e configurações passam a pertencer à empresa, não mais a um usuário só.
- Os dados atuais da sua loja são migrados para a sua empresa, sem perda.

### 2. Planos e período de teste
- Três planos (ex.: Básico, Profissional, Completo), com limite de usuários e de recursos (CRM/IA, WhatsApp).
- 14 dias grátis para cada nova locadora.
- Ao vencer o teste ou a mensalidade, o sistema avisa e depois bloqueia o uso (dados ficam guardados).

### 3. Cobrança da mensalidade
- Tela "Meu plano" com plano atual, vencimento e botão para pagar.
- Forma de cobrança a definir (ver pergunta): Pix manual com confirmação pelo dono do sistema, ou cobrança automática.

### 4. Painel do dono do SaaS (você)
- Lista de todas as locadoras assinantes, status (teste, ativa, atrasada, bloqueada), receita mensal.
- Liberar, bloquear ou estender teste com um clique.

### 5. Página de vendas e cadastro
- Página pública apresentando o sistema, planos e preços, com botão "Testar grátis".
- Cadastro guiado: dados da empresa, logo, primeira configuração.

## Ordem de execução
1 → 2 → 4 → 3 → 5. A etapa 1 é a mais delicada (mexe em todos os dados) e será feita e testada antes das outras.

## Detalhes técnicos
- Nova tabela `organizations` + `organization_members` (papel por empresa); coluna `organization_id` em todas as tabelas de dados, com backfill a partir do `user_id` atual.
- RLS reescrita para "membro da empresa" via função security definer `is_org_member(org_id)`; papéis continuam em tabela separada.
- Catálogo de equipamentos hoje é compartilhado entre lojas: passa a ser por empresa (cada locadora tem o seu).
- Tabela `subscriptions` (plano, status, trial_ends_at, current_period_end); guard no app bloqueia rotas quando expirado.
- Papel global `super_admin` para o painel do dono.
