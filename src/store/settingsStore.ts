import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BrushTexture, Handedness, SymmetryMode, Tool, ThemeMode } from '../types/board';
import type { NeonColors } from './settingsTypes';

export type { ThemeMode, NeonColors };

export const DEFAULT_NEON: NeonColors = {
  primary: '#a78bfa',
  secondary: '#8b5cf6',
  accent: '#ff8a00',
  background: '#0b0518',
};

export interface TextDefaults {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

export const DEFAULT_TEXT: TextDefaults = {
  fontFamily: 'Segoe UI',
  fontSize: 24,
  bold: false,
  italic: false,
  underline: false,
};

export interface BrushDefaults {
  size: number;
  opacity: number;
  texture: BrushTexture;
  /** 0 = sin estabilización, 100 = trazo muy suave. */
  stabilization: number;
  /** Usa la presión del lápiz/Windows Ink para variar el grosor. */
  pressure: boolean;
  /** Curva de respuesta de presión: lineal, ease-in, ease-out o custom. */
  pressureCurve: 'linear' | 'ease-in' | 'ease-out' | 'custom';
  /** Usa la presión para variar también la opacidad del trazo. */
  pressureOpacity: boolean;
  /** Ajusta automáticamente las figuras a la cuadrícula de la pizarra. */
  snapToGrid: boolean;
}

export const DEFAULT_BRUSH: BrushDefaults = {
  size: 4,
  opacity: 1,
  texture: 'smooth',
  stabilization: 35,
  pressure: true,
  pressureCurve: 'linear',
  pressureOpacity: false,
  snapToGrid: false,
};

export const DEFAULT_RECENT_COLORS = [
  '#0f172a',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
];

interface SettingsState {
  theme: ThemeMode;
  neonColors: NeonColors;
  buttonBorder: number; // px (0 - 3)
  buttonOpacity: number; // 0.4 - 1
  textDefaults: TextDefaults;
  autosaveSeconds: number; // 0 = desactivado
  defaultTool: Tool;
  brush: BrushDefaults;
  symmetry: SymmetryMode;
  maxHistory: number;
  recentColors: string[];
  showHints: boolean;
  showPageBounds: boolean;
  autoCheckUpdates: boolean;
  reduceMotion: boolean;

  // --- Liquid Glass ---
  glassBlur: number; // px (8 - 48)
  glassSaturation: number; // % (100 - 220)
  glassTransparency: number; // 0 - 1 (alpha del panel de cristal)
  accentColor: string; // color de acento global

  // --- Entrada ---
  handedness: Handedness; // izquierda / derecha
  pressureCurve: 'linear' | 'ease-in' | 'ease-out' | 'custom';
  palmRejection: boolean; // dibujar solo con lápiz
  hardwareAcceleration: boolean;

  // --- Historial / Rendimiento ---
  renderQuality: 'low' | 'medium' | 'high';

  // --- Exportación ---
  exportTransparentBg: boolean; // PNG con fondo transparente por defecto

  setTheme: (theme: ThemeMode) => void;
  setNeonColor: (key: keyof NeonColors, value: string) => void;
  resetNeonColors: () => void;
  setButtonBorder: (value: number) => void;
  setButtonOpacity: (value: number) => void;
  setTextDefault: <K extends keyof TextDefaults>(key: K, value: TextDefaults[K]) => void;
  resetTextDefaults: () => void;
  setAutosaveSeconds: (value: number) => void;
  setDefaultTool: (tool: Tool) => void;
  setBrushDefault: <K extends keyof BrushDefaults>(key: K, value: BrushDefaults[K]) => void;
  resetBrushDefaults: () => void;
  setSymmetry: (mode: SymmetryMode) => void;
  setMaxHistory: (value: number) => void;
  pushRecentColor: (color: string) => void;
  setShowHints: (value: boolean) => void;
  setShowPageBounds: (value: boolean) => void;
  setAutoCheckUpdates: (value: boolean) => void;
  setReduceMotion: (value: boolean) => void;

  // Liquid Glass setters
  setGlassBlur: (value: number) => void;
  setGlassSaturation: (value: number) => void;
  setGlassTransparency: (value: number) => void;
  setAccentColor: (value: string) => void;

  // Entrada setters
  setHandedness: (value: Handedness) => void;
  setPressureCurve: (value: 'linear' | 'ease-in' | 'ease-out' | 'custom') => void;
  setPressureOpacity: (value: boolean) => void;
  setPalmRejection: (value: boolean) => void;
  setHardwareAcceleration: (value: boolean) => void;

  // Render / Export setters
  setRenderQuality: (value: 'low' | 'medium' | 'high') => void;
  setExportTransparentBg: (value: boolean) => void;

  resetInterface: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      neonColors: DEFAULT_NEON,
      buttonBorder: 1,
      buttonOpacity: 1,
      textDefaults: DEFAULT_TEXT,
      autosaveSeconds: 30,
      defaultTool: 'select',
      brush: DEFAULT_BRUSH,
      symmetry: 'off',
      maxHistory: 80,
      recentColors: DEFAULT_RECENT_COLORS,
      showHints: true,
      showPageBounds: true,
      autoCheckUpdates: true,
      reduceMotion: false,

      // Liquid Glass defaults
      glassBlur: 24,
      glassSaturation: 180,
      glassTransparency: 0.65,
      accentColor: '#ff8a00',

      // Entrada
      handedness: 'right',
      pressureCurve: 'linear',
      palmRejection: false,
      hardwareAcceleration: true,

      // Rendimiento / exportación
      renderQuality: 'high',
      exportTransparentBg: false,

      setTheme: (theme) => set({ theme }),
      setNeonColor: (key, value) =>
        set((state) => ({ neonColors: { ...state.neonColors, [key]: value } })),
      resetNeonColors: () => set({ neonColors: DEFAULT_NEON }),
      setButtonBorder: (buttonBorder) => set({ buttonBorder }),
      setButtonOpacity: (buttonOpacity) => set({ buttonOpacity }),
      setTextDefault: (key, value) =>
        set((state) => ({ textDefaults: { ...state.textDefaults, [key]: value } })),
      resetTextDefaults: () => set({ textDefaults: DEFAULT_TEXT }),
      setAutosaveSeconds: (autosaveSeconds) => set({ autosaveSeconds }),
      setDefaultTool: (defaultTool) => set({ defaultTool }),
      setBrushDefault: (key, value) =>
        set((state) => ({ brush: { ...state.brush, [key]: value } })),
      resetBrushDefaults: () => set({ brush: DEFAULT_BRUSH }),
      setSymmetry: (symmetry) => set({ symmetry }),
      setMaxHistory: (maxHistory) => set({ maxHistory }),
      pushRecentColor: (color) =>
        set((state) => {
          const normalized = color.trim().toLowerCase();
          if (!/^#[0-9a-f]{6}$/.test(normalized)) return state;
          const next = [normalized, ...state.recentColors.filter((c) => c !== normalized)].slice(0, 12);
          return { recentColors: next };
        }),
      setShowHints: (showHints) => set({ showHints }),
      setShowPageBounds: (showPageBounds) => set({ showPageBounds }),
      setAutoCheckUpdates: (autoCheckUpdates) => set({ autoCheckUpdates }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),

      setGlassBlur: (glassBlur) => set({ glassBlur }),
      setGlassSaturation: (glassSaturation) => set({ glassSaturation }),
      setGlassTransparency: (glassTransparency) => set({ glassTransparency }),
      setAccentColor: (accentColor) => set({ accentColor }),

      setHandedness: (handedness) => set({ handedness }),
      setPressureCurve: (pressureCurve) =>
        set((state) => ({ brush: { ...state.brush, pressureCurve } })),
      setPressureOpacity: (pressureOpacity) =>
        set((state) => ({ brush: { ...state.brush, pressureOpacity } })),
      setPalmRejection: (palmRejection) => set({ palmRejection }),
      setHardwareAcceleration: (hardwareAcceleration) => set({ hardwareAcceleration }),

      setRenderQuality: (renderQuality) => set({ renderQuality }),
      setExportTransparentBg: (exportTransparentBg) => set({ exportTransparentBg }),

      resetInterface: () =>
        set({
          theme: 'system',
          neonColors: DEFAULT_NEON,
          buttonBorder: 1,
          buttonOpacity: 1,
          textDefaults: DEFAULT_TEXT,
          autosaveSeconds: 30,
          defaultTool: 'select',
          brush: DEFAULT_BRUSH,
          symmetry: 'off',
          maxHistory: 80,
          recentColors: DEFAULT_RECENT_COLORS,
          showHints: true,
          showPageBounds: true,
          autoCheckUpdates: true,
          reduceMotion: false,
          glassBlur: 24,
          glassSaturation: 180,
          glassTransparency: 0.65,
          accentColor: '#ff8a00',
          handedness: 'right',
          pressureCurve: 'linear',
          palmRejection: false,
          hardwareAcceleration: true,
          renderQuality: 'high',
          exportTransparentBg: false,
        }),
    }),
    {
      name: 'nova-board.settings',
      version: 3,
      migrate: (persisted: any) => persisted as SettingsState,
    },
  ),
);

/** Mezcla dos colores hex en proporción `amount` (0 = a, 1 = b). */
export function mix(a: string, b: string, amount: number): string {
  const parse = (hex: string) => {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)] as const;
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const channel = (x: number, y: number) => Math.round(x + (y - x) * amount);
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(channel(ar, br))}${toHex(channel(ag, bg))}${toHex(channel(ab, bb))}`;
}

export function rgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Luminancia relativa WCAG de un color hex (0 = negro, 1 = blanco). */
export function relativeLuminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * channel(parseInt(full.slice(0, 2), 16)) +
    0.7152 * channel(parseInt(full.slice(2, 4), 16)) +
    0.0722 * channel(parseInt(full.slice(4, 6), 16))
  );
}

export function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Tema efectivo una vez resuelto `system` con el SO. */
export function resolveTheme(theme: ThemeMode): 'dark' | 'light' | 'amoled' {
  if (theme === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return theme;
}

export function isAmoled(theme: ThemeMode): boolean {
  return theme === 'amoled';
}

/** Aplica tema + colores + estilo de botones al documento (sin recargar). */
export function applyThemeToDocument(
  theme: ThemeMode,
  colors: NeonColors,
  buttonBorder: number,
  buttonOpacity: number,
  glassBlur: number,
  glassSaturation: number,
  glassTransparency: number,
  accentColor: string,
  reduceMotion = false,
) {
  const root = document.documentElement;
  const resolved = resolveTheme(theme);
  const isAmoledTheme = theme === 'amoled';
  root.dataset.theme = resolved;
  root.dataset.themeMode = theme;
  root.dataset.isAmoled = isAmoledTheme ? 'true' : 'false';
  root.dataset.reduceMotion = reduceMotion ? 'true' : 'false';

  // CSS variables del sistema Liquid Glass
  root.style.setProperty('--glass-blur', `${glassBlur}px`);
  root.style.setProperty('--glass-saturate', `${glassSaturation}%`);
  root.style.setProperty('--glass-transparency', String(glassTransparency));
  root.style.setProperty('--btn-border-w', `${buttonBorder}px`);
  root.style.setProperty('--btn-opacity', String(buttonOpacity));
  root.style.setProperty('--accent-color', accentColor);

  // Colores de fondo por tema
  if (theme === 'light') {
    root.style.setProperty('--app-bg', '#f8fafc');
    root.style.setProperty('--nova-bg', '#f1f5f9');
    root.style.setProperty('--nova-panel', '#ffffff');
    root.style.setProperty('--nova-panel-2', '#f8fafc');
    root.style.setProperty('--nova-text', '#0f172a');
    root.style.setProperty('--nova-text-soft', '#475569');
    root.style.setProperty('--nova-text-muted', '#64748b');
    root.style.setProperty('--nova-text-faint', '#94a3b8');
    root.style.setProperty('--nova-hairline', 'rgba(15, 23, 42, 0.12)');
    root.style.setProperty('--nova-surface', 'rgba(255, 255, 255, 0.72)');
    root.style.setProperty('--nova-surface-2', 'rgba(255, 255, 255, 0.55)');
    root.style.setProperty('--titlebar-bg', 'rgba(255, 255, 255, 0.82)');
    root.style.setProperty('--orb-1', 'rgba(139, 122, 249, 0.16)');
    root.style.setProperty('--orb-2', 'rgba(192, 132, 252, 0.14)');
    root.style.setProperty('--orb-3', 'rgba(245, 158, 11, 0.10)');
    root.style.setProperty('--orb-4', 'rgba(216, 180, 254, 0.14)');
    root.style.setProperty('--grad-1', '#312e81');
    root.style.setProperty('--grad-2', '#4338ca');
    root.style.setProperty('--grad-3', '#7c3aed');
    root.style.setProperty('--grad-4', '#c026d3');
    root.style.setProperty('--active-grad', '152deg, #818cf8 0%, #6366f1 45%, #4f46e5 100%');
    root.style.setProperty('--nova-violet', '#6366f1');
    root.style.setProperty('--nova-magenta', '#8b5cf6');
    root.style.setProperty('--nova-fuchsia', '#c084fc');
    root.style.setProperty('--nova-orange', '#f59e0b');
    root.style.setProperty('--nova-peach', '#fcd34d');
    root.style.setProperty('--nova-highlight', '#3730a3');
    root.style.setProperty('--nova-fill', 'rgba(99, 102, 241, 0.14)');
  } else if (isAmoledTheme) {
    root.style.setProperty('--app-bg', '#000000');
    root.style.setProperty('--nova-bg', '#000000');
    root.style.setProperty('--nova-panel', '#0a0a0a');
    root.style.setProperty('--nova-panel-2', '#111111');
    root.style.setProperty('--nova-text', '#ffffff');
    root.style.setProperty('--nova-text-soft', 'rgba(255, 255, 255, 0.8)');
    root.style.setProperty('--nova-text-muted', 'rgba(255, 255, 255, 0.5)');
    root.style.setProperty('--nova-text-faint', 'rgba(255, 255, 255, 0.25)');
    root.style.setProperty('--nova-hairline', 'rgba(255, 255, 255, 0.15)');
    root.style.setProperty('--nova-surface', 'rgba(10, 10, 10, 0.72)');
    root.style.setProperty('--nova-surface-2', 'rgba(255, 255, 255, 0.05)');
    root.style.setProperty('--titlebar-bg', 'rgba(0, 0, 0, 0.9)');
    root.style.setProperty('--orb-1', 'rgba(139, 92, 246, 0.15)');
    root.style.setProperty('--orb-2', 'rgba(191, 90, 242, 0.12)');
    root.style.setProperty('--orb-3', 'rgba(255, 138, 0, 0.08)');
    root.style.setProperty('--orb-4', 'rgba(232, 121, 249, 0.08)');
    root.style.setProperty('--grad-1', '#e9d5ff');
    root.style.setProperty('--grad-2', '#d8b4fe');
    root.style.setProperty('--grad-3', '#bf5af2');
    root.style.setProperty('--grad-4', '#ff8a00');
    root.style.setProperty('--active-grad', '152deg, #a78bfa 0%, #8b5cf6 24%, #bf5af2 58%, #ff8a00 138%');
    root.style.setProperty('--nova-violet', '#8b5cf6');
    root.style.setProperty('--nova-magenta', '#bf5af2');
    root.style.setProperty('--nova-fuchsia', '#e879f9');
    root.style.setProperty('--nova-orange', '#ff8a00');
    root.style.setProperty('--nova-peach', '#ffb15a');
    root.style.setProperty('--nova-highlight', '#e9d5ff');
    root.style.setProperty('--nova-fill', 'rgba(139, 92, 246, 0.16)');
  } else {
    // dark
    root.style.setProperty('--app-bg', '#101014');
    root.style.setProperty('--nova-bg', '#101014');
    root.style.setProperty('--nova-panel', '#17171c');
    root.style.setProperty('--nova-panel-2', '#1e1e26');
    root.style.setProperty('--nova-text', '#f3f4f6');
    root.style.setProperty('--nova-text-soft', '#cbd5e1');
    root.style.setProperty('--nova-text-muted', '#94a3b8');
    root.style.setProperty('--nova-text-faint', '#64748b');
    root.style.setProperty('--nova-hairline', 'rgba(255, 255, 255, 0.10)');
    root.style.setProperty('--nova-surface', 'rgba(23, 23, 28, 0.72)');
    root.style.setProperty('--nova-surface-2', 'rgba(255, 255, 255, 0.055)');
    root.style.setProperty('--titlebar-bg', 'rgba(16, 16, 20, 0.9)');
    root.style.setProperty('--orb-1', 'rgba(100, 116, 139, 0.10)');
    root.style.setProperty('--orb-2', 'rgba(124, 138, 165, 0.08)');
    root.style.setProperty('--orb-3', 'rgba(148, 163, 184, 0.06)');
    root.style.setProperty('--orb-4', 'rgba(165, 180, 212, 0.06)');
    root.style.setProperty('--grad-1', '#f8fafc');
    root.style.setProperty('--grad-2', '#cbd5e1');
    root.style.setProperty('--grad-3', '#94a3b8');
    root.style.setProperty('--grad-4', '#64748b');
    root.style.setProperty('--active-grad', '152deg, #e2e8f0 0%, #94a3b8 45%, #475569 100%');
    root.style.setProperty('--nova-violet', '#64748b');
    root.style.setProperty('--nova-magenta', '#7c8aa5');
    root.style.setProperty('--nova-fuchsia', '#a5b4d4');
    root.style.setProperty('--nova-orange', '#94a3b8');
    root.style.setProperty('--nova-peach', '#cbd5e1');
    root.style.setProperty('--nova-highlight', '#e5e7eb');
    root.style.setProperty('--nova-fill', 'rgba(100, 116, 139, 0.16)');
  }

  // Colores de acento (neón) — para tema default/custom
  if (theme === 'system' || theme === 'dark' || theme === 'amoled') {
    root.style.setProperty('--nova-violet', colors.secondary);
    root.style.setProperty('--nova-magenta', mix(colors.primary, colors.secondary, 0.5));
    root.style.setProperty('--nova-fuchsia', colors.primary);
    root.style.setProperty('--nova-orange', colors.accent);
    root.style.setProperty(
      '--active-grad',
      `152deg, ${mix(colors.primary, '#ffffff', 0.25)} 0%, ${colors.primary} 24%, ${colors.secondary} 58%, ${colors.accent} 138%`,
    );
  }
}

/** Lee el estado persistido y lo pinta antes del primer frame. */
export function initThemeFromStore() {
  const { theme, neonColors, buttonBorder, buttonOpacity, glassBlur, glassSaturation, glassTransparency, accentColor, reduceMotion } =
    useSettingsStore.getState();
  applyThemeToDocument(
    theme, neonColors, buttonBorder, buttonOpacity, glassBlur, glassSaturation, glassTransparency, accentColor, reduceMotion,
  );
}