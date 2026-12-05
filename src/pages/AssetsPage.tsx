import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Check, Wrench, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useEquipment } from '@/hooks/useEquipment';
import { useRentalOperations, type Asset } from '@/hooks/useRentalOperations';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
export default function AssetsPage() {
  const {equipments}=useEquipment(); const {assets,allocations,maintenance,reload,loading}=useRentalOperations();
  const [q,setQ]=useState(''); const [open,setOpen]=useState(false); const [editing,setEditing]=useState<Asset|null>(null); const [busy,setBusy]=useState(false);
  const [form,setForm]=useState({equipment:'',code:'',serial:'',status:'disponivel'});
  function edit(a?:Asset) {setEditing(a||null);setForm({equipment:a?.equipment_id||'',code:a?.asset_code||'',serial:a?.serial_number||'',status:a?.status||'disponivel'});setOpen(true);}
  async function save() {
    if(!form.equipment||!form.code.trim()) return toast({title:'Selecione o equipamento e informe o patrimônio',variant:'destructive'});
    setBusy(true);try {
      const values={equipment_id:form.equipment,asset_code:form.code.trim(),serial_number:form.serial.trim()||null,status:form.status};
      const result=editing?await supabase.from('equipment_assets').update(values).eq('id',editing.id):await supabase.from('equipment_assets').insert(values);
      if(result.error) throw result.error;setOpen(false);await reload();toast({title:'Patrimônio salvo'});
    } catch(e) {toast({title:'Não foi possível salvar',description:(e as {message?:string}).message,variant:'destructive'});} finally {setBusy(false);}
  }
  async function finish(id:string) {setBusy(true);try {const {error}=await supabase.rpc('complete_rental_maintenance',{_id:id});if(error)throw error;await reload();toast({title:'Manutenção concluída'});}catch(e){toast({title:'Erro na manutenção',description:(e as {message?:string}).message,variant:'destructive'});}finally{setBusy(false);}}
  const name=(id:string)=>equipments.find(e=>e.id===id)?.name||'Equipamento';
  const filtered=assets.filter(a=>`${a.asset_code} ${a.serial_number||''} ${name(a.equipment_id)}`.toLowerCase().includes(q.toLowerCase()));
  return <div className="min-h-screen bg-background"><header className="sticky top-0 z-40 glass border-b border-border"><div className="max-w-6xl mx-auto px-4 min-h-16 py-3 flex items-center gap-3"><Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Voltar"><ArrowLeft className="w-4 h-4"/></Link></Button><h1 className="text-lg font-bold flex-1">Patrimônio e manutenção</h1><Button onClick={()=>edit()} className="gap-2"><Plus className="w-4 h-4"/><span className="hidden sm:inline">Cadastrar</span></Button></div></header>
  <main className="max-w-6xl mx-auto px-4 py-6 space-y-6"><Input placeholder="Buscar patrimônio, série ou equipamento" value={q} onChange={e=>setQ(e.target.value)}/>
  <section><h2 className="font-bold mb-3">Máquinas identificadas</h2>{loading?<p>Carregando…</p>:!filtered.length?<p className="text-muted-foreground py-6">Nenhum patrimônio cadastrado.</p>:filtered.map(a=>{const allocation=allocations.find(l=>l.asset_id===a.id);return <div key={a.id} className="border-b border-border py-3 flex items-center gap-3"><div className="min-w-0 flex-1"><p className="font-semibold break-words">{a.asset_code} · {name(a.equipment_id)}</p><p className="text-sm text-muted-foreground">Nº de série: {a.serial_number||'—'}</p>{allocation&&<Link to={`/contratos/${allocation.contract_item_id}`} className="hidden"/>}</div><Badge variant={a.status==='manutencao'?'destructive':'secondary'}>{allocation?'Em locação':a.status==='disponivel'?'Disponível':a.status==='manutencao'?'Manutenção':'Baixado'}</Badge><Button size="icon" variant="ghost" aria-label={`Editar ${a.asset_code}`} onClick={()=>edit(a)}><Pencil className="w-4 h-4"/></Button></div>})}</section>
  <section><h2 className="font-bold mb-3 flex gap-2 items-center"><Wrench className="w-4 h-4 text-primary"/>Ordens de manutenção</h2>{!maintenance.length?<p className="text-muted-foreground">Nenhuma manutenção em aberto.</p>:maintenance.map(m=><div key={m.id} className="border-b border-border py-3 flex flex-wrap gap-3 items-center"><div className="flex-1"><p className="font-semibold">{m.qty}x {name(m.equipment_id)}</p><p className="text-sm text-muted-foreground">{m.reason}</p></div><Button variant="outline" disabled={busy} onClick={()=>finish(m.id)} className="gap-2"><Check className="w-4 h-4"/>Concluir</Button></div>)}</section>
  </main><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{editing?'Editar patrimônio':'Cadastrar patrimônio'}</DialogTitle></DialogHeader><Label>Equipamento</Label><Select value={form.equipment} disabled={!!editing} onValueChange={v=>setForm({...form,equipment:v})}><SelectTrigger><SelectValue placeholder="Selecione"/></SelectTrigger><SelectContent>{equipments.filter(e=>e.itemType!=='sale').map(e=><SelectItem value={e.id} key={e.id}>{e.name}</SelectItem>)}</SelectContent></Select><Label htmlFor="asset-code">Código de patrimônio</Label><Input id="asset-code" value={form.code} onChange={e=>setForm({...form,code:e.target.value})}/><Label htmlFor="serial">Nº de série (opcional)</Label><Input id="serial" value={form.serial} onChange={e=>setForm({...form,serial:e.target.value})}/><Label>Status</Label><Select value={form.status} onValueChange={v=>setForm({...form,status:v})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{[['disponivel','Disponível'],['manutencao','Manutenção'],['baixado','Baixado']].map(([k,l])=><SelectItem value={k} key={k}>{l}</SelectItem>)}</SelectContent></Select><DialogFooter><Button disabled={busy} onClick={save}>Salvar patrimônio</Button></DialogFooter></DialogContent></Dialog></div>;
}
