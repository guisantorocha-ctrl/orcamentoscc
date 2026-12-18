import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, MessageCircle, Loader2, PenLine } from 'lucide-react';
import { SignaturePad } from '@/components/contracts/SignaturePad';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ContractRecord, ContractItemRecord } from '@/hooks/useContracts';
import { useEquipment } from '@/hooks/useEquipment';
import { formatCurrency } from '@/lib/utils';
import { PRICE_PERIODS } from '@/types/equipment';
import { buildContractTerms, signatureDate, SignatureEvidence } from '@/lib/contractSignature';
import { companyDocumentLines } from '@/lib/storeDocuments';
import { rentalTimingText } from '@/lib/rentalTiming';
import { acceptedContractSnapshot } from '@/lib/contractPrint';

const fmtDate = (d?: string | null) => (d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('pt-BR') : '—');
const periodLabel = (p?: string | null) =>
  p === 'venda' ? 'Venda' : PRICE_PERIODS.find(x => x.key === p)?.label ?? (p || '—');

interface Props { contract: ContractRecord | null; onClose: () => void }

export function ContractPDFModal({ contract, onClose }: Props) {
  const { settings } = useEquipment();
  const [items, setItems] = useState<ContractItemRecord[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const [signOpen, setSignOpen] = useState(false);
  const [sig, setSig] = useState<{ image: string; name: string; doc: string; at: string } | null>(null);
  const [evidence, setEvidence] = useState<SignatureEvidence | null>(null);
  const [selfie, setSelfie] = useState('');
  const [evidenceLoaded, setEvidenceLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const x: any = contract;
    setSig(x?.signature_data ? { image: x.signature_data, name: x.signer_name || '', doc: x.signer_doc || '', at: x.signed_at } : null);
  }, [contract]);

  useEffect(() => {
    setEvidence(null); setSelfie(''); setEvidenceLoaded(false); setItems(null); setLoadError('');
    if (!contract) return;
    let alive = true;
    supabase.from('contracts').select('signature_data,signer_name,signer_doc,signed_at,signature_method,signer_selfie_path,signer_ip,signer_user_agent,signed_content_hash,signed_snapshot').eq('id', contract.id).single()
      .then(async ({ data, error }) => {
        if (!alive) return;
        if (error || !data) { setLoadError('Não foi possível carregar a versão do contrato. Feche e abra novamente para tentar.'); return; }
        setEvidenceLoaded(true);
        const e = data as unknown as SignatureEvidence; setEvidence(e);
        if (e.signature_method !== 'link' || !e.signed_at) {
          try { const { data: rows, error: itemsError } = await supabase.from('contract_items').select('*').eq('contract_id', contract.id).order('sort_order');
            if (itemsError) throw itemsError;
            if (alive) setItems(rows as ContractItemRecord[]); }
          catch { if (alive) setLoadError('Não foi possível carregar os equipamentos do contrato.'); }
        }
        if (e.signature_data) setSig({ image: e.signature_data, name: e.signer_name || '', doc: e.signer_doc || '', at: e.signed_at || '' });
        if (e.signer_selfie_path) {
          const { data: file } = await supabase.storage.from('contract-signatures').download(e.signer_selfie_path);
          if (file && alive) { const r = new FileReader(); r.onload = () => alive && setSelfie(String(r.result)); r.readAsDataURL(file); }
        }
      });
    return () => { alive = false; };
  }, [contract]);

  if (!contract) return null;
  const linkSigned = evidence?.signature_method === 'link' && !!evidence.signed_at;
  const snapshot = acceptedContractSnapshot(evidence);
  const displayContract = snapshot ? snapshot.contract : contract;
  const displayStore = snapshot ? snapshot.store : settings;
  const displayItems = snapshot ? snapshot.items : items;
  const ready = evidenceLoaded && !loadError && (linkSigned ? !!snapshot : items !== null);
  const generatedTerms = buildContractTerms(contract.terms_config_snapshot, {
    phone: displayStore.whatsappNumber,
    storeName: displayStore.storeName,
    rental: (displayItems || []).some(item => item.period !== 'venda'),
    interest: Number(displayContract.interest_rate),
    total: Number(displayContract.total),
    number: displayContract.number,
  });
  const terms = snapshot ? snapshot.terms : generatedTerms.terms;
  const timingText = rentalTimingText(displayContract.rental_timing);
  const c = displayContract.client_snapshot || {};
  const addr = c.address || {};
  const clientAddr = [addr.street, addr.number, addr.neighborhood, addr.city, addr.state].filter(Boolean).join(', ');
  const doc = c.cnpj || c.cpf || '';

  const print = () => {
    if (!ready || !ref.current) return;
    const w = window.open('', '_blank');
    if (!w) { toast({ title: 'Permita abrir a janela de impressão', variant: 'destructive' }); return; }
    w.document.write(`<html><head><title>Contrato</title><style>
      body{font-family:Arial,sans-serif;font-size:11px;color:#111;margin:16px}
      table{width:100%;border-collapse:collapse;margin:6px 0}td,th{border:1px solid #999;padding:4px;text-align:left}
      th{background:#eee}.via{page-break-after:always}.via:last-child{page-break-after:auto}
      h2,h3{margin:6px 0}.box{border:1px solid #999;padding:6px;margin:6px 0}.r{text-align:right}
      .sig{display:flex;gap:40px;margin-top:40px}.sig div{flex:1;border-top:1px solid #000;text-align:center;padding-top:4px}
    </style></head><body></body></html>`);
    w.document.title = `Contrato ${displayContract.number}`;
    for (const child of Array.from(ref.current.childNodes)) w.document.body.appendChild(w.document.importNode(child, true));
    w.document.close();
    w.focus();
    Promise.all(Array.from(w.document.images).map(img => img.decode().catch(() => undefined))).then(() => w.print());
  };

  const sendWhats = () => {
    const phone = (c.phone || '').replace(/\D/g, '');
    const msg = `Olá ${c.name || ''}! Segue o contrato ${displayContract.number}.\nPeríodo: ${fmtDate(displayContract.start_date)} a ${fmtDate(displayContract.end_date)}${timingText ? `\n${timingText}` : ''}\nTotal: ${formatCurrency(Number(displayContract.total))}\n\n${displayStore.storeName || ''}`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const mapsLink = displayContract.work_lat != null && displayContract.work_lng != null
    ? `https://www.google.com/maps?q=${displayContract.work_lat},${displayContract.work_lng}` : null;

  const Via = ({ label }: { label: string }) => (
    <div className="via" style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {displayStore.logoUrl && <img src={displayStore.logoUrl} alt="" style={{ height: 48 }} />}
          <div>
            <h2>{displayStore.storeName || 'Locadora'}</h2>
            <div>WhatsApp: {displayStore.whatsappNumber}</div>
            {evidenceLoaded && !sig && !evidence?.signed_at && companyDocumentLines(settings).map((line, index) => <div key={index}>{line}</div>)}
          </div>
        </div>
        <div className="r">
          <strong>CONTRATO DE LOCAÇÃO Nº {displayContract.number}</strong>
          <div>Data: {fmtDate(displayContract.created_at)}</div>
          <div><em>{label}</em></div>
        </div>
      </div>

      <div className="box">
        <strong>LOCATÁRIO:</strong> {c.legalName || c.name || '—'} {doc && `— CPF/CNPJ: ${doc}`}<br />
        Telefone: {c.phone || '—'} {c.email && `— E-mail: ${c.email}`}<br />
        Endereço: {clientAddr || '—'}
      </div>

      <div className="box">
        <strong>ENDEREÇO DA OBRA:</strong> {displayContract.work_name && `${displayContract.work_name} — `}{displayContract.work_address || '—'}<br />
        Contato: {displayContract.work_contact || '—'} — Tel: {displayContract.work_phone || '—'}<br />
        {mapsLink && <>Coordenadas: {Number(displayContract.work_lat).toFixed(6)}, {Number(displayContract.work_lng).toFixed(6)}</>}
      </div>

      <table>
        <thead><tr><th>Cód.</th><th>Descrição</th><th>Qtd</th><th>Período</th><th>Valor unit.</th><th>Total</th></tr></thead>
        <tbody>
          {(displayItems || []).map(it => (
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
          <tr><td>Início do período</td><td>{fmtDate(displayContract.start_date)}</td><td>Fim do período</td><td>{fmtDate(displayContract.end_date)}</td></tr>
          <tr><td>Subtotal itens</td><td>{formatCurrency(Number(displayContract.items_total))}</td><td>Entrega / Retirada</td><td>{formatCurrency(Number(displayContract.delivery_cost))} / {formatCurrency(Number(displayContract.pickup_cost))}</td></tr>
          <tr><td>Forma de pagamento</td><td>{displayContract.payment_method || '—'}</td><td><strong>TOTAL</strong></td><td><strong>{formatCurrency(Number(displayContract.total))}</strong></td></tr>
        </tbody>
      </table>

      {timingText && <p>{timingText}</p>}
      {terms.map((term, index) => <p key={index}>{term}</p>)}
      {displayContract.observations && <p><strong>Observações:</strong> {displayContract.observations}</p>}

      <div className="sig">
        <div>
          {sig && <img src={sig.image} alt="Assinatura" style={{ height: 60, display: 'block', margin: '0 auto -4px' }} />}
          LOCATÁRIO{sig && <><br /><span style={{ fontSize: 9 }}>{sig.name}{sig.doc && ` — ${sig.doc}`} — assinado em {signatureDate(sig.at)}</span></>}
        </div>
        <div>LOCADORA</div>
      </div>

      <div className="box" style={{ marginTop: 20 }}>
        <strong>NOTA PROMISSÓRIA</strong> — Nº {displayContract.number} — Valor: {formatCurrency(Number(displayContract.total))}<br />
        {snapshot ? snapshot.promissory : generatedTerms.promissory}<br />
        Emitente: {c.legalName || c.name || '—'} {doc && `— ${doc}`}
        <div className="sig"><div>{sig && <img src={sig.image} alt="Assinatura" style={{ height: 50, display: 'block', margin: '0 auto -4px' }} />}Assinatura do emitente</div></div>
      </div>
    </div>
  );

  return (
    <Dialog open={!!contract} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Contrato {displayContract.number}</DialogTitle></DialogHeader>
        <div className="flex gap-2 flex-wrap">
          <Button disabled={!ready} onClick={print} className="gap-2"><Printer className="w-4 h-4" />Imprimir / PDF</Button>
          <Button disabled={!ready} variant="outline" onClick={sendWhats} className="gap-2"><MessageCircle className="w-4 h-4" />WhatsApp</Button>
          {ready && evidence?.signature_method !== 'link' && <Button variant={sig ? 'outline' : 'secondary'} onClick={() => setSignOpen(true)} className="gap-2"><PenLine className="w-4 h-4" />{sig ? 'Assinar novamente' : 'Assinar na tela'}</Button>}
          {sig && <span className="text-xs text-muted-foreground self-center">Assinado por {sig.name} em {signatureDate(sig.at)}</span>}
        </div>
        <SignaturePad
          open={signOpen}
          defaultName={c.contactPerson || c.name || ''}
          defaultDoc={doc}
          onClose={() => setSignOpen(false)}
          onSave={async ({ image, name, doc: d }) => {
            const at = new Date().toISOString();
            const { error } = await supabase.from('contracts').update({ signature_data: image, signer_name: name, signer_doc: d || null, signed_at: at, signature_method: 'loja', sign_token: null, sign_token_expires_at: null }).eq('id', contract.id);
            if (error) { toast({ title: 'Erro ao salvar assinatura', description: error.message, variant: 'destructive' }); return; }
            Object.assign(contract as any, { signature_data: image, signer_name: name, signer_doc: d, signed_at: at });
            setSig({ image, name, doc: d, at });
            setSignOpen(false);
            toast({ title: 'Contrato assinado' });
          }}
        />
        {linkSigned && snapshot && <p className="text-sm text-muted-foreground">Versão aceita pelo cliente. Renovações e trocas posteriores não alteram esta cópia.</p>}
        {loadError || (linkSigned && !snapshot) ? <p role="alert" className="text-sm text-destructive">{loadError || 'A versão aceita pelo cliente está indisponível. A impressão foi bloqueada para não emitir uma cópia diferente do contrato assinado.'}</p> : !ready ? (
          <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : (
          <div ref={ref} className="bg-card text-card-foreground rounded-lg p-4 text-xs space-y-2 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:p-1 [&_th]:border [&_th]:border-border [&_th]:p-1 [&_th]:text-left [&_.box]:border [&_.box]:border-border [&_.box]:p-2 [&_.box]:my-2 [&_.sig]:flex [&_.sig]:gap-10 [&_.sig]:mt-10 [&_.sig>div]:flex-1 [&_.sig>div]:border-t [&_.sig>div]:border-foreground [&_.sig>div]:text-center">
            <Via label="Via Loja" />
            <Via label="Via Cliente" />
            {evidence?.signature_method === 'link' && evidence.signed_at && (
              <div className="via">
                <h3>FOLHA DE EVIDÊNCIAS DA ASSINATURA ELETRÔNICA</h3>
                <div className="box">
                  Contrato: {displayContract.number}<br />Signatário: {evidence.signer_name} — CPF/CNPJ: {evidence.signer_doc}<br />
                  Data/hora: {signatureDate(evidence.signed_at)} (horário de Brasília)<br />IP: {evidence.signer_ip || 'não informado'}<br />
                  Dispositivo: {evidence.signer_user_agent || 'não informado'}<br />Código de integridade (SHA-256): {evidence.signed_content_hash}
                </div>
                <p>A assinatura foi registrada pelo link individual enviado ao cliente, após aceite das cláusulas e envio de selfie com documento.</p>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {selfie && <img src={selfie} alt="Selfie com documento" style={{ maxHeight: 260, maxWidth: '48%', objectFit: 'contain' }} />}
                  {evidence.signature_data && <img src={evidence.signature_data} alt="Assinatura" style={{ maxHeight: 120, maxWidth: '48%', objectFit: 'contain', background: '#fff' }} />}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
