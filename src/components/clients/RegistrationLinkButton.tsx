import { useState } from 'react';
import { Link2, Copy, MessageCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export function RegistrationLinkButton() {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setOpen(true);
    if (url) return;
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('client-register', { body: { action: 'link' } });
    setLoading(false);
    if (error || !data?.token) { toast.error(data?.error || 'Não foi possível obter o link'); setOpen(false); return; }
    setUrl(`${window.location.origin}/cadastro/${data.token}`);
  };
  const msg = `Olá! Para agilizar sua locação, faça seu cadastro e envie seus documentos por este link: ${url}`;
  return (
    <>
      <Button variant="outline" className="gap-2" onClick={load}>
        <Link2 className="w-4 h-4" /><span className="hidden sm:inline">Link de cadastro</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Link de cadastro digital</DialogTitle></DialogHeader>
          {loading ? <Loader2 className="w-6 h-6 animate-spin mx-auto" /> : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Link fixo da sua loja. O cliente preenche os dados e envia os documentos; o cadastro aparece aqui como “Pendente” para análise.</p>
              <Input readOnly value={url} onFocus={e => e.currentTarget.select()} />
              <img alt="QR Code do link de cadastro" className="mx-auto w-44 h-44 bg-white p-2 rounded" src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}`} />
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1 gap-2" onClick={() => { navigator.clipboard.writeText(url); toast.success('Link copiado'); }}><Copy className="w-4 h-4" />Copiar</Button>
                <Button className="flex-1 gap-2" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')}><MessageCircle className="w-4 h-4" />WhatsApp</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
