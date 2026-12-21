import { supabase } from '@/integrations/supabase/client';

export const db = supabase as any;

export type PickupStatus = 'pendente' | 'em_rota' | 'concluida' | 'cancelada';
export interface PickupItem { id: string; request_id: string; contract_item_id: string | null; equipment_name: string; asset_codes: string | null; qty_planned: number; qty_done: number | null; condition: string | null; notes: string | null; sort_order: number }
export interface PickupRequest {
  id: string; user_id: string; number: string; kind: 'retirada' | 'entrega'; contract_id: string | null; contract_number: string | null;
  client_name: string | null; work_name: string | null; work_address: string | null; work_lat: number | null; work_lng: number | null;
  site_contact: string | null; site_phone: string | null; scheduled_date: string; time_window: string | null; instructions: string | null;
  driver_requirements?: Partial<import('@/lib/storeConfiguration').DriverRequirements> | null;
  driver_id: string | null; status: PickupStatus; checkin_at: string | null; checkin_lat: number | null; checkin_lng: number | null;
  completed_at: string | null; complete_lat: number | null; complete_lng: number | null; receiver_name: string | null; receiver_doc: string | null;
  signature_data: string | null; photos: string[]; driver_notes: string | null; created_at: string; pickup_request_items?: PickupItem[];
}

export const STATUS_LABEL: Record<PickupStatus, string> = { pendente: 'Pendente', em_rota: 'Em andamento', concluida: 'Concluída', cancelada: 'Cancelada' };
export const CONDITION_LABEL: Record<string, string> = { ok: 'Bom estado', avaria_leve: 'Avaria leve', avaria_grave: 'Avaria grave', extraviado: 'Extraviado' };
export const TIME_WINDOWS = ['Manhã (08h–12h)', 'Tarde (13h–17h)', 'Horário comercial', 'Urgente'];

export const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const fmtDate = (d?: string | null) => d ? d.slice(0, 10).split('-').reverse().join('/') : '—';
export const fmtDateTime = (d?: string | null) => d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
export const mapsLink = (lat?: number | null, lng?: number | null, address?: string | null) =>
  lat != null && lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}` : '';

export async function signedPhotoUrls(paths: string[]): Promise<string[]> {
  if (!paths?.length) return [];
  const { data } = await supabase.storage.from('pickup-photos').createSignedUrls(paths, 3600);
  return (data ?? []).map(d => d.signedUrl).filter(Boolean) as string[];
}

export function getPosition(): Promise<{ lat: number; lng: number } | null> {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve(null), { enableHighAccuracy: true, timeout: 15000 });
  });
}

/** Shrinks a camera photo before upload so it sends fast on mobile data. */
export async function compressImage(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(b => r(b ?? file), 'image/jpeg', 0.8));
}
