
## Contexto técnico importante

O WhatsApp **não permite** que aplicações web acessem sua lista de contatos — isso é uma restrição do próprio WhatsApp e dos navegadores por segurança. O que qualquer ferramenta web faz (inclusive o próprio WhatsApp Web) é abrir o app com um número pré-definido via link `wa.me/{número}`.

**A solução viável:** Criar uma agenda de clientes dentro do sistema. Você salva os clientes com nome + telefone uma vez, e daí em diante ao clicar em WhatsApp numa máquina, você vê a lista, clica no cliente e o WhatsApp já abre direto para aquela pessoa com o orçamento.

---

## Plano de Implementação

### 1. Novo tipo `Client` em `src/types/equipment.ts`
```
interface Client {
  id: string
  name: string
  phone: string       // ex: 5511999999999
  company?: string    // obra/empresa (opcional)
  createdAt: string
}
```

### 2. Novo hook `src/hooks/useClients.ts`
- Persiste lista de clientes no `localStorage` (`clients_catalog`)
- Funções: `addClient`, `updateClient`, `deleteClient`

### 3. Novo modal `src/components/ClientsModal.tsx`
- Lista de clientes com busca
- Adicionar / editar / excluir contatos
- Acessível via botão "Clientes" no header

### 4. Atualizar `WhatsAppModal.tsx`
Novo fluxo visual:
```
┌─────────────────────────────────┐
│  🏗️ Betoneira 400L              │  ← prévia do equipamento
├─────────────────────────────────┤
│  Buscar cliente...  [+ Novo]    │  ← campo de busca na agenda
│  ○ João Silva  (11) 99999-9999  │
│  ○ Obra Coelho Neto  (11) ...   │  ← lista clicável
│  ○ Maria Construtora ...        │
├─────────────────────────────────┤
│  ou digitar número manualmente  │  ← fallback para número avulso
├─────────────────────────────────┤
│ [Copiar msg]  [Abrir WhatsApp ▶]│
└─────────────────────────────────┘
```

### 5. Atualizar `Index.tsx` (header)
- Adicionar botão **"Clientes"** com ícone `Users` ao lado do botão "Configurações"
- Passar `clients`, `addClient`, etc. para os modais

### Arquivos alterados
| Arquivo | Ação |
|---|---|
| `src/types/equipment.ts` | Adicionar interface `Client` |
| `src/hooks/useClients.ts` | Criar hook de gerenciamento de clientes |
| `src/components/ClientsModal.tsx` | Criar modal de agenda de clientes |
| `src/components/WhatsAppModal.tsx` | Adicionar seletor de cliente com busca |
| `src/pages/Index.tsx` | Adicionar botão Clientes + conectar props |
