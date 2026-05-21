const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');

const SIZE_INSTRUCTIONS: Record<string, string> = {
  small: 'Máximo 2 linhas. Liste 3-4 specs principais separadas por " • ". Sem aplicações.',
  medium: 'Liste as specs técnicas principais (uma por linha, formato "Spec: valor"). Depois 1 linha curta com aplicações típicas.',
  large: 'Liste TODAS as specs técnicas conhecidas (uma por linha, formato "Spec: valor"). Depois 2 linhas com aplicações típicas.',
};

// ---------- Firecrawl helpers ----------

async function firecrawlSearch(query: string, limit = 3): Promise<Array<{ url: string; title?: string; description?: string }>> {
  if (!FIRECRAWL_API_KEY) return [];
  try {
    const resp = await fetch('https://api.firecrawl.dev/v2/search', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, limit }),
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    const results = data?.data?.web || data?.data || data?.web || [];
    return Array.isArray(results)
      ? results.map((r: any) => ({ url: r.url, title: r.title, description: r.description }))
      : [];
  } catch {
    return [];
  }
}

async function firecrawlScrape(url: string): Promise<{ markdown: string; summary?: string } | null> {
  if (!FIRECRAWL_API_KEY) return null;
  try {
    const resp = await fetch('https://api.firecrawl.dev/v2/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url,
        formats: ['markdown', 'summary'],
        onlyMainContent: true,
      }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const md = (data?.data?.markdown ?? data?.markdown ?? '').toString();
    const summary = (data?.data?.summary ?? data?.summary ?? '').toString();
    if (!md && !summary) return null;
    return { markdown: md, summary };
  } catch {
    return null;
  }
}

// Score a URL on how likely it's an official manufacturer product page
function rankOfficialUrl(url: string, manufacturer: string): number {
  const u = url.toLowerCase();
  const m = manufacturer.toLowerCase().replace(/\s+/g, '');
  let score = 0;
  if (m && u.includes(m)) score += 10;
  if (/mercadolivre|amazon|magazineluiza|olx|leroy|carrefour|americanas|shopee/.test(u)) score -= 5;
  if (/\.br\//.test(u)) score += 2;
  if (/produto|product|datasheet|ficha|manual|spec/.test(u)) score += 1;
  return score;
}

// Extract numeric tokens with units from text (e.g. "180mm", "2000W", "65 J", "30kg")
function extractNumericTokens(text: string): string[] {
  const re = /\b\d+(?:[.,]\d+)?\s?(?:mm|cm|m|kg|g|kw|w|hp|cv|v|hz|a|l|ml|j|rpm|bar|psi|nm|°)\b/gi;
  const set = new Set<string>();
  const matches = text.match(re);
  if (matches) {
    matches.forEach(m => set.add(m.toLowerCase().replace(/\s+/g, '')));
  }
  return Array.from(set);
}

// Check which numeric tokens from the AI output are NOT present in source
function unverifiedTokens(aiText: string, sourceText: string): string[] {
  const sourceNorm = sourceText.toLowerCase().replace(/\s+/g, '');
  return extractNumericTokens(aiText).filter(tok => !sourceNorm.includes(tok));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: 'LOVABLE_API_KEY não configurada' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const name = String(body?.name || '').trim();
    const category = String(body?.category || '').trim();
    const size = String(body?.size || 'medium');
    const manufacturer = String(body?.manufacturer || '').trim();
    const model = String(body?.model || '').trim();
    const technicalSpecs = String(body?.technicalSpecs || body?.context || '').trim();
    const productUrl = String(body?.productUrl || '').trim();

    if (!name) {
      return new Response(JSON.stringify({ error: 'Nome do equipamento é obrigatório' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // -------- Step 1: gather manufacturer source text --------
    let sourceText = technicalSpecs;
    let sourceUrl = '';
    const warnings: string[] = [];

    if (FIRECRAWL_API_KEY) {
      // 1a) explicit URL → scrape it
      if (productUrl) {
        const scraped = await firecrawlScrape(productUrl);
        if (scraped?.markdown) {
          sourceText = `${technicalSpecs}\n\n[Página oficial: ${productUrl}]\n${scraped.summary ? scraped.summary + '\n' : ''}${scraped.markdown.slice(0, 8000)}`;
          sourceUrl = productUrl;
        } else {
          warnings.push('Não foi possível ler a URL informada.');
        }
      }

      // 1b) otherwise, search by manufacturer + model
      if (!sourceUrl && (manufacturer || model)) {
        const query = [manufacturer, model, name, 'ficha técnica especificações'].filter(Boolean).join(' ');
        const results = await firecrawlSearch(query, 5);
        if (results.length > 0) {
          const best = [...results].sort((a, b) => rankOfficialUrl(b.url, manufacturer) - rankOfficialUrl(a.url, manufacturer))[0];
          const scraped = await firecrawlScrape(best.url);
          if (scraped?.markdown) {
            sourceText = `${technicalSpecs}\n\n[Fonte: ${best.url}]\n${scraped.summary ? scraped.summary + '\n' : ''}${scraped.markdown.slice(0, 8000)}`;
            sourceUrl = best.url;
          }
        }
      }
    }

    if (!sourceText) {
      warnings.push('Specs do fabricante não foram encontradas. Preencha o campo "Especificações técnicas" ou informe a URL oficial do produto para garantir precisão.');
    }

    const sizeInstruction = SIZE_INSTRUCTIONS[size] || SIZE_INSTRUCTIONS.medium;

    const systemPrompt = `Você é um redator técnico de equipamentos industriais. Sua função é EXTRAIR e listar specs técnicas a partir de uma fonte fornecida.

REGRAS ABSOLUTAS:
1. Use APENAS números, medidas e specs que aparecem LITERALMENTE no texto-fonte. NUNCA invente valores.
2. Se um valor não está no texto-fonte, NÃO o mencione.
3. NÃO use storytelling, introduções, frases de marketing ("ideal para", "o melhor", "versátil", "incrível") nem história do produto.
4. Formato: lista direta de specs (uma por linha) seguida de breves exemplos de uso típicos da categoria.
5. Português brasileiro, técnico, direto.
6. Sem emojis, hashtags ou marcas concorrentes.
7. Responda APENAS o texto final da descrição.`;

    const userPrompt = `Equipamento:
Nome: ${name}
${category ? `Categoria: ${category}` : ''}
${manufacturer ? `Fabricante: ${manufacturer}` : ''}
${model ? `Modelo: ${model}` : ''}

FONTE TÉCNICA (use APENAS o que estiver aqui — nenhum outro número):
${sourceText || '[Nenhuma fonte fornecida — gere apenas uma frase genérica da categoria, sem números específicos.]'}

Tamanho: ${sizeInstruction}`;

    const aiResp = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!aiResp.ok) {
      const errText = await aiResp.text();
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: 'Limite de requisições atingido. Tente novamente em instantes.' }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (aiResp.status === 402) {
        return new Response(JSON.stringify({ error: 'Créditos da IA esgotados. Adicione créditos no workspace.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: `Falha na IA: ${errText}` }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const data = await aiResp.json();
    let description = (data?.choices?.[0]?.message?.content || '').trim();

    // -------- Step 4: anti-hallucination validation --------
    if (sourceText && description) {
      const unverified = unverifiedTokens(description, sourceText);
      if (unverified.length > 0) {
        warnings.push(`Valores não confirmados na fonte: ${unverified.join(', ')}. Revise no site oficial${sourceUrl ? `: ${sourceUrl}` : ''}.`);
      }
    }

    return new Response(JSON.stringify({
      description,
      sourceUrl: sourceUrl || null,
      warnings,
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
