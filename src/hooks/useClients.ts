import { useState, useEffect, useCallback } from 'react';
import { Client } from '@/types/equipment';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

function rowToClient(row: Record<string, unknown>): Client {
  return {
    id: row.id as string,
    name: row.name as string,
    phone: (row.phone as string) ?? '',
    company: (row.company as string) ?? undefined,
    createdAt: row.created_at as string,
  };
}

export function useClients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    async function load() {
      if (!user) return;
      const { data } = await supabase.from('clients').select('*').order('created_at');
      if (data) setClients(data.map(row => rowToClient(row as Record<string, unknown>)));
      setIsLoaded(true);
    }
    load();
  }, [user]);

  const addClient = useCallback(async (data: Omit<Client, 'id' | 'createdAt'>) => {
    if (!user) return null;
    try {
      const { data: inserted, error } = await supabase
        .from('clients')
        .insert([{ 
          name: data.name, 
          phone: data.phone, 
          company: data.company ?? null,
          user_id: user.id
        }])
        .select()
        .single();

      if (error) throw error;

      if (inserted) {
        const newClient = rowToClient(inserted as Record<string, unknown>);
        setClients(prev => [...prev, newClient]);
        return newClient;
      }
    } catch (error: any) {
      console.error('Error adding client:', error);
    }
    return null;
  }, [user]);

  const updateClient = useCallback(async (id: string, data: Partial<Omit<Client, 'id' | 'createdAt'>>) => {
    try {
      const { data: updated, error } = await supabase
        .from('clients')
        .update({ name: data.name, phone: data.phone, company: data.company ?? null })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      if (updated) {
        const client = rowToClient(updated as Record<string, unknown>);
        setClients(prev => prev.map(c => c.id === id ? client : c));
      }
    } catch (error: any) {
      console.error('Error updating client:', error);
    }
  }, []);

  const deleteClient = useCallback(async (id: string) => {
    try {
      const { error } = await supabase.from('clients').delete().eq('id', id);
      if (error) throw error;
      setClients(prev => prev.filter(c => c.id !== id));
    } catch (error: any) {
      console.error('Error deleting client:', error);
    }
  }, []);

  return { clients, isLoaded, addClient, updateClient, deleteClient };
}
