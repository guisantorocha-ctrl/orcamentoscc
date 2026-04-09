import { useState, useEffect, useRef, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Loader2, RotateCcw, ZoomIn, Wand2, ImageIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

import { BgRemovalMethod } from '@/types/equipment';

interface ImageEditorModalProps {
  open: boolean;
  imageBase64: string; // original uploaded image (data URL)
  onClose: () => void;
  onConfirm: (editedBase64: string) => void;
  bgRemovalMethod?: BgRemovalMethod;
}

const CANVAS_W = 1200;
const CANVAS_H = 400;

type Mode = 'choose' | 'removing' | 'editing';

export function ImageEditorModal({ open, imageBase64, onClose, onConfirm, bgRemovalMethod = 'removebg' }: ImageEditorModalProps) {
  const [mode, setMode] = useState<Mode>('choose');
  // noBgBase64 is cached — once removed, never remove again
  const [noBgBase64, setNoBgBase64] = useState<string | null>(null);
  // activeImage: what we actually render (either noBgBase64 or original)
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [scale, setScale] = useState(100);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();

  // Reset mode/controls when modal opens with a NEW image
  // but preserve noBgBase64 cache if the imageBase64 hasn't changed
  const prevImageRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open) return;
    if (prevImageRef.current !== imageBase64) {
      // New image — reset everything including cache
      setNoBgBase64(null);
      setActiveImage(null);
      setMode('choose');
      setRotation(0);
      setScale(100);
      prevImageRef.current = imageBase64;
    } else {
      // Same image reopened — just go back to choose so user can pick again
      // but keep noBgBase64 cache
      setActiveImage(null);
      setMode('choose');
      setRotation(0);
      setScale(100);
    }
  }, [open, imageBase64]);

  // ── Option A: remove background ─────────────────────────────────────────
  const handleRemoveBg = async () => {
    // If already removed previously, reuse cache — no API call
    if (noBgBase64) {
      setActiveImage(noBgBase64);
      setMode('editing');
      return;
    }

    setMode('removing');
    try {
      const { data, error } = await supabase.functions.invoke('remove-bg', {
        body: { imageBase64, method: bgRemovalMethod },
      });

      if (error) {
        throw new Error(error?.message || 'Erro ao remover fundo');
      }

      if (data?.fallback) {
        toast({ title: 'Aviso', description: 'Serviço de remoção de fundo indisponível. Usando imagem original.' });
        setActiveImage(imageBase64);
        setMode('editing');
        return;
      }

      if (data?.method === 'lovable-ai') {
        toast({ title: 'Fundo removido com IA', description: 'Remoção feita via IA alternativa (Lovable AI).' });
      }

      const pngDataUrl = `data:image/png;base64,${data.resultBase64}`;
      setNoBgBase64(pngDataUrl);
      setActiveImage(pngDataUrl);
      setMode('editing');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      toast({
        title: 'Erro ao remover fundo',
        description: message,
      });
      setActiveImage(imageBase64);
      setMode('editing');
    }
  };

  // ── Option B: use original ───────────────────────────────────────────────
  const handleKeepOriginal = () => {
    setActiveImage(imageBase64);
    setMode('editing');
  };

  // ── Canvas rendering ─────────────────────────────────────────────────────
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeImage) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Determine content bounds (for PNG with transparency use bounding box;
      // for opaque originals just use full image)
      let srcX = 0, srcY = 0, srcW = img.width, srcH = img.height;

      if (activeImage.startsWith('data:image/png')) {
        const offCanvas = document.createElement('canvas');
        offCanvas.width = img.width;
        offCanvas.height = img.height;
        const offCtx = offCanvas.getContext('2d')!;
        offCtx.drawImage(img, 0, 0);
        const pixelData = offCtx.getImageData(0, 0, img.width, img.height);
        const bb = getBoundingBox(pixelData);
        srcX = bb.minX; srcY = bb.minY;
        srcW = bb.maxX - bb.minX;
        srcH = bb.maxY - bb.minY;
      }

      if (srcW <= 0 || srcH <= 0) return;

      const padding = 40;
      const fitScale = Math.min(
        (CANVAS_W - padding * 2) / srcW,
        (CANVAS_H - padding * 2) / srcH,
      );
      const userScale = scale / 100;
      const finalScale = fitScale * userScale;

      const drawW = srcW * finalScale;
      const drawH = srcH * finalScale;

      const cx = CANVAS_W / 2;
      const cy = CANVAS_H / 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, srcX, srcY, srcW, srcH, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    };
    img.src = activeImage;
  }, [activeImage, rotation, scale]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // ── Confirm ──────────────────────────────────────────────────────────────
  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const jpeg = canvas.toDataURL('image/jpeg', 0.92);
    onConfirm(jpeg);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">Editar Imagem do Equipamento</DialogTitle>
        </DialogHeader>

        {/* ── Choose mode ── */}
        {mode === 'choose' && (
          <div className="flex flex-col items-center gap-6 py-6">
            <p className="text-sm text-muted-foreground text-center">
              Como deseja usar esta imagem?
            </p>
            <div className="flex gap-4 flex-wrap justify-center">
              <button
                type="button"
                onClick={handleRemoveBg}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border-2 border-border bg-secondary hover:border-primary hover:bg-primary/10 transition-all w-48 group"
              >
                <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center group-hover:bg-primary/30 transition-colors">
                  <Wand2 className="w-6 h-6 text-primary" />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-sm text-foreground">Remover fundo</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {noBgBase64 ? 'Usar versão sem fundo (já processada)' : 'Fundo removido automaticamente com IA'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={handleKeepOriginal}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border-2 border-border bg-secondary hover:border-primary hover:bg-primary/10 transition-all w-48 group"
              >
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center group-hover:bg-muted/70 transition-colors">
                  <ImageIcon className="w-6 h-6 text-muted-foreground" />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-sm text-foreground">Usar como está</p>
                  <p className="text-xs text-muted-foreground mt-1">Manter a imagem original sem alterações no fundo</p>
                </div>
              </button>
            </div>

            <DialogFooter className="w-full mt-2">
              <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            </DialogFooter>
          </div>
        )}

        {/* ── Removing background ── */}
        {mode === 'removing' && (
          <div className="flex flex-col items-center gap-4 py-12">
            <Loader2 className="w-12 h-12 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground font-medium">Removendo fundo automaticamente...</p>
          </div>
        )}

        {/* ── Editor ── */}
        {mode === 'editing' && (
          <div className="flex flex-col items-center gap-4">
            {/* Canvas — internal 1200×400, displayed responsively */}
            <div
              className="relative rounded-lg overflow-hidden border border-border shadow-inner w-full"
              style={{ aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }}
            >
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="w-full h-full"
                style={{ background: '#ffffff' }}
              />
            </div>

            {/* Controls */}
            <div className="w-full space-y-4 px-2">
              <div className="flex items-center gap-4">
                <RotateCcw className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground mb-1 block">
                    Rotação: {rotation}°
                  </Label>
                  <Slider
                    min={-180}
                    max={180}
                    step={1}
                    value={[rotation]}
                    onValueChange={([v]) => setRotation(v)}
                  />
                </div>
                <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => setRotation(0)}>
                  Reset
                </Button>
              </div>

              <div className="flex items-center gap-4">
                <ZoomIn className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground mb-1 block">
                    Escala: {scale}%
                  </Label>
                  <Slider
                    min={20}
                    max={200}
                    step={1}
                    value={[scale]}
                    onValueChange={([v]) => setScale(v)}
                  />
                </div>
                <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => setScale(100)}>
                  Reset
                </Button>
              </div>
            </div>

            <DialogFooter className="w-full gap-2 mt-2">
              <Button type="button" variant="ghost" size="sm" className="text-xs mr-auto" onClick={() => setMode('choose')}>
                ← Voltar
              </Button>
              <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
              <Button type="button" onClick={handleConfirm} className="bg-primary text-primary-foreground font-semibold">
                Usar esta imagem
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── helpers ────────────────────────────────────────────────────────────────

function getBoundingBox(imageData: ImageData) {
  const { data, width, height } = imageData;
  let minX = width, minY = height, maxX = 0, maxY = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (minX > maxX) return { minX: 0, minY: 0, maxX: width, maxY: height };
  return { minX, minY, maxX, maxY };
}
