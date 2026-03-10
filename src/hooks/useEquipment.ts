import { useState, useEffect, useCallback } from 'react';
import { Equipment, StoreSettings } from '@/types/equipment';

const STORAGE_KEY = 'equipment_catalog';
const SETTINGS_KEY = 'store_settings';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Locadora de Equipamentos',
  whatsappNumber: '',
  currency: 'R$',
};

const SAMPLE_EQUIPMENT: Equipment[] = [
  {
    id: '1',
    name: 'Andaime Tubular',
    description: 'Andaime tubular metálico galvanizado, capacidade 200kg por módulo. Inclui travessas e fechamentos.',
    category: 'Andaimes',
    image: null,
    prices: { daily: 15, weekly: 80, biweekly: 140, monthly: 220 },
    unit: 'módulo',
    available: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '2',
    name: 'Betoneira 400L',
    description: 'Betoneira elétrica 400 litros, monofásica 220V. Ideal para obras de médio porte.',
    category: 'Mistura',
    image: null,
    prices: { daily: 120, weekly: 650, biweekly: 1100, monthly: 1800 },
    unit: 'un',
    available: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '3',
    name: 'Compactador de Solo',
    description: 'Placa vibratória para compactação de solos granulares. Motor a gasolina 5HP.',
    category: 'Compactação',
    image: null,
    prices: { daily: 180, weekly: 950, biweekly: 1600, monthly: 2600 },
    unit: 'un',
    available: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export function useEquipment() {
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    const storedSettings = localStorage.getItem(SETTINGS_KEY);

    if (stored) {
      try {
        setEquipments(JSON.parse(stored));
      } catch {
        setEquipments(SAMPLE_EQUIPMENT);
      }
    } else {
      setEquipments(SAMPLE_EQUIPMENT);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_EQUIPMENT));
    }

    if (storedSettings) {
      try {
        setSettings(JSON.parse(storedSettings));
      } catch {
        setSettings(DEFAULT_SETTINGS);
      }
    }

    setIsLoaded(true);
  }, []);

  const saveEquipments = useCallback((data: Equipment[]) => {
    setEquipments(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, []);

  const addEquipment = useCallback((eq: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newEq: Equipment = {
      ...eq,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setEquipments(prev => {
      const updated = [...prev, newEq];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    return newEq;
  }, []);

  const updateEquipment = useCallback((id: string, data: Partial<Equipment>) => {
    setEquipments(prev => {
      const updated = prev.map(eq =>
        eq.id === id ? { ...eq, ...data, updatedAt: new Date().toISOString() } : eq
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const deleteEquipment = useCallback((id: string) => {
    setEquipments(prev => {
      const updated = prev.filter(eq => eq.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const updateSettings = useCallback((data: Partial<StoreSettings>) => {
    setSettings(prev => {
      const updated = { ...prev, ...data };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const bulkUpdatePrices = useCallback((updates: Array<{ name: string; prices: Partial<Equipment['prices']> }>) => {
    setEquipments(prev => {
      const updated = prev.map(eq => {
        const match = updates.find(u =>
          u.name.toLowerCase().trim() === eq.name.toLowerCase().trim()
        );
        if (match) {
          return { ...eq, prices: { ...eq.prices, ...match.prices }, updatedAt: new Date().toISOString() };
        }
        return eq;
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const importEquipments = useCallback((newEquipments: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>[]) => {
    const withIds: Equipment[] = newEquipments.map(eq => ({
      ...eq,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
    saveEquipments(withIds);
  }, [saveEquipments]);

  return {
    equipments,
    settings,
    isLoaded,
    addEquipment,
    updateEquipment,
    deleteEquipment,
    updateSettings,
    bulkUpdatePrices,
    importEquipments,
    saveEquipments,
  };
}
