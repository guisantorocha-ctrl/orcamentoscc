import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bell, Building2, CreditCard, FileText, Loader2, Palette, Save, Settings, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ContractTermsForm } from '@/components/ContractTermsForm';
import { OperationalMessagesForm } from '@/components/OperationalMessagesForm';
import { LogisticsSettingsForm } from '@/components/LogisticsSettingsForm';
import { RentalRulesForm } from '@/components/RentalRulesForm';
import { SettingsModal } from '@/components/SettingsModal';
import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { useToast } from '@/hooks/use-toast';
import type { StoreSettings } from '@/types/equipment';
import type { CompanyProfile, PaymentPreferences } from '@/lib/storeConfiguration';

const sections = [
  { id: 'empresa', label: 'Empresa e fiscal', icon: Building2, description: 'Identificação, contatos e endereço da locadora.' },
  { id: 'financeiro', label: 'Financeiro e Pix', icon: CreditCard, description: 'Dados para receber dos seus clientes.' },
  { id: 'locacao', label: 'Regras de locação', icon: Settings, description: 'Prazos e valores sugeridos, sem mudar cobranças atuais.' },
  { id: 'termos', label: 'Contratos e termos', icon: FileText, description: 'Cláusulas e nota promissória dos próximos contratos.' },
  { id: 'logistica', label: 'Logística e frete', icon: Truck, description: 'Frete sugerido, horários e comprovações do motorista.' },
  { id: 'mensagens', label: 'Mensagens e lembretes', icon: Bell, description: 'Textos operacionais e antecedência dos avisos.' },
  { id: 'catalogo', label: 'Aparência e mensagens', icon: Palette, description: 'Os ajustes de catálogo que você já utiliza.' },
];

function Field({ label, value, onChange, type = 'text', maxLength, placeholder }: { label: string; value?: string; onChange: (value: string) => void; type?: string; maxLength?: number; placeholder?: string }) {
  const id = `config-${label.replace(/[^\p{L}\d]/gu, '-').toLowerCase()}`;
  return <div className="space-y-2 min-w-0"><Label htmlFor={id}>{label}</Label><Input id={id} type={type} value={value ?? ''} onChange={e => onChange(e.target.value)} maxLength={maxLength ?? 200} placeholder={placeholder} /></div>;
}

function ConfigurationForm({ settings, section, save, saving, onDirtyChange }: { settings: StoreSettings; section: string; save: (patch: Partial<StoreSettings>) => Promise<unknown>; saving: boolean; onDirtyChange: (dirty: boolean) => void }) {
  const [name, setName] = useState(settings.storeName);
  const [whatsapp, setWhatsapp] = useState(settings.whatsappNumber);
  const [company, setCompany] = useState<CompanyProfile>(settings.companyProfile ?? {});
  const [payment, setPayment] = useState<PaymentPreferences>(settings.paymentPreferences ?? {});
  const { toast } = useToast();
  const companyField = (key: keyof CompanyProfile, label: string, type = 'text', maxLength?: number) => <Field key={key} label={label} value={company[key]} type={type} maxLength={maxLength} onChange={value => setCompany(previous => ({ ...previous, [key]: key === 'state' ? value.toUpperCase() : value }))} />;
  const paymentField = (key: keyof PaymentPreferences, label: string, placeholder?: string) => <Field key={key} label={label} value={payment[key]} placeholder={placeholder} onChange={value => setPayment(previous => ({ ...previous, [key]: value }))} />;
  const dirty = section === 'empresa'
    ? name !== settings.storeName || whatsapp !== settings.whatsappNumber || JSON.stringify(company) !== JSON.stringify(settings.companyProfile ?? {})
    : JSON.stringify(payment) !== JSON.stringify(settings.paymentPreferences ?? {});
  useEffect(() => {
    onDirtyChange(dirty);
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); onDirtyChange(false); };
  }, [dirty, onDirtyChange]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await save(section === 'empresa' ? { storeName: name.trim(), whatsappNumber: whatsapp.trim(), companyProfile: company } : { paymentPreferences: payment });
      toast({ title: 'Configurações salvas', description: 'Os dados desta seção foram salvos na sua loja.' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Não foi possível salvar', description: error instanceof Error ? error.message : 'Tente novamente.' });
    }
  };
  return <form onSubmit={submit} className="space-y-6">
    <fieldset disabled={saving} className="space-y-6">
      {section === 'empresa' ? <>
        <div className="space-y-4"><h3 className="font-semibold">Identificação da empresa</h3><div className="grid sm:grid-cols-2 gap-4">
          <Field label="Nome fantasia / nome da loja" value={name} onChange={setName} />
          {companyField('legalName', 'Razão social')}{companyField('cnpj', 'CNPJ')}{companyField('stateRegistration', 'Inscrição estadual')}
        </div></div>
        <div className="space-y-4 border-t border-border pt-6"><h3 className="font-semibold">Contatos</h3><div className="grid sm:grid-cols-2 gap-4">
          <Field label="WhatsApp da loja" value={whatsapp} onChange={setWhatsapp} type="tel" />
          {companyField('phone', 'Telefone institucional', 'tel')}{companyField('email', 'E-mail institucional', 'email')}
        </div></div>
        <div className="space-y-4 border-t border-border pt-6"><h3 className="font-semibold">Endereço da loja / depósito</h3><div className="grid sm:grid-cols-2 gap-4">
          {companyField('zip', 'CEP')}{companyField('street', 'Rua / avenida')}{companyField('number', 'Número')}{companyField('complement', 'Complemento')}{companyField('neighborhood', 'Bairro')}{companyField('city', 'Cidade')}{companyField('state', 'UF', 'text', 2)}
        </div></div>
        <div className="space-y-4 border-t border-border pt-6"><h3 className="font-semibold">Localização do depósito</h3><p className="text-sm text-muted-foreground">Opcional. Salve as coordenadas para a próxima etapa de integração com as rotas. Use ponto como separador decimal.</p><div className="grid sm:grid-cols-2 gap-4">
          {companyField('depotLat', 'Latitude do depósito')}{companyField('depotLng', 'Longitude do depósito')}
        </div></div>
      </> : <>
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">Este é o Pix da sua locadora para receber de clientes. Não altera o Pix de pagamento do seu plano nem confirma pagamentos automaticamente.</div>
        <div className="space-y-4"><h3 className="font-semibold">Recebimento por Pix</h3><div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2"><Label htmlFor="config-pix-type">Tipo da chave Pix</Label><select id="config-pix-type" value={payment.pixType ?? ''} onChange={e => setPayment(p => ({ ...p, pixType: e.target.value as PaymentPreferences['pixType'] }))} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="">Não configurado</option><option value="cnpj">CNPJ</option><option value="cpf">CPF</option><option value="email">E-mail</option><option value="phone">Telefone</option><option value="random">Chave aleatória</option></select></div>
          {paymentField('pixKey', 'Chave Pix')}{paymentField('pixName', 'Nome do titular Pix')}{paymentField('pixCity', 'Cidade do titular Pix')}
        </div><p className="text-xs text-muted-foreground">Confira a chave e o titular com o seu banco antes de enviar aos clientes. Para CPF/CNPJ use somente números; para telefone, inclua +55.</p></div>
        <div className="space-y-4 border-t border-border pt-6"><h3 className="font-semibold">Dados bancários</h3><div className="grid sm:grid-cols-2 gap-4">
          {paymentField('bank', 'Banco')}{paymentField('agency', 'Agência')}{paymentField('account', 'Conta e dígito')}{paymentField('accountType', 'Tipo de conta', 'Corrente ou poupança')}{paymentField('holder', 'Titular da conta')}{paymentField('holderDocument', 'CPF / CNPJ do titular')}
        </div></div>
      </>}
    </fieldset>
    <div className="border-t border-border pt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">{dirty ? 'Há alterações não salvas nesta seção.' : 'Dados salvos da sua loja.'}</p><Button type="submit" disabled={saving || !dirty} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar {section === 'empresa' ? 'dados da empresa' : 'dados de recebimento'}</Button></div>
  </form>;
}

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const section = sections.find(item => item.id === params.get('secao')) ?? sections[0];
  const { data: settings, isPending, isError, refetch, save, saving } = useStoreConfiguration();
  const [legacyOpen, setLegacyOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const changeSection = (id: string) => {
    // Keep drafts mounted only for the current section; warn before leaving unsaved edits.
    if (id !== section.id && dirty && !window.confirm('Há alterações não salvas. Deseja sair desta seção e descartá-las?')) return;
    setParams(previous => { const next = new URLSearchParams(previous); next.set('secao', id); return next; });
  };
  return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur"><div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3"><Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Voltar ao catálogo"><ArrowLeft className="h-4 w-4" /></Link></Button><Settings className="h-5 w-5 text-primary" /><h1 className="font-bold text-lg">Configurações do sistema</h1></div></header>
    <main className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-primary mb-2">Configurações da loja</p><h2 className="text-2xl sm:text-3xl font-bold">Uma base organizada para sua operação</h2><p className="text-muted-foreground mt-2 max-w-3xl">Organize os dados da empresa, o recebimento, as regras da locação e os termos contratuais. As configurações não alteram documentos já emitidos nem cobranças automaticamente.</p></div>
      <div className="grid lg:grid-cols-[250px_minmax(0,1fr)] gap-6">
        <aside><nav aria-label="Seções de configurações" className="grid gap-2 lg:sticky lg:top-24">{sections.map(item => <button type="button" key={item.id} disabled={saving} aria-current={section.id === item.id ? 'page' : undefined} onClick={() => changeSection(item.id)} className={`flex items-start gap-3 text-left rounded-xl p-4 border transition-colors ${section.id === item.id ? 'border-primary/40 bg-primary/10' : 'border-border bg-card hover:bg-muted'}`}><item.icon className={`h-5 w-5 shrink-0 ${section.id === item.id ? 'text-primary' : 'text-muted-foreground'}`} /><span><span className="block font-semibold text-sm">{item.label}</span><span className="block text-xs text-muted-foreground mt-1">{item.description}</span></span></button>)}</nav></aside>
        <section id="settings-editor" className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-8"><div className="mb-6"><h2 className="text-xl font-bold">{section.label}</h2><p className="text-sm text-muted-foreground mt-1">{section.description}</p></div>
          {isPending ? <p role="status" className="flex gap-2 items-center"><Loader2 className="h-4 w-4 animate-spin" />Carregando configurações...</p> : isError ? <div role="alert" className="space-y-3"><p>Não foi possível carregar as configurações. Nenhum dado foi alterado.</p><Button onClick={() => refetch()}>Tentar novamente</Button></div> : settings && (section.id === 'catalogo' ? <div className="space-y-4"><p className="text-sm text-muted-foreground">As configurações de logo, cards, cores, descontos, modelos de WhatsApp e processamento de imagens continuam disponíveis no painel original.</p><Button onClick={() => setLegacyOpen(true)} className="gap-2"><Palette className="h-4 w-4" />Abrir ajustes de aparência e mensagens</Button><Button asChild variant="outline" className="ml-0 sm:ml-3"><Link to="/conta">Minha conta e senha</Link></Button></div> : section.id === 'mensagens' ? <OperationalMessagesForm key={JSON.stringify(settings.operationalMessages)} settings={settings} save={save} saving={saving} onDirtyChange={setDirty} /> : section.id === 'locacao' ? <RentalRulesForm key={JSON.stringify(settings.rentalRules)} settings={settings} save={save} saving={saving} onDirtyChange={setDirty} /> : section.id === 'termos' ? <ContractTermsForm key={JSON.stringify(settings.contractTermsConfig)} settings={settings} save={save} saving={saving} onDirtyChange={setDirty} /> : section.id === 'logistica' ? <LogisticsSettingsForm key={JSON.stringify(settings.logisticsSettings)} settings={settings} save={save} saving={saving} onDirtyChange={setDirty} /> : <ConfigurationForm key={`${section.id}-${JSON.stringify(settings)}`} settings={settings} section={section.id} save={save} saving={saving} onDirtyChange={setDirty} />)}
        </section>
      </div>
    </main>
    {legacyOpen && settings && <SettingsModal open settings={settings} onSave={save} onClose={() => setLegacyOpen(false)} />}
  </div>;
}