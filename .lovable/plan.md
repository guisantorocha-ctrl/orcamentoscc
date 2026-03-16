
## Objetivo
Quando o usuário faz upload de uma imagem de equipamento no `EquipmentForm`, abrir um **editor de imagem embutido** que:
1. Remove o fundo da imagem automaticamente via IA
2. Coloca o equipamento centralizado em fundo branco (canvas 1:1)
3. Permite ajustar **rotação** e **escala** do equipamento
4. Confirma e salva o resultado como base64 no formulário

---

## Arquitetura

### Remoção de fundo — API via Edge Function

A remoção de fundo exige uma API externa. Usaremos a **Remove.bg API** (serviço especializado, gratuito para 50 imagens/mês).

- Criar Edge Function `supabase/functions/remove-bg/index.ts`
- Recebe a imagem em base64, chama a API Remove.bg, devolve PNG com transparência
- A chave da API Remove.bg será armazenada como secret no Lovable Cloud

### Novo componente `ImageEditorModal.tsx`

Abre depois do upload da imagem (ou quando clicar em "Editar imagem"):

```
┌─────────────────────────────────────────┐
│  Editar Imagem do Equipamento           │
├─────────────────────────────────────────┤
│  [Loading: Removendo fundo...]          │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │       CANVAS PREVIEW            │    │
│  │  (fundo branco, equip. centrado)│    │
│  └─────────────────────────────────┘    │
│                                         │
│  Rotação:  [ ◀  ────●──────  ▶ ] 0°    │
│  Escala:   [ ◀  ──────●────  ▶ ] 100%  │
│                                         │
│  [Cancelar]          [Usar esta imagem] │
└─────────────────────────────────────────┘
```

**Funcionamento interno (Canvas API):**
1. Recebe o PNG sem fundo da Edge Function
2. Desenha num canvas 800×800 com fundo branco
3. Calcula o bounding box do conteúdo visível (pixels não-transparentes) para centralizar automaticamente
4. Aplica rotação e escala em tempo real via `ctx.translate + rotate + scale`
5. No "Usar esta imagem": exporta canvas como `toDataURL('image/jpeg', 0.92)` e passa para o `EquipmentForm`

### Integração no `EquipmentForm.tsx`

- Após o `FileReader` carregar a imagem, abre o `ImageEditorModal` em vez de salvar direto
- Botão adicional "✏️ Editar" sobre a imagem já salva para reabrir o editor

---

## Arquivos

| Arquivo | O que muda |
|---|---|
| `supabase/functions/remove-bg/index.ts` | Nova Edge Function que chama Remove.bg API |
| `supabase/config.toml` | Registrar a função `remove-bg` |
| `src/components/ImageEditorModal.tsx` | Novo componente: editor com canvas, sliders de rotação/escala |
| `src/components/EquipmentForm.tsx` | Abrir `ImageEditorModal` após upload, botão "Editar" na imagem existente |

### Sobre o secret
A Remove.bg API requer uma chave. Será pedida ao usuário via `add_secret` após a aprovação do plano, antes de implementar.

---

## Fluxo completo
1. Usuário clica na área de foto → seleciona arquivo
2. Imagem é enviada para a Edge Function `remove-bg`
3. Edge Function chama Remove.bg → devolve PNG transparente
4. `ImageEditorModal` abre com a imagem sem fundo sobre canvas branco
5. Usuário ajusta rotação (−180° a 180°) e escala (20% a 200%) com sliders
6. Clica "Usar esta imagem" → canvas exportado como JPEG e salvo no formulário
