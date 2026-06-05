import { useState, useEffect, useCallback } from 'react';
import { Client, ClientAddress, ClientAnalysisStatus, PersonType } from '@/types/equipment';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

function rowToClient(row: Record<string, any>): Client {
  return {
    id: row.id,
    name: row.name ?? '',
    phone: row.phone ?? '',
    company: row.company ?? undefined,
    email: row.email ?? undefined,
    personType: (row.person_type as PersonType) ?? 'pf',
    cpf: row.cpf ?? undefined,
    rg: row.rg ?? undefined,
    birthDate: row.birth_date ?? undefined,
    legalName: row.legal_name ?? undefined,
    tradeName: row.trade_name ?? undefined,
    cnpj: row.cnpj ?? undefined,
    stateRegistration: row.state_registration ?? undefined,
    contactPerson: row.contact_person ?? undefined,
    contactPersonCpf: row.contact_person_cpf ?? undefined,
    address: {
      zip: row.address_zip ?? undefined,
      street: row.address_street ?? undefined,
      number: row.address_number ?? undefined,
      complement: row.address_complement ?? undefined,
      neighborhood: row.address_neighborhood ?? undefined,
      city: row.address_city ?? undefined,
      state: row.address_state ?? undefined,
    },
    analysisStatus: (row.analysis_status as ClientAnalysisStatus) ?? 'pendente',
    internalNotes: row.internal_notes ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? undefined,
  };
}

function clientToRow(data: Partial<Omit<Client, 'id' | 'createdAt' | 'updatedAt'>>) {
  const out: Record<string, any> = {};
  if (data.name !== undefined) out.name = data.name;
  if (data.phone !== undefined) out.phone = data.phone;
  if (data.company !== undefined) out.company = data.company ?? null;
  if (data.email !== undefined) out.email = data.email ?? null;
  if (data.personType !== undefined) out.person_type = data.personType;
  if (data.cpf !== undefined) out.cpf = data.cpf ?? null;
  if (data.rg !== undefined) out.rg = data.rg ?? null;
  if (data.birthDate !== undefined) out.birth_date = data.birthDate || null;
  if (data.legalName !== undefined) out.legal_name = data.legalName ?? null;
  if (data.tradeName !== undefined) out.trade_name = data.tradeName ?? null;
  if (data.cnpj !== undefined) out.cnpj = data.cnpj ?? null;
  if (data.stateRegistration !== undefined) out.state_registration = data.stateRegistration ?? null;
  if (data.contactPerson !== undefined) out.contact_person = data.contactPerson ?? null;
  if (data.contactPersonCpf !== undefined) out.contact_person_cpf = data.contactPersonCpf ?? null;
  if (data.address) {
    const a = data.address as ClientAddress;
    if (a.zip !== undefined) out.address_zip = a.zip ?? null;
    if (a.street !== undefined) out.address_street = a.street ?? null;
    if (a.number !== undefined) out.address_number = a.number ?? null;
    if (a.complement !== undefined) out.address_complement = a.complement ?? null;
    if (a.neighborhood !== undefined) out.address_neighborhood = a.neighborhood ?? null;
    if (a.city !== undefined) out.address_city = a.city ?? null;
    if (a.state !== undefined) out.address_state = a.state ?? null;
  }
  if (data.analysisStatus !== undefined) out.analysis_status = data.analysisStatus;
  if (data.internalNotes !== undefined) out.internal_notes = data.internalNotes ?? null;
  return out;
}

export type ClientInput = Partial<Omit<Client, 'id' | 'createdAt' | 'updatedAt'>> &
  Pick<Client, 'name' | 'phone'>;

export function useClients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const { user } = useAuth();

  const load = useCallback(async () => {
    if (!user) {
      setClients([]);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });
      if (error) throw error;
      if (data) setClients(data.map(r => rowToClient(r as any)));
    } catch (error: any) {
      console.error('Error loading clients:', error);
    } finally {
      setIsLoaded(true);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const addClient = useCallback(async (data: ClientInput) => {
    if (!user) return null;
    try {
      const payload: any = {
        ...clientToRow({
          personType: 'pf',
          analysisStatus: 'pendente',
          ...data,
        }),
        user_id: user.id,
      };
      const { data: inserted, error } = await supabase
        .from('clients')
        .insert([payload] as any)
        .select()
        .single();

      if (error) throw error;
      if (inserted) {
        const c = rowToClient(inserted as any);
        setClients(prev => [c, ...prev]);
        return c;
      }
    } catch (error: any) {
      console.error('Error adding client:', error);
    }
    return null;
  }, [user]);

  const updateClient = useCallback(async (
    id: string,
    data: Partial<Omit<Client, 'id' | 'createdAt' | 'updatedAt'>>,
  ) => {
    try {
      const { data: updated, error } = await supabase
        .from('clients')
        .update(clientToRow(data) as any)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      if (updated) {
        const c = rowToClient(updated as any);
        setClients(prev => prev.map(x => x.id === id ? c : x));
        return c;
      }
    } catch (error: any) {
      console.error('Error updating client:', error);
    }
    return null;
  }, []);

  const deleteClient = useCallback(async (id: string) => {
    try {
      // Soft delete
      const { error } = await supabase
        .from('clients')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      setClients(prev => prev.filter(c => c.id !== id));
    } catch (error: any) {
      console.error('Error deleting client:', error);
    }
  }, []);

  const changeAnalysisStatus = useCallback(async (
    id: string,
    newStatus: ClientAnalysisStatus,
    notes?: string,
  ) => {
    if (!user) return;
    const current = clients.find(c => c.id === id);
    const previousStatus = current?.analysisStatus ?? null;
    try {
      await supabase.from('client_analysis_history').insert([{
        client_id: id,
        user_id: user.id,
        previous_status: previousStatus,
        new_status: newStatus,
        notes: notes ?? null,
      }]);
      await updateClient(id, { analysisStatus: newStatus });
    } catch (error: any) {
      console.error('Error changing client status:', error);
    }
  }, [user, clients, updateClient]);

  return {
    clients,
    isLoaded,
    addClient,
    updateClient,
    deleteClient,
    changeAnalysisStatus,
    refreshClients: load,
  };
}
