import { useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useClients } from '@/hooks/useClients';
import { useClientDocuments } from '@/hooks/useClientDocuments';
import {
  Client, ClientAddress, ClientAnalysisStatus, ClientDocType,
  CLIENT_STATUS_LABEL, CLIENT_DOC_LABEL, PersonType,
} from '@/types/equipment';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import {
  ArrowLeft, Plus, Search, Users, Phone, Building2, FileText, Trash2,
  Pencil, Eye, Download, Upload, CheckCircle2, XCircle, Clock, Loader2,
  Mail, MapPin, UserCircle, History,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { NotificationsBell } from '@/components/NotificationsBell';

const STATUS_COLOR: Record<ClientAnalysisStatus, string> = {
  pendente: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  em_analise: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  aprovado: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  reprovado: 'bg-destructive/10 text-destructive border-destructive/30',
};

const STATUS_ICON: Record<ClientAnalysisStatus, any> = {
  pendente: Clock,
  em_analise: Loader2,
  aprovado: CheckCircle2,
  reprovado: XCircle,
};

function formatPhone(phone: string) {
  const d = (phone ?? '').replace(/\D/g, '');
  if (d.length === 13) return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  return phone;
}

function formatDoc(person: PersonType, c: Client) {
  if (person === 'pj') return c.cnpj ?? '';
  return c.cpf ?? '';
}

interface FormState {
  personType: PersonType;
  // common
  name: string;
  phone: string;
  email: string;
  // PF
  cpf: string;
  rg: string;
  birthDate: string;
  // PJ
  legalName: string;
  tradeName: string;
  cnpj: string;
  stateRegistration: string;
  contactPerson: string;
  contactPersonCpf: string;
  // address
  address: ClientAddress;
}

const emptyForm: FormState = {
  personType: 'pf',
  name: '', phone: '', email: '',
  cpf: '', rg: '', birthDate: '',
  legalName: '', tradeName: '', cnpj: '', stateRegistration: '',
  contactPerson: '', contactPersonCpf: '',
  address: {},
};

function clientToForm(c: Client): FormState {
  return {
    personType: c.personType,
    name: c.name ?? '', phone: c.phone ?? '', email: c.email ?? '',
    cpf: c.cpf ?? '', rg: c.rg ?? '', birthDate: c.birthDate ?? '',
    legalName: c.legalName ?? '', tradeName: c.tradeName ?? '',
    cnpj: c.cnpj ?? '', stateRegistration: c.stateRegistration ?? '',
    contactPerson: c.contactPerson ?? '', contactPersonCpf: c.contactPersonCpf ?? '',
    address: c.address ?? {},
  };
}

export default function ClientsPage() {
  const { toast } = useToast();
  const {
    clients, isLoaded, addClient, updateClient, deleteClient, changeAnalysisStatus,
  } = useClients();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientAnalysisStatus>('all');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const filtered = useMemo(() => {
    return clients.filter(c => {
      if (statusFilter !== 'all' && c.analysisStatus !== statusFilter) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      const hay = [
        c.name, c.phone, c.email, c.cpf, c.cnpj, c.legalName,
        c.tradeName, c.company, c.contactPerson,
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [clients, search, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: clients.length,
      pendente: clients.filter(c => c.analysisStatus === 'pendente').length,
      em_analise: clients.filter(c => c.analysisStatus === 'em_analise').length,
      aprovado: clients.filter(c => c.analysisStatus === 'aprovado').length,
      reprovado: clients.filter(c => c.analysisStatus === 'reprovado').length,
    };
  }, [clients]);

  const detailClient = useMemo(
    () => clients.find(c => c.id === detailId) ?? null,
    [clients, detailId],
  );

  const handleOpenNew = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const handleOpenEdit = (c: Client) => {
    setEditId(c.id);
    setForm(clientToForm(c));
    setShowForm(true);
  };

  const handleCepBlur = async () => {
    const cep = (form.address.zip ?? '').replace(/\D/g, '');
    if (cep.length !== 8) return;
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) return;
      setForm(f => ({
        ...f,
        address: {
          ...f.address,
          street: data.logradouro || f.address.street,
          neighborhood: data.bairro || f.address.neighborhood,
          city: data.localidade || f.address.city,
          state: data.uf || f.address.state,
        },
      }));
    } catch (e) { /* silent */ }
  };

  const handleSave = async () => {
    // Validation
    if (form.personType === 'pf') {
      if (!form.name.trim() || !form.phone.trim()) {
        toast({ title: 'Preencha nome e telefone', variant: 'destructive' });
        return;
      }
    } else {
      if (!form.legalName.trim() || !form.cnpj.trim() || !form.phone.trim()) {
        toast({ title: 'Preencha razão social, CNPJ e telefone', variant: 'destructive' });
        return;
      }
    }

    const data = {
      personType: form.personType,
      name: form.personType === 'pf'
        ? form.name.trim()
        : (form.tradeName.trim() || form.legalName.trim()),
      phone: form.phone.replace(/\D/g, ''),
      email: form.email.trim() || undefined,
      cpf: form.cpf.trim() || undefined,
      rg: form.rg.trim() || undefined,
      birthDate: form.birthDate || undefined,
      legalName: form.legalName.trim() || undefined,
      tradeName: form.tradeName.trim() || undefined,
      cnpj: form.cnpj.trim() || undefined,
      stateRegistration: form.stateRegistration.trim() || undefined,
      contactPerson: form.contactPerson.trim() || undefined,
      contactPersonCpf: form.contactPersonCpf.trim() || undefined,
      address: form.address,
    };

    if (editId) {
      await updateClient(editId, data);
      toast({ title: 'Cliente atualizado' });
    } else {
      await addClient(data as any);
      toast({ title: 'Cliente cadastrado', description: 'Status: Pendente — envie documentos para análise.' });
    }
    setShowForm(false);
    setEditId(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster />
      <header className="sticky top-0 z-40 glass border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/">
              <Button variant="ghost" size="icon" className="hover:bg-muted/40">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black uppercase italic tracking-tight">Clientes</h1>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Cadastro PF / PJ + Análise
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <Button onClick={handleOpenNew} className="gap-2 bg-primary text-primary-foreground font-black uppercase tracking-tight">
              <Plus className="w-4 h-4 stroke-[3]" />
              <span className="hidden sm:inline">Novo Cliente</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <StatCard label="Total" value={stats.total} active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
          {(['pendente','em_analise','aprovado','reprovado'] as ClientAnalysisStatus[]).map(s => (
            <StatCard
              key={s}
              label={CLIENT_STATUS_LABEL[s]}
              value={stats[s as keyof typeof stats] as number}
              active={statusFilter === s}
              status={s}
              onClick={() => setStatusFilter(s)}
            />
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nome, CPF, CNPJ, telefone, e-mail..."
            className="pl-11 h-12 bg-muted/40 border-white/5 rounded-xl"
          />
        </div>

        {/* List */}
        {!isLoaded ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 bg-muted/20 rounded-2xl border border-white/5">
            <Users className="w-12 h-12 mx-auto text-muted-foreground opacity-30 mb-3" />
            <p className="text-muted-foreground">
              {clients.length === 0 ? 'Nenhum cliente cadastrado ainda' : 'Nenhum resultado para os filtros atuais'}
            </p>
            {clients.length === 0 && (
              <Button className="mt-4 gap-2 bg-primary text-primary-foreground" onClick={handleOpenNew}>
                <Plus className="w-4 h-4" /> Cadastrar primeiro cliente
              </Button>
            )}
          </div>
        ) : (
          <div className="grid gap-2">
            {filtered.map(c => {
              const StatusIcon = STATUS_ICON[c.analysisStatus];
              return (
                <div
                  key={c.id}
                  className="flex items-center gap-4 p-4 bg-card border border-border/50 rounded-xl hover:border-primary/40 transition-colors group"
                >
                  <div className={cn(
                    "w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-sm",
                    c.personType === 'pj' ? 'bg-blue-500/10 text-blue-400' : 'bg-primary/10 text-primary',
                  )}>
                    {c.personType === 'pj' ? <Building2 className="w-5 h-5" /> : c.name[0]?.toUpperCase() ?? '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold truncate">{c.name}</p>
                      <Badge variant="outline" className={cn("text-[10px] uppercase tracking-wider gap-1", STATUS_COLOR[c.analysisStatus])}>
                        <StatusIcon className={cn("w-3 h-3", c.analysisStatus === 'em_analise' && 'animate-spin')} />
                        {CLIENT_STATUS_LABEL[c.analysisStatus]}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] uppercase">{c.personType.toUpperCase()}</Badge>
                    </div>
                    <div className="flex gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                      {c.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{formatPhone(c.phone)}</span>}
                      {formatDoc(c.personType, c) && <span>{c.personType === 'pj' ? 'CNPJ' : 'CPF'}: {formatDoc(c.personType, c)}</span>}
                      {c.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{c.email}</span>}
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setDetailId(c.id)} title="Detalhes">
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenEdit(c)} title="Editar">
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteId(c.id)} title="Excluir">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={v => { if (!v) { setShowForm(false); setEditId(null); } }}>
        <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col bg-card border-border">
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <UserCircle className="w-5 h-5 text-primary" />
              {editId ? 'Editar cliente' : 'Novo cliente'}
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto custom-scrollbar flex-1 min-h-0 space-y-5 pr-1">
            {/* Person type toggle */}
            <div className="flex gap-1 bg-muted/40 p-1 rounded-xl w-fit">
              {(['pf','pj'] as PersonType[]).map(t => (
                <button
                  key={t}
                  onClick={() => setForm(f => ({ ...f, personType: t }))}
                  className={cn(
                    "px-5 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all",
                    form.personType === t
                      ? "bg-primary text-primary-foreground shadow"
                      : "text-muted-foreground hover:bg-white/5",
                  )}
                >
                  {t === 'pf' ? 'Pessoa Física' : 'Pessoa Jurídica'}
                </button>
              ))}
            </div>

            {/* PF fields */}
            {form.personType === 'pf' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Nome completo *" className="sm:col-span-2">
                  <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
                </Field>
                <Field label="CPF">
                  <Input value={form.cpf} onChange={e => setForm(f => ({ ...f, cpf: e.target.value }))} />
                </Field>
                <Field label="RG">
                  <Input value={form.rg} onChange={e => setForm(f => ({ ...f, rg: e.target.value }))} />
                </Field>
                <Field label="Data de nascimento">
                  <Input type="date" value={form.birthDate} onChange={e => setForm(f => ({ ...f, birthDate: e.target.value }))} />
                </Field>
                <Field label="Telefone / WhatsApp *">
                  <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="5541999999999" />
                </Field>
                <Field label="E-mail" className="sm:col-span-2">
                  <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                </Field>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Razão Social *" className="sm:col-span-2">
                  <Input value={form.legalName} onChange={e => setForm(f => ({ ...f, legalName: e.target.value }))} />
                </Field>
                <Field label="Nome Fantasia" className="sm:col-span-2">
                  <Input value={form.tradeName} onChange={e => setForm(f => ({ ...f, tradeName: e.target.value }))} />
                </Field>
                <Field label="CNPJ *">
                  <Input value={form.cnpj} onChange={e => setForm(f => ({ ...f, cnpj: e.target.value }))} />
                </Field>
                <Field label="Inscrição Estadual">
                  <Input value={form.stateRegistration} onChange={e => setForm(f => ({ ...f, stateRegistration: e.target.value }))} />
                </Field>
                <Field label="Responsável">
                  <Input value={form.contactPerson} onChange={e => setForm(f => ({ ...f, contactPerson: e.target.value }))} />
                </Field>
                <Field label="CPF do responsável">
                  <Input value={form.contactPersonCpf} onChange={e => setForm(f => ({ ...f, contactPersonCpf: e.target.value }))} />
                </Field>
                <Field label="Telefone *">
                  <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="5541999999999" />
                </Field>
                <Field label="E-mail">
                  <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                </Field>
              </div>
            )}

            {/* Address */}
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5" /> Endereço
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                <Field label="CEP" className="sm:col-span-2">
                  <Input
                    value={form.address.zip ?? ''}
                    onChange={e => setForm(f => ({ ...f, address: { ...f.address, zip: e.target.value } }))}
                    onBlur={handleCepBlur}
                    placeholder="00000-000"
                  />
                </Field>
                <Field label="Logradouro" className="sm:col-span-3">
                  <Input value={form.address.street ?? ''} onChange={e => setForm(f => ({ ...f, address: { ...f.address, street: e.target.value } }))} />
                </Field>
                <Field label="Número">
                  <Input value={form.address.number ?? ''} onChange={e => setForm(f => ({ ...f, address: { ...f.address, number: e.target.value } }))} />
                </Field>
                <Field label="Complemento" className="sm:col-span-2">
                  <Input value={form.address.complement ?? ''} onChange={e => setForm(f => ({ ...f, address: { ...f.address, complement: e.target.value } }))} />
                </Field>
                <Field label="Bairro" className="sm:col-span-2">
                  <Input value={form.address.neighborhood ?? ''} onChange={e => setForm(f => ({ ...f, address: { ...f.address, neighborhood: e.target.value } }))} />
                </Field>
                <Field label="Cidade" className="sm:col-span-2">
                  <Input value={form.address.city ?? ''} onChange={e => setForm(f => ({ ...f, address: { ...f.address, city: e.target.value } }))} />
                </Field>
                <Field label="UF">
                  <Input maxLength={2} value={form.address.state ?? ''} onChange={e => setForm(f => ({ ...f, address: { ...f.address, state: e.target.value.toUpperCase() } }))} />
                </Field>
              </div>
            </div>
          </div>
          <div className="flex gap-2 pt-3 border-t border-border shrink-0">
            <Button variant="secondary" className="flex-1" onClick={() => { setShowForm(false); setEditId(null); }}>
              Cancelar
            </Button>
            <Button className="flex-1 bg-primary text-primary-foreground font-black uppercase tracking-tight" onClick={handleSave}>
              {editId ? 'Salvar alterações' : 'Cadastrar cliente'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <ClientDetailDialog
        client={detailClient}
        onClose={() => setDetailId(null)}
        onChangeStatus={changeAnalysisStatus}
        onUpdateNotes={(id, notes) => updateClient(id, { internalNotes: notes })}
      />

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              O cliente será arquivado (soft delete). Documentos e histórico permanecem armazenados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-secondary border-border">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={() => { if (deleteId) deleteClient(deleteId); setDeleteId(null); }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1 block">{label}</Label>
      {children}
    </div>
  );
}

function StatCard({ label, value, active, status, onClick }: {
  label: string; value: number; active: boolean; status?: ClientAnalysisStatus; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "p-3 rounded-xl border text-left transition-all",
        active
          ? "bg-primary/10 border-primary/40 shadow-glow"
          : "bg-card border-border/50 hover:border-primary/30",
      )}
    >
      <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={cn("text-2xl font-black mt-1", status && STATUS_COLOR[status].split(' ').find(c => c.startsWith('text-')))}>
        {value}
      </div>
    </button>
  );
}

function ClientDetailDialog({
  client, onClose, onChangeStatus, onUpdateNotes,
}: {
  client: Client | null;
  onClose: () => void;
  onChangeStatus: (id: string, s: ClientAnalysisStatus, notes?: string) => void | Promise<void>;
  onUpdateNotes: (id: string, notes: string) => any;
}) {
  const { toast } = useToast();
  const { documents, history, uploadDocument, deleteDocument, getDocumentUrl } = useClientDocuments(client?.id ?? null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadType, setUploadType] = useState<ClientDocType>('contrato_social');
  const [statusNotes, setStatusNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState(client?.internalNotes ?? '');
  const [uploading, setUploading] = useState(false);

  if (!client) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const doc = await uploadDocument(file, uploadType);
    setUploading(false);
    e.target.value = '';
    if (doc) toast({ title: 'Documento enviado' });
    else toast({ title: 'Falha no upload', variant: 'destructive' });
  };

  const handleDownload = async (doc: any) => {
    const url = await getDocumentUrl(doc);
    if (url) window.open(url, '_blank');
  };

  const handleChangeStatus = async (s: ClientAnalysisStatus) => {
    await onChangeStatus(client.id, s, statusNotes.trim() || undefined);
    setStatusNotes('');
    toast({ title: `Status alterado para ${CLIENT_STATUS_LABEL[s]}` });
  };

  const handleSaveNotes = async () => {
    await onUpdateNotes(client.id, internalNotes);
    toast({ title: 'Observações salvas' });
  };

  const StatusIcon = STATUS_ICON[client.analysisStatus];

  return (
    <Dialog open={!!client} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col bg-card border-border">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center font-bold",
              client.personType === 'pj' ? 'bg-blue-500/10 text-blue-400' : 'bg-primary/10 text-primary',
            )}>
              {client.personType === 'pj' ? <Building2 className="w-5 h-5" /> : client.name[0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-lg font-bold truncate">{client.name}</div>
              <Badge variant="outline" className={cn("text-[10px] uppercase tracking-wider gap-1 mt-0.5", STATUS_COLOR[client.analysisStatus])}>
                <StatusIcon className={cn("w-3 h-3", client.analysisStatus === 'em_analise' && 'animate-spin')} />
                {CLIENT_STATUS_LABEL[client.analysisStatus]}
              </Badge>
            </div>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="dados" className="flex-1 min-h-0 flex flex-col">
          <TabsList className="shrink-0 grid grid-cols-3 bg-muted/40">
            <TabsTrigger value="dados">Dados</TabsTrigger>
            <TabsTrigger value="documentos">Documentos ({documents.length})</TabsTrigger>
            <TabsTrigger value="analise">Análise</TabsTrigger>
          </TabsList>

          <div className="overflow-y-auto custom-scrollbar flex-1 min-h-0 pt-4 pr-1">
            <TabsContent value="dados" className="space-y-4 mt-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {client.personType === 'pf' ? (
                  <>
                    <Info label="CPF" value={client.cpf} />
                    <Info label="RG" value={client.rg} />
                    <Info label="Nascimento" value={client.birthDate} />
                    <Info label="E-mail" value={client.email} />
                  </>
                ) : (
                  <>
                    <Info label="Razão Social" value={client.legalName} />
                    <Info label="Nome Fantasia" value={client.tradeName} />
                    <Info label="CNPJ" value={client.cnpj} />
                    <Info label="Inscrição Estadual" value={client.stateRegistration} />
                    <Info label="Responsável" value={client.contactPerson} />
                    <Info label="CPF do responsável" value={client.contactPersonCpf} />
                    <Info label="E-mail" value={client.email} />
                  </>
                )}
                <Info label="Telefone" value={formatPhone(client.phone)} />
              </div>
              <div className="border-t border-border pt-4">
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Endereço
                </p>
                <p className="text-sm">
                  {[
                    [client.address?.street, client.address?.number].filter(Boolean).join(', '),
                    client.address?.complement,
                    client.address?.neighborhood,
                    [client.address?.city, client.address?.state].filter(Boolean).join(' / '),
                    client.address?.zip,
                  ].filter(Boolean).join(' • ') || <span className="text-muted-foreground">Não informado</span>}
                </p>
              </div>
            </TabsContent>

            <TabsContent value="documentos" className="space-y-4 mt-0">
              <div className="flex gap-2 items-end">
                <Field label="Tipo de documento" className="flex-1">
                  <Select value={uploadType} onValueChange={v => setUploadType(v as ClientDocType)}>
                    <SelectTrigger className="bg-muted/40 border-border"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(CLIENT_DOC_LABEL).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleFile} />
                <Button
                  className="gap-2 bg-primary text-primary-foreground"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  Enviar
                </Button>
              </div>

              {documents.length === 0 ? (
                <div className="text-center py-10 bg-muted/20 rounded-xl border border-white/5">
                  <FileText className="w-10 h-10 mx-auto text-muted-foreground opacity-30 mb-2" />
                  <p className="text-sm text-muted-foreground">Nenhum documento anexado</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {documents.map(d => (
                    <div key={d.id} className="flex items-center gap-3 p-3 bg-muted/20 rounded-lg border border-border/50">
                      <FileText className="w-5 h-5 text-primary shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{d.fileName}</p>
                        <div className="flex gap-2 mt-0.5 text-[10px] text-muted-foreground">
                          <Badge variant="outline" className="text-[9px]">{CLIENT_DOC_LABEL[d.docType]}</Badge>
                          <span>{new Date(d.createdAt).toLocaleDateString('pt-BR')}</span>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDownload(d)} title="Baixar">
                        <Download className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteDocument(d)} title="Excluir">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="analise" className="space-y-5 mt-0">
              <div>
                <Label className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 block">
                  Alterar status
                </Label>
                <Textarea
                  value={statusNotes}
                  onChange={e => setStatusNotes(e.target.value)}
                  placeholder="Observação da análise (opcional)..."
                  className="bg-muted/40 border-border mb-2"
                  rows={2}
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['pendente','em_analise','aprovado','reprovado'] as ClientAnalysisStatus[]).map(s => {
                    const Icon = STATUS_ICON[s];
                    const active = client.analysisStatus === s;
                    return (
                      <Button
                        key={s}
                        variant={active ? 'default' : 'outline'}
                        className={cn("gap-2 text-xs", active && "bg-primary text-primary-foreground")}
                        onClick={() => handleChangeStatus(s)}
                        disabled={active}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {CLIENT_STATUS_LABEL[s]}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 block">
                  Observações internas
                </Label>
                <Textarea
                  value={internalNotes}
                  onChange={e => setInternalNotes(e.target.value)}
                  placeholder="Notas internas sobre este cliente..."
                  className="bg-muted/40 border-border mb-2"
                  rows={4}
                />
                <Button size="sm" variant="secondary" onClick={handleSaveNotes}>Salvar observações</Button>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                  <History className="w-3 h-3" /> Histórico de análise
                </p>
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem alterações registradas.</p>
                ) : (
                  <div className="space-y-2">
                    {history.map(h => (
                      <div key={h.id} className="p-3 bg-muted/20 rounded-lg border border-border/50 text-sm">
                        <div className="flex items-center gap-2 flex-wrap">
                          {h.previousStatus && (
                            <>
                              <Badge variant="outline" className={cn("text-[10px]", STATUS_COLOR[h.previousStatus])}>
                                {CLIENT_STATUS_LABEL[h.previousStatus]}
                              </Badge>
                              <span className="text-muted-foreground">→</span>
                            </>
                          )}
                          <Badge variant="outline" className={cn("text-[10px]", STATUS_COLOR[h.newStatus])}>
                            {CLIENT_STATUS_LABEL[h.newStatus]}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground ml-auto">
                            {new Date(h.createdAt).toLocaleString('pt-BR')}
                          </span>
                        </div>
                        {h.notes && <p className="text-xs text-muted-foreground mt-2">{h.notes}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value || <span className="text-muted-foreground">—</span>}</div>
    </div>
  );
}
