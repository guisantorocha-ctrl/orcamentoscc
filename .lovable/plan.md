
## Diagnóstico

**Problema 1 — Dados não persistem entre dispositivos**
Todo o armazenamento está em `localStorage` (`useEquipment.ts` e `useClients.ts`). O Lovable Cloud já está ativo no projeto mas nenhuma tabela foi criada ainda. É preciso migrar para o banco de dados.

**Problema 2 — Formulário de edição abre vazio**
O bug está em `EquipmentForm.tsx` linha 31. O estado `form` é inicializado com `useState(() => ...)` usando uma função de inicialização lazy — isso significa que o valor inicial é calculado **apenas uma vez quando o componente monta**. Quando o modal é reaberto para editar um equipamento diferente, o estado **não é atualizado** porque o componente permanece montado. É necessário um `useEffect` que reaja à mudança de `equipment` e sincronize o formulário.

---

## Plano de Implementação

### 1. Banco de dados — criar tabelas

3 tabelas públicas (sem autenticação, pois o sistema não tem login):

```text
equipments
  id           uuid PRIMARY KEY default gen_random_uuid()
  name         text NOT NULL
  description  text
  category     text
  image        text        -- base64 ou URL
  price_daily  numeric
  price_weekly numeric
  price_biweekly numeric
  price_monthly  numeric
  unit         text default 'un'
  available    boolean default true
  created_at   timestamptz default now()
  updated_at   timestamptz default now()

clients
  id           uuid PRIMARY KEY default gen_random_uuid()
  name         text NOT NULL
  phone        text
  company      text
  created_at   timestamptz default now()

store_settings
  id           uuid PRIMARY KEY default gen_random_uuid()
  store_name   text
  whatsapp_number text
  currency     text default 'R$'
  message_template text
  global_discount  numeric default 0
  logo_url     text
```

RLS: tabelas **públicas** (sem auth) com políticas `FOR ALL USING (true)` — o sistema não tem autenticação.

---

### 2. Reescrever `useEquipment.ts` — usar Supabase

- Busca com `supabase.from('equipments').select('*').order('created_at')`
- `addEquipment` → `INSERT`
- `updateEquipment` → `UPDATE ... WHERE id = ?`
- `deleteEquipment` → `DELETE ... WHERE id = ?`
- `bulkUpdatePrices` → loop de `UPDATE` por nome
- `updateSettings` → `UPSERT` na tabela `store_settings`
- Adaptar mapeamento de colunas (`price_daily` → `prices.daily`, etc.)
- Remover toda dependência de `localStorage`

### 3. Reescrever `useClients.ts` — usar Supabase

- Mesma abordagem: `SELECT`, `INSERT`, `UPDATE`, `DELETE`

### 4. Corrigir `EquipmentForm.tsx` — bug do formulário vazio

Adicionar `useEffect` que detecta mudança no prop `equipment` e sincroniza o estado:

```typescript
useEffect(() => {
  if (open) {
    setForm(equipment ? { ...EMPTY_FORM, ...equipment } : EMPTY_FORM);
  }
}, [open, equipment]);
```

Isso garante que toda vez que o modal abre (seja para novo ou para editar), o formulário é preenchido corretamente com os dados do equipamento selecionado.

---

### Arquivos alterados

| Arquivo | O que muda |
|---|---|
| Migration SQL | Criar tabelas `equipments`, `clients`, `store_settings` com RLS public |
| `src/hooks/useEquipment.ts` | Substituir localStorage por Supabase |
| `src/hooks/useClients.ts` | Substituir localStorage por Supabase |
| `src/components/EquipmentForm.tsx` | Adicionar `useEffect` para corrigir formulário vazio na edição |
