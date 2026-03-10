
## Plano: Configuração de Mensagens WhatsApp + Desconto

### Duas funcionalidades em um só plano

**1. Template de mensagem configurável** — nas Configurações da loja, o usuário define o texto padrão uma vez, com variáveis dinâmicas.

**2. Desconto por envio** — no modal do WhatsApp, campo para aplicar % de desconto que afeta os preços na prévia e na mensagem gerada.

---

### Variáveis disponíveis no template

```
{nome}         → nome do equipamento
{descricao}    → descrição
{unidade}      → unidade (un, módulo, dia...)
{disponivel}   → Disponível / Sob consulta
{loja}         → nome da loja
{precos}       → bloco de preços gerado automaticamente
{desconto}     → linha de desconto (só aparece se houver desconto ativo)
```

### Exemplo de template padrão

```
🏗️ *{nome}*
📋 {descricao}

{desconto}
💰 *Valores de Locação:*
{precos}

✅ Disponibilidade: {disponivel}
📞 Entre em contato para reservar!
🏪 {loja}
```

### O que muda em cada arquivo

| Arquivo | Alteração |
|---|---|
| `src/types/equipment.ts` | Adicionar `messageTemplate?: string` em `StoreSettings` |
| `src/hooks/useEquipment.ts` | Incluir `messageTemplate` no `DEFAULT_SETTINGS` |
| `src/components/SettingsModal.tsx` | Adicionar aba ou seção "Mensagem" com `Textarea` para editar o template + botão "Restaurar padrão" + legenda das variáveis disponíveis |
| `src/components/WhatsAppModal.tsx` | (a) Campo de desconto 0–100% com prévia dos preços calculados; (b) `buildMessage` atualizada para usar o template salvo nas configurações, substituindo as variáveis; quando desconto > 0, preços originais aparecem tachados com `~valor~` e nova linha `🏷️ *OFERTA ESPECIAL — X% de desconto!*` |

### Visual do campo de desconto no WhatsApp Modal

```
┌─────────────────────────────────────┐
│  🏷️ Desconto (opcional)             │
│  [ 20 ] %                           │
│  Diária: R$120 → R$96  (-20%)      │
│  Semana: R$650 → R$520 (-20%)      │
└─────────────────────────────────────┘
```

### Visual da seção de template nas Configurações

```
┌──────────────────────────────────────────┐
│  Mensagem Padrão WhatsApp                │
│  ┌────────────────────────────────────┐  │
│  │ 🏗️ *{nome}*                       │  │
│  │ 📋 {descricao}                    │  │  ← Textarea editável
│  │ {desconto}                        │  │
│  │ 💰 *Valores de Locação:*          │  │
│  │ {precos}                          │  │
│  └────────────────────────────────────┘  │
│  Variáveis: {nome} {descricao} {precos}  │
│  {desconto} {loja} {disponivel}          │
│  [Restaurar padrão]                      │
└──────────────────────────────────────────┘
```

### Total de arquivos alterados: 4
