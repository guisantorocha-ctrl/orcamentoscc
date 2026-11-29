// Shared by the app (src/lib/signLink.ts re-exports) and the contract-sign edge function.
export const SIGN_LINK_DAYS = 7;

export type LinkState = 'none' | 'valid' | 'expired' | 'signed';

export function linkState(
  c: { sign_token?: string | null; sign_token_expires_at?: string | null; signed_at?: string | null },
  now: Date = new Date(),
): LinkState {
  if (c.signed_at) return 'signed';
  if (!c.sign_token) return 'none';
  if (!c.sign_token_expires_at || new Date(c.sign_token_expires_at).getTime() <= now.getTime()) return 'expired';
  return 'valid';
}

function isValidCpf(d: string): boolean {
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len: number) => {
    let s = 0;
    for (let i = 0; i < len; i++) s += Number(d[i]) * (len + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

function isValidCnpj(d: string): boolean {
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len: number) => {
    const w = len === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2];
    let s = 0;
    for (let i = 0; i < len; i++) s += Number(d[i]) * w[i];
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}

export function isValidCpfCnpj(value: string): boolean {
  const d = (value || '').replace(/\D/g, '');
  return d.length === 11 ? isValidCpf(d) : d.length === 14 ? isValidCnpj(d) : false;
}
