import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

const SIZE_INSTRUCTIONS: Record<string, string> = {
  small: 'Descrição curta de 1 frase (máx. 120 caracteres).',
  medium: 'Descrição de 2 a 3 frases (máx. 280 caracteres).',
  large: 'Descrição detalhada de 4 a 6 frases (máx. 600 caracteres).',
};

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

    if (!name) {
      return new Response(JSON.stringify({ error: 'Nome do equipamento é obrigatório' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const sizeInstruction = SIZE_INSTRUCTIONS[size] || SIZE_INSTRUCTIONS.medium;

    const systemPrompt = `Você é um redator técnico de equipamentos industriais e de construção. Gere descrições OBJETIVAS, baseadas SOMENTE em dados técnicos verificáveis do fabricante.

FORMATO OBRIGATÓRIO:
- Liste apenas as CARACTERÍSTICAS TÉCNICAS principais (potência, capacidade, dimensões, peso, alimentação, etc. — apenas o que for conhecido/fornecido).
- Em seguida, cite BREVEMENTE exemplos de uso/aplicações típicas.
- SEM storytelling, SEM introduções, SEM frases de marketing ("ideal para", "o melhor", "incrível", "versátil"), SEM história ou contexto.
- Direto ao ponto. Português brasileiro, tom técnico.

REGRAS:
1. Use APENAS specs reais; se não souber, omita — nunca invente números, modelos, normas ou certificações.
2. Se o usuário forneceu "Especificações técnicas", são a fonte primária — siga-as.
3. Sem emojis, hashtags ou marcas concorrentes.
4. Responda APENAS com o texto da descrição.`;

    const userPrompt = `Gere a descrição técnica-comercial para locação do seguinte equipamento:

Nome: ${name}
${category ? `Categoria: ${category}` : ''}
${manufacturer ? `Fabricante: ${manufacturer}` : ''}
${model ? `Modelo: ${model}` : ''}
${technicalSpecs ? `\nEspecificações técnicas fornecidas (FONTE PRIMÁRIA — siga rigorosamente):\n${technicalSpecs}` : ''}

Tamanho da descrição: ${sizeInstruction}

Lembre-se: baseie-se SOMENTE em dados técnicos verificáveis. Se faltar informação específica, prefira ser conservador e genérico à categoria do que inventar detalhes.`;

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
    const description = (data?.choices?.[0]?.message?.content || '').trim();

    return new Response(JSON.stringify({ description }), {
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
