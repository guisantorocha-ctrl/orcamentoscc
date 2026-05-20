## Problema

A IA está "alucinando" specs técnicas (ex.: lixa 225 mm em uma lixadeira de 180 mm). Modelos de linguagem não têm acesso ao site do fabricante em tempo real — eles geram com base em conhecimento estatístico, e por isso erram detalhes precisos como diâmetro, potência ou vazão.

## Solução: grounding com busca real no site do fabricante

Antes de pedir a descrição para a IA, vamos **buscar e ler as specs oficiais** do equipamento e usar esse texto como fonte primária obrigatória.

### Fluxo proposto

```text
Usuário clica "Gerar com IA"
        │
        ▼
[1] Edge function busca na web:
    "site:<fabricante>.com <modelo>" (Firecrawl Search)
        │
        ▼
[2] Faz scrape da melhor página de produto
    (Firecrawl Scrape → markdown limpo)
        │
        ▼
[3] Envia para Gemini:
    - System: "Use APENAS o texto abaixo. Não invente."
    - Specs oficiais (markdown da página)
    - Nome + modelo + fabricante
        │
        ▼
[4] Validação: confere se números-chave
    da resposta existem no texto-fonte.
    Se não existirem → marca campo
    com aviso "verificar manualmente"
        │
        ▼
Descrição entregue + link da fonte usada
```

### Mudanças concretas

**1. Conectar o Firecrawl** (necessário — é como acessamos o site do fabricante)
   - Connector já existe na Lovable; basta autorizar uma vez.

**2. Atualizar a edge function `generate-description`**
   - Se o campo **Fabricante + Modelo** estiverem preenchidos: roda `firecrawl.search` priorizando o domínio oficial (ex.: `site:bosch.com.br GBS 75 AE`).
   - Faz `firecrawl.scrape` da 1ª URL no formato `markdown` + `summary`.
   - Passa esse texto como **fonte primária** no prompt do Gemini.
   - Se nada for encontrado: retorna aviso ao usuário "Specs do fabricante não encontradas — preencha manualmente o campo de Especificações técnicas para garantir precisão".

**3. Validação anti-alucinação no servidor**
   - Extrai números (mm, W, kg, V) da resposta gerada.
   - Confere se cada um aparece no texto-fonte.
   - Se algum número não bater → adiciona ao final da descrição: `⚠️ Revisar specs no site oficial: <url>`.

**4. UI no formulário do equipamento**
   - Mostrar a **URL da fonte usada** abaixo do campo de descrição depois de gerar (clicável).
   - Botão "Regenerar com outra fonte" caso a URL escolhida esteja errada.
   - Campo opcional "URL do produto no fabricante" — se preenchido, pula a busca e vai direto para o scrape dessa URL (máxima precisão).

### Por que isso resolve

- A IA deixa de "lembrar" specs e passa a **copiar/resumir** do que está escrito no site oficial.
- Quando o fabricante não é encontrado, o sistema **avisa** em vez de inventar.
- A validação numérica funciona como rede de segurança final.

### Detalhes técnicos

- **Firecrawl Search** com `tbs` opcional e `limit: 3`, filtrando por domínio do fabricante quando informado.
- **Firecrawl Scrape** com `formats: ['markdown', 'summary']` e `onlyMainContent: true` para reduzir ruído.
- Custo: ~1 search + 1 scrape por geração (poucos créditos Firecrawl por equipamento).
- Cache: salvar o markdown do fabricante no equipamento (campo `technicalSpecs`) para não rebuscar na próxima edição.

## Pergunta antes de implementar

Quer que eu conecte o **Firecrawl** agora e implemente esse fluxo? Ou prefere uma versão mais simples só com **validação numérica** (sem buscar no site, apenas alertando quando a IA gerar números não confirmados)?