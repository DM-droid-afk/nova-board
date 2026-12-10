import { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import type { BrushPreset, CustomBrush } from '../../types/board';
import { useBrushStore } from '../../store/brushStore';
import { useT, type TextKey } from '../../lib/i18n';
import { GlassButton } from '../Glass/GlassButton';
import { GlassIconButton } from '../Glass/GlassButton';

interface BrushCreatorProps {
  open: boolean;
  onClose: () => void;
}

const TEXTURE_LABELS: Record<string, TextKey> = {
  smooth: 'textureSmooth',
  marker: 'textureMarker',
  pencil: 'texturePencil',
  watercolor: 'textureWatercolor',
  soft: 'textureSoft',
};

const TIP_LABELS: Record<string, TextKey> = {
  round: 'brushTipRound',
  flat: 'brushTipFlat',
  angled: 'brushTipAngled',
};

const TEXTURES: Array<string> = ['smooth', 'marker', 'pencil', 'watercolor', 'soft'];
const TIPS: Array<string> = ['round', 'flat', 'angled'];

export function BrushCreator({ open, onClose }: BrushCreatorProps) {
  const { t } = useT();
  const { customs, presets, active, addCustom, removeCustom, updateCustom, setCreatorOpen } =
    useBrushStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<BrushPreset>>({});

  const brush = editingId ? customs.find((b) => b.id === editingId) : active;
  const isNew = editingId === 'new';

  const handleSave = () => {
    if (!brush) return;
    const next: BrushPreset = { ...brush, ...draft } as BrushPreset;
    if (isNew) {
      addCustom(next as CustomBrush);
    } else {
      updateCustom(editingId as string, { ...draft } as Partial<BrushPreset>);
    }
    setEditingId(null);
    setDraft({});
    setCreatorOpen(false);
    onClose();
  };

  const toggleField = (key: string, value: string | number | boolean) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t('brushCreator')}
    >
      <div
        className="lg-panel animate-fade-in-up flex h-[min(700px,88vh)] w-full max-w-3xl overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.10] bg-white/[0.02] px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-white">
              {isNew ? t('newCustomBrush') : t('brushCreator')}
            </h2>
            <p className="mt-1 text-xs text-white/45">{t('brushSaved')}</p>
          </div>
          <GlassIconButton size="sm" onClick={onClose}>
            <X size={15} />
          </GlassIconButton>
        </div>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="flex w-1/3 flex-col border-r border-white/[0.06]">
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">
                {t('customBrushes')}
              </p>
              {!isNew && (
                <GlassIconButton size="sm" onClick={() => setEditingId('new')} title={t('newCustomBrush')}>
                  <Plus size={14} />
                </GlassIconButton>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2 space-y-1">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setEditingId(p.id)}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition hover:bg-white/[0.06] ${
                    editingId === p.id ? 'border-[#BF5AF2]/40 bg-[#BF5AF2]/12' : 'border-transparent'
                  }`}
                >
                  <span className="shrink-0 text-[var(--nova-text-muted)]">{p.name[0]}</span>
                  <span className="min-w-0 truncate text-[12px] text-[var(--nova-text-soft)]">
                    {p.name}
                  </span>
                </button>
              ))}
              {customs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setEditingId(c.id)}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition hover:bg-white/[0.06] ${
                    editingId === c.id ? 'border-[#BF5AF2]/40 bg-[#BF5AF2]/12' : 'border-transparent'
                  }`}
                >
                  <span className="shrink-0 text-[#E879F9]">{c.name[0]}</span>
                  <span className="min-w-0 truncate text-[12px] text-white">{c.name}</span>
                  <GlassIconButton
                    size="sm"
                    className="ml-auto opacity-0 group-hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeCustom(c.id);
                      setEditingId(null);
                    }}
                  >
                    <Trash2 size={12} />
                  </GlassIconButton>
                </button>
              ))}
            </div>
          </aside>

          <section className="min-h-0 flex-1 overflow-y-auto p-6">
            <div className="space-y-6">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">
                  {t('brushSettings')}
                </label>
                <input
                  type="text"
                  value={draft.name ?? brush?.name ?? ''}
                  onChange={(e) => toggleField('name', e.target.value)}
                  className="lg-field"
                  placeholder={t('brushSettings')}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">
                  {t('textureSoft')}
                </label>
                <div className="flex items-center gap-2">
                  {TEXTURES.map((tex) => {
                    const activeTex =
                      draft.texture === tex || (!draft.texture && brush?.texture === tex);
                    return (
                      <button
                        key={tex}
                        type="button"
                        onClick={() => toggleField('texture', tex)}
                        data-active={activeTex}
                        className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          activeTex
                            ? 'border-[#BF5AF2]/60 bg-[#BF5AF2]/15 text-white'
                            : 'border-white/15 bg-white/[0.03] text-white/80'
                        }`}
                      >
                        {t(TEXTURE_LABELS[tex] as TextKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">
                  {t('brushTipShape')}
                </label>
                <div className="flex items-center gap-2">
                  {TIPS.map((tip) => {
                    const activeTip =
                      draft.tipShape === tip || (!draft.tipShape && brush?.tipShape === tip);
                    return (
                      <button
                        key={tip}
                        type="button"
                        onClick={() => toggleField('tipShape', tip)}
                        data-active={activeTip}
                        className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          activeTip
                            ? 'border-[#BF5AF2]/60 bg-[#BF5AF2]/15 text-white'
                            : 'border-white/15 bg-white/[0.03] text-white/80'
                        }`}
                      >
                        {t(TIP_LABELS[tip] as TextKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ['size', t('brushSize'), 1, 64, draft.size ?? brush?.size ?? 4],
                  [
                    'opacity',
                    t('brushOpacity'),
                    5,
                    100,
                    Math.round((draft.opacity ?? brush?.opacity ?? 1) * 100),
                  ],
                  ['flow', t('brushFlow'), 5, 100, Math.round((draft.flow ?? brush?.flow ?? 1) * 100)],
                  [
                    'stabilization',
                    t('brushStabilization'),
                    0,
                    100,
                    draft.stabilization ?? brush?.stabilization ?? 35,
                  ],
                  [
                    'smoothing',
                    t('brushSmoothing'),
                    0,
                    100,
                    Math.round((draft.smoothing ?? brush?.smoothing ?? 0.5) * 100),
                  ],
                  ['tipAngle', t('brushTipAngle'), 0, 180, draft.tipAngle ?? brush?.tipAngle ?? 0],
                  [
                    'textureGrain',
                    t('brushGrain'),
                    0,
                    100,
                    Math.round((draft.textureGrain ?? brush?.textureGrain ?? 0) * 100),
                  ],
                ].map(([key, label, min, max, value]) => (
                  <div key={key} className="flex flex-col gap-2">
                    <label className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--nova-text-soft)]">{label}</span>
                      <span className="text-[11px] tabular-nums text-white">{value}</span>
                    </label>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={value}
                      onChange={(e) => toggleField(String(key), Number(e.target.value))}
                      className="w-full h-2 bg-white/[0.10] rounded-lg appearance-none cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['pressureSize', t('brushPressureSize')],
                  ['pressureOpacity', t('brushPressureOpacity')],
                  ['velocitySize', t('brushVelocitySize')],
                  ['velocityOpacity', t('brushVelocityOpacity')],
                ].map(([key, label]) => {
                  const activeToggle = Boolean(draft[key as keyof Partial<BrushPreset>]);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        toggleField(
                          String(key),
                          !(draft[String(key) as keyof Partial<BrushPreset>] as boolean),
                        )
                      }
                      data-active={activeToggle}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${
                        activeToggle
                          ? 'border-[#BF5AF2]/60 bg-[#BF5AF2]/15'
                          : 'border-white/15 bg-white/[0.03]'
                      }`}
                    >
                      <span className="text-[12px]">{t(label as TextKey)}</span>
                      <span
                        className="w-9 h-5 rounded-full border border-white/20 relative"
                        style={{
                          background: activeToggle ? 'var(--accent-color, #ff8a00)' : 'transparent',
                        }}
                      >
                        {activeToggle && (
                          <span className="absolute left-[14px] top-0.5 w-4 h-4 bg-white rounded-full" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">
                  {t('colorLabel')}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={draft.color ?? brush?.color ?? '#0f172a'}
                    onChange={(e) => toggleField('color', e.target.value)}
                    className="h-10 w-12 rounded-xl cursor-pointer"
                  />
                  <span className="text-[12px] text-[var(--nova-text-soft)]">
                    {draft.color ?? brush?.color}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="border-t border-white/[0.08] bg-white/[0.02] px-5 py-3 flex items-center justify-end gap-2">
          <GlassButton size="sm" onClick={() => { setEditingId(null); setDraft({}); onClose(); }}>
            {t('cancel')}
          </GlassButton>
          <GlassButton
            size="sm"
            primary
            onClick={handleSave}
            disabled={!brush?.name?.trim()}
          >
            {t('saveBrush')}
            <Check size={14} className="ml-2" />
          </GlassButton>
        </div>
      </div>
    </div>
  );
}