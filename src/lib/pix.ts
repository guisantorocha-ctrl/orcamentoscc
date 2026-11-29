// Gera o código Pix "copia e cola" (BR Code estático, padrão Banco Central).
const f = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;

const normalize = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 .-]/g, '').toUpperCase().trim();

const CONNECTOR = /^(DO|DA|DAS|DOS|DE|D|E)$/;

// Os campos do BR Code têm limite de caracteres (nome do recebedor 25, cidade 15).
// Quando o texto não cabe, encurta de forma legível: primeiro dispensa os conectores
// ("PONTAL DO PARANA" vira "PONTAL PARANA"), depois corta na última palavra inteira,
// e só apara no meio quando a última palavra seria longa demais para o limite.
const fit = (s: string, max: number) => {
  const full = normalize(s);
  if (full.length <= max) return full;
  const tight = full.split(' ').filter(w => !CONNECTOR.test(w)).join(' ');
  const base = tight.length <= max ? tight : (tight.length < full.length ? tight : full);
  if (base.length <= max) return base;
  const cut = base.slice(0, max + 1);
  const lastSpace = cut.lastIndexOf(' ');
  const wordCut = (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[ .-]+$/, '').trim();
  return wordCut.length < max * 0.6 ? base.slice(0, max) : wordCut;
};

export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildPixCode(o: { key: string; name: string; city: string; amount?: number; txid?: string; description?: string }): string {
  const gui = f('00', 'br.gov.bcb.pix') + f('01', o.key.trim()) + (o.description ? f('02', fit(o.description, 40)) : '');
  let p = f('00', '01') + f('26', gui) + f('52', '0000') + f('53', '986');
  if (o.amount && o.amount > 0) p += f('54', o.amount.toFixed(2));
  p += f('58', 'BR') + f('59', fit(o.name, 25) || 'RECEBEDOR') + f('60', fit(o.city, 15) || 'BRASIL');
  p += f('62', f('05', (o.txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  p += '6304';
  return p + crc16(p);
}
