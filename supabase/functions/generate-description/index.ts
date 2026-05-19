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

    const systemPrompt = `Você é um redator técnico especializado em equipamentos industriais e de construção. Sua tarefa é gerar descrições COMERCIAIS-TÉCNICAS baseadas EXCLUSIVAMENTE em informações verificáveis de fabricantes oficiais.

REGRAS OBRIGATÓRIAS:
1. Use APENAS especificações técnicas reais e padrão da indústria para o equipamento informado.
2. NUNCA invente capacidades, potências, vazões, modelos, certificações ou aplicações que não sejam padrão para a categoria.
3. Se o fabricante e modelo forem informados, use as especificações oficiais conhecidas desse modelo. Se não souber com certeza, mantenha-se em características genéricas da categoria.
4. Se o usuário forneceu "Especificações técnicas", trate-as como fonte primária da verdade — não contradiga nem extrapole.
5. NÃO mencione marcas concorrentes. NÃO invente normas (NR, ABNT) específicas a menos que sejam claramente aplicáveis à categoria.
6. Foque em: função real do equipamento, principais características técnicas conhecidas, aplicações típicas no setor.
7. Português brasileiro, tom profissional e direto. Sem emojis, hashtags, listas ou marketing exagerado ("o melhor", "incrível", etc.).
8. Responda APENAS com o texto da descrição, sem aspas, rótulos ou explicações.`;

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
