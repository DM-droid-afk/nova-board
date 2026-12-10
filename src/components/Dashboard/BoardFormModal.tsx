import { useMemo, useState } from 'react';
import type { BoardSettings, GridType } from '../../types/board';
import { Modal } from '../Glass/Modal';
import { GlassButton } from '../Glass/GlassButton';
import { guideSpacingLabel, useT } from '../../lib/i18n';

export interface BoardFormValues {
  name: string;
  sizeMode: 'finite' | 'infinite';
  width: number;
  height: number;
  background: string;
  gridType: GridType;
  gridSize: number;
}

type Mode = 'create' | 'settings' | 'rename';

interface BoardFormModalProps {
  mode: Mode;
  initialName?: string;
  initialSettings?: BoardSettings;
  onClose: () => void;
  onSubmit: (values: BoardFormValues) => Promise<void> | void;
}

const fieldClass =
  'w-full rounded-xl border border-white/10 bg-white/[0.055] px-3 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:border-[#BF5AF2]/55 focus:bg-white/[0.09]';

const labelClass = 'mb-2 block text-[11px] font-medium uppercase tracking-[0.14em] text-white/40';

export function toBoardSettings(values: BoardFormValues): BoardSettings {
  return {
    size:
      values.sizeMode === 'finite'
        ? { mode: 'finite', dims: { width: values.width, height: values.height } }
        : { mode: 'infinite' },
    background_color: values.background,
    grid_enabled: values.gridType !== 'none',
    grid_type: values.gridType,
    grid_size: values.gridSize,
    grid_opacity: 0.5,
  };
}

export function BoardFormModal({
  mode,
  initialName = '',
  initialSettings,
  onClose,
  onSubmit,
}: BoardFormModalProps) {
  const [values, setValues] = useState<BoardFormValues>(() => ({
    name: initialName,
    sizeMode: initialSettings?.size.mode ?? 'finite',
    width: initialSettings?.size.mode === 'finite' ? initialSettings.size.dims.width : 1920,
    height: initialSettings?.size.mode === 'finite' ? initialSettings.size.dims.height : 1080,
    background: initialSettings?.background_color ?? '#ffffff',
    gridType: initialSettings?.grid_type ?? 'none',
    gridSize: initialSettings?.grid_size ?? 20,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { t, language } = useT();

  const title =
    mode === 'create' ? t('newBoard') : mode === 'rename' ? t('renameBoardTitle') : t('boardSettingsTitle');

  const subtitle =
    mode === 'create'
      ? t('createSubtitle')
      : mode === 'rename'
        ? t('renameSubtitle')
        : t('boardSettingsSubtitle');

  const canSubmit = useMemo(() => values.name.trim().length > 0, [values.name]);

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError('');
    try {
      await onSubmit({ ...values, name: values.name.trim(), width: Math.max(200, values.width), height: Math.max(200, values.height) });
      onClose();
    } catch (cause) {
      console.error('Board form submit failed:', cause);
      setError(t('saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <>
          <GlassButton onClick={onClose} className="px-4">
            {t('cancel')}
          </GlassButton>
          <GlassButton
            active
            onClick={() => void submit()}
            disabled={!canSubmit || busy}
            className="px-5 font-semibold"
          >
            {busy ? t('saving') : mode === 'rename' ? t('rename') : t('save')}
          </GlassButton>
        </>
      }
    >
      <div>
        <label className={labelClass} htmlFor="board-name">
          {t('nameLabel')}
        </label>
        <input
          id="board-name"
          autoFocus
          value={values.name}
          onChange={(event) => setValues((prev) => ({ ...prev, name: event.target.value }))}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void submit();
          }}
          placeholder={t('namePlaceholder')}
          className={fieldClass}
        />
      </div>

      {mode !== 'rename' ? (
        <>
          <div>
            <span className={labelClass}>{t('canvasSize')}</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'finite', title: t('finite'), hint: t('finiteHint') },
                  { id: 'infinite', title: t('infiniteMode'), hint: t('infiniteHint') },
                ] as const
              ).map((option) => {
                const selected = values.sizeMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setValues((prev) => ({ ...prev, sizeMode: option.id }))}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      selected
                        ? 'border-[#BF5AF2]/65 bg-[#BF5AF2]/15 text-white shadow-[0_0_18px_-6px_rgba(191,90,242,0.6)]'
                        : 'border-white/10 bg-white/[0.04] text-white/55 hover:bg-white/[0.07]'
                    }`}
                  >
                    <span className="block text-sm font-semibold">{option.title}</span>
                    <span className="block text-[11px] text-white/35">{option.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {values.sizeMode === 'finite' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="board-width">
                  {t('widthPx')}
                </label>
                <input
                  id="board-width"
                  type="number"
                  min={200}
                  max={12000}
                  value={values.width}
                  onChange={(event) =>
                    setValues((prev) => ({ ...prev, width: Number(event.target.value) || 0 }))
                  }
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="board-height">
                  {t('heightPx')}
                </label>
                <input
                  id="board-height"
                  type="number"
                  min={200}
                  max={12000}
                  value={values.height}
                  onChange={(event) =>
                    setValues((prev) => ({ ...prev, height: Number(event.target.value) || 0 }))
                  }
                  className={fieldClass}
                />
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-[1fr_auto] items-end gap-3">
            <div>
              <label className={labelClass} htmlFor="board-background">
                {t('backgroundColor')}
              </label>
              <input
                id="board-background"
                value={values.background}
                onChange={(event) =>
                  setValues((prev) => ({ ...prev, background: event.target.value }))
                }
                placeholder="#ffffff"
                className={fieldClass}
              />
            </div>
            <input
              type="color"
              aria-label={t('backgroundPicker')}
              value={/^#[0-9a-fA-F]{6}$/.test(values.background) ? values.background : '#ffffff'}
              onChange={(event) =>
                setValues((prev) => ({ ...prev, background: event.target.value }))
              }
              className="h-10 w-12 rounded-xl"
            />
          </div>

          <div>
            <span className={labelClass}>{t('guides')}</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'none', title: t('noGuides') },
                  { id: 'grid', title: t('gridGuide') },
                  { id: 'dots', title: t('dotsGuide') },
                ] as const
              ).map((option) => {
                const selected = values.gridType === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setValues((prev) => ({ ...prev, gridType: option.id }))}
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      selected
                        ? 'border-[#BF5AF2]/65 bg-[#BF5AF2]/15 text-white'
                        : 'border-white/10 bg-white/[0.04] text-white/55 hover:bg-white/[0.07]'
                    }`}
                  >
                    {option.title}
                  </button>
                );
              })}
            </div>
          </div>

          {values.gridType !== 'none' ? (
            <div>
              <label className={labelClass} htmlFor="board-grid-size">
                {guideSpacingLabel(values.gridSize, language)}
              </label>
              <input
                id="board-grid-size"
                type="range"
                min={8}
                max={80}
                step={2}
                value={values.gridSize}
                onChange={(event) =>
                  setValues((prev) => ({ ...prev, gridSize: Number(event.target.value) }))
                }
                className="w-full"
              />
            </div>
          ) : null}
        </>
      ) : null}

      {error ? (
        <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-200/90">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
