import { describe, expect, it } from 'vitest';
import { matchProspect, priorityLabel, prospectToLead, type Prospect } from './crmProspection';

const p: Prospect = { id: 'google-company', companyName: 'Construtora Real', address: 'Rua A, Matinhos', phone: null, website: null, lat: -25.8, lng: -48.5, types: [], score: 85, reason: 'Atuação em construção', equipment: ['Betoneira'] };
describe('Prospecção comercial', () => {
  it('preserva a empresa e coordenadas reais ao preparar o lead', () => {
    const lead = prospectToLead(p, 'construtora');
    expect(lead.companyName).toBe('Construtora Real');
    expect(lead.lat).toBe(-25.8);
    expect(lead.lng).toBe(-48.5);
    expect(lead.googlePlaceId).toBe('google-company');
  });
  it('identifica empresas já cadastradas sem duplicar por ID do Google', () => {
    const lead = { ...prospectToLead(p, 'construtora'), id: 'existing' };
    expect(matchProspect(p, [lead])?.id).toBe('existing');
    expect(matchProspect({ ...p, id: 'other', companyName: 'Outra empresa' }, [lead])).toBeUndefined();
  });
  it('distingue prioridades nos limites da classificação', () => {
    expect(priorityLabel(75)).toBe('Alta prioridade');
    expect(priorityLabel(74)).toBe('Média prioridade');
    expect(priorityLabel(45)).toBe('Média prioridade');
    expect(priorityLabel(44)).toBe('Baixa prioridade');
  });
  it('mantém o segmento individual em uma busca com todos os segmentos', () => {
    expect(prospectToLead({ ...p, segment: 'industria' }, 'outro').segment).toBe('industria');
  });
});