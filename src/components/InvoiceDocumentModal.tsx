import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, MessageCircle, Printer } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import type { InvoiceRecord } from '@/hooks/useInvoices';
import type { StoreSettings } from '@/types/equipment';
import { companyDocumentLines, bankDocumentLines, invoicePixCode, invoiceCollectionMessage, isInvoiceCollectible } from '@/lib/storeDocuments';
import { formatCurrency } from '@/lib/utils';

const statuses = { pendente: 'Pendente', vencido: 'Vencido', pago: 'Pago', cancelado: 'Cancelado' };
const fmt = (date: string | null) => date ? new Date(date.length === 10 ? `${date}T12:00:00` : date).toLocaleDateString('pt-BR') : '—';

export function InvoiceDocumentModal({ invoice, settings, onClose }: { invoice: InvoiceRecord; settings: StoreSettings; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const pix = invoicePixCode(invoice, settings);
  const collectible = isInvoiceCollectible(invoice);
  const bank = bankDocumentLines(settings);
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast({ title: 'Copiado' }); }
    catch { toast({ title: 'Não foi possível copiar', description: 'Selecione o texto na tela e copie manualmente.', variant: 'destructive' }); }
  };
  const print = () => {
    if (!ref.current) return;
    const win = window.open('', '_blank');
    if (!win) { toast({ title: 'Impressão bloqueada', description: 'Permita a abertura da janela de impressão no navegador.', variant: 'destructive' }); return; }
    win.document.open();
    win.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Fatura</title><style>@page{size:A4;margin:15mm}body{font:12px Arial;color:#111;line-height:1.5}h2{font-size:20px}section{border-top:1px solid #aaa;margin-top:16px;padding-top:12px;break-inside:avoid}.pix-code{overflow-wrap:anywhere;font:10px monospace}img{max-height:60px;max-width:180px}svg{width:150px;height:150px}button{display:none}</style></head><body></body></html>');
    // Copy DOM nodes instead of interpolating client-controlled values into HTML.
    win.document.body.appendChild(win.document.importNode(ref.current, true));
    win.document.title = `Fatura ${invoice.invoice_number}`;
    const button = win.document.createElement('button'); button.textContent = 'Imprimir / salvar PDF'; button.onclick = () => win.print(); win.document.body.prepend(button);
    win.document.close();
    void Promise.all(Array.from(win.document.images).map(image => image.decode().catch(() => undefined))).then(() => { win.focus(); win.print(); });
  };
  const whats = () => {
    const raw = String(invoice.client_snapshot?.phone ?? '').replace(/\D/g, '');
    const phone = raw.length === 10 || raw.length === 11 ? `55${raw}` : raw;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(invoiceCollectionMessage(invoice, settings))}`, '_blank', 'noopener,noreferrer');
  };
  return <Dialog open onOpenChange={open => !open && onClose()}><DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Fatura {invoice.invoice_number}</DialogTitle></DialogHeader>
    <div className="flex flex-wrap gap-2"><Button onClick={print} className="gap-2"><Printer className="h-4 w-4" />Imprimir / PDF</Button>{collectible && <><Button variant="outline" onClick={whats} className="gap-2"><MessageCircle className="h-4 w-4" />Enviar cobrança no WhatsApp</Button><Button variant="outline" onClick={() => copy(invoiceCollectionMessage(invoice, settings))}>Copiar cobrança</Button></>}</div>
    <div ref={ref} className="space-y-5 rounded-xl border border-border p-4 sm:p-6 text-sm">
      <header>{settings.logoUrl && <img src={settings.logoUrl} alt="Logo da locadora" className="max-h-14 max-w-44 object-contain mb-3" />}<h2 className="text-xl font-bold">{settings.storeName || 'Locadora'}</h2>{companyDocumentLines(settings).map((line, index) => <p key={index} className="text-xs break-words">{line}</p>)}</header>
      <section className="border-t border-border pt-4 space-y-2"><h3 className="font-bold">Fatura {invoice.invoice_number} · {statuses[invoice.status]}</h3><p>Cliente: {invoice.client_snapshot?.legalName || invoice.client_snapshot?.name || 'Não informado'}</p>{(invoice.client_snapshot?.cpf || invoice.client_snapshot?.cnpj) && <p>CPF / CNPJ: {invoice.client_snapshot?.cpf || invoice.client_snapshot?.cnpj}</p>}<p>Descrição: {invoice.description || '—'}</p><p>Vencimento: {fmt(invoice.due_date)}</p>{invoice.period_start && <p>Período: {fmt(invoice.period_start)} a {fmt(invoice.period_end)}</p>}<p className="text-xl font-bold">Valor: {formatCurrency(Number(invoice.amount))}</p>{invoice.paid_at && <p>Pagamento registrado em {fmt(invoice.paid_at)}</p>}{invoice.notes && <p className="whitespace-pre-wrap">Observações: {invoice.notes}</p>}</section>
      {collectible && <section className="border-t border-border pt-4 space-y-3"><h3 className="font-bold">Dados de recebimento</h3>{pix ? <><p>Pix · Titular: {settings.paymentPreferences?.pixName}</p><p className="break-all">Chave: {settings.paymentPreferences?.pixKey}</p><QRCodeSVG value={pix} size={150} bgColor="#ffffff" fgColor="#000000" title="QR Code Pix da fatura" /><p className="font-medium">Pix copia e cola</p><p className="pix-code break-all font-mono text-xs">{pix}</p></> : <p>Pix não configurado ou incompleto.</p>}{bank.map((line, i) => <p key={i}>{line}</p>)}<p className="text-xs">Confira o titular no seu banco antes de pagar. O pagamento será registrado pela equipe após conferência do comprovante.</p></section>}
      <section className="border-t border-border pt-4 text-xs"><p>Documento de cobrança. Não substitui nota fiscal nem comprova pagamento.</p></section>
    </div>
    {collectible && <div className="flex flex-wrap gap-2">{pix && <Button variant="outline" onClick={() => copy(pix)} className="gap-2"><Copy className="h-4 w-4" />Copiar Pix</Button>}{!pix && <Button variant="outline" asChild><Link to="/configuracoes?secao=financeiro">Configurar dados de recebimento</Link></Button>}</div>}
  </DialogContent></Dialog>;
}