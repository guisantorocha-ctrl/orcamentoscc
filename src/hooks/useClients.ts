import { useState, useEffect } from 'react';
import { Client } from '@/types/equipment';

const STORAGE_KEY = 'clients_catalog';

function loadClients(): Client[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveClients(clients: Client[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
}

export function useClients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setClients(loadClients());
    setIsLoaded(true);
  }, []);

  const addClient = (data: Omit<Client, 'id' | 'createdAt'>) => {
    const newClient: Client = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    setClients(prev => {
      const updated = [...prev, newClient];
      saveClients(updated);
      return updated;
    });
    return newClient;
  };

  const updateClient = (id: string, data: Partial<Omit<Client, 'id' | 'createdAt'>>) => {
    setClients(prev => {
      const updated = prev.map(c => c.id === id ? { ...c, ...data } : c);
      saveClients(updated);
      return updated;
    });
  };

  const deleteClient = (id: string) => {
    setClients(prev => {
      const updated = prev.filter(c => c.id !== id);
      saveClients(updated);
      return updated;
    });
  };

  return { clients, isLoaded, addClient, updateClient, deleteClient };
}
