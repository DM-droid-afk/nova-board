import { useState, useEffect, useRef, useCallback } from 'react';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import {
  Check,
  CheckCircle2,
  Download,
  Globe,
  Info,
  Loader2,
  Monitor,
  Moon,
  Package,
  Palette,
  PanelTop,
  PenTool,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sparkles,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import type { BoardSettings, GridType } from '../../types/board';
import { useT, type TextKey } from '../../lib/i18n';
import { useSettingsStore, applyThemeToDocument, type ThemeMode } from '../../store/settingsStore';
import { GlassButton } from '../Glass/GlassButton';
import { GlassIconButton } from '../Glass/GlassButton';

type TabId =
  | 'general'
  | 'appearance'
  | 'input'
  | 'canvas'
  | 'files'
  | 'updates'
  | 'about';

const TABS: Array<{ id: TabId; icon: typeof Settings2; labelKey: TextKey }> = [
  { id: 'general', icon: Globe, labelKey: 'tabGeneral' },
  { id: 'appearance', icon: Palette, labelKey: 'tabAppearance' },
  { id: 'input', icon: PenTool, labelKey: 'tabInput' },
  { id: 'canvas', icon: PanelTop, labelKey: 'tabCanvas' },
  { id: 'files', icon: Package, labelKey: 'tabFiles' },
  { id: 'updates', icon: Download, labelKey: 'tabUpdates' },
  { id: 'about', icon: Info, labelKey: 'tabAbout' },
];

function SectionLabel({ icon: Icon, children }: { icon: typeof Moon; children: string }) {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--nova-text-muted)]">
      <Icon size={11} /> {children}
    </p>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-on={checked}
      onClick={() => onChange(!checked)}
      className="switch"
    />
  );
}

export function AdvancedSettingsModal({
  isOpen,
  onClose,
  boardSettings,
  onBoardSettingsChange,
}: AdvancedSettingsModalProps) {
  const { language, setLanguage, t } = useT();
  const theme = useSettingsStore((state) => state.theme);
  const neonColors = useSettingsStore((state) => state.neonColors);
  const buttonBorder = useSettingsStore((state) => state.buttonBorder);
  const buttonOpacity = useSettingsStore((state) => state.buttonOpacity);
  const autosaveSeconds = useSettingsStore((state) => state.autosaveSeconds);
  const showHints = useSettingsStore((state) => state.showHints);
  const showPageBounds = useSettingsStore((state) => state.showPageBounds);
  const autoCheckUpdates = useSettingsStore((state) => state.autoCheckUpdates);
  const reduceMotion = useSettingsStore((state) => state.reduceMotion);
  const glassBlur = useSettingsStore((state) => state.glassBlur);
  const glassSaturation = useSettingsStore((state) => state.glassSaturation);
  const glassTransparency = useSettingsStore((state) => state.glassTransparency);
  const accentColor = useSettingsStore((state) => state.accentColor);
  const handedness = useSettingsStore((state) => state.handedness);
  const pressureCurve = useSettingsStore((state) => state.pressureCurve);
  const palmRejection = useSettingsStore((state) => state.palmRejection);
  const hardwareAcceleration = useSettingsStore((state) => state.hardwareAcceleration);
  const exportTransparentBg = useSettingsStore((state) => state.exportTransparentBg);

  const setTheme = useSettingsStore((state) => state.setTheme);
  const setNeonColor = useSettingsStore((state) => state.setNeonColor);
  const setButtonBorder = useSettingsStore((state) => state.setButtonBorder);
  const setButtonOpacity = useSettingsStore((state) => state.setButtonOpacity);
  const setAutosaveSeconds = useSettingsStore((state) => state.setAutosaveSeconds);
  const setMaxHistory = useSettingsStore((state) => state.setMaxHistory);
  const setShowHints = useSettingsStore((state) => state.setShowHints);
  const setShowPageBounds = useSettingsStore((state) => state.setShowPageBounds);
  const setAutoCheckUpdates = useSettingsStore((state) => state.setAutoCheckUpdates);
  const setReduceMotion = useSettingsStore((state) => state.setReduceMotion);
  const setRenderQuality = useSettingsStore((state) => state.setRenderQuality);
  const setGlassBlur = useSettingsStore((state) => state.setGlassBlur);
  const setGlassSaturation = useSettingsStore((state) => state.setGlassSaturation);
  const setGlassTransparency = useSettingsStore((state) => state.setGlassTransparency);
  const setAccentColor = useSettingsStore((state) => state.setAccentColor);
  const setHandedness = useSettingsStore((state) => state.setHandedness);
  const setPressureCurve = useSettingsStore((state) => state.setPressureCurve);
  const setPalmRejection = useSettingsStore((state) => state.setPalmRejection);
  const setHardwareAcceleration = useSettingsStore((state) => state.setHardwareAcceleration);
  const setExportTransparentBg = useSettingsStore((state) => state.setExportTransparentBg);

  const [tab, setTab] = useState<TabId>('general');

  // Re-aplica tema y cristal en vivo al cambiar cualquier ajuste.
  useEffect(() => {
    applyThemeToDocument(
      theme,
      neonColors,
      buttonBorder,
      buttonOpacity,
      glassBlur,
      glassSaturation,
      glassTransparency,
      accentColor,
      reduceMotion,
    );
  }, [
    theme,
    neonColors,
    buttonBorder,
    buttonOpacity,
    glassBlur,
    glassSaturation,
    glassTransparency,
    accentColor,
    reduceMotion,
  ]);

  // ---------------------------------------------------------------
  // Estado de actualizaciones
  // ---------------------------------------------------------------
  type UpdateStatus =
    | 'idle'
    | 'checking'
    | 'up-to-date'
    | 'available'
    | 'downloading'
    | 'installed'
    | 'error';

  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>('idle');
  const [updateInfo, setUpdateInfo] = useState<Update | null>(null);
  const [updateError, setUpdateError] = useState('');
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const checkingRef = useRef(false);

  const busy = updateStatus === 'checking' || updateStatus === 'downloading';

  const runCheck = useCallback(
    async (options: { manual: boolean }) => {
      if (checkingRef.current) return;
      if (!options.manual && updateInfo) return;
      checkingRef.current = true;
      setUpdateStatus('checking');
      if (options.manual) setUpdateError('');
      try {
        const found = await check();
        setLastChecked(new Date());
        setUpdateInfo(found ?? null);
        if (found) {
          setUpdateStatus('available');
        } else {
          setUpdateStatus('up-to-date');
        }
      } catch (cause) {
        setLastChecked(new Date());
        console.error('Update check failed:', cause);
        if (options.manual) {
          setUpdateStatus('error');
          setUpdateError(cause instanceof Error ? cause.message : String(cause));
        } else {
          setUpdateStatus('idle');
        }
      } finally {
        checkingRef.current = false;
      }
    },
    [updateInfo],
  );

  // Comprobación automática al abrir el modal (una vez, sin sondeo).
  useEffect(() => {
    if (autoCheckUpdates) void runCheck({ manual: false });
  }, [autoCheckUpdates, runCheck]);

  const handleInstallUpdate = async () => {
    if (!updateInfo) return;
    setUpdateStatus('downloading');
    setUpdateError('');
    try {
      await updateInfo.downloadAndInstall();
      setUpdateStatus('installed');
      window.setTimeout(() => {
        void relaunch().catch(() => undefined);
      }, 1500);
    } catch (cause) {
      console.error('Update install failed:', cause);
      setUpdateStatus('error');
      setUpdateError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const releaseNotes = updateInfo?.body?.trim() ?? '';
  const releaseDate = updateInfo?.date
    ? new Date(updateInfo.date).toLocaleDateString(language, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  if (!isOpen) return null;

  const toggleTheme = (mode: ThemeMode) => {
    setTheme(mode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t('advancedSettings')}
    >
      <div
        className="lg-panel animate-fade-in-up flex h-[min(760px,92vh)] w-full max-w-5xl overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.10] bg-white/[0.02] px-5 py-4 shrink-0">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-white">
              {t('advancedSettings')}
            </h2>
            <p className="mt-1 text-xs text-white/45">{t('general')}</p>
          </div>
          <GlassIconButton size="sm" onClick={onClose}>
            <X size={15} />
          </GlassIconButton>
        </div>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="flex w-64 shrink-0 flex-col border-r border-white/[0.06] lg-hide-immersive">
            <div className="px-4 py-3">
              <div className="flex items-center gap-2 px-1.5 mb-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#BF5AF2]/35 bg-gradient-to-br from-[#8B5CF6]/35 to-[#FF8A00]/20 shadow-[0_0_18px_-4px_rgba(191,90,242,0.55)]">
                  <Settings2 size={15} className="text-[#E879F9]" />
                </div>
                <span className="gradient-text text-[12px] font-bold uppercase tracking-[0.16em]">
                  Nova Board
                </span>
              </div>
            </div>
            <nav className="flex flex-col gap-0.5 px-2">
              {TABS.map(({ id, icon: Icon, labelKey }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    data-active={active}
                    className={`flex items-center gap-2.5 w-full rounded-xl border px-3 py-2 text-left text-[12px] transition ${
                      active
                        ? 'border-[#BF5AF2]/60 bg-[#BF5AF2]/15 text-white'
                        : 'border-transparent bg-white/[0.03] text-[var(--nova-text-muted)]'
                    }`}
                  >
                    <Icon size={14} />
                    {t(labelKey)}
                  </button>
                );
              })}
            </nav>
          </aside>

          <section className="min-h-0 flex-1 overflow-y-auto p-6 lg-hide-immersive">
            <div className="space-y-8">
              {tab === 'general' && (
                <div className="space-y-6">
                  <section>
                    <SectionLabel icon={Globe}>{t('language')}</SectionLabel>
                    <div className="settings-group">
                      {(['es', 'en'] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setLanguage(lang)}
                          aria-pressed={language === lang}
                          className="settings-row w-full text-left text-[12px] text-[var(--nova-text-soft)] transition hover:bg-white/[0.04]"
                        >
                          <span>{lang === 'es' ? 'Español' : 'English'}</span>
                          {language === lang ? <Check size={15} className="text-[#E879F9]" /> : null}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section>
                    <SectionLabel icon={Timer}>{t('behaviorSection')}</SectionLabel>
                    <div className="settings-group">
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('autosave')}</span>
                        <div className="flex items-center gap-2">
                          <select
                            value={autosaveSeconds}
                            onChange={(e) => setAutosaveSeconds(Number(e.target.value))}
                            className="field"
                          >
                            <option value={15}>{t('autosave15')}</option>
                            <option value={30}>{t('autosave30')}</option>
                            <option value={60}>{t('autosave60')}</option>
                            <option value={120}>{t('autosave120')}</option>
                            <option value={0}>{t('autosaveOff')}</option>
                          </select>
                        </div>
                      </div>
                      <div className="settings-row">
                        <div>
                          <p className="text-[12px] text-[var(--nova-text-soft)]">{t('showHints')}</p>
                          <p className="mt-0.5 text-[10px] text-[var(--nova-text-muted)]">
                            {t('showHintsHint')}
                          </p>
                        </div>
                        <Toggle checked={showHints} onChange={setShowHints} label={t('showHints')} />
                      </div>
                      <div className="settings-row">
                        <div>
                          <p className="text-[12px] text-[var(--nova-text-soft)]">{t('showPageBounds')}</p>
                          <p className="mt-0.5 text-[10px] text-[var(--nova-text-muted)]">
                            {t('showPageBoundsHint')}
                          </p>
                        </div>
                        <Toggle checked={showPageBounds} onChange={setShowPageBounds} label={t('showPageBounds')} />
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {tab === 'appearance' && (
                <div className="space-y-6">
                  <section>
                    <SectionLabel icon={Palette}>{t('theme')}</SectionLabel>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        { mode: 'system', icon: Monitor, label: 'themeAuto' },
                        { mode: 'light', icon: Sun, label: 'themeLight' },
                        { mode: 'dark', icon: Moon, label: 'themeDark' },
                        { mode: 'amoled', icon: Monitor, label: 'themeDark' },
                      ].map((themeOption) => {
                        const { mode, icon, label } = themeOption;
                        const Icon = icon;
                        const active = theme === mode;
                        const base =
                          'flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-[11px] transition';
                        const activeCls =
                          'border-[#BF5AF2]/60 bg-[#BF5AF2]/15 text-white';
                        const inactiveCls =
                          'border-white/15 bg-white/[0.03] text-[var(--nova-text-muted)]';
                        return (
                          <button
                            key={String(mode)}
                            type="button"
                            onClick={() => toggleTheme(mode as ThemeMode)}
                            aria-pressed={active}
                            className={`${base} ${active ? activeCls : inactiveCls}`}
                          >
                            <Icon size={16} />
                            {t(label as TextKey)}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {theme === 'system' && (
                    <section>
                      <p className="mb-2 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--nova-text-muted)]">
                        {t('customizeColorsHint')}
                        <button
                          type="button"
                          onClick={() => {
                            setNeonColor('primary', '#a78bfa');
                            setNeonColor('secondary', '#8b5cf6');
                            setNeonColor('accent', '#ff8a00');
                            setNeonColor('background', '#0b0518');
                          }}
                          className="flex items-center gap-1 font-normal normal-case tracking-normal text-[var(--nova-text-muted)] transition hover:text-[var(--nova-text)]"
                        >
                          <RotateCcw size={10} /> {t('resetColors')}
                        </button>
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { key: 'primary' as const, label: 'colorPrimary' as const },
                          { key: 'secondary' as const, label: 'colorSecondary' as const },
                          { key: 'accent' as const, label: 'colorAccent' as const },
                          { key: 'background' as const, label: 'colorBackground' as const },
                        ].map(({ key, label }) => (
                          <label
                            key={key}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.12] bg-white/[0.03] px-2.5 py-2"
                          >
                            <span className="text-[11px] text-[var(--nova-text-muted)]">{t(
                              label as TextKey,
                            )}</span>
                            <input
                              type="color"
                              value={neonColors[key as keyof typeof neonColors]}
                              onChange={(e) =>
                                setNeonColor(key as keyof typeof neonColors, e.target.value)
                              }
                              className="h-6 w-10 cursor-pointer"
                              aria-label={t(label as TextKey)}
                            />
                          </label>
                        ))}
                      </div>
                    </section>
                  )}

                  <section>
                    <SectionLabel icon={PanelTop}>{t('liquidGlass')}</SectionLabel>
                    <div className="settings-group space-y-3">
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('glassBlur')}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={8}
                            max={48}
                            value={glassBlur}
                            onChange={(e) => setGlassBlur(Number(e.target.value))}
                            className="w-32"
                          />
                          <span className="w-8 text-right text-[11px] tabular-nums text-[var(--nova-text-muted)]">
                            {glassBlur}px
                          </span>
                        </div>
                      </div>
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('glassSaturation')}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={100}
                            max={220}
                            value={glassSaturation}
                            onChange={(e) => setGlassSaturation(Number(e.target.value))}
                            className="w-32"
                          />
                          <span className="w-8 text-right text-[11px] tabular-nums text-[var(--nova-text-muted)]">
                            {glassSaturation}%
                          </span>
                        </div>
                      </div>
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('glassTransparency')}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(glassTransparency * 100)}
                            onChange={(e) => setGlassTransparency(Number(e.target.value) / 100)}
                            className="w-32"
                          />
                          <span className="w-8 text-right text-[11px] tabular-nums text-[var(--nova-text-muted)]">
                            {Math.round(glassTransparency * 100)}%
                          </span>
                        </div>
                      </div>
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('accentColor')}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={accentColor}
                            onChange={(e) => setAccentColor(e.target.value)}
                            className="h-7 w-10 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {tab === 'input' && (
                <div className="space-y-6">
                  <section>
                    <SectionLabel icon={PenTool}>{t('handedness')}</SectionLabel>
                    <div className="settings-group">
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('handedness')}</span>
                        <button
                          type="button"
                          onClick={() => setHandedness('right')}
                          data-active={handedness === 'right'}
                          className={`segmented-item shrink-0 ${handedness === 'right' ? 'data-active' : ''}`}
                        >
                          {t('handednessRight')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHandedness('left')}
                          data-active={handedness === 'left'}
                          className={`segmented-item shrink-0 ${handedness === 'left' ? 'data-active' : ''}`}
                        >
                          {t('handednessLeft')}
                        </button>
                      </div>
                    </div>
                  </section>

                  <section>
                    <SectionLabel icon={PenTool}>{t('pressureCurve')}</SectionLabel>
                    <div className="settings-group">
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('pressureCurve')}</span>
                        <select
                          value={pressureCurve}
                          onChange={(e) => setPressureCurve(e.target.value as any)}
                          className="field w-40"
                        >
                          <option value="linear">{t('pressureCurveLinear')}</option>
                          <option value="ease-in">{t('pressureCurveEaseIn')}</option>
                          <option value="ease-out">{t('pressureCurveEaseOut')}</option>
                        </select>
                      </div>
                      <div className="settings-row">
                        <div>
                          <p className="text-[12px] text-[var(--nova-text-soft)]">{t('palmRejection')}</p>
                          <p className="mt-0.5 text-[10px] text-[var(--nova-text-muted)]">
                            {t('palmRejectionHint')}
                          </p>
                        </div>
                        <Toggle checked={palmRejection} onChange={setPalmRejection} label={t('palmRejection')} />
                      </div>
                      <div className="settings-row">
                        <div>
                          <p className="text-[12px] text-[var(--nova-text-soft)]">{t('hardwareAcceleration')}</p>
                        </div>
                        <Toggle checked={hardwareAcceleration} onChange={setHardwareAcceleration} label={t('hardwareAcceleration')} />
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {tab === 'canvas' && boardSettings && onBoardSettingsChange ? (
                <div className="space-y-6">
                  <section>
                    <SectionLabel icon={PanelTop}>{t('canvasSettings')}</SectionLabel>
                    <div className="settings-group">
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('canvasBackground')}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] uppercase text-[var(--nova-text-muted)]">
                            {boardSettings.background_color}
                          </span>
                          <input
                            type="color"
                            value={boardSettings.background_color}
                            onChange={(e) =>
                              onBoardSettingsChange({ ...boardSettings, background_color: e.target.value })
                            }
                            className="h-7 w-10 cursor-pointer"
                          />
                        </div>
                      </div>
                      <div className="settings-row">
                        <span className="text-[12px] text-[var(--nova-text-soft)]">{t('canvasGrid')}</span>
                        <div className="segmented">
                          {[
                            { id: 'none' as const, label: 'canvasGridNone' as const },
                            { id: 'grid' as const, label: 'canvasGridGrid' as const },
                            { id: 'dots' as const, label: 'canvasGridDots' as const },
                            { id: 'lines' as const, label: 'gridLines' as const },
                          ].map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() =>
                                onBoardSettingsChange({
                                  ...boardSettings,
                                  grid_type: option.id as GridType,
                                  grid_enabled: option.id !== 'none',
                                })
                              }
                              data-active={boardSettings.grid_type === option.id}
                              className={`segmented-item ${boardSettings.grid_type === option.id ? 'data-active' : ''}`}
                            >
                              {t(option.label as TextKey)}
                            </button>
                          ))}
                        </div>
                      </div>
                      {boardSettings.grid_type !== 'none' ? (
                        <div className="settings-row">
                          <span className="text-[12px] text-[var(--nova-text-soft)]">{t('canvasGridSize')}</span>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min={8}
                              max={80}
                              step={2}
                              value={boardSettings.grid_size}
                              onChange={(e) =>
                                onBoardSettingsChange({ ...boardSettings, grid_size: Number(e.target.value) })
                              }
                              className="w-32"
                            />
                            <span className="w-9 text-right text-[11px] tabular-nums text-[var(--nova-text-muted)]">
                              {boardSettings.grid_size}px
                            </span>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </section>
                </div>
              ) : null}

              {tab === 'files' && (
                <div className="space-y-6">
                  <section>
                    <SectionLabel icon={Download}>{t('exportTransparentBg')}</SectionLabel>
                    <div className="settings-group">
                      <div className="settings-row">
                        <div>
                          <p className="text-[12px] text-[var(--nova-text-soft)]">{t('exportTransparentBg')}</p>
                          <p className="mt-0.5 text-[10px] text-[var(--nova-text-muted)]">
                            {t('exportTransparentBgHint')}
                          </p>
                        </div>
                        <Toggle checked={exportTransparentBg} onChange={setExportTransparentBg} label={t('exportTransparentBg')} />
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {tab === 'updates' && (
                <div className="space-y-6">
                  <section>
                    <SectionLabel icon={Download}>{t('updates')}</SectionLabel>
                    <div className="settings-group">
                      <div className="settings-row">
                        <div>
                          <p className="text-[12px] text-[var(--nova-text-soft)]">{t('autoCheckUpdates')}</p>
                          <p className="mt-0.5 text-[10px] text-[var(--nova-text-muted)]">
                            {t('autoCheckUpdatesHint')}
                          </p>
                        </div>
                        <Toggle checked={autoCheckUpdates} onChange={setAutoCheckUpdates} label={t('autoCheckUpdates')} />
                      </div>
                      <div className="settings-row">
                        <span className="flex items-center gap-1.5 text-[12px] text-[var(--nova-text-soft)]">
                          <Package size={12} className="text-[#A78BFA]" />
                          {t('currentVersion')}
                        </span>
                        <span className="rounded-md border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#C4B5FD]">
                          v2.0.0
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void runCheck({ manual: true })}
                      disabled={busy}
                      className="glass-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm text-[var(--nova-text-soft)] transition hover:text-[var(--nova-text)] disabled:cursor-wait disabled:opacity-60"
                    >
                      {updateStatus === 'checking' ? (
                        <>
                          <Loader2 size={14} className="animate-spin" /> {t('checking')}
                        </>
                      ) : updateStatus === 'installed' ? (
                        <>
                          <CheckCircle2 size={14} /> {t('installed')}
                        </>
                      ) : (
                        <>
                          <RefreshCw size={14} /> {t('checkNow')}
                        </>
                      )}
                    </button>
                  </section>
                </div>
              )}

              {updateInfo && updateStatus === 'available' ? (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-xl border border-[#BF5AF2]/30 bg-gradient-to-br from-[#8B5CF6]/15 via-[#BF5AF2]/10 to-[#FF8A00]/10">
                    <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-2.5">
                      <Sparkles size={13} className="text-[#E879F9]" />
                      <p className="text-xs font-semibold text-white/90">{t('updateAvailable')}</p>
                      <span className="ml-auto rounded-md border border-[#FF8A00]/40 bg-[#FF8A00]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FFB86B]">
                        v{updateInfo.version}
                      </span>
                    </div>
                    <div className="max-h-40 overflow-y-auto px-4 py-2.5">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                        <Info size={10} /> {t('whatIsNew')}
                        {releaseDate ? (
                          <span className="ml-auto normal-case tracking-normal text-white/30">
                            {t('releaseDate')}: {releaseDate}
                          </span>
                        ) : null}
                      </p>
                      <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-white/65">
                        {releaseNotes || t('noReleaseNotes')}
                      </p>
                    </div>
                    <div className="border-t border-white/[0.07] px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => void handleInstallUpdate()}
                        disabled={
                          (updateStatus as unknown as string) === 'downloading' ||
                          (updateStatus as unknown as string) === 'installed'
                        }
                        className="glass-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-wait disabled:opacity-70"
                      >
                        {(updateStatus as unknown as string) === 'downloading' ? (
                          <>
                            <Loader2 size={14} className="animate-spin" /> {t('downloading')}
                          </>
                        ) : (updateStatus as unknown as string) === 'installed' ? (
                          <>
                            <CheckCircle2 size={14} /> {t('installed')}
                          </>
                        ) : (
                          <>
                            <Download size={14} /> {t('installUpdate')} v{updateInfo.version}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {lastChecked ? (
                <p className="text-center text-[10px] text-[var(--nova-text-faint)]">
                  {t('lastChecked')}: {lastChecked.toLocaleTimeString(language)}
                </p>
              ) : null}
              {updateStatus === 'up-to-date' ? (
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-300/90">
                  <CheckCircle2 size={12} /> {t('upToDate')}
                </p>
              ) : null}
              {updateStatus === 'error' ? (
                <div className="rounded-lg border border-amber-300/20 bg-amber-300/5 px-3 py-2">
                  <p className="text-[11px] font-semibold text-amber-200/90">{t('updateErrorTitle')}</p>
                  {updateError ? (
                    <p className="mt-0.5 break-words text-[10px] text-amber-100/50">{updateError}</p>
                  ) : null}
                </div>
              ) : null}

              {tab === 'about' && (
                <div className="space-y-6">
                  <div className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] px-6 py-7 text-center">
                    <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-[1.4rem] border border-white/25 bg-gradient-to-br from-[#A78BFA] via-[#BF5AF2] to-[#FF8A00] shadow-[0_0_34px_-6px_rgba(191,90,242,0.7)]">
                      <Sparkles size={28} className="text-white drop-shadow" />
                    </div>
                    <h3 className="gradient-text text-lg font-bold tracking-tight">Nova Board</h3>
                    <p className="mt-0.5 font-mono text-[10px] text-[var(--nova-text-muted)]">
                      v2.0.0 · Liquid Glass Edition
                    </p>
                    <p className="mt-3 max-w-md text-[11px] leading-relaxed text-[var(--nova-text-muted)]">
                      Pizarra vectorial infinita con diseño Liquid Glass para creativos modernos.
                    </p>
                  </div>
                  <section>
                    <SectionLabel icon={RotateCcw}>{t('resetAll')}</SectionLabel>
                    <p className="mb-2 text-[11px] text-[var(--nova-text-muted)]">{t('resetAllHint')}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setTheme('system');
                        setNeonColor('primary', '#a78bfa');
                        setNeonColor('secondary', '#8b5cf6');
                        setNeonColor('accent', '#ff8a00');
                        setNeonColor('background', '#0b0518');
                        setButtonBorder(1);
                        setButtonOpacity(1);
                        setGlassBlur(24);
                        setGlassSaturation(180);
                        setGlassTransparency(0.65);
                        setAccentColor('#ff8a00');
                        setHandedness('right');
                        setPressureCurve('linear');
                        setPalmRejection(false);
                        setHardwareAcceleration(true);
                        setRenderQuality('high');
                        setExportTransparentBg(false);
                        setAutosaveSeconds(30);
                        setMaxHistory(80);
                        setShowHints(true);
                        setShowPageBounds(true);
                        setAutoCheckUpdates(true);
                        setReduceMotion(false);
                      }}
                      className="glass-btn px-3 py-2 text-[11px]"
                    >
                      <RotateCcw size={12} /> {t('resetAll')}
                    </button>
                  </section>
                </div>
              )}
            </div>
          </section>

          <div className="border-t border-white/[0.08] bg-white/[0.02] px-5 py-3 flex items-center justify-end gap-2 shrink-0 lg-hide-immersive">
            <GlassButton size="sm" onClick={onClose}>
              {t('close')}
            </GlassButton>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AdvancedSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardSettings?: BoardSettings;
  onBoardSettingsChange?: (settings: BoardSettings) => void;
}