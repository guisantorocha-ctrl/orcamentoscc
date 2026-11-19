import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export type StoreUnit = 'pontal_do_parana' | 'paranagua' | 'matinhos' | 'guaratuba' | 'morretes';
export type LeadStatus = 'novo' | 'em_prospeccao' | 'primeiro_contato_pendente' | 'primeiro_contato_realizado' | 'qualificado' | 'em_negociacao' | 'orcamento_enviado' | 'aguardando_retorno' | 'convertido' | 'perdido' | 'inativo';
export type LeadSegment = 'construtora' | 'condominio' | 'imobiliaria' | 'industria' | 'prefeitura' | 'outro';
export type InteractionType = 'ligacao' | 'whatsapp' | 'visita' | 'email' | 'outro';

export const STORE_UNIT_LABEL: Record<StoreUnit, string> = {
  pontal_do_parana: 'Pontal do Paraná',
  paranagua: 'Paranaguá',
  matinhos: 'Matinhos',
  guaratuba: 'Guaratuba',
  morretes: 'Morretes',
};

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  novo: 'Novo',
  em_prospeccao: 'Em prospecção',
  orcamento_enviado: 'Orçamento enviado',
  convertido: 'Convertido',
  perdido: 'Perdido',
  primeiro_contato_pendente: 'Primeiro contato pendente',
  primeiro_contato_realizado: 'Primeiro contato realizado',
  qualificado: 'Cliente qualificado',
  em_negociacao: 'Em negociação',
  aguardando_retorno: 'Aguardando retorno',
  inativo: 'Inativo',
};

export const LEAD_SEGMENT_LABEL: Record<LeadSegment, string> = {
  construtora: 'Construtora',
  condominio: 'Condomínio',
  imobiliaria: 'Imobiliária',
  industria: 'Indústria',
  prefeitura: 'Prefeitura',
  outro: 'Outro',
};

export const INTERACTION_TYPE_LABEL: Record<InteractionType, string> = {
  ligacao: 'Ligação',
  whatsapp: 'WhatsApp',
  visita: 'Visita',
  email: 'E-mail',
  outro: 'Outro',
};

export interface CrmLead {
  id: string;
  userId: string;
  unit: StoreUnit;
  companyName: string;
  contactName?: string;
  phone?: string;
  email?: string;
  segment: LeadSegment;
  status: LeadStatus;
  address?: string;
  city?: string;
  neighborhood?: string;
  lat?: number | null;
  lng?: number | null;
  notes?: string;
  nextContactAt?: string | null;
  lastContactAt?: string | null;
  convertedClientId?: string | null;
  createdAt: string;
  updatedAt?: string;
  googlePlaceId?: string | null;
  aiScore?: number | null;
  aiReason?: string | null;
}

export interface CrmInteraction {
  id: string;
  leadId: string;
  userId: string;
  type: InteractionType;
  summary: string;
  result?: string | null;
  nextContactAt?: string | null;
  createdAt: string;
}

function rowToLead(r: Record<string, any>): CrmLead {
  return {
    id: r.id,
    userId: r.user_id,
    unit: r.unit,
    companyName: r.company_name ?? '',
    contactName: r.contact_name ?? undefined,
    phone: r.phone ?? undefined,
    email: r.email ?? undefined,
    segment: r.segment ?? 'outro',
    status: r.status ?? 'novo',
    address: r.address ?? undefined,
    city: r.city ?? undefined,
    neighborhood: r.neighborhood ?? undefined,
    lat: r.lat != null ? Number(r.lat) : null,
    lng: r.lng != null ? Number(r.lng) : null,
    notes: r.notes ?? undefined,
    nextContactAt: r.next_contact_at ?? null,
    lastContactAt: r.last_contact_at ?? null,
    convertedClientId: r.converted_client_id ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? undefined,
    googlePlaceId: r.google_place_id ?? null,
    aiScore: r.ai_score ?? null,
    aiReason: r.ai_reason ?? null,
  };
}

function leadToRow(d: Partial<CrmLead>) {
  const out: Record<string, any> = {};
  if (d.unit !== undefined) out.unit = d.unit;
  if (d.companyName !== undefined) out.company_name = d.companyName;
  if (d.contactName !== undefined) out.contact_name = d.contactName ?? null;
  if (d.phone !== undefined) out.phone = d.phone ?? null;
  if (d.email !== undefined) out.email = d.email ?? null;
  if (d.segment !== undefined) out.segment = d.segment;
  if (d.status !== undefined) out.status = d.status;
  if (d.address !== undefined) out.address = d.address ?? null;
  if (d.city !== undefined) out.city = d.city ?? null;
  if (d.neighborhood !== undefined) out.neighborhood = d.neighborhood ?? null;
  if (d.lat !== undefined) out.lat = d.lat ?? null;
  if (d.lng !== undefined) out.lng = d.lng ?? null;
  if (d.notes !== undefined) out.notes = d.notes ?? null;
  if (d.nextContactAt !== undefined) out.next_contact_at = d.nextContactAt || null;
  if (d.googlePlaceId !== undefined) out.google_place_id = d.googlePlaceId;
  if (d.aiScore !== undefined) out.ai_score = d.aiScore;
  if (d.aiReason !== undefined) out.ai_reason = d.aiReason;
  return out;
}

export type LeadInput = Partial<CrmLead> & Pick<CrmLead, 'companyName' | 'unit'>;

export function useCrmLeads() {
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const { user } = useAuth();

  const load = useCallback(async () => {
    if (!user) { setLeads([]); return; }
    try {
      const { data, error } = await supabase
        .from('crm_leads')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      if (data) setLeads(data.map(r => rowToLead(r as any)));
    } catch (e) {
      console.error('Error loading CRM leads:', e);
    } finally {
      setIsLoaded(true);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const addLead = useCallback(async (data: LeadInput) => {
    if (!user) return null;
    try {
      const { data: inserted, error } = await supabase
        .from('crm_leads')
        .insert([{ ...leadToRow(data), user_id: user.id } as any])
        .select()
        .single();
      if (error) throw error;
      if (inserted) {
        const lead = rowToLead(inserted as any);
        setLeads(prev => [lead, ...prev]);
        return lead;
      }
    } catch (e) {
      console.error('Error adding lead:', e);
    }
    return null;
  }, [user]);

  const updateLead = useCallback(async (id: string, data: Partial<CrmLead>) => {
    try {
      const { data: updated, error } = await supabase
        .from('crm_leads')
        .update(leadToRow(data) as any)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      if (updated) {
        const lead = rowToLead(updated as any);
        setLeads(prev => prev.map(l => (l.id === id ? lead : l)));
        return lead;
      }
    } catch (e) {
      console.error('Error updating lead:', e);
    }
    return null;
  }, []);

  const deleteLead = useCallback(async (id: string) => {
    try {
      const { error } = await supabase.from('crm_leads').delete().eq('id', id);
      if (error) throw error;
      setLeads(prev => prev.filter(l => l.id !== id));
    } catch (e) {
      console.error('Error deleting lead:', e);
    }
  }, []);

  return { leads, isLoaded, addLead, updateLead, deleteLead, refreshLeads: load };
}

export function useCrmInteractions(leadId: string | null) {
  const [interactions, setInteractions] = useState<CrmInteraction[]>([]);
  const { user } = useAuth();

  const load = useCallback(async () => {
    if (!leadId) { setInteractions([]); return; }
    const { data, error } = await supabase
      .from('crm_interactions')
      .select('*')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: false });
    if (!error && data) {
      setInteractions(data.map((r: any) => ({
        id: r.id,
        leadId: r.lead_id,
        userId: r.user_id,
        type: r.type,
        summary: r.summary ?? '',
        result: r.result ?? null,
        nextContactAt: r.next_contact_at ?? null,
        createdAt: r.created_at,
      })));
    }
  }, [leadId]);

  useEffect(() => { load(); }, [load]);

  const addInteraction = useCallback(async (
    input: { type: InteractionType; summary: string; result: string; nextContactAt?: string | null },
  ) => {
    if (!user || !leadId || !input.summary.trim() || !input.result.trim()) return null;
    const { data, error } = await supabase
      .from('crm_interactions')
      .insert([{
        lead_id: leadId,
        user_id: user.id,
        type: input.type,
        summary: input.summary,
        result: input.result,
        next_contact_at: input.nextContactAt || null,
      } as any])
      .select()
      .single();
    if (error) { console.error('Error adding interaction:', error); return null; }
    // The database trigger updates contact dates atomically with this insert.
    await load();
    return data;
  }, [user, leadId, load]);

  return { interactions, addInteraction, refreshInteractions: load };
}
