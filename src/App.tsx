import { Suspense, lazy, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, Sparkles, X } from 'lucide-react';
import type { Board } from './types/board';
import { loadBoard } from './lib/tauri';
import { useT } from './lib/i18n';
import { TitleBar } from './components/TitleBar';
import { Dashboard } from './components/Dashboard/Dashboard';
import { useSettingsStore, applyThemeToDocument } from './store/settingsStore';

// El lienzo (fabric.js pesa ~300 KB) se carga bajo demanda al abrir una pizarra,
// no en el arranque.
const Whiteboard = lazy(() =>
  import('./components/Canvas/Whiteboard').then((module) => ({ default: module.Whiteboard })),
);

function App() {
  const { t } = useT();
  const [activeBoard, setActiveBoard] = useState<Board | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [splash, setSplash] = useState(true);

  // Splash: salida rápida en lugar de un temporizador largo.
  useEffect(() => {
    const timer = window.setTimeout(() => setSplash(false), 950);
    return () => window.clearTimeout(timer);
  }, []);

  // Reaplica tema/colores/estilo de botones al documento cuando cambian.
  const theme = useSettingsStore((state) => state.theme);
  const neonColors = useSettingsStore((state) => state.neonColors);
  const buttonBorder = useSettingsStore((state) => state.buttonBorder);
  const buttonOpacity = useSettingsStore((state) => state.buttonOpacity);
  const reduceMotion = useSettingsStore((state) => state.reduceMotion);
  const glassBlur = useSettingsStore((state) => state.glassBlur);
  const glassSaturation = useSettingsStore((state) => state.glassSaturation);
  const glassTransparency = useSettingsStore((state) => state.glassTransparency);
  const accentColor = useSettingsStore((state) => state.accentColor);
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

  // Tema automático: sigue en vivo los cambios de Windows.
  useEffect(() => {
    if (theme !== 'system' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () =>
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
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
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

  const openBoard = async (id: string) => {
    setOpening(true);
    setError(null);
    try {
      const board = await loadBoard(id);
      setActiveBoard(board);
    } catch (cause) {
      console.error(cause);
      setError(String(cause));
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="animate-fade-in-up relative flex h-screen w-screen flex-col overflow-hidden bg-[var(--app-bg)] text-[var(--nova-text)]">
      {/* Fondo ambiental: da "algo que refractar" al cristal líquido */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -left-32 -top-40 h-[540px] w-[540px] rounded-full bg-[var(--orb-1)] blur-[120px]" />
        <div className="absolute -right-44 top-1/4 h-[560px] w-[560px] rounded-full bg-[var(--orb-2)] blur-[130px]" />
        <div className="absolute -bottom-52 left-1/3 h-[520px] w-[520px] rounded-full bg-[var(--orb-3)] blur-[130px]" />
        <div className="absolute right-1/4 top-2/3 h-[320px] w-[320px] rounded-full bg-[var(--orb-4)] blur-[110px]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />
      </div>

      <TitleBar title={activeBoard?.name} />

      <main className="relative z-10 min-h-0 flex-1">
        {activeBoard ? (
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <div className="glass flex items-center gap-3 px-5 py-3 text-sm text-white/65">
                  <Loader2 size={16} className="animate-spin text-[#E879F9]" />
                  {t('openingBoard')}
                </div>
              </div>
            }
          >
            <Whiteboard
              board={activeBoard}
              onBack={() => setActiveBoard(null)}
              onBoardUpdated={setActiveBoard}
            />
          </Suspense>
        ) : (
          <Dashboard
            onOpen={(id) => void openBoard(id)}
            onOpenSettings={() => {}}
          />
        )}

        {opening ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-sm">
            <div className="glass flex items-center gap-3 px-5 py-3 text-sm text-white/65">
              <Loader2 size={16} className="animate-spin text-[#E879F9]" />
              {t('openingBoard')}
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="glass absolute bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-start gap-3 border-amber-300/20 px-4 py-3">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-300" />
            <div className="max-w-md text-xs text-white/70">
              <p className="font-semibold text-white">
                {t('boardOpenError')}
              </p>
              <p className="mt-0.5 break-words text-white/45">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-white/40 transition hover:text-white"
              aria-label={t('dismiss')}
            >
              <X size={14} />
            </button>
          </div>
        ) : null}
      </main>

      {/* Splash de arranque (animación básica de apertura) */}
      {splash ? (
        <div
          className="animate-splash pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center bg-[var(--app-bg)]"
          aria-hidden
        >
          <div className="animate-splash-pop animate-splash-glow flex h-20 w-20 items-center justify-center rounded-[1.6rem] border border-white/25 bg-gradient-to-br from-[#A78BFA] via-[#BF5AF2] to-[#FF8A00]">
            <Sparkles size={34} strokeWidth={2.2} className="text-white drop-shadow" />
          </div>
          <p className="animate-splash-pop gradient-text mt-6 text-sm font-bold uppercase tracking-[0.4em] [animation-delay:120ms]">
            Nova Board
          </p>
          <p className="animate-fade-in-up mt-1.5 text-[10px] font-medium uppercase tracking-[0.28em] text-[#FFB15A]/60 [animation-delay:260ms]">
            {t('digitalCanvas')}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export default App;
