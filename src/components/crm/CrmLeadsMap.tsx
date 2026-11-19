import { useEffect, useRef, useState } from 'react';
import { CrmLead, LEAD_STATUS_LABEL, LeadStatus, STORE_UNIT_LABEL } from '@/hooks/useCrmLeads';
import { isOverdue } from '@/lib/crmFlow';

declare global {
  interface Window { google?: any; __crmMapInit?: () => void }
}

const PIN_COLOR: Record<LeadStatus | 'vencido', string> = {
  novo: '#3b82f6',
  em_prospeccao: '#f59e0b',
  orcamento_enviado: '#8b5cf6',
  convertido: '#10b981',
  perdido: '#6b7280',
  vencido: '#ef4444',
  primeiro_contato_pendente: '#3b82f6',
  primeiro_contato_realizado: '#3b82f6',
  qualificado: '#10b981',
  em_negociacao: '#f59e0b',
  aguardando_retorno: '#8b5cf6',
  inativo: '#6b7280',
};

const DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#1d1d1d' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8a8a8a' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#121212' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2c2c2c' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3c3c3c' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0b1520' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#444' }] },
];

let loader: Promise<void> | null = null;
function loadMaps(): Promise<void> {
  if (window.google?.maps?.Map) return Promise.resolve();
  if (loader) return loader;
  const env = import.meta.env as Record<string, string | undefined>;
  const key = env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY'];
  const channel = env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID'] ?? '';
  if (!key) return Promise.reject(new Error('Google Maps não configurado'));
  loader = new Promise((resolve, reject) => {
    window.__crmMapInit = () => resolve();
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&callback=__crmMapInit&channel=${channel}&language=pt-BR&region=BR`;
    s.async = true;
    s.onerror = () => { loader = null; reject(new Error('Falha ao carregar o mapa')); };
    document.head.appendChild(s);
  });
  return loader;
}

export function leadPinKey(l: CrmLead): LeadStatus | 'vencido' {
  const overdue = isOverdue(l);
  return overdue ? 'vencido' : l.status;
}

interface Props { leads: CrmLead[]; onOpen: (id: string) => void; priorityMode?: boolean }

export function CrmLeadsMap({ leads, onOpen, priorityMode = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoRef = useRef<any>(null);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const withCoords = leads.filter(l => l.lat != null && l.lng != null);

  useEffect(() => {
    loadMaps().then(() => {
      if (!ref.current || mapRef.current) return;
      const g = window.google;
      mapRef.current = new g.maps.Map(ref.current, {
        center: { lat: -25.6, lng: -48.5 }, zoom: 10,
        styles: DARK_STYLE, clickableIcons: false,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: true,
        backgroundColor: '#1d1d1d',
      });
      infoRef.current = new g.maps.InfoWindow();
      setReady(true);
    }).catch(e => setError(e.message));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const g = window.google;
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];
    const bounds = new g.maps.LatLngBounds();
    withCoords.forEach(l => {
      const k = leadPinKey(l);
      const pos = { lat: Number(l.lat), lng: Number(l.lng) };
      const m = new g.maps.Marker({
        position: pos, map: mapRef.current, title: l.companyName,
        icon: { path: g.maps.SymbolPath.CIRCLE, scale: (l.aiScore ?? 0) >= 75 ? 14 : 9, fillColor: priorityMode ? ((l.aiScore ?? 0) >= 75 ? PIN_COLOR.em_negociacao : PIN_COLOR.novo) : PIN_COLOR[k], fillOpacity: 1, strokeColor: '#111', strokeWeight: 2 },
        zIndex: l.aiScore ?? 0,
        label: priorityMode ? { text: String(l.aiScore ?? 0), color: '#111', fontWeight: '700', fontSize: '10px' } : undefined,
      });
      m.addListener('click', () => {
        const div = document.createElement('div');
        div.style.cssText = 'color:#111;font-family:inherit;min-width:180px';
        const status = k === 'vencido' ? 'Contato vencido' : LEAD_STATUS_LABEL[l.status];
        div.innerHTML = `<strong style="font-size:14px"></strong><div style="font-size:12px;margin:4px 0"></div><div style="font-size:12px;color:#555"></div>`;
        (div.children[0] as HTMLElement).textContent = l.companyName;
        (div.children[1] as HTMLElement).textContent = `${status} · ${STORE_UNIT_LABEL[l.unit]}`;
        (div.children[2] as HTMLElement).textContent = [l.contactName, l.phone, l.city].filter(Boolean).join(' · ');
        if (l.aiScore != null) {
          const reason = document.createElement('p');
          reason.textContent = `Prioridade IA: ${l.aiScore}/100 · ${l.aiReason ?? ''}`;
          div.appendChild(reason);
        }
        const btn = document.createElement('button');
        btn.textContent = priorityMode ? 'Ver análise' : 'Abrir ficha';
        btn.style.cssText = 'margin-top:8px;padding:4px 10px;border-radius:6px;background:#f59e0b;color:#111;font-weight:700;font-size:12px';
        btn.onclick = () => onOpenRef.current(l.id);
        div.appendChild(btn);
        infoRef.current.setContent(div);
        infoRef.current.open({ map: mapRef.current, anchor: m });
      });
      markersRef.current.push(m);
      bounds.extend(pos);
    });
    if (withCoords.length > 1) mapRef.current.fitBounds(bounds, 60);
    else if (withCoords.length === 1) { mapRef.current.setCenter(bounds.getCenter()); mapRef.current.setZoom(14); }
    return () => {
      markersRef.current.forEach(m => { g.maps.event.clearInstanceListeners(m); m.setMap(null); });
      markersRef.current = [];
      infoRef.current?.close();
    };
  }, [ready, leads, priorityMode]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {priorityMode && <span className="font-bold text-primary">Pinos maiores: alta prioridade · Número: pontuação IA</span>}
        {(['novo', 'em_prospeccao', 'orcamento_enviado', 'convertido', 'perdido', 'vencido'] as const).map(k => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full border border-border" style={{ background: PIN_COLOR[k] }} />
            {k === 'vencido' ? 'Contato vencido' : LEAD_STATUS_LABEL[k]}
          </span>
        ))}
        <span className="ml-auto">{withCoords.length} de {leads.length} com localização</span>
      </div>
      <div className="relative rounded-xl border border-border overflow-hidden h-[65vh] min-h-[400px] bg-card">
        <div ref={ref} className="absolute inset-0" />
        {error && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground p-6 text-center">{error}</div>
        )}
      </div>
    </div>
  );
}
