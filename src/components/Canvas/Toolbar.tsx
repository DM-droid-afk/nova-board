import {
  ArrowLeft,
  Download,
  Layers,
  Loader2,
  Maximize2,
  Redo2,
  Save,
  Settings2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SaveStatus } from '../../types/board';
import { useT, type TextKey } from '../../lib/i18n';
import { GlassButton } from '../Glass/GlassButton';

const STATUS_META: Record<SaveStatus, { labelKey: TextKey; dot: string; pulse?: boolean }> = {
  saved: { labelKey: 'statusSaved', dot: 'bg-emerald-400' },
  saving: { labelKey: 'statusSaving', dot: 'bg-amber-300', pulse: true },
  dirty: { labelKey: 'statusDirty', dot: 'bg-orange-300' },
  recovered: { labelKey: 'statusRecovered', dot: 'bg-[#BF5AF2]' },
};

interface ToolbarProps {
  boardName: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onExport: () => void;
  onBack: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFit: () => void;
  status: SaveStatus;
  saving: boolean;
  layersOpen: boolean;
  onToggleLayers: () => void;
  onOpenSettings: () => void;
}

export function Toolbar({
  boardName,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  onExport,
  onBack,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFit,
  status,
  saving,
  layersOpen,
  onToggleLayers,
  onOpenSettings,
}: ToolbarProps) {
  const { t } = useT();
  const meta = STATUS_META[status];

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3">
      <div className="panel pointer-events-auto flex h-11 items-center gap-1.5 py-1 pl-1.5 pr-3">
        <GlassButton size="sm" onClick={onBack} title={t('backToDashboard')} aria-label={t('back')}>
          <ArrowLeft size={15} />
        </GlassButton>
        <span className="divider-v" />
        <div className="min-w-0 max-w-[240px]">
          <p className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-[var(--nova-text)]">
            {boardName}
          </p>
          <p className="flex items-center gap-1.5 text-[10px] text-[var(--nova-text-muted)]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${meta.dot} ${meta.pulse ? 'animate-pulse' : ''}`}
            />
            {t(meta.labelKey)}
          </p>
        </div>
      </div>

      <div className="panel pointer-events-auto flex h-11 items-center gap-1 p-1.5">
        <GlassButton
          size="sm"
          onClick={onUndo}
          disabled={!canUndo}
          title={`${t('undo')} (Ctrl+Z)`}
          aria-label={t('undo')}
        >
          <Undo2 size={15} />
        </GlassButton>
        <GlassButton
          size="sm"
          onClick={onRedo}
          disabled={!canRedo}
          title={`${t('redo')} (Ctrl+Y)`}
          aria-label={t('redo')}
        >
          <Redo2 size={15} />
        </GlassButton>
        <span className="divider-v" />
        <GlassButton size="sm" onClick={onZoomOut} title={t('zoomOut')} aria-label={t('zoomOut')}>
          <ZoomOut size={15} />
        </GlassButton>
        <button
          type="button"
          onClick={onResetZoom}
          title={t('resetZoom')}
          aria-label={t('resetZoom')}
          className="min-w-[48px] rounded-lg px-1.5 py-1 text-center text-[11px] font-medium tabular-nums text-[var(--nova-text-soft)] transition hover:bg-white/10 hover:text-[var(--nova-text)]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <GlassButton size="sm" onClick={onZoomIn} title={t('zoomIn')} aria-label={t('zoomIn')}>
          <ZoomIn size={15} />
        </GlassButton>
        <GlassButton
          size="sm"
          onClick={onFit}
          title={t('fitToScreen')}
          aria-label={t('fitToScreen')}
        >
          <Maximize2 size={14} />
        </GlassButton>
      </div>

      <div className="panel pointer-events-auto flex h-11 items-center gap-1 p-1.5">
        <GlassButton
          size="sm"
          onClick={onSave}
          title={`${t('save')} (Ctrl+S)`}
          aria-label={t('save')}
          active={status === 'dirty'}
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
        </GlassButton>
        <GlassButton
          size="sm"
          onClick={onExport}
          title={t('exportAction')}
          aria-label={t('exportAction')}
        >
          <Download size={15} />
        </GlassButton>
        <span className="divider-v" />
        <GlassButton
          size="sm"
          active={layersOpen}
          onClick={onToggleLayers}
          title={t('layers')}
          aria-label={t('layers')}
        >
          <Layers size={15} />
        </GlassButton>
        <GlassButton
          size="sm"
          onClick={onOpenSettings}
          title={t('settings')}
          aria-label={t('settings')}
        >
          <Settings2 size={15} />
        </GlassButton>
      </div>
    </div>
  );
}
