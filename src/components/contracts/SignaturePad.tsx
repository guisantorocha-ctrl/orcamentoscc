import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
  open: boolean;
  defaultName?: string;
  defaultDoc?: string;
  onClose: () => void;
  onSave: (data: { image: string; name: string; doc: string }) => Promise<void> | void;
}

export function SignaturePad({ open, defaultName = '', defaultDoc = '', onClose, onSave }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [name, setName] = useState(defaultName);
  const [doc, setDoc] = useState(defaultDoc);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(defaultName); setDoc(defaultDoc); setHasInk(false);
    const t = setTimeout(() => {
      const c = canvas.current; if (!c) return;
      const r = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      c.width = r.width * dpr; c.height = r.height * dpr;
      const ctx = c.getContext('2d')!;
      ctx.scale(dpr, dpr); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111';
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, r.width, r.height);
    }, 50);
    return () => clearTimeout(t);
  }, [open, defaultName, defaultDoc]);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: React.PointerEvent) => {
    e.preventDefault(); canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true; const ctx = canvas.current!.getContext('2d')!; const p = pos(e);
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return; const ctx = canvas.current!.getContext('2d')!; const p = pos(e);
    ctx.lineTo(p.x, p.y); ctx.stroke(); setHasInk(true);
  };
  const up = () => { drawing.current = false; };
  const clear = () => {
    const c = canvas.current!; const r = c.getBoundingClientRect(); const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, r.width, r.height); setHasInk(false);
  };
  const save = async () => {
    setSaving(true);
    try { await onSave({ image: canvas.current!.toDataURL('image/png'), name: name.trim(), doc: doc.trim() }); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Assinatura do cliente</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Nome de quem assina</Label><Input value={name} onChange={e => setName(e.target.value)} /></div>
          <div><Label>CPF / CNPJ</Label><Input value={doc} onChange={e => setDoc(e.target.value)} /></div>
        </div>
        <p className="text-xs text-muted-foreground">Assine com o dedo ou caneta no quadro abaixo.</p>
        <canvas
          ref={canvas}
          className="w-full h-48 rounded-md border border-border bg-background touch-none cursor-crosshair"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}
        />
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={clear}>Limpar</Button>
          <Button onClick={save} disabled={!hasInk || !name.trim() || saving}>{saving ? 'Salvando…' : 'Confirmar assinatura'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
