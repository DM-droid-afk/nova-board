import { useEffect, useRef, useState } from 'react';
import type { fabric } from 'fabric';
import { Minus } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { useT } from '../../lib/i18n';
import { GlassButton } from '../Glass/GlassButton';

interface MinimapProps {
  canvas: fabric.Canvas | null;
  open: boolean;
  onClose: () => void;
}

export function Minimap({ canvas, open, onClose }: MinimapProps) {
  const { t } = useT();
  const { zoom, panX, panY } = useCanvasStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [thumbZoom] = useState(0.15);

  useEffect(() => {
    if (!open || !canvas) return;
    const container = containerRef.current;
    const thumb = canvasRef.current;
    if (!container || !thumb) return;

    thumb.width = container.clientWidth;
    thumb.height = container.clientHeight;
    const ctx = thumb.getContext('2d');
    if (!ctx) return;

    const vpt = canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0];
    const currentZoom = canvas.getZoom();
    const w = canvas.getWidth();
    const h = canvas.getHeight();

    // Dibujar el lienzo completo escalado al thumbnail.
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, thumb.width, thumb.height);

    const scale = Math.min(thumb.width / w, thumb.height / h) * thumbZoom;
    ctx.scale(scale, scale);
    ctx.translate(-vpt[4] / currentZoom, -vpt[5] / currentZoom);

    canvas.getObjects().forEach((obj) => {
      if (!obj.visible) return;
      obj.render(ctx);
    });

    // Marco del viewport visible.
    ctx.restore();
    const vw = (thumb.width / scale) * currentZoom;
    const vh = (thumb.height / scale) * currentZoom;
    const vx = -vpt[4] / currentZoom;
    const vy = -vpt[5] / currentZoom;

    ctx.strokeStyle = '#BF5AF2';
    ctx.lineWidth = 2 / currentZoom;
    ctx.strokeRect(vx * scale, vy * scale, vw * scale, vh * scale);
  }, [open, canvas, zoom, panX, panY, thumbZoom]);

  const onThumbDown = (event: React.MouseEvent) => {
    if (!canvas || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const thumb = canvasRef.current;
    if (!thumb) return;
    const scale = Math.min(thumb.width / canvas.getWidth(), thumb.height / canvas.getHeight()) * thumbZoom;
    const vpt = canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0];
    const currentZoom = canvas.getZoom();
    const targetX = (x / scale + vpt[4] / currentZoom);
    const targetY = (y / scale + vpt[5] / currentZoom);
    canvas.setViewportTransform([currentZoom, 0, 0, currentZoom, -targetX * currentZoom + thumb.width / 2, -targetY * currentZoom + thumb.height / 2]);
    canvas.requestRenderAll();
  };

  if (!open) return null;

  return (
    <div
      className="lg-panel pointer-events-auto absolute right-3 bottom-3 z-30 w-64 h-48 lg-hide-immersive"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3 px-3 py-2 border-b border-white/[0.08] bg-white/[0.02]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--nova-text-muted)]">
          {t('minimap')}
        </p>
        <GlassButton size="sm" onClick={onClose}>
          <Minus size={13} />
        </GlassButton>
      </div>
      <div
        ref={containerRef}
        className="relative flex-1 bg-black/20 rounded-xl overflow-hidden border border-white/[0.08] cursor-pointer"
        onMouseDown={onThumbDown}
      >
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
        <div className="absolute inset-0 border-2 border-[#BF5AF2]/60 pointer-events-none" />
      </div>
      <p className="px-3 pt-2 text-[10px] text-[var(--nova-text-faint)]">
        {t('minimapHint')}
      </p>
    </div>
  );
}