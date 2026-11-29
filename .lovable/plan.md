# Assinatura do contrato pelo próprio cliente (link + selfie com documento)

## Objetivo
O operador envia um link único pelo WhatsApp; o cliente abre no celular, sem login, confere o contrato, confirma nome e CPF/CNPJ, tira uma selfie segurando o documento, assina com o dedo e finaliza. O contrato muda para "Assinado" no sistema, com folha de evidências no PDF.

## O que o usuário verá

**Na ficha do contrato (/contratos/:id)**
- Botão "Enviar para o cliente assinar": gera o link e abre o WhatsApp com mensagem pronta.
- Botões "Copiar link" e "Gerar novo link" (o anterior deixa de funcionar).
- Selo de situação: Aguardando assinatura / Assinado / Link expirado.
- Depois de assinado: nome, documento, data/hora, selfie e assinatura visíveis apenas para a loja.

**Página pública /assinar/:token (celular primeiro)**
1. Cabeçalho com logo e nome da loja e número do contrato.
2. Resumo: equipamentos, período, endereço da obra, valores.
3. Cláusulas completas em caixa rolável.
4. Nome completo e CPF/CNPJ (pré-preenchidos com o cadastro, editáveis, CPF/CNPJ validado).
5. Selfie segurando o documento pela câmera do celular, com instruções e pré-visualização para refazer.
6. Assinatura com o dedo.
7. Caixa "Li e concordo com todas as cláusulas".
8. "Finalizar assinatura" e tela de confirmação. Link já usado ou expirado mostra aviso claro.

**PDF do contrato**
- Última página: "Folha de evidências da assinatura eletrônica" com signatário, documento, data/hora (Brasília), IP, dispositivo, código de integridade e a selfie.
- Assinatura do cliente no campo do contratante e na nota promissória (como hoje).

## Regras
- Link vale 7 dias e só pode ser usado uma vez.
- Contrato assinado não aceita nova assinatura; gerar novo link só antes de assinar.
- A selfie fica privada: apenas a própria loja vê.
- A assinatura manual atual na loja continua disponível como alternativa.

## Detalhes técnicos
- Migração em `contracts` (colunas novas, anuláveis): `sign_token` (único), `sign_token_expires_at`, `signature_method` ('loja' | 'link'), `signer_selfie_path`, `signer_ip`, `signer_user_agent`, `signed_content_hash`. Mantém `signature_data`, `signer_name`, `signer_doc`, `signed_at`.
- Bucket privado `contract-signatures` (imagens, 8MB). Políticas em storage.objects: leitura só para o dono do contrato (pasta `<user_id>/<contract_id>/`); nenhuma escrita pública direta.
- Edge Function pública `contract-sign` (sem JWT, valida o token no servidor com chave de serviço):
  - `GET ?token=` devolve só os dados do contrato necessários para a página (loja, itens, valores, cláusulas, nome/doc pré-preenchidos); nada de outros contratos ou clientes.
  - `POST` recebe nome, doc, assinatura (data URL) e selfie (base64); valida token, prazo, uso único, tamanho/tipo de imagem e CPF/CNPJ; grava selfie no bucket, registra IP (cabeçalho x-forwarded-for), user-agent, hash SHA-256 do conteúdo do contrato, `signed_at`, `signature_method='link'`, e invalida o token.
- Geração do token no app autenticado (`crypto.randomUUID` + prazo) por update normal sob as políticas atuais do dono.
- Nova rota pública `/assinar/:token` fora do ProtectedRoute/guard de assinatura SaaS; página `src/pages/SignContractPage.tsx` reutilizando `SignaturePad` e o texto das cláusulas extraído de `ContractPDFModal.tsx` para um módulo compartilhado.
- Selfie via `<input type="file" accept="image/*" capture="user">`, reduzida no navegador para ~1280px JPEG antes do envio.
- `ContractDetailPage.tsx`: botões de envio/cópia/novo link, selo e evidências (URL assinada temporária para a selfie).
- `ContractPDFModal.tsx`: folha de evidências.
- Testes: regra de validade do link (expirado, já usado, válido) em `src/lib/` e validação CPF/CNPJ.
- Verificação: fluxo completo no navegador (gerar link → abrir página anônima → assinar com imagem de teste → contrato aparece como assinado com evidências).
