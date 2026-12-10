import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, MessageCircle, Loader2, PenLine } from 'lucide-react';
import { SignaturePad } from '@/components/contracts/SignaturePad';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ContractRecord, ContractItemRecord, useContracts } from '@/hooks/useContracts';
import { useEquipment } from '@/hooks/useEquipment';
import { formatCurrency } from '@/lib/utils';
import { PRICE_PERIODS } from '@/types/equipment';
import { signatureDate, SignatureEvidence } from '@/lib/contractSignature';
import { companyDocumentLines } from '@/lib/storeDocuments';

const fmtDate = (d?: string | null) => (d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('pt-BR') : '—');
const periodLabel = (p?: string | null) =>
  p === 'venda' ? 'Venda' : PRICE_PERIODS.find(x => x.key === p)?.label ?? (p || '—');

interface Props { contract: ContractRecord | null; onClose: () => void }

export function ContractPDFModal({ contract, onClose }: Props) {
  const { getItems } = useContracts();
  const { settings } = useEquipment();
  const [items, setItems] = useState<ContractItemRecord[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const [signOpen, setSignOpen] = useState(false);
  const [sig, setSig] = useState<{ image: string; name: string; doc: string; at: string } | null>(null);
  const [evidence, setEvidence] = useState<SignatureEvidence | null>(null);
  const [selfie, setSelfie] = useState('');
  const [evidenceLoaded, setEvidenceLoaded] = useState(false);

  useEffect(() => {
    const x: any = contract;
    setSig(x?.signature_data ? { image: x.signature_data, name: x.signer_name || '', doc: x.signer_doc || '', at: x.signed_at } : null);
  }, [contract]);

  useEffect(() => {
    setEvidence(null); setSelfie(''); setEvidenceLoaded(false);
    if (!contract) return;
    let alive = true;
    supabase.from('contracts').select('signature_data,signer_name,signer_doc,signed_at,signature_method,signer_selfie_path,signer_ip,signer_user_agent,signed_content_hash').eq('id', contract.id).single()
      .then(async ({ data }) => {
        if (!alive || !data) return;
        setEvidenceLoaded(true);
        const e = data as SignatureEvidence; setEvidence(e);
        if (e.signature_data) setSig({ image: e.signature_data, name: e.signer_name || '', doc: e.signer_doc || '', at: e.signed_at || '' });
        if (e.signer_selfie_path) {
          const { data: file } = await supabase.storage.from('contract-signatures').download(e.signer_selfie_path);
          if (file && alive) { const r = new FileReader(); r.onload = () => alive && setSelfie(String(r.result)); r.readAsDataURL(file); }
        }
      });
    return () => { alive = false; };
  }, [contract]);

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
            {evidenceLoaded && !sig && !evidence?.signed_at && companyDocumentLines(settings).map((line, index) => <div key={index}>{line}</div>)}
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

      {(items || []).some(it => it.period !== 'venda') && <>
        <p><strong>Juros Moratórios:</strong> {Number(contract.interest_rate).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% ao Mês. <strong>Correção monetária:</strong> IPCA</p>
        <p>O LOCATÁRIO recebe neste ato, ou na entrega, por si mesmo ou seu preposto, o(s) bem(ns) móvel(is) referido(s) no presente instrumento, e declara: a) Tê-lo(s) testado(s) e aprovado(s) e afirma que conhece sua correta utilização e funcionamento, pelo que se obriga a devolvê-los em idênticas condições de funcionamento, limpeza e segurança, no final desta locação ou na hipótese de rescisão do presente contrato; b) que assina a nota promissória como garantia pela não devolução e/ou danos causados ao equipamento; c) Que recebeu o(s) manual(is) de instrução de uso e segurança e se compromete a repassá-las a quem for utilizar o(s) mesmo(s); d) Que somente permitirá o uso do(s) equipamento(s), por profissional(is) qualificado(s) e capacitado(s) para operar; e) Que fará uso de todos os equipamentos de segurança (EPI's) necessários na utilização do(s) bem(ns) móvel(is) alugado(s), bem como das normas de segurança pertinentes;</p>
        <p><strong>f) Ter ciência de que a renovação do CONTRATO é automática e por igual período sucessivamente;</strong> g) Ter ciência de que o equipamento deverá ser devolvido na loja ou que deverá protocolar a solicitação de retirada através do telefone {settings.whatsappNumber || 'informado pela locadora'}; h) Que tem ciência de que seus dados pessoais são tratados em conformidade com a LGPD, e que sua coleta é necessária para a execução do presente Contrato, nos termos do art. 7º, V da LGPD.</p>
        <p><strong>Atenção, antes da utilização leia o manual de uso e especificações técnicas deste equipamento.</strong></p>
      </>}
      {contract.observations && <p><strong>Observações:</strong> {contract.observations}</p>}

      <div className="sig">
        <div>
          {sig && <img src={sig.image} alt="Assinatura" style={{ height: 60, display: 'block', margin: '0 auto -4px' }} />}
          LOCATÁRIO{sig && <><br /><span style={{ fontSize: 9 }}>{sig.name}{sig.doc && ` — ${sig.doc}`} — assinado em {new Date(sig.at).toLocaleString('pt-BR')}</span></>}
        </div>
        <div>LOCADORA</div>
      </div>

      <div className="box" style={{ marginTop: 20 }}>
        <strong>NOTA PROMISSÓRIA</strong> — Nº {contract.number} — Valor: {formatCurrency(Number(contract.total))}<br />
        Pagarei por esta única via de NOTA PROMISSÓRIA a {settings.storeName || 'LOCADORA'} a quantia de {formatCurrency(Number(contract.total))}.<br />
        Emitente: {c.legalName || c.name || '—'} {doc && `— ${doc}`}
        <div className="sig"><div>{sig && <img src={sig.image} alt="Assinatura" style={{ height: 50, display: 'block', margin: '0 auto -4px' }} />}Assinatura do emitente</div></div>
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
          {evidence?.signature_method !== 'link' && <Button variant={sig ? 'outline' : 'secondary'} onClick={() => setSignOpen(true)} className="gap-2"><PenLine className="w-4 h-4" />{sig ? 'Assinar novamente' : 'Assinar na tela'}</Button>}
          {sig && <span className="text-xs text-muted-foreground self-center">Assinado por {sig.name} em {new Date(sig.at).toLocaleString('pt-BR')}</span>}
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
        {items === null ? (
          <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : (
          <div ref={ref} className="bg-card text-card-foreground rounded-lg p-4 text-xs space-y-2 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:p-1 [&_th]:border [&_th]:border-border [&_th]:p-1 [&_th]:text-left [&_.box]:border [&_.box]:border-border [&_.box]:p-2 [&_.box]:my-2 [&_.sig]:flex [&_.sig]:gap-10 [&_.sig]:mt-10 [&_.sig>div]:flex-1 [&_.sig>div]:border-t [&_.sig>div]:border-foreground [&_.sig>div]:text-center">
            <Via label="Via Loja" />
            <Via label="Via Cliente" />
            {evidence?.signature_method === 'link' && evidence.signed_at && (
              <div className="via">
                <h3>FOLHA DE EVIDÊNCIAS DA ASSINATURA ELETRÔNICA</h3>
                <div className="box">
                  Contrato: {contract.number}<br />Signatário: {evidence.signer_name} — CPF/CNPJ: {evidence.signer_doc}<br />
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
