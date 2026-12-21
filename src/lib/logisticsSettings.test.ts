import { describe, expect, it } from 'vitest';
import { depotPoint, freightSuggestion, DEFAULT_TIME_WINDOWS, normalizeDriverRequirements, normalizeLogisticsSettings, validateLogisticsSettings } from './storeConfiguration';

describe('configurações de logística', () => {
  it('preserva os quatro horários e a assinatura obrigatória quando não há configuração', () => {
    const settings = normalizeLogisticsSettings();
    expect(settings.timeWindows).toEqual(DEFAULT_TIME_WINDOWS);
    expect(settings.defaultTimeWindow).toBe(DEFAULT_TIME_WINDOWS[0]);
    expect(settings.requireSignature).toBe(true);
    expect(settings.minimumPhotos).toBe('0');
  });

  it('aceita valores fixos de entrega e retirada com vírgula decimal', () => {
    expect(validateLogisticsSettings(normalizeLogisticsSettings({ defaultDeliveryFee: '80,50', defaultPickupFee: '60,00' }))).toBeNull();
  });

  it('rejeita frete negativo', () => {
    expect(validateLogisticsSettings(normalizeLogisticsSettings({ defaultDeliveryFee: '-1' }))).toMatch('entrega');
  });

  it('exige ao menos um horário e impede duplicados', () => {
    expect(validateLogisticsSettings(normalizeLogisticsSettings({ timeWindows: [] }))).toBeNull();
    expect(validateLogisticsSettings({ ...normalizeLogisticsSettings(), timeWindows: [] })).toMatch('entre 1 e 8');
    expect(validateLogisticsSettings({ ...normalizeLogisticsSettings(), timeWindows: ['Manhã', 'manhã'], defaultTimeWindow: 'Manhã' })).toMatch('duplicados');
  });

  it('exige que o horário padrão esteja entre as opções', () => {
    expect(validateLogisticsSettings({ ...normalizeLogisticsSettings(), timeWindows: ['08h às 12h'], defaultTimeWindow: 'Tarde' })).toMatch('horário padrão');
  });

  it('limita a exigência entre zero e doze fotos inteiras', () => {
    expect(validateLogisticsSettings({ ...normalizeLogisticsSettings(), minimumPhotos: '13' })).toMatch('entre 0 e 12');
    expect(validateLogisticsSettings({ ...normalizeLogisticsSettings(), minimumPhotos: '1.5' })).toMatch('inteiro');
    expect(validateLogisticsSettings({ ...normalizeLogisticsSettings(), minimumPhotos: '12' })).toBeNull();
  });

  it('mantém ordens antigas com assinatura obrigatória e demais comprovações opcionais', () => {
    expect(normalizeDriverRequirements()).toEqual({ requireReceiverDocument: false, requireSignature: true, requireCheckinGps: false, requireCompletionGps: false, minimumPhotos: 0 });
  });
});

describe('frete por distância', () => {
  it('soma base e valor por quilômetro em cada saída', () => {
    const result = freightSuggestion({ depotLat: '0', depotLng: '0' }, { lat: 0, lng: 1 }, { defaultDeliveryFee: '10', deliveryPerKm: '2', defaultPickupFee: '5', pickupPerKm: '1' });
    expect(result?.km).toBeCloseTo(111.1949, 3);
    expect(result?.delivery).toBe('232.39');
    expect(result?.pickup).toBe('116.19');
  });
  it('não inventa distância quando falta depósito ou obra', () => {
    expect(freightSuggestion(undefined, { lat: 0, lng: 1 })).toBeNull();
    expect(freightSuggestion({ depotLat: '0', depotLng: '0' }, { lat: null, lng: null })).toBeNull();
    expect(depotPoint({ depotLat: '100', depotLng: '0' })).toBeNull();
  });
});
