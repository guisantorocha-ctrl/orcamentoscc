import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const GOOGLE_MAPS_API_KEY = Deno.env.get("GOOGLE_MAPS_API_KEY");
  if (!LOVABLE_API_KEY || !GOOGLE_MAPS_API_KEY) {
    return json({ error: "Integração de mapas não configurada." }, 500);
  }

  // Autentica o usuário do app antes de gastar chamadas do Google
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: userData } = await supabase.auth.getUser();
  if (!userData?.user) return json({ error: "Não autorizado." }, 401);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Requisição inválida." }, 400);
  }

  const action = String(payload?.action ?? "");
  const headers = {
    Authorization: `Bearer ${LOVABLE_API_KEY}`,
    "X-Connection-Api-Key": GOOGLE_MAPS_API_KEY,
    "Content-Type": "application/json",
  };

  try {
    if (action === "autocomplete") {
      const input = String(payload.input ?? "").slice(0, 200);
      if (input.trim().length < 3) return json({ suggestions: [] });
      const res = await fetch(`${GATEWAY_URL}/places/v1/places:autocomplete`, {
        method: "POST",
        headers: {
          ...headers,
          "X-Goog-FieldMask":
            "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text",
        },
        body: JSON.stringify({
          input,
          sessionToken: payload.sessionToken,
          includedRegionCodes: ["br"],
          languageCode: "pt-BR",
        }),
      });
      if (!res.ok) {
        const details = await res.text();
        console.error(`autocomplete [${res.status}]: ${details}`);
        return json({ error: "Falha na busca de endereço", details }, res.status);
      }
      const data = await res.json();
      const suggestions = (data.suggestions ?? [])
        .map((s: any) => ({
          placeId: s?.placePrediction?.placeId,
          text: s?.placePrediction?.text?.text,
        }))
        .filter((s: any) => s.placeId && s.text)
        .slice(0, 6);
      return json({ suggestions });
    }

    if (action === "details") {
      const placeId = String(payload.placeId ?? "").replace(/[^\w-]/g, "");
      if (!placeId) return json({ error: "Local inválido." }, 400);
      const url = new URL(`${GATEWAY_URL}/places/v1/places/${placeId}`);
      if (payload.sessionToken) url.searchParams.set("sessionToken", String(payload.sessionToken));
      url.searchParams.set("languageCode", "pt-BR");
      const res = await fetch(url.toString(), {
        method: "GET",
        headers: { ...headers, "X-Goog-FieldMask": "id,displayName,formattedAddress,location" },
      });
      if (!res.ok) {
        const details = await res.text();
        console.error(`details [${res.status}]: ${details}`);
        return json({ error: "Falha ao obter o endereço", details }, res.status);
      }
      const d = await res.json();
      return json({
        address: d.formattedAddress ?? d.displayName?.text ?? "",
        lat: d.location?.latitude ?? null,
        lng: d.location?.longitude ?? null,
      });
    }

    if (action === "reverse") {
      const lat = Number(payload.lat);
      const lng = Number(payload.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return json({ error: "Coordenadas inválidas." }, 400);
      const res = await fetch(
        `${GATEWAY_URL}/maps/api/geocode/json?latlng=${lat},${lng}&language=pt-BR`,
        { headers },
      );
      if (!res.ok) {
        const details = await res.text();
        console.error(`reverse [${res.status}]: ${details}`);
        return json({ error: "Falha ao localizar o ponto", details }, res.status);
      }
      const d = await res.json();
      return json({ address: d.results?.[0]?.formatted_address ?? "" });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (e) {
    console.error("maps-search error", e);
    return json({ error: String(e) }, 500);
  }
});
