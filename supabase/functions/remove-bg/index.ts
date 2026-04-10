const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

async function removeWithRemoveBg(base64Data: string, apiKey: string): Promise<string | null> {
  const formData = new FormData();
  formData.append('image_file_b64', base64Data);
  formData.append('size', 'auto');

  const response = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: { 'X-Api-Key': apiKey },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Remove.bg error:', response.status, errorText);
    return null;
  }

  const pngBuffer = await response.arrayBuffer();
  const uint8 = new Uint8Array(pngBuffer);
  let binary = '';
  for (let i = 0; i < uint8.byteLength; i++) {
    binary += String.fromCharCode(uint8[i]);
  }
  return btoa(binary);
}

async function removeWithLovableAI(imageBase64: string, lovableApiKey: string, model = 'google/gemini-3-pro-image-preview'): Promise<string | null> {
  // Ensure we have a proper data URL
  const imageUrl = imageBase64.startsWith('data:')
    ? imageBase64
    : `data:image/png;base64,${imageBase64}`;

  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${lovableApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Remove the background from this image. Replace the background with a plain solid white background (#FFFFFF). Keep the main subject/object intact with clean edges. The entire background must be pure white. Output ONLY the resulting image, no text.',
            },
            {
              type: 'image_url',
              image_url: { url: imageUrl },
            },
          ],
        },
      ],
      modalities: ['image', 'text'],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Lovable AI error:', response.status, errorText);
    return null;
  }

  const data = await response.json();
  const imageResult = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

  if (!imageResult) {
    console.error('Lovable AI: no image in response');
    return null;
  }

  // Extract base64 from data URL
  const base64Match = imageResult.match(/^data:image\/[a-z]+;base64,(.+)$/);
  return base64Match ? base64Match[1] : imageResult;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64, method } = await req.json();
    if (!imageBase64) {
      return new Response(JSON.stringify({ error: 'imageBase64 is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const base64Data = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
    let resultBase64: string | null = null;
    let usedMethod = '';
    const preferredMethod = method || 'removebg';
    const geminiModel = preferredMethod === 'gemini-flash'
      ? 'google/gemini-3.1-flash-image-preview'
      : 'google/gemini-3-pro-image-preview';

    if (preferredMethod === 'removebg') {
      // Try Remove.bg first, fallback to Gemini
      const removeBgKey = Deno.env.get('REMOVE_BG_API_KEY');
      if (removeBgKey) {
        resultBase64 = await removeWithRemoveBg(base64Data, removeBgKey);
        if (resultBase64) usedMethod = 'remove.bg';
      }
      if (!resultBase64) {
        const lovableKey = Deno.env.get('LOVABLE_API_KEY');
        if (lovableKey) {
          console.log('Falling back to Lovable AI');
          resultBase64 = await removeWithLovableAI(imageBase64, lovableKey, geminiModel);
          if (resultBase64) usedMethod = 'lovable-ai';
        }
      }
    } else {
      // Gemini preferred (pro or flash)
      const lovableKey = Deno.env.get('LOVABLE_API_KEY');
      if (lovableKey) {
        resultBase64 = await removeWithLovableAI(imageBase64, lovableKey, geminiModel);
        if (resultBase64) usedMethod = preferredMethod === 'gemini-flash' ? 'lovable-ai-flash' : 'lovable-ai';
      }
      // Fallback to Remove.bg
      if (!resultBase64) {
        const removeBgKey = Deno.env.get('REMOVE_BG_API_KEY');
        if (removeBgKey) {
          resultBase64 = await removeWithRemoveBg(base64Data, removeBgKey);
          if (resultBase64) usedMethod = 'remove.bg';
        }
      }
    }

    if (!resultBase64) {
      return new Response(JSON.stringify({ error: 'SERVICE_UNAVAILABLE', fallback: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ resultBase64, method: usedMethod }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Unexpected error:', err);
    return new Response(JSON.stringify({ error: String(err), fallback: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
