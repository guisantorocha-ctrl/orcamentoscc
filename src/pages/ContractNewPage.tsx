import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { freightSuggestion, normalizeLogisticsSettings } from '@/lib/storeConfiguration';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Plus, Trash2, Loader2 } from 'lucide-react';
import { useClients } from '@/hooks/useClients';
import { useEquipment } from '@/hooks/useEquipment';
import {
  useContracts, ContractCartItem, ContractRecord, contractTotals, itemNetTotal, unitPriceOf,
} from '@/hooks/useContracts';
import { WorkLocationPicker } from '@/components/WorkLocationPicker';
import { ContractPDFModal } from '@/components/ContractPDFModal';
import { PRICE_PERIODS, PricePeriodKey, Client } from '@/types/equipment';
import { formatCurrency } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { localToday, rentalEnd } from '@/lib/rentalRules';

const num = (v: string) => Number(v.replace(',', '.')) || 0;

export default function ContractNewPage() {
  const navigate = useNavigate();
  const { clients } = useClients();
  const { equipments } = useEquipment();
  const { data: configuration } = useStoreConfiguration();
  const logistics = normalizeLogisticsSettings(configuration?.logisticsSettings);
  const { createContract } = useContracts();

  const [clientQ, setClientQ] = useState('');
  const [client, setClient] = useState<Client | null>(null);
  const [work, setWork] = useState({ name: '', contact: '', phone: '' });
  const [loc, setLoc] = useState<{ address: string; lat: number | null; lng: number | null }>({ address: '', lat: null, lng: null });
  const [tab, setTab] = useState<'rental' | 'sale'>('rental');
  const [eqQ, setEqQ] = useState('');
  const [items, setItems] = useState<ContractCartItem[]>([]);
  const [startDate, setStartDate] = useState(localToday());
  const [endDate, setEndDate] = useState(() => rentalEnd(localToday(), 'monthly'));
  const [billing, setBilling] = useState<PricePeriodKey>('monthly');
  const [discount, setDiscount] = useState('0');
  const [deliveryOverride, setDelivery] = useState<string | null>(null);
  const [pickupOverride, setPickup] = useState<string | null>(null);
  const suggestedFreight = freightSuggestion(configuration?.companyProfile, loc, configuration?.logisticsSettings);
  const delivery = deliveryOverride ?? suggestedFreight?.delivery ?? '0';
  const pickup = pickupOverride ?? suggestedFreight?.pickup ?? '0';
  const [payment, setPayment] = useState('');
  const [interest, setInterest] = useState('1');
  const [obs, setObs] = useState('');
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<ContractRecord | null>(null);

  const clientMatches = useMemo(() => !clientQ ? [] : clients.filter(c =>
    `${c.name} ${c.legalName || ''} ${c.cpf || ''} ${c.cnpj || ''} ${c.phone}`.toLowerCase().includes(clientQ.toLowerCase())).slice(0, 6),
  [clients, clientQ]);

  const eqMatches = useMemo(() => equipments.filter(e =>
    (tab === 'sale' ? e.itemType === 'sale' : e.itemType !== 'sale') &&
    `${e.name} ${e.code || ''}`.toLowerCase().includes(eqQ.toLowerCase())).slice(0, 12),
  [equipments, tab, eqQ]);

  const totals = contractTotals(items, { generalDiscount: num(discount), deliveryCost: num(delivery), pickupCost: num(pickup) });

  const addItem = (eqId: string) => {
    const equipment = equipments.find(e => e.id === eqId);
    if (!equipment) return;
    setItems(p => [...p, { id: crypto.randomUUID(), equipment, period: billing, qty: 1, discountPercent: 0 }]);
  };
  const changePeriod = (period: PricePeriodKey) => { setBilling(period); setEndDate(rentalEnd(startDate || localToday(), period)); if (!startDate) setStartDate(localToday()); };
  const upd = (id: string, patch: Partial<ContractCartItem>) => {
    setItems(p => p.map(i => i.id === id ? { ...i, ...patch } : i));
    if (patch.period) changePeriod(patch.period);
  };

  const pickClient = (c: Client) => {
    setClient(c); setClientQ('');
    if (!work.contact) setWork(w => ({ ...w, contact: c.contactPerson || c.name, phone: c.phone }));
  };

  const submit = async () => {
    if (!client) return toast({ title: 'Selecione o cliente', variant: 'destructive' });
    if (!startDate || !endDate || endDate <= startDate) return toast({ title: 'Informe um período válido', variant: 'destructive' });
    if (items.some(i => i.qty <= 0)) return toast({ title: 'Informe quantidades maiores que zero', variant: 'destructive' });
    if (!items.length) return toast({ title: 'Adicione ao menos um item', variant: 'destructive' });
    setSaving(true);
    const c = await createContract({
      client, items, workName: work.name, workContact: work.contact, workPhone: work.phone,
      workAddress: loc.address, workLat: loc.lat, workLng: loc.lng, startDate, endDate,
      billingPeriod: billing, paymentMethod: payment, discountPercent: num(discount),
      deliveryCost: num(delivery), pickupCost: num(pickup), interestRate: num(interest), observations: obs,
    });
    setSaving(false);
    if (!c) return toast({ title: 'Não foi possível emitir o contrato', variant: 'destructive' });
    toast({ title: `Contrato ${c.number} emitido` });
    setCreated(c);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
          <Link to="/contratos"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
          <h1 className="text-lg font-black uppercase tracking-tight">Emitir contrato</h1>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 grid lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 space-y-4">
          <Card className="card-equipment p-4 space-y-3">
            <h2 className="font-black uppercase text-sm">1. Cliente</h2>
            {client ? (
              <div className="flex justify-between items-center gap-2">
                <div><div className="font-bold">{client.legalName || client.name}</div><div className="text-xs text-muted-foreground">{client.cnpj || client.cpf} · {client.phone}</div></div>
                <Button size="sm" variant="outline" onClick={() => setClient(null)}>Trocar</Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Input placeholder="Buscar cliente por nome, CPF/CNPJ ou telefone" value={clientQ} onChange={e => setClientQ(e.target.value)} />
                {clientMatches.map(c => (
                  <button key={c.id} onClick={() => pickClient(c)} className="w-full text-left p-2 rounded-md border border-border hover:bg-secondary text-sm">
                    {c.legalName || c.name} <span className="text-muted-foreground text-xs">{c.cnpj || c.cpf}</span>
                  </button>
                ))}
                <Link to="/clientes" className="text-xs text-primary underline">Cadastrar novo cliente</Link>
              </div>
            )}
          </Card>

          <Card className="card-equipment p-4 space-y-3">
            <h2 className="font-black uppercase text-sm">2. Obra / residência</h2>
            <div className="grid sm:grid-cols-3 gap-2">
              <div><Label>Nome da obra</Label><Input value={work.name} onChange={e => setWork({ ...work, name: e.target.value })} /></div>
              <div><Label>Contato no local</Label><Input value={work.contact} onChange={e => setWork({ ...work, contact: e.target.value })} /></div>
              <div><Label>Telefone</Label><Input value={work.phone} onChange={e => setWork({ ...work, phone: e.target.value })} /></div>
            </div>
            <WorkLocationPicker address={loc.address} lat={loc.lat} lng={loc.lng} onChange={setLoc} />
          </Card>

          <Card className="card-equipment p-4 space-y-3">
            <h2 className="font-black uppercase text-sm">3. Equipamentos</h2>
            <div className="flex gap-1">
              <Button size="sm" variant={tab === 'rental' ? 'default' : 'outline'} onClick={() => setTab('rental')}>Locação</Button>
              <Button size="sm" variant={tab === 'sale' ? 'default' : 'outline'} onClick={() => setTab('sale')}>Venda</Button>
            </div>
            <Input placeholder="Buscar no catálogo" value={eqQ} onChange={e => setEqQ(e.target.value)} />
            <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
              {eqMatches.map(e => (
                <button key={e.id} onClick={() => addItem(e.id)} className="flex items-center justify-between gap-2 p-2 rounded-md border border-border hover:bg-secondary text-left text-sm">
                  <span className="truncate">{e.code && <span className="text-muted-foreground">{e.code} · </span>}{e.name}</span>
                  <Plus className="w-4 h-4 flex-shrink-0 text-primary" />
                </button>
              ))}
            </div>

            {items.length > 0 && (
              <div className="space-y-2 pt-2">
                <h3 className="font-bold text-sm">4. Itens e descontos</h3>
                {items.map(it => {
                  const sale = it.equipment.itemType === 'sale';
                  return (
                    <div key={it.id} className="p-2 rounded-md border border-border space-y-2">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="font-medium truncate">{it.equipment.name} {sale && <span className="text-xs text-primary">(Venda)</span>}</span>
                        <button onClick={() => setItems(p => p.filter(i => i.id !== it.id))}><Trash2 className="w-4 h-4 text-destructive" /></button>
                      </div>
                      <div className="grid grid-cols-3 gap-2 items-end">
                        <div><Label className="text-xs">Qtd{sale ? ` (${it.equipment.unit || 'un'})` : ''}</Label>
                          <Input type="number" min={0} step="any" value={it.qty} onChange={e => upd(it.id, { qty: num(e.target.value) })} /></div>
                        {sale ? <div className="text-xs text-muted-foreground pb-2">{formatCurrency(unitPriceOf(it))}/{it.equipment.unit || 'un'}</div> : (
                          <div><Label className="text-xs">Período</Label>
                            <select className="w-full h-10 rounded-md border border-input bg-background px-2 text-sm" value={it.period} onChange={e => upd(it.id, { period: e.target.value as PricePeriodKey })}>
                              {PRICE_PERIODS.map(p => <option key={p.key} value={p.key}>{p.label} — {formatCurrency(it.equipment.prices[p.key] ?? 0)}</option>)}
                            </select></div>
                        )}
                        <div><Label className="text-xs">Desconto %</Label>
                          <Input type="number" min={0} max={100} value={it.discountPercent} onChange={e => upd(it.id, { discountPercent: num(e.target.value) })} /></div>
                      </div>
                      <div className="text-right text-sm font-bold">{formatCurrency(itemNetTotal(it, num(discount)))}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="card-equipment p-4 space-y-3">
            <h2 className="font-black uppercase text-sm">5. Período e valores</h2>
            <div className="grid sm:grid-cols-3 gap-2">
              <div><Label>Início</Label><Input type="date" value={startDate} onChange={e => { setStartDate(e.target.value); setEndDate(rentalEnd(e.target.value, billing)); }} /></div>
              <div><Label>Fim</Label><Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} /></div>
              <div><Label>Período de cobrança</Label>
                <select className="w-full h-10 rounded-md border border-input bg-background px-2 text-sm" value={billing} onChange={e => changePeriod(e.target.value as PricePeriodKey)}>
                  {PRICE_PERIODS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
                </select></div>
              <div><Label>Desconto geral %</Label><Input type="number" value={discount} onChange={e => setDiscount(e.target.value)} /></div>
              <div><Label htmlFor="contract-delivery">Entrega (R$)</Label><Input id="contract-delivery" type="number" value={delivery} onChange={e => setDelivery(e.target.value)} /></div>
              <div><Label htmlFor="contract-pickup">Retirada (R$)</Label><Input id="contract-pickup" type="number" value={pickup} onChange={e => setPickup(e.target.value)} /></div>
              <div><Label>Forma de pagamento</Label><Input value={payment} placeholder="PIX, boleto..." onChange={e => setPayment(e.target.value)} /></div>
              <div><Label>Juros por atraso (% a.m.)</Label><Input type="number" value={interest} onChange={e => setInterest(e.target.value)} /></div>
            </div>
            <p className="text-xs text-muted-foreground">{suggestedFreight ? `Frete sugerido: taxa base + ${suggestedFreight.km.toFixed(1)} km estimados em linha reta (ida) × valor por km. Confira o percurso real; os valores são editáveis.` : 'Frete manual: configure as coordenadas do depósito e marque a obra para obter uma estimativa.'}</p>
            {suggestedFreight && <Button type="button" size="sm" variant="outline" onClick={() => { setDelivery(null); setPickup(null); }}>Usar sugestão de frete</Button>}
            <div><Label>Observações</Label><Textarea value={obs} onChange={e => setObs(e.target.value)} /></div>
          </Card>
        </div>

        <Card className="card-equipment p-4 space-y-2 lg:sticky lg:top-20">
          <h2 className="font-black uppercase text-sm mb-2">Resumo</h2>
          <Row l="Subtotal locação" v={totals.rentalTotal} />
          <Row l="Total venda" v={totals.saleTotal} />
          <Row l="Entrega + retirada" v={totals.extras} />
          <div className="border-t border-border pt-2"><Row l="Total geral" v={totals.total} bold /></div>
          <Button className="w-full mt-3" onClick={submit} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Emitir contrato
          </Button>
        </Card>
      </main>
      <ContractPDFModal contract={created} onClose={() => navigate('/contratos')} />
    </div>
  );
}

function Row({ l, v, bold }: { l: string; v: number; bold?: boolean }) {
  return <div className={`flex justify-between text-sm ${bold ? 'font-black text-base' : ''}`}><span>{l}</span><span className="tabular-nums">{formatCurrency(v)}</span></div>;
}
