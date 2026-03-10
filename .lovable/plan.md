
## Orçamento com Múltiplos Equipamentos

### Conceito

Criar um modo "Orçamento" separado do modal existente. O usuário seleciona equipamentos na tela principal e monta um carrinho de itens, cada um com período e quantidade. No final, gera uma mensagem única consolidada com todos os itens e o total.

### Fluxo de uso

```
[Tela principal]
  → Cada card ganha botão "+ Orçamento" (além do WhatsApp individual)
  → Barra flutuante aparece no rodapé ao adicionar itens: "3 itens no orçamento [Ver Orçamento]"

[Modal de Orçamento]
  ┌─────────────────────────────────────┐
  │  📋 Montar Orçamento                │
  ├─────────────────────────────────────┤
  │  Betoneira 400L      Quinzena  [2] │ ← qtde + período por item
  │  R$ 1.100 × 2 = R$ 2.200          │
  │  Andaime Tubular     Semana    [5] │
  │  R$ 80 × 5 = R$ 400               │
  │  [✕ remover]                       │
  ├─────────────────────────────────────┤
  │  🏷️ Desconto: [0]%                 │
  ├─────────────────────────────────────┤
  │  TOTAL: R$ 2.600,00                │
  ├─────────────────────────────────────┤
  │  [seletor de cliente / número]      │
  ├─────────────────────────────────────┤
  │  [Copiar]  [Abrir WhatsApp ▶]      │
  └─────────────────────────────────────┘
```

### Mensagem gerada (exemplo)

```
📋 *ORÇAMENTO — Nome da Loja*

🏗️ *Betoneira 400L* (Quinzena × 2)
  💰 R$ 1.100,00/un × 2 = *R$ 2.200,00*

🏗️ *Andaime Tubular* (Semana × 5)
  💰 R$ 80,00/módulo × 5 = *R$ 400,00*

🏷️ *DESCONTO: 10%*

💵 *TOTAL: R$ 2.340,00*

📞 Entre em contato para reservar!
🏪 Nome da Loja
```

### Arquivos alterados

| Arquivo | O que muda |
|---|---|
| `src/types/equipment.ts` | Novo tipo `QuoteItem { equipment, period, qty }` |
| `src/components/EquipmentCard.tsx` | Novo botão `+ Orçamento` ao lado do WhatsApp |
| `src/components/QuoteModal.tsx` | **Novo** — modal completo do orçamento multi-equipamento |
| `src/pages/Index.tsx` | Estado `quoteItems[]`, barra flutuante no rodapé, abrir `QuoteModal` |

### Detalhes técnicos

- `QuoteItem`: `{ equipmentId, equipment: Equipment, period: 'daily'|'weekly'|'biweekly'|'monthly', qty: number }`
- A barra flutuante no rodapé aparece com `fixed bottom-0` quando `quoteItems.length > 0`, mostrando contagem e total parcial
- O `QuoteModal` reutiliza o mesmo seletor de cliente/número do `WhatsAppModal` (código extraído ou duplicado com ajuste)
- A função `buildQuoteMessage` monta a mensagem consolidada com todos os itens, desconto global e total
- Ao abrir o WhatsApp individual (botão no card), continua funcionando normalmente sem interferência
