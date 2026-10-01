import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, MessageCircle, Loader2 } from 'lucide-react';
import { ContractRecord, ContractItemRecord, useContracts } from '@/hooks/useContracts';
import { useEquipment } from '@/hooks/useEquipment';
import { formatCurrency } from '@/lib/utils';
import { PRICE_PERIODS } from '@/types/equipment';

const fmtDate = (d?: string | null) => (d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('pt-BR') : '—');
const periodLabel = (p?: string | null) =>
  p === 'venda' ? 'Venda' : PRICE_PERIODS.find(x => x.key === p)?.label ?? (p || '—');

interface Props { contract: ContractRecord | null; onClose: () => void }

export function ContractPDFModal({ contract, onClose }: Props) {
  const { getItems } = useContracts();
  const { settings } = useEquipment();
  const [items, setItems] = useState<ContractItemRecord[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setItems(null);
    if (contract) getItems(contract.id).then(setItems);
  }, [contract, getItems]);

  if (!contract) return null;
  const c = contract.client_snapshot || {};
  const addr = c.address || {};
  const clientAddr = [addr.street, addr.number, addr.neighborhood, addr.city, addr.state].filter(Boolean).join(', ');
  const doc = c.cnpj || c.cpf || '';

  const print = () => {
    const w = window.open('', '_blank');
    if (!w || !ref.current) return;
    w.document.write(`<html><head><title>Contrato ${contract.number}</title><style>
      body{font-family:Arial,sans-serif;font-size:11px;color:#111;margin:16px}
      table{width:100%;border-collapse:collapse;margin:6px 0}td,th{border:1px solid #999;padding:4px;text-align:left}
      th{background:#eee}.via{page-break-after:always}.via:last-child{page-break-after:auto}
      h2,h3{margin:6px 0}.box{border:1px solid #999;padding:6px;margin:6px 0}.r{text-align:right}
      .sig{display:flex;gap:40px;margin-top:40px}.sig div{flex:1;border-top:1px solid #000;text-align:center;padding-top:4px}
    </style></head><body>${ref.current.innerHTML}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };

  const sendWhats = () => {
    const phone = (c.phone || '').replace(/\D/g, '');
    const msg = `Olá ${c.name || ''}! Segue o contrato ${contract.number}.\nPeríodo: ${fmtDate(contract.start_date)} a ${fmtDate(contract.end_date)}\nTotal: ${formatCurrency(Number(contract.total))}\n\n${settings.storeName || ''}`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const mapsLink = contract.work_lat != null && contract.work_lng != null
    ? `https://www.google.com/maps?q=${contract.work_lat},${contract.work_lng}` : null;

  const Via = ({ label }: { label: string }) => (
    <div className="via" style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {settings.logoUrl && <img src={settings.logoUrl} alt="" style={{ height: 48 }} />}
          <div>
            <h2>{settings.storeName || 'Locadora'}</h2>
            <div>WhatsApp: {settings.whatsappNumber}</div>
          </div>
        </div>
        <div className="r">
          <strong>CONTRATO DE LOCAÇÃO Nº {contract.number}</strong>
          <div>Data: {fmtDate(contract.created_at)}</div>
          <div><em>{label}</em></div>
        </div>
      </div>

      <div className="box">
        <strong>LOCATÁRIO:</strong> {c.legalName || c.name || '—'} {doc && `— CPF/CNPJ: ${doc}`}<br />
        Telefone: {c.phone || '—'} {c.email && `— E-mail: ${c.email}`}<br />
        Endereço: {clientAddr || '—'}
      </div>

      <div className="box">
        <strong>ENDEREÇO DA OBRA:</strong> {contract.work_name && `${contract.work_name} — `}{contract.work_address || '—'}<br />
        Contato: {contract.work_contact || '—'} — Tel: {contract.work_phone || '—'}<br />
        {mapsLink && <>Coordenadas: {Number(contract.work_lat).toFixed(6)}, {Number(contract.work_lng).toFixed(6)}</>}
      </div>

      <table>
        <thead><tr><th>Cód.</th><th>Descrição</th><th>Qtd</th><th>Período</th><th>Valor unit.</th><th>Total</th></tr></thead>
        <tbody>
          {(items || []).map(it => (
            <tr key={it.id}>
              <td>{it.equipment_snapshot?.code || '—'}</td>
              <td>{it.equipment_snapshot?.name}</td>
              <td>{Number(it.qty)}{it.period === 'venda' && it.equipment_snapshot?.unit ? ` ${it.equipment_snapshot.unit}` : ''}</td>
              <td>{periodLabel(it.period)}</td>
              <td>{formatCurrency(Number(it.unit_price) * (1 - Number(it.discount_percent || 0) / 100))}</td>
              <td>{formatCurrency(Number(it.subtotal))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table>
        <tbody>
          <tr><td>Início do período</td><td>{fmtDate(contract.start_date)}</td><td>Fim do período</td><td>{fmtDate(contract.end_date)}</td></tr>
          <tr><td>Subtotal itens</td><td>{formatCurrency(Number(contract.items_total))}</td><td>Entrega / Retirada</td><td>{formatCurrency(Number(contract.delivery_cost))} / {formatCurrency(Number(contract.pickup_cost))}</td></tr>
          <tr><td>Forma de pagamento</td><td>{contract.payment_method || '—'}</td><td><strong>TOTAL</strong></td><td><strong>{formatCurrency(Number(contract.total))}</strong></td></tr>
        </tbody>
      </table>

      <p><strong>Juros e correção:</strong> Em caso de atraso, incidirão juros de {Number(contract.interest_rate)}% ao mês e correção monetária pelo IPCA.</p>
      <p><strong>Recebimento:</strong> O LOCATÁRIO declara ter recebido os equipamentos em perfeito estado de funcionamento e conservação, obrigando-se a devolvê-los nas mesmas condições.</p>
      <p><strong>Responsabilidade:</strong> O LOCATÁRIO é responsável pela guarda e uso adequado dos equipamentos, respondendo por perdas, danos, furtos ou roubos até a devolução. A locação continuará sendo cobrada até a devolução efetiva.</p>
      {contract.observations && <p><strong>Observações:</strong> {contract.observations}</p>}

      <div className="sig"><div>LOCATÁRIO</div><div>LOCADORA</div></div>

      <div className="box" style={{ marginTop: 20 }}>
        <strong>NOTA PROMISSÓRIA</strong> — Nº {contract.number} — Valor: {formatCurrency(Number(contract.total))}<br />
        Pagarei por esta única via de NOTA PROMISSÓRIA a {settings.storeName || 'LOCADORA'} a quantia de {formatCurrency(Number(contract.total))}.<br />
        Emitente: {c.legalName || c.name || '—'} {doc && `— ${doc}`}
        <div className="sig"><div>Assinatura do emitente</div></div>
      </div>
    </div>
  );

  return (
    <Dialog open={!!contract} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Contrato {contract.number}</DialogTitle></DialogHeader>
        <div className="flex gap-2 flex-wrap">
          <Button onClick={print} className="gap-2"><Printer className="w-4 h-4" />Imprimir / PDF</Button>
          <Button variant="outline" onClick={sendWhats} className="gap-2"><MessageCircle className="w-4 h-4" />WhatsApp</Button>
        </div>
        {items === null ? (
          <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : (
          <div ref={ref} className="bg-card text-card-foreground rounded-lg p-4 text-xs space-y-2 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:p-1 [&_th]:border [&_th]:border-border [&_th]:p-1 [&_th]:text-left [&_.box]:border [&_.box]:border-border [&_.box]:p-2 [&_.box]:my-2 [&_.sig]:flex [&_.sig]:gap-10 [&_.sig]:mt-10 [&_.sig>div]:flex-1 [&_.sig>div]:border-t [&_.sig>div]:border-foreground [&_.sig>div]:text-center">
            <Via label="Via Loja" />
            <Via label="Via Cliente" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
