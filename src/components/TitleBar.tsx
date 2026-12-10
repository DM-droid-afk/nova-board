import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Copy, Minus, Square, X } from 'lucide-react';
import { useT } from '../lib/i18n';

interface TitleBarProps {
  title?: string;
}

/**
 * Barra de título personalizada (ventana frameless).
 * La zona central usa `data-tauri-drag-region` para arrastrar/duplicar clic.
 */
/** Fuera de Tauri (p. ej. `vite preview`) no existe `__TAURI_INTERNALS__`. */
const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function TitleBar({ title }: TitleBarProps) {
  const { t } = useT();
  // En navegador normal, los controles nativos se desactivan en vez de romper la vista.
  const appWindow = isTauri ? getCurrentWindow() : null;
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!appWindow) return;
    let unlisten: (() => void) | undefined;
    let disposed = false;

    const sync = () => {
      appWindow
        .isMaximized()
        .then((value) => {
          if (!disposed) setMaximized(value);
        })
        .catch(() => undefined);
    };

    sync();
    appWindow
      .onResized(sync)
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [appWindow]);

  return (
    <header className="relative z-30 flex h-9 shrink-0 select-none items-stretch border-b border-white/[0.07] bg-[var(--titlebar-bg)] backdrop-blur-xl">
      <div
        data-tauri-drag-region="deep"
        className="flex flex-1 items-center gap-2.5 px-4 text-[11px] font-medium tracking-[0.14em] text-white/45"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#E879F9] via-[#BF5AF2] to-[#FF8A00] shadow-[0_0_14px_rgba(255,138,0,0.7)]" />
        <span className="gradient-text font-bold uppercase">Nova Board</span>
        {title ? (
          <span className="max-w-[40vw] truncate text-white/25">· {title}</span>
        ) : null}
      </div>

      <div className="flex items-stretch">
        <button
          onClick={() => void appWindow?.minimize()}
          className="flex w-12 items-center justify-center text-white/60 transition hover:bg-white/10 hover:text-white"
          aria-label={t('minimize')}
          title={t('minimize')}
        >
          <Minus size={14} />
        </button>
        <button
          onClick={() => void appWindow?.toggleMaximize()}
          className="flex w-12 items-center justify-center text-white/60 transition hover:bg-white/10 hover:text-white"
          aria-label={maximized ? t('restore') : t('maximize')}
          title={maximized ? t('restore') : t('maximize')}
        >
          {maximized ? <Copy size={12} /> : <Square size={11} />}
        </button>
        <button
          onClick={() => void appWindow?.close()}
          className="flex w-12 items-center justify-center text-white/60 transition hover:bg-red-500/85 hover:text-white"
          aria-label={t('close')}
          title={t('close')}
        >
          <X size={15} />
        </button>
      </div>
    </header>
  );
}
