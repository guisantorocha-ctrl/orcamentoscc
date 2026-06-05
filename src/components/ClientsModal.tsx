import { useState } from 'react';
import { Client } from '@/types/equipment';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Users, Plus, Pencil, Trash2, Search, Phone, Building2, Check, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface ClientsModalProps {
  open: boolean;
  clients: Client[];
  onClose: () => void;
  onAdd: (data: import('@/hooks/useClients').ClientInput) => void;
  onUpdate: (id: string, data: Partial<Omit<Client, 'id' | 'createdAt'>>) => void;
  onDelete: (id: string) => void;

}

interface ClientFormState {
  name: string;
  phone: string;
  company: string;
}

const emptyForm: ClientFormState = { name: '', phone: '', company: '' };

export function ClientsModal({ open, clients, onClose, onAdd, onUpdate, onDelete }: ClientsModalProps) {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<ClientFormState>(emptyForm);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = clients.filter(c =>
    !search ||
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone.includes(search) ||
    (c.company ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const handleOpenAdd = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const handleOpenEdit = (c: Client) => {
    setEditId(c.id);
    setForm({ name: c.name, phone: c.phone, company: c.company ?? '' });
    setShowForm(true);
  };

  const handleSave = () => {
    if (!form.name.trim() || !form.phone.trim()) {
      toast({ title: 'Preencha nome e telefone', variant: 'destructive' });
      return;
    }
    const data = { name: form.name.trim(), phone: form.phone.replace(/\D/g, ''), company: form.company.trim() || undefined };
    if (editId) {
      onUpdate(editId, data);
      toast({ title: 'Cliente atualizado!' });
    } else {
      onAdd(data);
      toast({ title: 'Cliente adicionado!' });
    }
    setShowForm(false);
    setEditId(null);
  };

  const handleCancelForm = () => {
    setShowForm(false);
    setEditId(null);
  };

  const formatPhone = (phone: string) => {
    const d = phone.replace(/\D/g, '');
    if (d.length === 13) return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    return phone;
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Agenda de Clientes
            </DialogTitle>
          </DialogHeader>

          {showForm ? (
            <div className="space-y-4">
              <p className="text-sm font-semibold text-muted-foreground">
                {editId ? 'Editar cliente' : 'Novo cliente'}
              </p>
              <div className="space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Nome *</Label>
                  <Input
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="Ex: João Silva"
                    className="bg-secondary border-border"
                    autoFocus
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Telefone / WhatsApp *</Label>
                  <Input
                    value={form.phone}
                    onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                    placeholder="Ex: 5511999999999"
                    className="bg-secondary border-border font-mono"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Com código do país. Ex: 55 + DDD + número</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Empresa / Obra (opcional)</Label>
                  <Input
                    value={form.company}
                    onChange={e => setForm(f => ({ ...f, company: e.target.value }))}
                    placeholder="Ex: Construtora ABC"
                    className="bg-secondary border-border"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <Button variant="secondary" className="flex-1 gap-2" onClick={handleCancelForm}>
                  <X className="w-4 h-4" /> Cancelar
                </Button>
                <Button className="flex-1 gap-2 bg-primary text-primary-foreground" onClick={handleSave}>
                  <Check className="w-4 h-4" /> Salvar
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Buscar cliente..."
                    className="pl-9 bg-secondary border-border"
                  />
                </div>
                <Button size="sm" className="gap-1.5 bg-primary text-primary-foreground shrink-0" onClick={handleOpenAdd}>
                  <Plus className="w-4 h-4" />
                  Novo
                </Button>
              </div>

              {clients.length === 0 ? (
                <div className="text-center py-10">
                  <Users className="w-12 h-12 mx-auto text-muted-foreground opacity-20 mb-3" />
                  <p className="text-muted-foreground text-sm">Nenhum cliente cadastrado</p>
                  <Button className="mt-3 gap-2 bg-primary text-primary-foreground text-sm" size="sm" onClick={handleOpenAdd}>
                    <Plus className="w-4 h-4" /> Adicionar primeiro cliente
                  </Button>
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground text-sm">Nenhum resultado para "{search}"</p>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
                  {filtered.map(c => (
                    <div key={c.id} className="flex items-center gap-3 p-3 rounded-lg bg-secondary border border-border/50 hover:border-border transition-colors group">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-sm font-bold text-primary">{c.name[0].toUpperCase()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm leading-tight truncate">{c.name}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                          <span className="text-xs text-muted-foreground font-mono">{formatPhone(c.phone)}</span>
                        </div>
                        {c.company && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                            <span className="text-xs text-muted-foreground truncate">{c.company}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOpenEdit(c)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(c.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-secondary border-border">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={() => { if (deleteId) onDelete(deleteId); setDeleteId(null); }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
