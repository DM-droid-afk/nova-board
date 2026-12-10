import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Layers2,
  Lock,
  Merge,
  Plus,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { Layer, LayerBlendMode } from '../../types/board';
import { BLEND_MODES } from '../../types/board';
import { useT, type TextKey } from '../../lib/i18n';
import { GlassButton } from '../Glass/GlassButton';

interface LayersPanelProps {
  layers: Layer[];
  activeLayer: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onMergeDown: (id: string) => void;
  onClear: (id: string) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
  onOpacity: (id: string, value: number) => void;
  onBlend: (id: string, value: LayerBlendMode) => void;
  onToggleVisible: (id: string) => void;
  onToggleLock: (id: string) => void;
  onToggleAlphaLock: (id: string) => void;
  onClose: () => void;
}

export function LayersPanel({
  layers,
  activeLayer,
  onSelect,
  onAdd,
  onRemove,
  onRename,
  onDuplicate,
  onMergeDown,
  onClear,
  onMoveUp,
  onMoveDown,
  onOpacity,
  onBlend,
  onToggleVisible,
  onToggleLock,
  onToggleAlphaLock,
  onClose,
}: LayersPanelProps) {
  const { t } = useT();
  const canRemove = layers.length > 1;
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const active = layers.find((layer) => layer.id === activeLayer) ?? layers[layers.length - 1];
  const activeIndex = layers.findIndex((layer) => layer.id === active?.id);
  const canMoveUp = activeIndex >= 0 && activeIndex < layers.length - 1;
  const canMoveDown = activeIndex > 0;

  const commitRename = () => {
    if (!renamingId) return;
    const name = draftName.trim();
    if (name) onRename(renamingId, name);
    setRenamingId(null);
  };

  return (
    <div className="lg-panel pointer-events-auto absolute right-3 top-[76px] z-30 flex max-h-[calc(100vh-170px)] w-[300px] flex-col p-2.5 lg-hide-immersive">
      <div className="mb-2 flex items-center justify-between px-0.5">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--nova-text-muted)]">
          <Layers2 size={11} /> {t('layers')}
          <span className="chip ml-1 h-[18px] px-1.5">{layers.length}</span>
        </p>
        <div className="flex items-center gap-1">
          <GlassButton size="sm" onClick={onAdd} title={t('addLayer')} aria-label={t('addLayer')}>
            <Plus size={13} />
          </GlassButton>
          <GlassButton size="sm" onClick={onClose} title={t('close')} aria-label={t('closeLayers')}>
            <X size={13} />
          </GlassButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        {[...layers].reverse().map((layer) => {
          const isActive = activeLayer === layer.id;
          const isRenaming = renamingId === layer.id;
          return (
            <div
              key={layer.id}
              className={`flex items-center gap-1 rounded-xl border px-1.5 py-1.5 transition ${
                isActive
                  ? 'border-[#BF5AF2]/40 bg-[#BF5AF2]/12'
                  : 'border-transparent hover:bg-white/[0.06]'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleVisible(layer.id)}
                className="text-[var(--nova-text-muted)] transition hover:text-[var(--nova-text)]"
                title={layer.visible ? t('hideLayer') : t('showLayer')}
                aria-label={layer.visible ? t('hideLayer') : t('showLayer')}
              >
                {layer.visible ? <Eye size={13} /> : <EyeOff size={13} />}
              </button>
              {isRenaming ? (
                <input
                  autoFocus
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitRename();
                    if (event.key === 'Escape') setRenamingId(null);
                  }}
                  className="field h-6 min-w-0 flex-1 px-1.5 text-[11px]"
                  aria-label={t('layerName')}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelect(layer.id)}
                  onDoubleClick={() => {
                    setRenamingId(layer.id);
                    setDraftName(layer.name);
                  }}
                  className="min-w-0 flex-1 truncate text-left text-[11.5px] text-[var(--nova-text-soft)]"
                  title={`${layer.name} · ${t('renameLayer')}`}
                >
                  {layer.name}
                </button>
              )}
              <span className="w-7 shrink-0 text-right text-[9px] tabular-nums text-[var(--nova-text-faint)]">
                {Math.round((layer.opacity ?? 1) * 100)}%
              </span>
              <button
                type="button"
                onClick={() => onToggleLock(layer.id)}
                className="text-[var(--nova-text-muted)] transition hover:text-[var(--nova-text)]"
                title={layer.locked ? t('unlockLayer') : t('lockLayer')}
                aria-label={layer.locked ? t('unlockLayer') : t('lockLayer')}
              >
                {layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
              </button>
              <button
                type="button"
                onClick={() => onToggleAlphaLock(layer.id)}
                className="text-[var(--nova-text-muted)] transition hover:text-[var(--nova-text)]"
                title={layer.alphaLock ? t('alphaLockHint') : t('alphaLock')}
                aria-label={layer.alphaLock ? t('alphaLockHint') : t('alphaLock')}
              >
                {layer.alphaLock ? <Lock size={12} className="text-[#BF5AF2]" /> : <Lock size={12} className="text-white/20" />}
              </button>
              <button
                type="button"
                onClick={() => onRemove(layer.id)}
                disabled={!canRemove}
                className="text-[var(--nova-text-muted)] transition hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-30"
                title={canRemove ? t('deleteLayer') : t('lastLayerHint')}
                aria-label={t('deleteLayer')}
              >
                <Trash2 size={12} />
              </button>
            </div>
          );
        })}
      </div>

      {active ? (
        <div className="mt-2 shrink-0 rounded-xl border border-white/[0.07] bg-white/[0.03] p-2">
          <p className="mb-1.5 flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--nova-text-faint)]">
            {t('layerStyle')}
            <span className="truncate normal-case tracking-normal text-[var(--nova-text-muted)]">
              {active.name}
            </span>
          </p>

          <div className="mb-1.5 flex items-center gap-2">
            <span className="w-12 shrink-0 text-[10px] text-[var(--nova-text-muted)]">
              {t('layerOpacity')}
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((active.opacity ?? 1) * 100)}
              onChange={(event) => onOpacity(active.id, Number(event.target.value) / 100)}
              className="min-w-0 flex-1"
              aria-label={t('layerOpacity')}
            />
            <span className="w-8 text-right text-[10px] tabular-nums text-[var(--nova-text-muted)]">
              {Math.round((active.opacity ?? 1) * 100)}%
            </span>
          </div>

          <div className="mb-2 flex items-center gap-2">
            <span className="w-12 shrink-0 text-[10px] text-[var(--nova-text-muted)]">
              {t('layerBlend')}
            </span>
            <select
              value={active.blend_mode ?? 'source-over'}
              onChange={(event) => onBlend(active.id, event.target.value as LayerBlendMode)}
              className="field h-7 min-w-0 flex-1 text-[11px]"
              aria-label={t('layerBlend')}
            >
              {BLEND_MODES.map((mode) => (
                <option key={mode.id} value={mode.id} style={{ color: '#111' }}>
                  {t(mode.labelKey as TextKey)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-0.5">
            <div className="flex items-center gap-0.5">
              <GlassButton size="sm" onClick={() => onMoveUp(active.id)} disabled={!canMoveUp} title={t('moveLayerUp')} aria-label={t('moveLayerUp')}>
                <ArrowUp size={12} />
              </GlassButton>
              <GlassButton size="sm" onClick={() => onMoveDown(active.id)} disabled={!canMoveDown} title={t('moveLayerDown')} aria-label={t('moveLayerDown')}>
                <ArrowDown size={12} />
              </GlassButton>
              <GlassButton size="sm" onClick={() => onDuplicate(active.id)} title={t('duplicateLayer')} aria-label={t('duplicateLayer')}>
                <Copy size={12} />
              </GlassButton>
            </div>
            <div className="flex items-center gap-0.5">
              <GlassButton size="sm" onClick={() => onMergeDown(active.id)} disabled={!canMoveDown} title={t('mergeDown')} aria-label={t('mergeDown')}>
                <Merge size={12} />
              </GlassButton>
              <GlassButton size="sm" onClick={() => onClear(active.id)} title={t('clearLayer')} aria-label={t('clearLayer')}>
                <X size={12} />
              </GlassButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}