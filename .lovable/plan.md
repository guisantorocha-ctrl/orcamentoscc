# Etapa 2 — Autenticação (Admin Único)

A base de auth já existe (`/login`, `useAuth`, rotas protegidas). Vamos consolidá-la como **admin único**, fechando cadastros públicos e adicionando os controles que faltam.

## O que será feito

1. **Fechar cadastros públicos**
   - Desabilitar signup no backend (apenas o admin existente entra).
   - Remover a aba "Cadastre sua loja" da tela `/login`.
   - Manter "Esqueci a senha" funcional.

2. **Sistema de roles (preparado para o futuro)**
   - Criar enum `app_role` (`admin`, `vendedor`, `financeiro`, `operacional`).
   - Criar tabela `user_roles` (separada do profile, padrão seguro).
   - Função `has_role()` SECURITY DEFINER para checagens em RLS.
   - Atribuir automaticamente `admin` ao primeiro usuário (você).
   - Hook `useUserRole()` no frontend para uso futuro nos módulos.

3. **Página de Perfil / Conta**
   - Nova rota `/conta`: trocar senha, ver e-mail, sair.
   - Botão "Sair" e atalho para `/conta` no header.

4. **Página de Reset de Senha**
   - Nova rota pública `/reset-password` (necessária para o fluxo "Esqueci a senha" funcionar de verdade).

5. **Proteção das tabelas existentes**
   - Revisar RLS de `equipments`, `clients`, `store_settings`, `imported_price_rows`: hoje várias estão em modo público (sem auth). Vou trocá-las para exigir usuário autenticado, mantendo o comportamento atual de "admin único" (todos os dados pertencem ao admin logado).

## Detalhes técnicos

- Backend: `supabase.auth.admin` não é usado no client — uso a função `configure_auth` para `disable_signup: true`.
- Migração SQL: enum + `user_roles` + grants + RLS + função `has_role` + trigger que insere `admin` no primeiro signup (caso precise recriar conta).
- Frontend: editar `Login.tsx`, `App.tsx` (novas rotas), criar `AccountPage.tsx`, `ResetPasswordPage.tsx`, hook `useUserRole.ts`.
- Sem mudanças visuais nos módulos atuais — só novos elementos no header.

## Fora do escopo (próximas etapas)
- Criar usuários adicionais com perfis distintos (vendedor/financeiro/operacional) — fica para quando você quiser sair do admin único.
- Permissões granulares por módulo.

Posso seguir?