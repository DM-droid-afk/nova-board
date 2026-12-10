import {
  ArrowUpRight,
  Circle,
  Eraser,
  Lasso,
  Minus,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  Pencil,
  Pipette,
  Sliders,
  Square,
  StickyNote,
  Type,
  Zap,
} from 'lucide-react';
import type { Tool } from '../../types/board';
import { useT, type TextKey } from '../../lib/i18n';

interface ToolRailProps {
  tool: Tool;
  onTool: (tool: Tool) => void;
  eraserType: 'soft' | 'hard' | 'vector';
  onEraserType: (type: 'soft' | 'hard' | 'vector') => void;
  brushOpen: boolean;
  onToggleBrush: () => void;
  laserActive: boolean;
  onToggleLaser: () => void;
  stickyActive: boolean;
  onToggleSticky: () => void;
  handedness: 'left' | 'right';
  onSetHandedness: (h: 'left' | 'right') => void;
  immersive: boolean;
  setImmersive: (v: boolean) => void;
}

const TOOLS: Array<{ id: Tool; icon: typeof Pencil; labelKey: TextKey; key: string }> = [
  { id: 'select', icon: MousePointer2, labelKey: 'selectTool', key: 'V' },
  { id: 'lasso', icon: Lasso, labelKey: 'lassoTool', key: 'Q' },
  { id: 'eyedropper', icon: Pipette, labelKey: 'eyedropperTool', key: 'I' },
  { id: 'pen', icon: Pencil, labelKey: 'penTool', key: 'P' },
  { id: 'brush', icon: Paintbrush, labelKey: 'brushTool', key: 'B' },
  { id: 'eraser', icon: Eraser, labelKey: 'eraserTool', key: 'E' },
  { id: 'fill', icon: PaintBucket, labelKey: 'fillTool', key: 'G' },
  { id: 'line', icon: Minus, labelKey: 'lineTool', key: 'L' },
  { id: 'arrow', icon: ArrowUpRight, labelKey: 'arrowTool', key: 'A' },
  { id: 'rect', icon: Square, labelKey: 'rectTool', key: 'R' },
  { id: 'ellipse', icon: Circle, labelKey: 'ellipseTool', key: 'O' },
  { id: 'text', icon: Type, labelKey: 'textTool', key: 'T' },
  { id: 'sticky', icon: StickyNote, labelKey: 'stickyNote', key: 'N' },
  { id: 'laser', icon: Zap, labelKey: 'laserPointer', key: 'K' },
];

const ERASER_TYPES: Array<{ id: 'soft' | 'hard' | 'vector'; icon: typeof Eraser; labelKey: TextKey }> = [
  { id: 'soft', icon: Eraser, labelKey: 'eraserSoft' },
  { id: 'hard', icon: Eraser, labelKey: 'eraserHard' },
  { id: 'vector', icon: Zap, labelKey: 'eraserVector' },
];

export function ToolRail({
  tool,
  onTool,
  eraserType,
  onEraserType,
  brushOpen,
  onToggleBrush,
  laserActive,
  onToggleLaser,
  stickyActive,
  onToggleSticky,
  handedness,
  onSetHandedness,
  immersive,
  setImmersive,
}: ToolRailProps) {
  const { t } = useT();

  const side = handedness === 'left' ? 'right' : 'left';

  return (
    <div
      className={`panel tool-rail pointer-events-auto absolute ${side}-3 top-1/2 z-30 max-h-[calc(100vh-140px)] -translate-y-1/2 overflow-hidden`}
      data-side={side}
    >
      {/* Barra superior rápida: pinceles, borrador, láser, notas, inmersivo */}
      <div className="flex flex-col items-center gap-1.5 pt-2 pb-1.5 px-1.5">
        <button
          type="button"
          onClick={onToggleBrush}
          data-active={brushOpen}
          title={t('brushCreator')}
          aria-label={t('brushCreator')}
          className="tool-btn-lg"
        >
          <Sliders size={17} strokeWidth={2} />
        </button>

        {tool === 'eraser' && (
          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--nova-text-muted)]">
              {t('eraserVectorHint')}
            </span>
            {ERASER_TYPES.map((et) => (
              <button
                key={et.id}
                type="button"
                onClick={() => onEraserType(et.id)}
                data-active={eraserType === et.id}
                title={t(et.labelKey)}
                aria-label={t(et.labelKey)}
                className="tool-btn-sm"
              >
                <et.icon size={13} strokeWidth={2} />
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleLaser}
          data-active={laserActive}
          title={t('laserPointer')}
          aria-label={t('laserPointer')}
          className="tool-btn-lg"
        >
          <Zap size={15} strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={onToggleSticky}
          data-active={stickyActive}
          title={t('newStickyNote')}
          aria-label={t('newStickyNote')}
          className="tool-btn-lg"
        >
          <StickyNote size={16} strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={() => setImmersive(!immersive)}
          title={t('minimap')}
          aria-label={t('minimap')}
          className="tool-btn-lg"
        >
          <MousePointer2 size={16} strokeWidth={2} />
        </button>
      </div>

      <span className="my-1.5 h-px w-5 bg-[var(--nova-hairline)]" />

      {/* Herramientas principales */}
      <div className="flex flex-col items-center gap-[3px] pb-2">
        {TOOLS.map(({ id, icon: Icon, labelKey, key }) => {
          const active = tool === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTool(id)}
              data-active={active}
              title={`${labelKey} (${key})`}
              aria-label={labelKey}
              aria-pressed={active}
              className="tool-btn-lg"
            >
              <Icon size={17} strokeWidth={2} />
            </button>
          );
        })}
      </div>

      <span className="my-1.5 h-px w-5 bg-[var(--nova-hairline)]" />

      {/* Zurdo/diestro toggle */}
      <button
        type="button"
        onClick={() => onSetHandedness(handedness === 'left' ? 'right' : 'left')}
        title={handedness === 'left' ? t('handednessRight') : t('handednessLeft')}
        aria-label={handedness === 'left' ? t('handednessRight') : t('handednessLeft')}
        className="tool-btn-lg"
      >
        <MousePointer2 size={14} strokeWidth={2} />
      </button>
    </div>
  );
}