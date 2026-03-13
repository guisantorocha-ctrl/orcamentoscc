
## Contexto Completo

O projeto já tem:
- `QuoteModal.tsx` com lógica de seleção de cliente, desconto, template de mensagem, compartilhamento de imagens e botão WhatsApp
- O plano anterior aprovado previa criar um `QuotePDFModal.tsx` (ainda não implementado) com geração de PDF via `jspdf`
- O usuário agora quer também **um botão para enviar o PDF pelo WhatsApp**

## O que será feito

### 1. Instalar `jspdf` + `jspdf-autotable`
Bibliotecas client-side para geração de PDF no browser, sem backend.

### 2. Novo tipo `QuotePDFData` em `src/types/equipment.ts`
```
interface QuotePDFData {
  // Cliente
  clientName: string
  clientAddress: string
  clientPhone: string
  clientEmail: string
  clientContact: string
  // Obra
  workName: string
  workContact: string
  workPhone: string
  workAddress: string
  startDate: string
  endDate: string
  // Comercial
  deliveryCost: number
  pickupCost: number
  movingPartsCost: number
  paymentMethod: string
  validityDays: number
  observations: string
}
```

### 3. Novo componente `src/components/QuotePDFModal.tsx`

Modal em duas partes:

**Parte 1 — Formulário** (pré-preenchido com cliente selecionado):
- Seção Cliente: Nome, Endereço, Telefone, E-mail, Solicitado por
- Seção Obra: Nome, Contato, Telefone, Endereço, Período (data início/fim)
- Seção Valores extras: Deslocamento entrega, Deslocamento retirada, Partes móveis, Forma de pagamento, Validade

**Parte 2 — Ações no rodapé**:
- Botão **"Baixar PDF"** — gera e faz download direto
- Botão **"Enviar pelo WhatsApp"** — gera o PDF, converte para File, usa Web Share API com `navigator.share({ files: [pdfFile], text: mensagem })`. Fallback: se `canShare` não suportar, abre `wa.me` com texto do orçamento e instrui o usuário a anexar o PDF manualmente

### 4. Estrutura do PDF gerado (espelhando o exemplo)

```
CABEÇALHO
  Nome da loja | endereço/contato das configurações

ORÇAMENTO Nº XXXX           DATA: dd/mm/yyyy    VALIDADE: N dias

I - CLIENTE
  Nome | Endereço | Tel | E-mail | Solicitado por

II - OBRA  
  Nome | Contato | Tel | Endereço | Período: xx/xx a xx/xx

III - CONDIÇÕES COMERCIAIS
  Tabela: Qtde | Descrição | Período | Unitário | Subtotal
  ─────────────────────────────────────────────
  Subtotal locação
  Deslocamento entrega        R$ xxx
  Deslocamento retirada       R$ xxx
  Partes móveis               R$ xxx
  Desconto (se houver)       -R$ xxx
  ═══════════════════════════════════
  TOTAL GERAL                 R$ xxx

IV - OBSERVAÇÕES
  [texto configurável]

Assinaturas: Locador / Locatária
```

### 5. Integração no `QuoteModal.tsx`

Adicionar botão "📄 Gerar PDF" na área de ações (ao lado dos botões existentes Copiar / Enviar WhatsApp). Ao clicar, abre o `QuotePDFModal` passando: `items`, `settings`, `discount`, e `selectedClient` como valores iniciais.

### Arquivos alterados

| Arquivo | O que muda |
|---|---|
| `package.json` | Adicionar `jspdf` e `jspdf-autotable` |
| `src/types/equipment.ts` | Adicionar interface `QuotePDFData` |
| `src/components/QuotePDFModal.tsx` | Criar componente (formulário + geração PDF + envio WhatsApp) |
| `src/components/QuoteModal.tsx` | Adicionar botão "Gerar PDF" que abre `QuotePDFModal` |

### Sobre o envio do PDF pelo WhatsApp

O WhatsApp Web/app **não aceita arquivos via link** (`wa.me` só aceita texto). A estratégia será:
1. Gerar o PDF em memória como `Blob`
2. Tentar `navigator.share({ files: [pdfFile], text: ... })` — funciona no **celular** (Android/iOS com Chrome/Safari)
3. Se não suportado (desktop): baixar automaticamente o PDF + abrir WhatsApp com a mensagem de texto, com aviso "Anexe o PDF que foi baixado"

Isso cobre todos os dispositivos de forma transparente.
