import { useState, useEffect, useRef, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Loader2, RotateCcw, ZoomIn } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface ImageEditorModalProps {
  open: boolean;
  imageBase64: string; // original uploaded image (data URL)
  onClose: () => void;
  onConfirm: (editedBase64: string) => void;
}

const CANVAS_SIZE = 600;

export function ImageEditorModal({ open, imageBase64, onClose, onConfirm }: ImageEditorModalProps) {
  const [loading, setLoading] = useState(false);
  const [noBgBase64, setNoBgBase64] = useState<string | null>(null); // PNG sem fundo (data URL)
  const [rotation, setRotation] = useState(0);
  const [scale, setScale] = useState(100);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();

  // Remove background when modal opens / image changes
  useEffect(() => {
    if (!open || !imageBase64) return;
    setNoBgBase64(null);
    setRotation(0);
    setScale(100);
    removeBg(imageBase64);
  }, [open, imageBase64]);

  const removeBg = async (base64: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('remove-bg', {
        body: { imageBase64: base64 },
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Erro ao remover fundo');
      }

      const pngDataUrl = `data:image/png;base64,${data.resultBase64}`;
      setNoBgBase64(pngDataUrl);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      toast({
        title: 'Erro ao remover fundo',
        description: message,
        variant: 'destructive',
      });
      onClose();
    } finally {
      setLoading(false);
    }
  };

  // Render canvas whenever noBgBase64, rotation or scale changes
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !noBgBase64) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      // White background
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Find bounding box of non-transparent pixels to auto-center
      const offCanvas = document.createElement('canvas');
      offCanvas.width = img.width;
      offCanvas.height = img.height;
      const offCtx = offCanvas.getContext('2d')!;
      offCtx.drawImage(img, 0, 0);
      const pixelData = offCtx.getImageData(0, 0, img.width, img.height);
      const { minX, minY, maxX, maxY } = getBoundingBox(pixelData);

      const contentW = maxX - minX;
      const contentH = maxY - minY;

      if (contentW <= 0 || contentH <= 0) return;

      // Scale factor to fit into canvas with padding, then apply user scale
      const padding = 40;
      const fitScale = Math.min(
        (CANVAS_SIZE - padding * 2) / contentW,
        (CANVAS_SIZE - padding * 2) / contentH,
      );
      const userScale = scale / 100;
      const finalScale = fitScale * userScale;

      // Drawn size
      const drawW = contentW * finalScale;
      const drawH = contentH * finalScale;

      // Center of canvas
      const cx = CANVAS_SIZE / 2;
      const cy = CANVAS_SIZE / 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((rotation * Math.PI) / 180);
      // Draw so that the content center lands at (0,0)
      ctx.drawImage(
        img,
        minX, minY, contentW, contentH,   // source: bounding box
        -drawW / 2, -drawH / 2, drawW, drawH, // dest: centered
      );
      ctx.restore();
    };
    img.src = noBgBase64;
  }, [noBgBase64, rotation, scale]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const jpeg = canvas.toDataURL('image/jpeg', 0.92);
    onConfirm(jpeg);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">Editar Imagem do Equipamento</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          {/* Canvas preview */}
          <div className="relative rounded-lg overflow-hidden border border-border shadow-inner"
               style={{ width: CANVAS_SIZE, height: CANVAS_SIZE, maxWidth: '100%' }}>
            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-secondary z-10 gap-3">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground font-medium">Removendo fundo automaticamente...</span>
              </div>
            )}
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              className="w-full h-full"
              style={{ background: '#ffffff' }}
            />
          </div>

          {/* Controls */}
          {!loading && noBgBase64 && (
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
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground"
                  onClick={() => setRotation(0)}
                >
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
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground"
                  onClick={() => setScale(100)}
                >
                  Reset
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 mt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={loading || !noBgBase64}
            className="bg-primary text-primary-foreground font-semibold"
          >
            Usar esta imagem
          </Button>
        </DialogFooter>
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

  // Fallback if no content found
  if (minX > maxX) return { minX: 0, minY: 0, maxX: width, maxY: height };
  return { minX, minY, maxX, maxY };
}
