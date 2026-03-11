

## Plano — Personalizar texto do orçamento + enviar imagens

### Problema 1: Personalizar o texto do orçamento (QuoteModal)

O texto do orçamento é gerado pela função `buildQuoteMessage` com formato fixo. Preciso criar um **template personalizável para orçamentos**, similar ao que já existe para o WhatsApp individual.

**Abordagem:**
- Adicionar campo `quoteTemplate` na interface `StoreSettings` e na tabela `store_settings` (migration)
- Criar um template padrão (`DEFAULT_QUOTE_TEMPLATE`) com variáveis como `{loja}`, `{itens}`, `{desconto}`, `{total}`
- Adicionar uma nova aba nas Configurações ("Template Orçamento") para editar esse template
- Atualizar `buildQuoteMessage` para usar o template personalizado

### Problema 2: Enviar imagens dos equipamentos junto com o orçamento

Atualmente o QuoteModal não oferece opção de compartilhar imagens. Preciso adicionar:

**Abordagem:**
- Botão "Compartilhar com imagens" usando a Web Share API (`navigator.share` com `files[]`)
- Converter as imagens base64 dos equipamentos em `File` objects (reutilizar `base64ToFile` do WhatsAppModal)
- Botão "Baixar imagens" como fallback para dispositivos sem suporte à Web Share API
- Exibir essa seção apenas quando há itens com imagem

### Arquivos alterados

| Arquivo | Alteração |
|---|---|
| Migration SQL | Adicionar coluna `quote_template` à tabela `store_settings` |
| `src/types/equipment.ts` | Adicionar `quoteTemplate` a `StoreSettings` + `DEFAULT_QUOTE_TEMPLATE` |
| `src/components/SettingsModal.tsx` | Nova aba "Template Orçamento" com editor e variáveis |
| `src/components/QuoteModal.tsx` | Usar template customizável + seção de compartilhamento de imagens |
| `src/hooks/useEquipment.ts` | Mapear `quote_template` no load/save de settings |

