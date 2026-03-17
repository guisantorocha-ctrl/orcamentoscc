
## Two requests to implement:

### 1. Personalizar cores do sistema
### 2. Reordenar cards (drag-and-drop)
### 3. Reescrever templates WhatsApp (mais profissional, menos emojis)

---

## Feature A — Personalização de Cores

**O que o usuário vê na screenshot**: tema escuro com laranja (#F97316) como cor primária. O sistema usa CSS variables em `src/index.css` (`--primary`, `--background`, `--card`, etc.) e cores dos price-tags (`--price-daily`, `--price-weekly`, etc.).

**Como implementar:**
- Adicionar uma nova aba **"Aparência"** no `SettingsModal.tsx`
- Campos de cor para:
  - Cor principal (primary) — laranja por padrão
  - Cor de fundo (background)
  - Cor dos cards
  - Cores dos 4 price-tags (Diária, Semana, Quinzena, Mensal)
- Salvar no `store_settings` via uma nova coluna `theme_colors` (JSON)
- Ao carregar/salvar, aplicar as cores via `document.documentElement.style.setProperty('--primary', ...)`

**Banco de dados**: adicionar coluna `theme_colors JSONB` na tabela `store_settings`.

**Tipos**: adicionar `themeColors?: ThemeColors` no `StoreSettings`.

---

## Feature B — Reordenar Cards (Drag-and-Drop)

**Como implementar:**
- Usar `@dnd-kit/core` + `@dnd-kit/sortable` (biblioteca leve, sem deps extras)
- Adicionar coluna `sort_order INTEGER` na tabela `equipments` — valor crescente, default `0`
- No `useEquipment.ts`: carregar equipamentos ordenados por `sort_order`, expor função `reorderEquipments(ids: string[])`
- No `Index.tsx`: envolver o grid com `<DndContext>` + `<SortableContext>`
- Cada `EquipmentCard` vira sortable — adicionar um "handle" discreto (ícone de arrastar) no canto superior do card
- Ao soltar: chamar `reorderEquipments` que faz bulk update do `sort_order` no banco
- O reorder só funciona quando **não há filtro de busca/categoria** ativo (mostrar aviso caso contrário)

---

## Feature C — Reescrever Templates WhatsApp

Reescrever as constantes `DEFAULT_MESSAGE_TEMPLATE` e `DEFAULT_QUOTE_TEMPLATE` em `src/types/equipment.ts` para um estilo mais profissional:

**Mensagem avulsa (nova):**
```
*{nome}*
{descricao}

{desconto}*Valores de Locação:*
{precos}

Disponibilidade: {disponivel}
Para mais informações ou reservas, entre em contato.
*{loja}*
```

**Orçamento (novo):**
```
*ORÇAMENTO — {loja}*

{itens}
{desconto}*Total: {total}*

Orçamento válido por 3 dias úteis.
Para confirmar, entre em contato.
*{loja}*
```

Também ajustar a função `buildMessage` em `WhatsAppModal.tsx`:
- `descontoBlock`: remover emoji 🏷️, usar `*OFERTA: −{discount}%*`
- `precosBlock`: remover `→` com emoji, usar formato limpo

E `buildQuoteMessage` em `QuoteModal.tsx`:
- Remover emojis 💰 dos itens
- `descontoBlock` sem 🏷️

---

## Arquivos alterados

| Arquivo | O que muda |
|---|---|
| `src/types/equipment.ts` | Novos templates padrão, novo tipo `ThemeColors`, campo `themeColors` no `StoreSettings` |
| `src/index.css` | Sem mudanças estruturais — cores serão aplicadas via JS |
| `src/hooks/useEquipment.ts` | Ler/salvar `theme_colors` e `sort_order`; função `reorderEquipments` |
| `src/components/SettingsModal.tsx` | Nova aba "Aparência" com color pickers |
| `src/pages/Index.tsx` | DndContext + SortableContext + aviso quando filtrado |
| `src/components/EquipmentCard.tsx` | Adicionar drag handle + props do sortable |
| `src/components/WhatsAppModal.tsx` | Ajustar `buildMessage` e `descontoBlock` |
| `src/components/QuoteModal.tsx` | Ajustar `buildQuoteMessage` e `descontoBlock` |
| Migration SQL | `ALTER TABLE equipments ADD COLUMN sort_order INTEGER DEFAULT 0` + `ALTER TABLE store_settings ADD COLUMN theme_colors JSONB` |

**Bibliotecas**: `@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities`
