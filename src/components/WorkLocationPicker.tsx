import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { MapPin, Loader2 } from 'lucide-react';

interface Props {
  address: string;
  lat: number | null;
  lng: number | null;
  onChange: (v: { address: string; lat: number | null; lng: number | null }) => void;
}

interface Suggestion { placeId: string; text: string }

function uuid() {
  return (globalThis.crypto?.randomUUID?.() ?? String(Math.random())).toString();
}

export function WorkLocationPicker({ address, lat, lng, onChange }: Props) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const sessionToken = useRef<string>(uuid());
  const skipNext = useRef(false);

  useEffect(() => {
    if (skipNext.current) { skipNext.current = false; return; }
    if (!address || address.trim().length < 3) { setSuggestions([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      const { data } = await supabase.functions.invoke('maps-search', {
        body: { action: 'autocomplete', input: address, sessionToken: sessionToken.current },
      });
      setSuggestions((data as any)?.suggestions ?? []);
      setLoading(false);
      setOpen(true);
    }, 350);
    return () => clearTimeout(t);
  }, [address]);

  const pick = async (s: Suggestion) => {
    setOpen(false);
    setLoading(true);
    const { data } = await supabase.functions.invoke('maps-search', {
      body: { action: 'details', placeId: s.placeId, sessionToken: sessionToken.current },
    });
    sessionToken.current = uuid();
    skipNext.current = true;
    const d = data as any;
    onChange({ address: d?.address || s.text, lat: d?.lat ?? null, lng: d?.lng ?? null });
    setLoading(false);
  };

  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      const { data } = await supabase.functions.invoke('maps-search', {
        body: { action: 'reverse', lat: latitude, lng: longitude },
      });
      skipNext.current = true;
      onChange({ address: (data as any)?.address || address, lat: latitude, lng: longitude });
    });
  };

  const browserKey = (import.meta as any).env?.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY;
  const embedUrl = lat != null && lng != null && browserKey
    ? `https://www.google.com/maps/embed/v1/view?key=${browserKey}&center=${lat},${lng}&zoom=16`
    : null;

  return (
    <div className="space-y-2">
      <Label>Endereço da obra / residência</Label>
      <div className="relative">
        <Input
          value={address}
          placeholder="Digite o endereço e escolha uma sugestão"
          onChange={(e) => onChange({ address: e.target.value, lat, lng })}
          onFocus={() => suggestions.length && setOpen(true)}
        />
        {loading && <Loader2 className="w-4 h-4 animate-spin absolute right-3 top-3 text-muted-foreground" />}
        {open && suggestions.length > 0 && (
          <div className="absolute z-50 mt-1 w-full rounded-lg border border-border bg-popover shadow-xl overflow-hidden">
            {suggestions.map((s) => (
              <button
                key={s.placeId}
                type="button"
                onClick={() => pick(s)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex gap-2 items-start"
              >
                <MapPin className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" />
                <span>{s.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <Button type="button" variant="secondary" size="sm" onClick={useMyLocation}>
          <MapPin className="w-4 h-4 mr-1" /> Usar minha localização
        </Button>
        {lat != null && lng != null && (
          <span className="text-xs text-muted-foreground font-mono">
            {lat.toFixed(6)}, {lng.toFixed(6)}
          </span>
        )}
      </div>

      {embedUrl && (
        <iframe
          title="Mapa da obra"
          src={embedUrl}
          className="w-full h-56 rounded-lg border border-border"
          loading="lazy"
        />
      )}
    </div>
  );
}
