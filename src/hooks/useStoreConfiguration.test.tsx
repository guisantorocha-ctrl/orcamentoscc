import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeLogisticsSettings } from '@/lib/storeConfiguration';
import { useStoreConfiguration } from './useStoreConfiguration';

const mocks = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), invalidate: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'test-owner' } }) }));
vi.mock('@/hooks/useEquipment', () => ({
  invalidateEquipmentSettingsCache: mocks.invalidate,
  rowToSettings: (row: Record<string, unknown>) => ({ storeName: row.store_name, companyProfile: row.company_profile, paymentPreferences: row.payment_preferences }),
}));

describe('salvamento isolado por seção', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const chain: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const method of ['select', 'eq']) chain[method] = vi.fn(() => chain);
    chain.update = mocks.update.mockImplementation(() => chain);
    chain.maybeSingle = vi.fn(async () => ({ data: { id: 'settings-id', store_name: 'Loja atual', company_profile: { legalName: 'Empresa atual' } }, error: null }));
    chain.single = vi.fn(async () => ({ data: { id: 'settings-id', store_name: 'Loja atual' }, error: null }));
    mocks.from.mockReturnValue(chain);
  });
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);

  it('salva somente o recebimento e mantém empresa, preços e mensagens fora da alteração', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => { await result.current.save({ paymentPreferences: { bank: 'Banco teste', account: '123-4' } }); });
    expect(mocks.update).toHaveBeenCalledWith({ payment_preferences: { bank: 'Banco teste', account: '123-4' } });
    expect(mocks.invalidate).toHaveBeenCalledOnce();
  });

  it('não envia atualização se as coordenadas estiverem incompletas', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => {
      await expect(result.current.save({ companyProfile: { depotLat: '-25.5' } })).rejects.toThrow('Preencha a latitude e a longitude');
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('salva somente regras sem sobrescrever outras seções', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => { await result.current.save({ rentalRules: { toleranceMinutes: '60' } }); });
    expect(mocks.update).toHaveBeenCalledWith({ rental_rules: { toleranceMinutes: '60' } });
    expect(mocks.invalidate).toHaveBeenCalledOnce();
  });
  it('não grava tolerância inválida', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => { await expect(result.current.save({ rentalRules: { toleranceMinutes: '-1' } })).rejects.toThrow('minutos inteiros'); });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('salva somente os termos sem sobrescrever outras configurações', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const contractTermsConfig = { clauses: ['Cláusula da loja.'], promissoryTemplate: '{loja}: {total}.' };
    await act(async () => { await result.current.save({ contractTermsConfig }); });
    expect(mocks.update).toHaveBeenCalledWith({ contract_terms: contractTermsConfig });
  });
  it('salva logística sem modificar outras seções', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const logisticsSettings = normalizeLogisticsSettings({ deliveryPerKm: '2,50' });
    await act(async () => { await result.current.save({ logisticsSettings }); });
    expect(mocks.update).toHaveBeenCalledWith({ logistics_settings: logisticsSettings });
  });
  it('salva mensagens e antecedência sem modificar desconto, Pix ou modelos de orçamento', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const operationalMessages = { contractLeadDays: 3, invoiceLeadDays: 0, templates: { contractDue: 'Contrato {contrato}' } };
    await act(async () => { await result.current.save({ operationalMessages }); });
    expect(mocks.update).toHaveBeenCalledWith({ operational_messages: operationalMessages });
    expect(mocks.invalidate).toHaveBeenCalledOnce();
  });
  it('não grava modelo com variável desconhecida', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => { await expect(result.current.save({ operationalMessages: { templates: { contractDue: '{inexistente}' } } })).rejects.toThrow('variável inválida'); });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('não grava promissória sem o valor automático', async () => {
    const { result } = renderHook(() => useStoreConfiguration(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => { await expect(result.current.save({ contractTermsConfig: { clauses: ['Cláusula da loja.'], promissoryTemplate: '{loja}.' } })).rejects.toThrow('{total}'); });
    expect(mocks.update).not.toHaveBeenCalled();
  });
});