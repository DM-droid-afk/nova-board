export interface BoardSizeFinite {
  mode: 'finite';
  dims: { width: number; height: number };
}

export interface BoardSizeInfinite {
  mode: 'infinite';
}

export type BoardSize = BoardSizeFinite | BoardSizeInfinite;

export type GridType = 'grid' | 'dots' | 'lines' | 'none';

export interface BoardSettings {
  size: BoardSize;
  background_color: string;
  grid_enabled: boolean;
  grid_type: GridType;
  grid_size: number;
  grid_opacity: number;
}

/** Modos de fusión de capa compatibles con Canvas 2D. */
export type LayerBlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export interface Layer {
  id: string;
  name: string;
  locked: boolean;
  visible: boolean;
  /** 0 - 1. Las capas antiguas sin este campo se tratan como 1. */
  opacity?: number;
  /** Alpha Lock: solo pinta sobre píxeles existentes de la capa. */
  alphaLock?: boolean;
  /** Modo de fusión de la capa; por defecto `source-over` (Normal). */
  blend_mode?: LayerBlendMode;
}

export interface Board {
  id: string;
  name: string;
  created_at: number;
  updated_at: number;
  settings: BoardSettings;
  layers: Layer[];
  json: string;
}

export interface BoardListItem {
  id: string;
  name: string;
  created_at: number;
  updated_at: number;
  settings: BoardSettings;
}

export type Tool =
  | 'select'
  | 'pen'
  | 'brush'
  | 'eraser'
  | 'lasso'
  | 'fill'
  | 'eyedropper'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'text'
  | 'sticky'
  | 'laser';

export type BrushTexture = 'smooth' | 'marker' | 'pencil' | 'watercolor' | 'soft';

export type EraserType = 'soft' | 'hard' | 'vector';

export type Handedness = 'left' | 'right';

export type ThemeMode = 'light' | 'dark' | 'amoled' | 'system';

export type SaveStatus = 'saved' | 'saving' | 'dirty' | 'recovered';

export type SymmetryMode = 'off' | 'vertical' | 'horizontal' | 'both';

export interface BrushPreset {
  id: string;
  name: string;
  texture: BrushTexture;
  size: number;
  opacity: number;
  flow: number;
  stabilization: number;
  smoothing: number;
  tipShape: 'round' | 'flat' | 'angled';
  tipAngle: number; // grados 0-180
  textureGrain: number; // 0-1
  pressureSize: boolean;
  pressureOpacity: boolean;
  velocitySize: boolean;
  velocityOpacity: boolean;
  color: string;
  isCustom: boolean;
}

export interface CustomBrush extends BrushPreset {
  isCustom: true;
  createdAt: number;
}

export const DEFAULT_SETTINGS: BoardSettings = {
  size: { mode: 'infinite' },
  background_color: '#ffffff',
  grid_enabled: false,
  grid_type: 'none',
  grid_size: 20,
  grid_opacity: 0.5,
};

export const BLEND_MODES: Array<{ id: LayerBlendMode; labelKey: string }> = [
  { id: 'source-over', labelKey: 'blendNormal' },
  { id: 'multiply', labelKey: 'blendMultiply' },
  { id: 'screen', labelKey: 'blendScreen' },
  { id: 'overlay', labelKey: 'blendOverlay' },
];

export const DEFAULT_BRUSH_PRESETS: BrushPreset[] = [
  {
    id: 'g-pen',
    name: 'Pluma G',
    texture: 'smooth',
    size: 4,
    opacity: 1,
    flow: 1,
    stabilization: 40,
    smoothing: 0.5,
    tipShape: 'round',
    tipAngle: 0,
    textureGrain: 0,
    pressureSize: true,
    pressureOpacity: false,
    velocitySize: false,
    velocityOpacity: false,
    color: '#0f172a',
    isCustom: false,
  },
  {
    id: 'pencil',
    name: 'Lápiz',
    texture: 'pencil',
    size: 3,
    opacity: 0.85,
    flow: 0.9,
    stabilization: 20,
    smoothing: 0.3,
    tipShape: 'round',
    tipAngle: 0,
    textureGrain: 0.6,
    pressureSize: true,
    pressureOpacity: true,
    velocitySize: true,
    velocityOpacity: false,
    color: '#475569',
    isCustom: false,
  },
  {
    id: 'marker',
    name: 'Marcador',
    texture: 'marker',
    size: 12,
    opacity: 0.7,
    flow: 1,
    stabilization: 15,
    smoothing: 0.4,
    tipShape: 'flat',
    tipAngle: 0,
    textureGrain: 0.1,
    pressureSize: false,
    pressureOpacity: false,
    velocitySize: false,
    velocityOpacity: false,
    color: '#ef4444',
    isCustom: false,
  },
  {
    id: 'airbrush',
    name: 'Aerógrafo',
    texture: 'soft',
    size: 30,
    opacity: 0.3,
    flow: 0.15,
    stabilization: 50,
    smoothing: 0.8,
    tipShape: 'round',
    tipAngle: 0,
    textureGrain: 0,
    pressureSize: true,
    pressureOpacity: true,
    velocitySize: true,
    velocityOpacity: true,
    color: '#8b5cf6',
    isCustom: false,
  },
  {
    id: 'watercolor',
    name: 'Acuarela',
    texture: 'watercolor',
    size: 18,
    opacity: 0.55,
    flow: 0.8,
    stabilization: 25,
    smoothing: 0.6,
    tipShape: 'round',
    tipAngle: 0,
    textureGrain: 0.5,
    pressureSize: true,
    pressureOpacity: false,
    velocitySize: false,
    velocityOpacity: false,
    color: '#06b6d4',
    isCustom: false,
  },
];

export const ERASER_TYPES: Array<{ id: EraserType; labelKey: string; icon: string }> = [
  { id: 'soft', labelKey: 'eraserSoft', icon: 'eraser' },
  { id: 'hard', labelKey: 'eraserHard', icon: 'eraser' },
  { id: 'vector', labelKey: 'eraserVector', icon: 'trash2' },
];