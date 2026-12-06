import { CONDITION_LABEL, fmtDate, fmtDateTime, signedPhotoUrls, type PickupRequest } from '@/lib/pickups';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Opens the printable "Termo de Recolhimento/Entrega" in a new window. */
export async function printPickupTerm(r: PickupRequest, storeName: string) {
  const win = window.open('', '_blank');
  if (!win) return false;
  const photos = await signedPhotoUrls(r.photos ?? []);
  const items = (r.pickup_request_items ?? []).slice().sort((a, b) => a.sort_order - b.sort_order);
  const title = r.kind === 'entrega' ? 'Termo de Entrega de Equipamentos' : 'Termo de Solicitação e Recolhimento de Equipamentos';
  const gps = (lat: number | null, lng: number | null) => lat != null && lng != null ? `<a href="https://www.google.com/maps?q=${lat},${lng}">${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}</a>` : '—';
  win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(r.number)}</title><style>
body{font-family:Arial,sans-serif;color:#111;margin:28px;font-size:12px}h1{font-size:17px;margin:0}h2{font-size:13px;margin:18px 0 6px;border-bottom:1px solid #999;padding-bottom:3px}
table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:5px;text-align:left;vertical-align:top}th{background:#eee}
.head{display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:8px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px}
.sig{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:30px}.sig > div > div, .sig > div:first-child{border-top:1px solid #111;padding-top:4px;text-align:center;min-height:20px}
.photos img{width:150px;height:110px;object-fit:cover;margin:3px;border:1px solid #ccc}@media print{button{display:none}}</style></head><body>
<button onclick="print()" style="float:right;padding:6px 12px">Imprimir / salvar PDF</button>
<div class="head"><div><h1>${esc(storeName)}</h1><div>${esc(title)}</div></div><div style="text-align:right"><b>${esc(r.number)}</b><br>Contrato ${esc(r.contract_number || '—')}</div></div>
<h2>Obra e agendamento</h2><div class="grid">
<div><b>Cliente:</b> ${esc(r.client_name)}</div><div><b>Obra:</b> ${esc(r.work_name || '—')}</div>
<div style="grid-column:span 2"><b>Endereço:</b> ${esc(r.work_address || '—')}</div>
<div><b>Responsável no local:</b> ${esc(r.site_contact || '—')}</div><div><b>Telefone:</b> ${esc(r.site_phone || '—')}</div>
<div><b>Data:</b> ${fmtDate(r.scheduled_date)}</div><div><b>Horário:</b> ${esc(r.time_window || '—')}</div>
${r.instructions ? `<div style="grid-column:span 2"><b>Instruções:</b> ${esc(r.instructions)}</div>` : ''}</div>
<h2>Equipamentos</h2><table><tr><th>Equipamento</th><th>Patrimônio / série</th><th>Qtd. prevista</th><th>Qtd. ${r.kind === 'entrega' ? 'entregue' : 'retirada'}</th><th>Estado</th><th>Observação</th></tr>
${items.map(i => `<tr><td>${esc(i.equipment_name)}</td><td>${esc(i.asset_codes || '')}</td><td>${i.qty_planned}</td><td>${i.qty_done ?? ''}</td><td>${esc(i.condition ? CONDITION_LABEL[i.condition] : '')}</td><td>${esc(i.notes || '')}</td></tr>`).join('')}</table>
<h2>Registro da operação</h2><div class="grid">
<div><b>Chegada:</b> ${fmtDateTime(r.checkin_at)}</div><div><b>GPS chegada:</b> ${gps(r.checkin_lat, r.checkin_lng)}</div>
<div><b>Conclusão:</b> ${fmtDateTime(r.completed_at)}</div><div><b>GPS conclusão:</b> ${gps(r.complete_lat, r.complete_lng)}</div>
${r.driver_notes ? `<div style="grid-column:span 2"><b>Observações do motorista:</b> ${esc(r.driver_notes)}</div>` : ''}</div>
${photos.length ? `<h2>Fotos</h2><div class="photos">${photos.map(u => `<img src="${esc(u)}">`).join('')}</div>` : ''}
<div class="sig"><div>Motorista / conferente da locadora</div>
<div style="border:none;padding:0">${r.signature_data ? `<img src="${r.signature_data}" style="max-height:80px;display:block;margin:-84px auto 4px">` : ''}<div>${esc(r.receiver_name || 'Responsável pela obra')}${r.receiver_doc ? ` — ${esc(r.receiver_doc)}` : ''}</div></div></div>
</body></html>`);
  win.document.close();
  return true;
}
