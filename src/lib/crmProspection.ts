import type { CrmLead, LeadSegment } from '@/hooks/useCrmLeads';

export interface Prospect {
  id: string;
  companyName: string;
  address: string;
  phone: string | null;
  website: string | null;
  lat: number | null;
  lng: number | null;
  types: string[];
  score: number;
  reason: string;
  equipment: string[];
  leadId?: string;
  segment?: LeadSegment;
}

export function matchProspect(p: Prospect, leads: CrmLead[]) {
  return leads.find(l => l.googlePlaceId === p.id || (
    l.companyName.trim().toLocaleLowerCase('pt-BR') === p.companyName.trim().toLocaleLowerCase('pt-BR') &&
    Boolean(l.address) && l.address?.trim().toLocaleLowerCase('pt-BR') === p.address.trim().toLocaleLowerCase('pt-BR')
  ));
}

export function priorityLabel(score: number) {
  return score >= 75 ? 'Alta prioridade' : score >= 45 ? 'Média prioridade' : 'Baixa prioridade';
}

export function prospectToLead(p: Prospect, segment: LeadSegment): CrmLead {
  return {
    id: p.id, userId: '', unit: 'pontal_do_parana', companyName: p.companyName,
    phone: p.phone ?? undefined, address: p.address, lat: p.lat, lng: p.lng,
    segment: p.segment ?? segment, status: 'novo', createdAt: '', aiScore: p.score, aiReason: p.reason,
    googlePlaceId: p.id,
  };
}