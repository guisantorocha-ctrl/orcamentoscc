import { describe, it, expect } from 'vitest';
import { average, percentage, comparison, reportCsv, recoveryWhatsApp } from './commercialReports';
import type { RecoveryClient } from './commercialReports';
describe('Indicadores comerciais e recuperação manual', () => {
  it('calcula conversão sobre a coorte de orçamentos', () => expect(percentage(3, 4)).toBe(75));
  it('não divide por zero sem orçamentos', () => expect(percentage(0, 0)).toBe(0));
  it('calcula ticket por contrato e não por unidade', () => expect(average(600, 3)).toBe(200));
  it('sem contratos tem ticket zero', () => expect(average(0, 0)).toBe(0));
  it('compara períodos sem fabricar crescimento quando falta base', () => expect(comparison(200, 0)).toBe('Sem base anterior'));
  it('compara recebimentos com base existente', () => expect(comparison(150, 100)).toBe('+50,0% vs. período anterior'));
  it('protege exportação contra fórmulas e preserva aspas', () => {
    const csv = reportCsv([['=1+1', 'a"b', '+55 41', 'a;b', 30]]);
    expect(csv).toContain('"\'=1+1"'); expect(csv).toContain('"a""b"'); expect(csv).toContain('"\'+55 41"'); expect(csv).toContain('"a;b"');
  });
  it('abre mensagem manual com histórico real e prefixo brasileiro', () => {
    const link = recoveryWhatsApp({ name: 'Ana', phone: '(41) 99999-1234', equipment: 'Betoneira' } as RecoveryClient, 'Loja Teste');
    expect(link).toContain('https://wa.me/5541999991234?text='); expect(decodeURIComponent(link!)).toContain('Betoneira');
  });
  it('não abre WhatsApp sem telefone válido', () => expect(recoveryWhatsApp({ name: 'Ana', phone: '123' } as RecoveryClient, 'Loja')).toBeNull());
});