import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

const SIZE_INSTRUCTIONS: Record<string, string> = {
  small: 'Uma descrição curta de até 1 frase (máx. 120 caracteres).',
  medium: 'Uma descrição de 2 a 3 frases (máx. 280 caracteres).',
  large: 'Uma descrição detalhada de 4 a 6 frases destacando características técnicas, aplicações e diferenciais (máx. 600 caracteres).',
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
    const extra = String(body?.context || '').trim();

    if (!name) {
      return new Response(JSON.stringify({ error: 'Nome do equipamento é obrigatório' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const sizeInstruction = SIZE_INSTRUCTIONS[size] || SIZE_INSTRUCTIONS.medium;

    const systemPrompt = `Você é especialista em locação de equipamentos para construção e eventos. Gere descrições comerciais em português brasileiro, claras, profissionais e diretas. Sem emojis, sem hashtags, sem listas. Apenas o texto da descrição, sem aspas ou rótulos.`;

    const userPrompt = `Gere uma descrição comercial para o seguinte equipamento de locação:

Nome: ${name}
${category ? `Categoria: ${category}` : ''}
${extra ? `Observações: ${extra}` : ''}

Tamanho desejado: ${sizeInstruction}

Responda APENAS com o texto da descrição.`;

    const aiResp = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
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
