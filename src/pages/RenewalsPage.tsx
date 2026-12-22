import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useContracts, type ContractRecord } from '@/hooks/useContracts';
import { dueLabel, daysToEnd, dueMessage, waLink } from '@/lib/contractFlow';
import { RenewContractDialog } from '@/components/contracts/RenewContractDialog';
export default function RenewalsPage() {
  const { data: settings } = useStoreConfiguration();
  const {contracts,loading,reload} = useContracts();
  const [q,setQ]=useState(''); const [filter,setFilter]=useState('vencidos'); const [active,setActive]=useState<ContractRecord|null>(null);
  const list=useMemo(()=>contracts.filter(c=>c.status==='ativo'&&c.end_date&&`${c.number} ${c.client_snapshot?.name||''}`.toLowerCase().includes(q.toLowerCase())&&(filter==='todos'||(filter==='vencidos'?(daysToEnd(c)??1)<0:(daysToEnd(c)??8)>=0&&(daysToEnd(c)??8)<=7))).sort((a,b)=>(a.end_date||'').localeCompare(b.end_date||'')),[contracts,q,filter]);
  return <div className="min-h-screen bg-background"><header className="sticky top-0 z-40 glass border-b border-border"><div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3"><Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Voltar"><ArrowLeft className="w-4 h-4"/></Link></Button><h1 className="text-lg font-bold">Renovações</h1></div></header>
    <main className="max-w-6xl mx-auto px-4 py-6 space-y-4"><div className="flex flex-wrap gap-2"><Input className="flex-1 min-w-48" placeholder="Buscar contrato ou cliente" value={q} onChange={e=>setQ(e.target.value)}/>{[['vencidos','Vencidos'],['proximos','Próximos 7 dias'],['todos','Todos ativos']].map(([k,l])=><Button key={k} variant={filter===k?'default':'outline'} onClick={()=>setFilter(k)}>{l}</Button>)}</div>
    {loading?<p className="py-8 text-muted-foreground">Carregando…</p>:!list.length?<p className="py-12 text-center text-muted-foreground">Nenhum contrato neste período.</p>:list.map(c=><div key={c.id} className="border-b border-border py-4 flex flex-wrap justify-between gap-3"><div><Link className="font-bold text-primary" to={`/contratos/${c.id}`}>{c.number}</Link><p>{c.client_snapshot?.name}</p><Badge variant={(daysToEnd(c)??0)<0?'destructive':'secondary'}>{dueLabel(daysToEnd(c))}</Badge></div><div className="flex gap-2 items-center"><Button variant="outline" size="icon" aria-label={`Avisar cliente ${c.number}`} onClick={()=>window.open(waLink(c.client_snapshot?.phone,dueMessage(c, settings)),'_blank')}><MessageCircle className="w-4 h-4"/></Button><Button onClick={()=>setActive(c)} className="gap-2"><RefreshCw className="w-4 h-4"/>Renovar</Button></div></div>)}
    </main>{active&&<RenewContractDialog contract={active} onClose={()=>setActive(null)} onSaved={reload}/>}</div>;
}
