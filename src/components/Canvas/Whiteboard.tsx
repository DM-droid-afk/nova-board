import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fabric } from 'fabric';
import type {
  Board,
  BoardSettings,
  BrushTexture,
  Layer,
  LayerBlendMode,
  SaveStatus,
  SymmetryMode,
  Tool,
} from '../../types/board';
import { clearRecovery, readRecovery, saveBoard, writeRecovery } from '../../lib/tauri';
import { exportPDF, exportRaster, exportSVG } from '../../lib/export';
import { useT } from '../../lib/i18n';
import { GlassButton } from '../Glass/GlassButton';
import { Modal } from '../Glass/Modal';
import { Toolbar } from './Toolbar';
import { ToolRail } from './ToolRail';
import { PropertiesBar } from './PropertiesBar';
import { LayersPanel } from './LayersPanel';
import { BrushCreator } from './BrushCreator';
import { StickyNote } from './StickyNote';
import { Minimap } from './Minimap';
import { ExportDialog } from './ExportDialog';
import { AdvancedSettingsModal } from '../Settings/AdvancedSettingsModal';
import { useSettingsStore, type TextDefaults } from '../../store/settingsStore';

type LayerObject = fabric.Object & {
  layerId?: string;
  locked?: boolean;
  baseOpacity?: number;
};
type PointLike = { x: number; y: number };

interface ToolConfig {
  tool: Tool;
  color: string;
  size: number;
  opacity: number;
  texture: BrushTexture;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  letterSpacing: number;
  lineHeight: number;
  textAlign: 'left' | 'center' | 'right';
  activeLayer: string;
  symmetry: SymmetryMode;
  snapToGrid: boolean;
  pressure: boolean;
  pressureCurve: 'linear' | 'ease-in' | 'ease-out' | 'custom';
  pressureOpacity: boolean;
  stabilization: number;
  shapeFill: boolean;
}

interface ShapeState {
  kind: 'line' | 'arrow' | 'rect' | 'ellipse';
  startX: number;
  startY: number;
  line?: fabric.Line;
  head?: fabric.Triangle;
  rect?: fabric.Rect;
  ellipse?: fabric.Ellipse;
}

interface HistoryState {
  stack: string[];
  index: number;
}

interface LassoState {
  points: PointLike[];
  preview: fabric.Polyline;
}

const FALLBACK_FONTS = [
  'Segoe UI',
  'Segoe UI Variable',
  'Arial',
  'Bahnschrift',
  'Calibri',
  'Cambria',
  'Candara',
  'Comic Sans MS',
  'Consolas',
  'Courier New',
  'Georgia',
  'Impact',
  'Lucida Console',
  'Palatino Linotype',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
];

/** Propiedades personalizadas que viajan con el JSON del lienzo. */
const SERIALIZED_PROPS = ['layerId', 'baseOpacity'];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function isLightColor(hex: string) {
  const value = hex.replace('#', '');
  if (value.length !== 6) return true;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

function hexToRgba(hex: string, alpha: number) {
  const value = hex.replace('#', '');
  if (value.length !== 6) return hex;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace('#', '');
  if (value.length !== 6) return { r: 15, g: 23, b: 42 };
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number) {
  const channel = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

function isTextObject(object: fabric.Object | null | undefined) {
  if (!object) return false;
  return object.type === 'textbox' || object.type === 'i-text' || object.type === 'text';
}

/**
 * Mosaico procedural para el pincel de grafito ('pencil') y acuarela
 * ('watercolor'). Se usa como `source` de fabric.PatternBrush.
 */
function makeGrainTile(
  rgb: { r: number; g: number; b: number },
  kind: 'pencil' | 'watercolor',
  opacity: number,
): HTMLCanvasElement {
  const size = kind === 'pencil' ? 28 : 56;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext('2d');
  if (!ctx) return tile;

  const { r, g, b } = rgb;
  ctx.clearRect(0, 0, size, size);

  if (kind === 'pencil') {
    for (let i = 0; i < 110; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 1.2 + Math.random() * 4.6;
      const angle = -Math.PI / 5 + (Math.random() - 0.5) * 0.9;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.14 + Math.random() * 0.42) * opacity})`;
      ctx.lineWidth = 0.35 + Math.random() * 0.75;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.stroke();
    }
    for (let i = 0; i < 46; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const radius = 0.3 + Math.random() * 1.05;
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.4 + Math.random() * 0.5) * opacity})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    return tile;
  }

  for (let i = 0; i < 8; i += 1) {
    const x = size / 2 + (Math.random() - 0.5) * size * 0.55;
    const y = size / 2 + (Math.random() - 0.5) * size * 0.55;
    const radius = 5 + Math.random() * (size * 0.34);
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.34 * opacity})`);
    gradient.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${0.16 * opacity})`);
    gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  return tile;
}

/** Fondo con color sólido o patrón de cuadrícula/puntos exportable. */
function makeBackground(settings: BoardSettings): string | fabric.Pattern {
  if (!settings.grid_enabled || settings.grid_type === 'none') {
    return settings.background_color;
  }

  const step = Math.max(8, Math.min(80, settings.grid_size));
  const tile = document.createElement('canvas');
  tile.width = step;
  tile.height = step;
  const ctx = tile.getContext('2d');
  if (!ctx) return settings.background_color;

  const light = isLightColor(settings.background_color);
  const lineColor = light ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.12)';
  const dotColor = light ? 'rgba(15, 23, 42, 0.22)' : 'rgba(255, 255, 255, 0.24)';

  ctx.fillStyle = settings.background_color;
  ctx.fillRect(0, 0, step, step);

  if (settings.grid_type === 'dots') {
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(step / 2, step / 2, Math.max(1, step / 40), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(step - 0.5, 0);
    ctx.lineTo(step - 0.5, step);
    ctx.moveTo(0, step - 0.5);
    ctx.lineTo(step, step - 0.5);
    ctx.stroke();
  }

  return new fabric.Pattern({ source: tile as unknown as HTMLImageElement, repeat: 'repeat' });
}

function snapPoint(point: PointLike, step: number): PointLike {
  if (step <= 0) return point;
  return { x: Math.round(point.x / step) * step, y: Math.round(point.y / step) * step };
}

function layerIndex(layers: Layer[], id?: string) {
  if (!id) return -1;
  return layers.findIndex((layer) => layer.id === id);
}

/** Inserta el objeto justo encima del bloque de su capa lógica. */
function addToLayer(
  canvas: fabric.Canvas,
  object: fabric.Object,
  layerId: string,
  layers: Layer[],
) {
  (object as LayerObject).layerId = layerId;
  const rank = layerIndex(layers, layerId);
  const objects = canvas.getObjects();
  let index = objects.length;
  for (let i = objects.length - 1; i >= 0; i -= 1) {
    const other = layerIndex(layers, (objects[i] as LayerObject).layerId);
    if (other <= rank) {
      index = i + 1;
      break;
    }
    index = i;
  }
  canvas.insertAt(object, index, false);
}

/** Reagrupa los objetos para que el orden visual siga el orden de capas. */
function sortObjectsByLayer(canvas: fabric.Canvas, layers: Layer[]) {
  const objects = canvas.getObjects().slice();
  const sorted = objects
    .map((object, index) => ({
      object,
      index,
      rank: layerIndex(layers, (object as LayerObject).layerId),
    }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.object);

  if (sorted.every((object, index) => objects[index] === object)) return;
  // Reasignación directa: evita disparar object:added/removed por cada objeto.
  (canvas as unknown as { _objects: fabric.Object[] })._objects = sorted;
  canvas.requestRenderAll();
}

/**
 * Aplica opacidad, fusión, bloqueo y visibilidad de cada capa lógica a sus
 * objetos. Se vuelve a llamar después de undo/redo para que el estado de capas
 * nunca se pierda al reconstruir el lienzo.
 */
function applyLayerStyles(canvas: fabric.Canvas, layers: Layer[]) {
  canvas.getObjects().forEach((object) => {
    const record = object as LayerObject;
    const layer = layers.find((entry) => entry.id === record.layerId);
    if (!layer) return;
    if (record.baseOpacity === undefined) {
      record.baseOpacity = object.opacity ?? 1;
    }
    const opacity = clamp((record.baseOpacity ?? 1) * (layer.opacity ?? 1), 0, 1);
    object.set({
      visible: layer.visible,
      selectable: !layer.locked,
      evented: !layer.locked,
      lockMovementX: layer.locked,
      lockMovementY: layer.locked,
      opacity,
      globalCompositeOperation: layer.blend_mode ?? 'source-over',
    });
  });
  canvas.requestRenderAll();
}

function symmetryCenter(canvas: fabric.Canvas, settings: BoardSettings): PointLike {
  if (settings.size.mode === 'finite') {
    return { x: settings.size.dims.width / 2, y: settings.size.dims.height / 2 };
  }
  const vpt = canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0];
  const zoom = canvas.getZoom();
  return {
    x: (canvas.getWidth() / 2 - vpt[4]) / zoom,
    y: (canvas.getHeight() / 2 - vpt[5]) / zoom,
  };
}

/** Clona un objeto reflejado según el modo de simetría. */
function mirrorObject(
  source: fabric.Object,
  mode: SymmetryMode,
  center: PointLike,
  callback: (clones: fabric.Object[]) => void,
) {
  if (mode === 'off') {
    callback([]);
    return;
  }
  const variants: Array<{ sx: number; sy: number }> = [];
  if (mode === 'vertical' || mode === 'both') variants.push({ sx: -1, sy: 1 });
  if (mode === 'horizontal' || mode === 'both') variants.push({ sx: 1, sy: -1 });
  if (mode === 'both') variants.push({ sx: -1, sy: -1 });

  const clones: fabric.Object[] = [];
  let pending = variants.length;
  variants.forEach(({ sx, sy }) => {
    source.clone((clone: fabric.Object) => {
      clone.set({
        left: sx === -1 ? 2 * center.x - (source.left ?? 0) : source.left,
        top: sy === -1 ? 2 * center.y - (source.top ?? 0) : source.top,
        scaleX: (source.scaleX ?? 1) * sx,
        scaleY: (source.scaleY ?? 1) * sy,
      });
      clone.setCoords();
      clones.push(clone);
      pending -= 1;
      if (pending === 0) callback(clones);
    }, SERIALIZED_PROPS);
  });
}

function pointInPolygon(point: PointLike, polygon: PointLike[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersects =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || Number.EPSILON) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function startShape(
  canvas: fabric.Canvas,
  point: PointLike,
  config: ToolConfig,
  layers: Layer[],
): ShapeState {
  const common: Record<string, unknown> = {
    stroke: config.color,
    strokeWidth: config.size,
    fill: config.shapeFill ? hexToRgba(config.color, 0.22) : 'transparent',
    opacity: config.opacity,
    baseOpacity: config.opacity,
    strokeUniform: true,
    selectable: true,
    evented: true,
    layerId: config.activeLayer,
  };

  if (config.tool === 'line') {
    const line = new fabric.Line([point.x, point.y, point.x, point.y], common as never);
    addToLayer(canvas, line, config.activeLayer, layers);
    return { kind: 'line', startX: point.x, startY: point.y, line };
  }

  if (config.tool === 'arrow') {
    const line = new fabric.Line([point.x, point.y, point.x, point.y], common as never);
    const head = new fabric.Triangle({
      left: point.x,
      top: point.y,
      width: 12 + config.size * 2,
      height: 12 + config.size * 2,
      fill: config.color,
      opacity: config.opacity,
      baseOpacity: config.opacity,
      originX: 'center',
      originY: 'center',
      angle: 0,
      layerId: config.activeLayer,
    } as never);
    addToLayer(canvas, line, config.activeLayer, layers);
    addToLayer(canvas, head, config.activeLayer, layers);
    return { kind: 'arrow', startX: point.x, startY: point.y, line, head };
  }

  if (config.tool === 'rect') {
    const rect = new fabric.Rect({
      ...common,
      left: point.x,
      top: point.y,
      width: 0,
      height: 0,
    } as never);
    addToLayer(canvas, rect, config.activeLayer, layers);
    return { kind: 'rect', startX: point.x, startY: point.y, rect };
  }

  const ellipse = new fabric.Ellipse({
    ...common,
    left: point.x,
    top: point.y,
    rx: 0,
    ry: 0,
  } as never);
  addToLayer(canvas, ellipse, config.activeLayer, layers);
  return { kind: 'ellipse', startX: point.x, startY: point.y, ellipse };
}

function updateShape(shape: ShapeState, point: PointLike) {
  if (shape.kind === 'line' || shape.kind === 'arrow') {
    shape.line?.set({ x2: point.x, y2: point.y });
    shape.line?.setCoords();
    if (shape.head) {
      const angle =
        (Math.atan2(point.y - shape.startY, point.x - shape.startX) * 180) / Math.PI;
      shape.head.set({ left: point.x, top: point.y, angle: angle + 90 });
      shape.head.setCoords();
    }
    return;
  }

  const left = Math.min(shape.startX, point.x);
  const top = Math.min(shape.startY, point.y);
  const width = Math.abs(point.x - shape.startX);
  const height = Math.abs(point.y - shape.startY);

  if (shape.rect) {
    shape.rect.set({ left, top, width, height });
    shape.rect.setCoords();
  }
  if (shape.ellipse) {
    shape.ellipse.set({ left, top, rx: width / 2, ry: height / 2 });
    shape.ellipse.setCoords();
  }
}

/** Elimina figuras diminutas y devuelve las que siguen en el lienzo. */
function finalizeShape(canvas: fabric.Canvas, shape: ShapeState): fabric.Object[] {
  const remove = (object?: fabric.Object) => {
    if (object) canvas.remove(object);
  };
  const candidates: fabric.Object[] = [];

  if (shape.kind === 'arrow') {
    if (shape.line) candidates.push(shape.line);
    if (shape.head) candidates.push(shape.head);
    const length = Math.hypot(
      (shape.line?.x2 ?? 0) - (shape.line?.x1 ?? 0),
      (shape.line?.y2 ?? 0) - (shape.line?.y1 ?? 0),
    );
    if (length < 5) {
      remove(shape.line);
      remove(shape.head);
      return [];
    }
  } else if (shape.kind === 'line') {
    if (shape.line) candidates.push(shape.line);
    const length = Math.hypot(
      (shape.line?.x2 ?? 0) - (shape.line?.x1 ?? 0),
      (shape.line?.y2 ?? 0) - (shape.line?.y1 ?? 0),
    );
    if (length < 5) {
      remove(shape.line);
      return [];
    }
  } else if (shape.rect) {
    candidates.push(shape.rect);
    if ((shape.rect.width ?? 0) < 3 && (shape.rect.height ?? 0) < 3) {
      remove(shape.rect);
      return [];
    }
  } else if (shape.ellipse) {
    candidates.push(shape.ellipse);
    if ((shape.ellipse.rx ?? 0) * 2 < 3 && (shape.ellipse.ry ?? 0) * 2 < 3) {
      remove(shape.ellipse);
      return [];
    }
  }

  canvas.requestRenderAll();
  return candidates.filter((object) => canvas.getObjects().includes(object));
}

interface WhiteboardProps {
  board: Board;
  onBack: () => void;
  onBoardUpdated: (board: Board) => void;
}

export function Whiteboard({ board, onBack, onBoardUpdated }: WhiteboardProps) {
  const { t, language } = useT();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const languageRef = useRef(language);
  languageRef.current = language;

  const [settings, setSettings] = useState<BoardSettings>(board.settings);
  const [layers, setLayers] = useState<Layer[]>(
    board.layers.length
      ? board.layers
      : [
          {
            id: 'layer-1',
            name: language === 'es' ? 'Capa 1' : 'Layer 1',
            locked: false,
            visible: true,
            opacity: 1,
            blend_mode: 'source-over',
          },
        ],
  );
  const [activeLayer, setActiveLayer] = useState(board.layers[0]?.id ?? 'layer-1');

  const [tool, setTool] = useState<Tool>(() => useSettingsStore.getState().defaultTool);
  const [color, setColor] = useState('#0f172a');
  const [size, setSize] = useState(() => useSettingsStore.getState().brush.size);
  const [opacity, setOpacity] = useState(() => useSettingsStore.getState().brush.opacity);
  const [texture, setTexture] = useState<BrushTexture>(
    () => useSettingsStore.getState().brush.texture,
  );
  const [stabilization, setStabilization] = useState(
    () => useSettingsStore.getState().brush.stabilization,
  );
  const [pressure, setPressure] = useState(() => useSettingsStore.getState().brush.pressure);
  const [shapeFill, setShapeFill] = useState(false);

  const symmetry = useSettingsStore((state) => state.symmetry);
  const setSymmetry = useSettingsStore((state) => state.setSymmetry);
  const snapToGrid = useSettingsStore((state) => state.brush.snapToGrid);
  const pressureCurve = useSettingsStore((state) => state.brush.pressureCurve);
  const pressureOpacity = useSettingsStore((state) => state.brush.pressureOpacity);
  const setBrushDefault = useSettingsStore((state) => state.setBrushDefault);
  const pushRecentColor = useSettingsStore((state) => state.pushRecentColor);
  const recentColors = useSettingsStore((state) => state.recentColors);
  const showHints = useSettingsStore((state) => state.showHints);
  const autosaveSeconds = useSettingsStore((state) => state.autosaveSeconds);

  const [fontFamily, setFontFamily] = useState(
    () => useSettingsStore.getState().textDefaults.fontFamily,
  );
  const [fontSize, setFontSize] = useState(
    () => useSettingsStore.getState().textDefaults.fontSize,
  );
  const [bold, setBold] = useState(() => useSettingsStore.getState().textDefaults.bold);
  const [italic, setItalic] = useState(() => useSettingsStore.getState().textDefaults.italic);
  const [underline, setUnderline] = useState(
    () => useSettingsStore.getState().textDefaults.underline,
  );
  const [strikethrough, setStrikethrough] = useState(false);
  const [letterSpacing, setLetterSpacing] = useState(0);
  const [lineHeight, setLineHeight] = useState(1.16);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [fonts, setFonts] = useState<string[]>(FALLBACK_FONTS);

  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const statusRef = useRef<SaveStatus>('saved');
  const [ready, setReady] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [layersOpen, setLayersOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasSelection, setHasSelection] = useState(false);
  const [layerPendingDelete, setLayerPendingDelete] = useState<Layer | null>(null);

  // Nuevo estado de UI (Liquid Glass / herramientas avanzadas)
  const [brushOpen, setBrushOpen] = useState(false);
  const [laserActive, setLaserActive] = useState(false);
  const [stickyActive, setStickyActive] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const [immersive, setImmersive] = useState(false);

  const [eraserType, setEraserType] = useState<'soft' | 'hard' | 'vector'>('soft');
  const [handedness, setHandedness] = useState<'left' | 'right'>('right');

  const toggleAlphaLock = (id: string) => {
    const next = layers.map((layer) =>
      layer.id === id ? { ...layer, alphaLock: !layer.alphaLock } : layer,
    );
    setLayers(next);
    layersRef.current = next;
    setStatus('dirty');
  };

  // Inmersivo: al activar, ocultar paneles; al desactivar, restaurar.
  useEffect(() => {
    const root = document.documentElement;
    if (immersive) {
      root.dataset.immersive = 'true';
    } else {
      root.dataset.immersive = 'false';
    }
  }, [immersive]);

  const boardRef = useRef(board);
  const settingsRef = useRef(settings);
  const layersRef = useRef(layers);
  const toolRef = useRef<ToolConfig>({
    tool,
    color,
    size,
    opacity,
    texture,
    fontFamily,
    fontSize,
    bold,
    italic,
    underline,
    strikethrough,
    letterSpacing,
    lineHeight,
    textAlign,
    activeLayer,
    symmetry,
    snapToGrid,
    pressure,
    pressureCurve,
    pressureOpacity,
    stabilization,
    shapeFill,
  });

  const historyRef = useRef<HistoryState>({ stack: [], index: -1 });
  const historyLock = useRef(false);
  const historyTimerRef = useRef<number | null>(null);
  const panModeRef = useRef(false);
  const clipboardRef = useRef<Record<string, unknown>[]>([]);
  const pasteOffsetRef = useRef(24);
  const exportingRef = useRef(false);

  const pushHistory = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas || historyLock.current) return;
    const json = JSON.stringify(canvas.toJSON(SERIALIZED_PROPS));
    const history = historyRef.current;
    if (history.stack[history.index] === json) return;
    history.stack = history.stack.slice(0, history.index + 1);
    history.stack.push(json);
    const limit = useSettingsStore.getState().maxHistory;
    if (history.stack.length > limit) {
      history.stack.splice(0, history.stack.length - limit);
    }
    history.index = history.stack.length - 1;
    setHistoryVersion((value) => value + 1);
  }, []);

  const pushHistoryDebounced = useCallback(() => {
    if (historyTimerRef.current !== null) window.clearTimeout(historyTimerRef.current);
    historyTimerRef.current = window.setTimeout(() => {
      historyTimerRef.current = null;
      pushHistory();
    }, 260);
  }, [pushHistory]);

  const applyHistory = useCallback((json: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    historyLock.current = true;
    canvas.loadFromJSON(json, () => {
      const defaultLayer = layersRef.current[0]?.id ?? 'layer-1';
      canvas.getObjects().forEach((object) => {
        if (!(object as LayerObject).layerId) {
          (object as LayerObject).layerId = defaultLayer;
        }
      });
      // El fondo depende de los ajustes actuales, no del snapshot.
      canvas.backgroundColor = makeBackground(settingsRef.current);
      // Reaplica bloqueo, visibilidad, opacidad y fusión de cada capa.
      applyLayerStyles(canvas, layersRef.current);
      canvas.requestRenderAll();
      historyLock.current = false;
      setHistoryVersion((value) => value + 1);
    });
  }, []);

  const undo = useCallback(() => {
    const history = historyRef.current;
    if (history.index <= 0) return;
    history.index -= 1;
    applyHistory(history.stack[history.index]);
    setStatus('dirty');
  }, [applyHistory]);

  const redo = useCallback(() => {
    const history = historyRef.current;
    if (history.index >= history.stack.length - 1) return;
    history.index += 1;
    applyHistory(history.stack[history.index]);
    setStatus('dirty');
  }, [applyHistory]);

  const handleSave = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    setStatus('saving');
    const updated: Board = {
      ...boardRef.current,
      settings: settingsRef.current,
      layers: layersRef.current,
      json: JSON.stringify(canvas.toJSON(SERIALIZED_PROPS)),
      updated_at: Date.now(),
    };
    try {
      await saveBoard(updated);
      await clearRecovery(updated.id);
      boardRef.current = updated;
      onBoardUpdated(updated);
      setStatus('saved');
    } catch (error) {
      console.error('No se pudo guardar la pizarra:', error);
      setStatus('dirty');
    }
  }, [onBoardUpdated]);

  const copySelection = useCallback(() => {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!active) return;
    const objects =
      active.type === 'activeSelection'
        ? (active as fabric.ActiveSelection).getObjects()
        : [active];
    clipboardRef.current = objects.map((object) => object.toObject(SERIALIZED_PROPS));
    pasteOffsetRef.current = 24;
  }, []);

  const pasteInternal = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas || clipboardRef.current.length === 0) return;
    const offset = pasteOffsetRef.current;
    pasteOffsetRef.current += 24;
    fabric.util.enlivenObjects(
      clipboardRef.current,
      (objects: fabric.Object[]) => {
        objects.forEach((object: fabric.Object) => {
          object.set({ left: (object.left ?? 0) + offset, top: (object.top ?? 0) + offset });
          object.setCoords();
          addToLayer(
            canvas,
            object,
            (object as LayerObject).layerId ?? toolRef.current.activeLayer,
            layersRef.current,
          );
        });
        applyLayerStyles(canvas, layersRef.current);
        canvas.requestRenderAll();
        pushHistory();
      },
      fabric as unknown as string,
    );
  }, [pushHistory]);

  const deleteSelection = useCallback(() => {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !active) return;
    if (active.type === 'activeSelection') {
      (active as fabric.ActiveSelection)
        .getObjects()
        .forEach((object) => canvas.remove(object));
    } else {
      canvas.remove(active);
    }
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setHasSelection(false);
    pushHistory();
  }, [pushHistory]);

  const selectAll = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const objects = canvas.getObjects().filter((object) => object.selectable && object.visible);
    if (objects.length === 0) return;
    canvas.discardActiveObject();
    const selection = new fabric.ActiveSelection(objects, { canvas });
    canvas.setActiveObject(selection);
    canvas.requestRenderAll();
    setHasSelection(true);
  }, []);

  const duplicateSelection = useCallback(() => {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !active) return;
    const objects =
      active.type === 'activeSelection'
        ? (active as fabric.ActiveSelection).getObjects()
        : [active];
    const serialized = objects.map((object) => object.toObject(SERIALIZED_PROPS));
    fabric.util.enlivenObjects(
      serialized,
      (clones: fabric.Object[]) => {
        clones.forEach((clone) => {
          clone.set({ left: (clone.left ?? 0) + 18, top: (clone.top ?? 0) + 18 });
          clone.setCoords();
          addToLayer(
            canvas,
            clone,
            (clone as LayerObject).layerId ?? toolRef.current.activeLayer,
            layersRef.current,
          );
        });
        canvas.discardActiveObject();
        if (clones.length > 1) {
          const selection = new fabric.ActiveSelection(clones, { canvas });
          canvas.setActiveObject(selection);
        } else if (clones[0]) {
          canvas.setActiveObject(clones[0]);
        }
        applyLayerStyles(canvas, layersRef.current);
        canvas.requestRenderAll();
        setHasSelection(clones.length > 0);
        pushHistory();
      },
      fabric as unknown as string,
    );
  }, [pushHistory]);

  const addImage = useCallback(
    (dataUrl: string) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      fabric.Image.fromURL(dataUrl, (image) => {
        if (!image) return;
        const maxWidth = Math.max(240, canvas.getWidth() * 0.55);
        if ((image.width ?? 0) > maxWidth) image.scaleToWidth(maxWidth);
        image.set({ left: 80, top: 80 });
        (image as LayerObject).baseOpacity = 1;
        addToLayer(canvas, image, toolRef.current.activeLayer, layersRef.current);
        applyLayerStyles(canvas, layersRef.current);
        canvas.setActiveObject(image);
        canvas.requestRenderAll();
        setHasSelection(true);
        pushHistory();
      });
    },
    [pushHistory],
  );

  const commandRef = useRef({
    undo: () => undefined as void,
    redo: () => undefined as void,
    save: () => undefined as void,
    copy: () => undefined as void,
    paste: () => undefined as void,
    remove: () => undefined as void,
    selectAll: () => undefined as void,
    duplicate: () => undefined as void,
  });

  const canUndo = useMemo(() => {
    void historyVersion;
    return historyRef.current.index > 0;
  }, [historyVersion]);

  const canRedo = useMemo(() => {
    void historyVersion;
    const history = historyRef.current;
    return history.index < history.stack.length - 1;
  }, [historyVersion]);

  boardRef.current = board;
  settingsRef.current = settings;
  layersRef.current = layers;
  statusRef.current = status;

  toolRef.current = {
    tool,
    color,
    size,
    opacity,
    texture,
    fontFamily,
    fontSize,
    bold,
    italic,
    underline,
    strikethrough,
    letterSpacing,
    lineHeight,
    textAlign,
    activeLayer,
    symmetry,
    snapToGrid,
    pressure,
    pressureCurve,
    pressureOpacity,
    stabilization,
    shapeFill,
  };

  commandRef.current = {
    undo,
    redo,
    save: () => {
      void handleSave();
    },
    copy: copySelection,
    paste: pasteInternal,
    remove: deleteSelection,
    selectAll,
    duplicate: duplicateSelection,
  };

  const updateTextDefault = useCallback(
    <K extends keyof TextDefaults>(key: K, value: TextDefaults[K]) => {
      useSettingsStore.getState().setTextDefault(key, value);
    },
    [],
  );

  const selectionTargets = useCallback((): fabric.Object[] => {
    const active = fabricRef.current?.getActiveObject();
    if (!active) return [];
    return active.type === 'activeSelection'
      ? (active as fabric.ActiveSelection).getObjects()
      : [active];
  }, []);

  /** Aplica un cambio solo cuando el usuario edita una propiedad. */
  const applyToSelection = useCallback(
    (apply: (object: fabric.Object) => void) => {
      const canvas = fabricRef.current;
      const targets = selectionTargets();
      if (!canvas || targets.length === 0) return;
      targets.forEach(apply);
      canvas.requestRenderAll();
      setStatus('dirty');
      pushHistoryDebounced();
    },
    [pushHistoryDebounced, selectionTargets],
  );

  const handleColor = useCallback(
    (value: string) => {
      setColor(value);
      pushRecentColor(value);
      applyToSelection((object) => {
        if (isTextObject(object)) {
          object.set({ fill: value });
          return;
        }
        const hasFill = object.fill && object.fill !== 'transparent';
        object.set({
          stroke: value,
          ...(hasFill && object.type !== 'line' && object.type !== 'path'
            ? { fill: hexToRgba(value, 0.22) }
            : {}),
        });
      });
    },
    [applyToSelection, pushRecentColor],
  );

  const handleSize = useCallback(
    (value: number) => {
      setSize(value);
      applyToSelection((object) => {
        if (!isTextObject(object)) object.set({ strokeWidth: value });
      });
    },
    [applyToSelection],
  );

  const handleOpacity = useCallback(
    (value: number) => {
      setOpacity(value);
      applyToSelection((object) => {
        const record = object as LayerObject;
        record.baseOpacity = value;
        const layer = layersRef.current.find((entry) => entry.id === record.layerId);
        object.set({ opacity: clamp(value * (layer?.opacity ?? 1), 0, 1) });
      });
    },
    [applyToSelection],
  );

  const handleShapeFill = useCallback(
    (value: boolean) => {
      setShapeFill(value);
      applyToSelection((object) => {
        if (isTextObject(object) || object.type === 'line' || object.type === 'path') return;
        object.set({ fill: value ? hexToRgba(color, 0.22) : 'transparent' });
      });
    },
    [applyToSelection, color],
  );

  const handleFontFamily = useCallback(
    (value: string) => {
      setFontFamily(value);
      updateTextDefault('fontFamily', value);
      applyToSelection((object) => {
        if (isTextObject(object)) (object as fabric.Textbox).set({ fontFamily: value });
      });
    },
    [applyToSelection, updateTextDefault],
  );

  const handleFontSize = useCallback(
    (value: number) => {
      const next = Number.isFinite(value) ? Math.max(8, Math.min(160, Math.round(value))) : 24;
      setFontSize(next);
      updateTextDefault('fontSize', next);
      applyToSelection((object) => {
        if (isTextObject(object)) (object as fabric.Textbox).set({ fontSize: next });
      });
    },
    [applyToSelection, updateTextDefault],
  );

  const handleBold = useCallback(
    (value: boolean) => {
      setBold(value);
      updateTextDefault('bold', value);
      applyToSelection((object) => {
        if (isTextObject(object)) {
          (object as fabric.Textbox).set({ fontWeight: value ? 'bold' : 'normal' });
        }
      });
    },
    [applyToSelection, updateTextDefault],
  );

  const handleItalic = useCallback(
    (value: boolean) => {
      setItalic(value);
      updateTextDefault('italic', value);
      applyToSelection((object) => {
        if (isTextObject(object)) {
          (object as fabric.Textbox).set({ fontStyle: value ? 'italic' : 'normal' });
        }
      });
    },
    [applyToSelection, updateTextDefault],
  );

  const handleUnderline = useCallback(
    (value: boolean) => {
      setUnderline(value);
      updateTextDefault('underline', value);
      applyToSelection((object) => {
        if (isTextObject(object)) (object as fabric.Textbox).set({ underline: value });
      });
    },
    [applyToSelection, updateTextDefault],
  );

  const handleStrikethrough = useCallback(
    (value: boolean) => {
      setStrikethrough(value);
      applyToSelection((object) => {
        if (isTextObject(object)) (object as fabric.Textbox).set({ linethrough: value });
      });
    },
    [applyToSelection],
  );

  const handleLetterSpacing = useCallback(
    (value: number) => {
      setLetterSpacing(value);
      applyToSelection((object) => {
        if (isTextObject(object)) (object as fabric.Textbox).set({ charSpacing: value * 10 });
      });
    },
    [applyToSelection],
  );

  const handleLineHeight = useCallback(
    (value: number) => {
      setLineHeight(value);
      applyToSelection((object) => {
        if (isTextObject(object)) (object as fabric.Textbox).set({ lineHeight: value });
      });
    },
    [applyToSelection],
  );

  const handleTextAlign = useCallback(
    (value: 'left' | 'center' | 'right') => {
      setTextAlign(value);
      applyToSelection((object) => {
        if (isTextObject(object)) (object as fabric.Textbox).set({ textAlign: value });
      });
    },
    [applyToSelection],
  );

  const handleBoardSettingsChange = useCallback((next: BoardSettings) => {
    setSettings(next);
    settingsRef.current = next;
    const canvas = fabricRef.current;
    if (canvas) {
      canvas.backgroundColor = makeBackground(next);
      canvas.requestRenderAll();
    }
    setStatus('dirty');
  }, []);

  const handleSymmetry = useCallback(
    (value: SymmetryMode) => {
      setSymmetry(value);
    },
    [setSymmetry],
  );

  const handleSnapToGrid = useCallback(
    (value: boolean) => {
      setBrushDefault('snapToGrid', value);
    },
    [setBrushDefault],
  );

  // ---------------------------------------------------------------
  // Inicialización del lienzo Fabric.js
  // ---------------------------------------------------------------
  useEffect(() => {
    const element = canvasElRef.current;
    const container = containerRef.current;
    if (!element || !container) return;

    const initialBoard = boardRef.current;
    const canvas = new fabric.Canvas(element, {
      width: Math.max(1, container.clientWidth),
      height: Math.max(1, container.clientHeight),
      backgroundColor: makeBackground(settingsRef.current),
      preserveObjectStacking: true,
      selection: true,
      stopContextMenu: true,
      fireRightClick: false,
    });
    fabricRef.current = canvas;
    setReady(false);

    const defaultLayer = layersRef.current[0]?.id ?? 'layer-1';
    let disposed = false;
    let panning = false;
    let panStart = { x: 0, y: 0 };
    let shape: ShapeState | null = null;
    let lasso: LassoState | null = null;

    const resize = () => {
      canvas.setDimensions({
        width: Math.max(1, container.clientWidth),
        height: Math.max(1, container.clientHeight),
      });
      canvas.requestRenderAll();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const markDirty = () => {
      setStatus('dirty');
      pushHistory();
    };

    const isLayerLocked = (object?: fabric.Object | null) => {
      const layerId = (object as LayerObject | null | undefined)?.layerId;
      if (!layerId) return false;
      return layersRef.current.some((layer) => layer.id === layerId && layer.locked);
    };

    const activeLayerLocked = () => {
      const layer = layersRef.current.find(
        (entry) => entry.id === toolRef.current.activeLayer,
      );
      return layer?.locked === true;
    };

    const eraseAt = (event: MouseEvent) => {
      const target = canvas.findTarget(event, false);
      if (target && !isLayerLocked(target)) {
        canvas.remove(target);
        canvas.requestRenderAll();
        pushHistory();
      }
    };

    const createText = (point: PointLike, config: ToolConfig) => {
      const placeholder = languageRef.current === 'es' ? 'Texto' : 'Text';
      const text = new fabric.Textbox(placeholder, {
        left: point.x,
        top: point.y,
        width: 320,
        fontFamily: config.fontFamily,
        fontSize: config.fontSize,
        fontWeight: config.bold ? 'bold' : 'normal',
        fontStyle: config.italic ? 'italic' : 'normal',
        underline: config.underline,
        linethrough: config.strikethrough,
        charSpacing: config.letterSpacing * 10,
        lineHeight: config.lineHeight,
        textAlign: config.textAlign,
        fill: config.color,
        opacity: config.opacity,
        baseOpacity: config.opacity,
        editable: true,
        layerId: config.activeLayer,
      } as never);
      addToLayer(canvas, text, config.activeLayer, layersRef.current);
      applyLayerStyles(canvas, layersRef.current);
      canvas.setActiveObject(text);
      // Entrar en edición tras el gesto actual para que Fabric no la cierre.
      window.setTimeout(() => {
        if (!canvas.getObjects().includes(text)) return;
        canvas.setActiveObject(text);
        text.enterEditing();
        text.selectAll();
        canvas.requestRenderAll();
      }, 60);
    };

    const fillTarget = (event: MouseEvent) => {
      const target = canvas.findTarget(event, false);
      if (!target || isLayerLocked(target)) return;
      const config = toolRef.current;
      if (isTextObject(target)) {
        target.set({ fill: config.color });
      } else if (target.type === 'line' || target.type === 'path') {
        target.set({ stroke: config.color });
      } else {
        target.set({ fill: hexToRgba(config.color, 0.35) });
      }
      target.setCoords();
      canvas.requestRenderAll();
      pushHistory();
    };

    const pickColor = (event: MouseEvent) => {
      const lower = (canvas as unknown as { lowerCanvasEl: HTMLCanvasElement }).lowerCanvasEl;
      const context = lower.getContext('2d', { willReadFrequently: true });
      if (!context) return;
      const ratioX = lower.width / Math.max(1, canvas.getWidth());
      const ratioY = lower.height / Math.max(1, canvas.getHeight());
      const x = Math.round(event.offsetX * ratioX);
      const y = Math.round(event.offsetY * ratioY);
      try {
        const data = context.getImageData(x, y, 1, 1).data;
        const hex =
          data[3] === 0
            ? settingsRef.current.background_color
            : rgbToHex(data[0], data[1], data[2]);
        setColor(hex);
        useSettingsStore.getState().pushRecentColor(hex);
      } catch (error) {
        console.error('No se pudo leer el color del lienzo:', error);
      }
      setTool('select');
    };

    const onPathCreated = (event: fabric.IEvent) => {
      const path = (event as unknown as { path: fabric.Path & LayerObject }).path;
      if (!path) return;
      const config = toolRef.current;
      if (isLayerLocked(path)) {
        canvas.remove(path);
        canvas.requestRenderAll();
        return;
      }
      path.layerId = config.activeLayer;
      path.baseOpacity = 1;
      path.set({ strokeUniform: true });
      if (config.symmetry !== 'off') {
        const center = symmetryCenter(canvas, settingsRef.current);
        mirrorObject(path, config.symmetry, center, (clones) => {
          clones.forEach((clone) =>
            addToLayer(canvas, clone, config.activeLayer, layersRef.current),
          );
          sortObjectsByLayer(canvas, layersRef.current);
          applyLayerStyles(canvas, layersRef.current);
          canvas.requestRenderAll();
          markDirty();
        });
      }
      sortObjectsByLayer(canvas, layersRef.current);
      applyLayerStyles(canvas, layersRef.current);
      markDirty();
    };

    const onSelection = () => {
      setHasSelection(Boolean(canvas.getActiveObject()));
    };

    const drawBounds = () => {
      if (exportingRef.current) return;
      if (!useSettingsStore.getState().showPageBounds) return;
      const current = settingsRef.current;
      if (current.size.mode !== 'finite') return;
      const context = canvas.getContext();
      const currentZoom = canvas.getZoom();
      context.save();
      context.strokeStyle = isLightColor(current.background_color)
        ? 'rgba(15, 23, 42, 0.22)'
        : 'rgba(255, 255, 255, 0.24)';
      context.lineWidth = 1 / currentZoom;
      context.setLineDash([6 / currentZoom, 6 / currentZoom]);
      context.strokeRect(0, 0, current.size.dims.width, current.size.dims.height);
      context.restore();
    };

    const onMouseDown = (event: fabric.IEvent) => {
      const mouse = event.e as MouseEvent;
      if (panModeRef.current) {
        panning = true;
        panStart = { x: mouse.clientX, y: mouse.clientY };
        canvas.selection = false;
        return;
      }
      const config = toolRef.current;
      if (config.tool === 'select') return;

      if (config.tool === 'eraser') {
        eraseAt(mouse);
        return;
      }
      if (config.tool === 'eyedropper') {
        pickColor(mouse);
        return;
      }
      if (config.tool === 'fill') {
        fillTarget(mouse);
        return;
      }
      if (activeLayerLocked()) return;
      if (config.tool === 'text') {
        createText(canvas.getPointer(mouse), config);
        if (!mouse.shiftKey) setTool('select');
        return;
      }
      if (config.tool === 'lasso') {
        const point = canvas.getPointer(mouse);
        const preview = new fabric.Polyline([point], {
          fill: 'transparent',
          stroke: '#BF5AF2',
          strokeWidth: 1 / canvas.getZoom(),
          strokeDashArray: [4 / canvas.getZoom(), 4 / canvas.getZoom()],
          selectable: false,
          evented: false,
          excludeFromExport: true,
          objectCaching: false,
        } as never);
        lasso = { points: [point], preview };
        canvas.add(preview);
        canvas.requestRenderAll();
        return;
      }
      if (
        config.tool === 'line' ||
        config.tool === 'arrow' ||
        config.tool === 'rect' ||
        config.tool === 'ellipse'
      ) {
        const raw = canvas.getPointer(mouse);
        const point = config.snapToGrid
          ? snapPoint(raw, settingsRef.current.grid_size)
          : raw;
        shape = startShape(canvas, point, config, layersRef.current);
      }
    };

    const onMouseMove = (event: fabric.IEvent) => {
      const mouse = event.e as MouseEvent;
      if (panning) {
        const viewport = canvas.viewportTransform;
        if (!viewport) return;
        viewport[4] += mouse.clientX - panStart.x;
        viewport[5] += mouse.clientY - panStart.y;
        panStart = { x: mouse.clientX, y: mouse.clientY };
        canvas.requestRenderAll();
        return;
      }
      const config = toolRef.current;
      if (config.tool === 'eraser' && mouse.buttons === 1) {
        eraseAt(mouse);
        return;
      }
      if (lasso) {
        const point = canvas.getPointer(mouse);
        const last = lasso.points[lasso.points.length - 1];
        if (Math.hypot(point.x - last.x, point.y - last.y) > 2 / canvas.getZoom()) {
          lasso.points.push(point);
          lasso.preview.set({
            points: lasso.points.map((entry) => new fabric.Point(entry.x, entry.y)),
          });
          lasso.preview.setCoords();
          canvas.requestRenderAll();
        }
        return;
      }
      if (shape) {
        const raw = canvas.getPointer(mouse);
        const point = config.snapToGrid
          ? snapPoint(raw, settingsRef.current.grid_size)
          : raw;
        updateShape(shape, point);
        canvas.requestRenderAll();
      }
    };

    const onMouseUp = (event: fabric.IEvent) => {
      if (panning) {
        panning = false;
        canvas.selection = !panModeRef.current && toolRef.current.tool === 'select';
        return;
      }
      if (lasso) {
        const current = lasso;
        lasso = null;
        canvas.remove(current.preview);
        if (current.points.length > 2) {
          const selected = canvas.getObjects().filter((object) => {
            if (!object.visible || !object.selectable) return false;
            const center = object.getCenterPoint();
            return pointInPolygon(center, current.points);
          });
          if (selected.length > 0) {
            canvas.discardActiveObject();
            const selection = new fabric.ActiveSelection(selected, { canvas });
            canvas.setActiveObject(selection);
            setHasSelection(true);
          }
        }
        canvas.requestRenderAll();
        const keepLasso = (event.e as MouseEvent | undefined)?.shiftKey === true;
        if (!keepLasso) setTool('select');
        return;
      }
      if (shape) {
        const finished = shape;
        shape = null;
        const created = finalizeShape(canvas, finished);
        const config = toolRef.current;
        if (created.length > 0 && config.symmetry !== 'off') {
          const center = symmetryCenter(canvas, settingsRef.current);
          created.forEach((object) => {
            mirrorObject(object, config.symmetry, center, (clones) => {
              clones.forEach((clone) =>
                addToLayer(canvas, clone, config.activeLayer, layersRef.current),
              );
              canvas.requestRenderAll();
            });
          });
        }
        sortObjectsByLayer(canvas, layersRef.current);
        applyLayerStyles(canvas, layersRef.current);
        pushHistory();
        // Tras dibujar, volver a seleccionar (Mayús mantiene la herramienta).
        const keepTool = (event.e as MouseEvent | undefined)?.shiftKey === true;
        if (!keepTool) setTool('select');
      }
    };

    const onWheel = (event: fabric.IEvent) => {
      const wheel = event.e as WheelEvent;
      wheel.preventDefault();
      wheel.stopPropagation();
      if (wheel.ctrlKey || wheel.metaKey) {
        const next = clamp(canvas.getZoom() * Math.pow(0.999, wheel.deltaY), 0.08, 8);
        canvas.zoomToPoint(new fabric.Point(wheel.offsetX, wheel.offsetY), next);
        setZoom(next);
      } else {
        const viewport = canvas.viewportTransform;
        if (!viewport) return;
        viewport[4] -= wheel.deltaX;
        viewport[5] -= wheel.deltaY;
        canvas.requestRenderAll();
      }
    };

    const onBlur = () => {
      if (!panModeRef.current && !panning) return;
      panModeRef.current = false;
      panning = false;
      const current = toolRef.current.tool;
      canvas.isDrawingMode = current === 'pen' || current === 'brush';
      canvas.selection = current === 'select';
      canvas.defaultCursor =
        current === 'select' ? 'default' : current === 'eraser' ? 'cell' : 'crosshair';
      canvas.requestRenderAll();
    };

    const onObjectModified = (event: fabric.IEvent) => {
      const target = event.target as fabric.Object | undefined;
      if (target && toolRef.current.snapToGrid && target.type !== 'activeSelection') {
        const step = settingsRef.current.grid_size;
        target.set({
          left: Math.round((target.left ?? 0) / step) * step,
          top: Math.round((target.top ?? 0) / step) * step,
        });
        target.setCoords();
      }
      markDirty();
    };

    canvas.on('object:modified', onObjectModified);
    canvas.on('editing:exited', markDirty);
    canvas.on('path:created', onPathCreated);
    canvas.on('selection:created', onSelection);
    canvas.on('selection:updated', onSelection);
    canvas.on('selection:cleared', onSelection);
    canvas.on('after:render', drawBounds);
    canvas.on('mouse:down', onMouseDown);
    canvas.on('mouse:move', onMouseMove);
    canvas.on('mouse:up', onMouseUp);
    canvas.on('mouse:wheel', onWheel);
    window.addEventListener('blur', onBlur);

    const load = async () => {
      let json = initialBoard.json;
      let recovered = false;
      try {
        const recovery = await readRecovery(initialBoard.id);
        if (recovery && recovery.trim()) {
          json = recovery;
          recovered = true;
        }
      } catch (error) {
        console.error('No se pudo leer la recuperación:', error);
      }
      if (disposed) return;

      if (json && json.trim()) {
        try {
          historyLock.current = true;
          await new Promise<void>((resolve) => {
            canvas.loadFromJSON(json, () => resolve());
          });
          canvas.getObjects().forEach((object) => {
            if (!(object as LayerObject).layerId) {
              (object as LayerObject).layerId = defaultLayer;
            }
          });
          canvas.backgroundColor = makeBackground(settingsRef.current);
          applyLayerStyles(canvas, layersRef.current);
          canvas.requestRenderAll();
        } catch (error) {
          console.error('No se pudo cargar el lienzo:', error);
        }
        historyLock.current = false;
      }

      if (disposed) return;
      pushHistory();
      setStatus(recovered ? 'recovered' : 'saved');
      setReady(true);
    };

    void load();

    return () => {
      disposed = true;
      observer.disconnect();
      window.removeEventListener('blur', onBlur);
      canvas.off('object:modified', onObjectModified);
      canvas.off('editing:exited', markDirty);
      canvas.off('path:created', onPathCreated);
      canvas.off('selection:created', onSelection);
      canvas.off('selection:updated', onSelection);
      canvas.off('selection:cleared', onSelection);
      canvas.off('after:render', drawBounds);
      canvas.off('mouse:down', onMouseDown);
      canvas.off('mouse:move', onMouseMove);
      canvas.off('mouse:up', onMouseUp);
      canvas.off('mouse:wheel', onWheel);
      canvas.dispose();
      if (fabricRef.current === canvas) fabricRef.current = null;
    };
  }, [board.id, pushHistory]);

  // ---------------------------------------------------------------
  // Configuración del pincel / herramienta activa
  // ---------------------------------------------------------------
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const layer = layers.find((entry) => entry.id === activeLayer);
    const drawing = (tool === 'pen' || tool === 'brush') && !layer?.locked;
    canvas.isDrawingMode = drawing;

    if (drawing) {
      const strokeWidth = tool === 'brush' ? size * 1.4 : size;
      const rgb = hexToRgb(color);
      const decimate = 1 + stabilization / 18;

      if (texture === 'pencil' || texture === 'watercolor') {
        const patternBrush = new fabric.PatternBrush(canvas) as fabric.PatternBrush & {
          source: HTMLCanvasElement;
        };
        patternBrush.source = makeGrainTile(rgb, texture, opacity);
        patternBrush.width =
          texture === 'pencil' ? Math.max(0.9, strokeWidth * 0.8) : strokeWidth * 2.3;
        patternBrush.strokeLineCap = 'round';
        patternBrush.strokeLineJoin = 'round';
        (patternBrush as unknown as { decimate: number }).decimate = decimate;
        canvas.freeDrawingBrush = patternBrush;
      } else if (texture === 'marker') {
        const marker = new fabric.PencilBrush(canvas);
        marker.color = hexToRgba(color, opacity * 0.72);
        marker.width = strokeWidth * 1.9;
        marker.strokeLineCap = 'round';
        marker.strokeLineJoin = 'round';
        marker.decimate = 1.4 + stabilization / 25;
        canvas.freeDrawingBrush = marker;
      } else {
        const smooth = new fabric.PencilBrush(canvas);
        smooth.color = hexToRgba(color, opacity);
        smooth.width = strokeWidth;
        smooth.strokeLineCap = 'round';
        smooth.strokeLineJoin = 'round';
        smooth.decimate = decimate;
        canvas.freeDrawingBrush = smooth;
      }
    }

    canvas.selection = tool === 'select';
    canvas.defaultCursor =
      tool === 'select'
        ? 'default'
        : tool === 'eraser'
          ? 'cell'
          : tool === 'eyedropper'
            ? 'copy'
            : tool === 'fill'
              ? 'cell'
              : 'crosshair';
    canvas.requestRenderAll();
  }, [tool, color, size, opacity, texture, stabilization, ready, layers, activeLayer]);

  // ---------------------------------------------------------------
  // Presión del lápiz / tableta gráfica (Wacom, Huion, etc.)
  // ---------------------------------------------------------------
  useEffect(() => {
    const canvas = fabricRef.current;
    const upper = (canvas as unknown as { upperCanvasEl?: HTMLCanvasElement } | null)
      ?.upperCanvasEl;
    if (!canvas || !upper) return;

    const pressureCurve = (value: number, curve: string): number => {
      if (curve === 'ease-in') return value * value;
      if (curve === 'ease-out') return 1 - Math.pow(1 - value, 2);
      return value; // linear
    };

    const onPointerMove = (event: PointerEvent) => {
      // Solo activar con lápiz/tableta (pointerType 'pen') o con ratón si hay presión
      if (event.pointerType === 'mouse' && event.pressure === 0) return;
      if (!canvas.isDrawingMode) return;
      const brush = canvas.freeDrawingBrush as fabric.PencilBrush | undefined;
      if (!brush) return;
      const config = toolRef.current;
      const base = config.tool === 'brush' ? config.size * 1.4 : config.size;
      const curve = config.pressureCurve ?? 'linear';

      if (!config.pressure) {
        brush.width = base;
        return;
      }

      const rawPressure = event.pressure > 0 ? event.pressure : 0.5;
      const p = pressureCurve(rawPressure, curve);
      const pressureSize = Math.max(0.5, base * (0.45 + p));
      brush.width = pressureSize;

      // Aplicar presión también a la opacidad si está habilitado
      if (config.pressureOpacity) {
        const baseAlpha = config.texture === 'marker' ? config.opacity * 0.72 : config.opacity;
        const nextAlpha = Math.max(0.1, Math.min(1, baseAlpha * p));
        brush.color = hexToRgba(config.color, nextAlpha);
      }
    };

    upper.addEventListener('pointermove', onPointerMove);
    return () => upper.removeEventListener('pointermove', onPointerMove);
  }, [ready]);

  // ---------------------------------------------------------------
  // Pegado desde el portapapeles de Windows
  // ---------------------------------------------------------------
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (items) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              event.preventDefault();
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') addImage(reader.result);
              };
              reader.readAsDataURL(file);
              return;
            }
          }
        }
      }
      if (clipboardRef.current.length > 0) {
        event.preventDefault();
        pasteInternal();
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addImage, pasteInternal]);

  // ---------------------------------------------------------------
  // Arrastrar y soltar archivos desde el Explorador de Windows
  // ---------------------------------------------------------------
  useEffect(() => {
    const onDragOver = (event: DragEvent) => {
      event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      event.preventDefault();
      const files = Array.from(event.dataTransfer?.files ?? []).filter((file) =>
        file.type.startsWith('image/'),
      );
      files.forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') addImage(reader.result);
        };
        reader.readAsDataURL(file);
      });
    };

    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [addImage]);

  // ---------------------------------------------------------------
  // Fuentes instaladas en Windows (Local Font Access API)
  // ---------------------------------------------------------------
  useEffect(() => {
    const withFonts = window as unknown as {
      queryLocalFonts?: () => Promise<Array<{ family: string }>>;
    };
    if (typeof withFonts.queryLocalFonts !== 'function') return;
    withFonts
      .queryLocalFonts()
      .then((localFonts) => {
        const families = Array.from(new Set(localFonts.map((font) => font.family))).sort((a, b) =>
          a.localeCompare(b),
        );
        if (families.length > 0) {
          setFonts(families);
          setFontFamily((current) => (families.includes(current) ? current : families[0]));
        }
      })
      .catch(() => undefined);
  }, []);

  // ---------------------------------------------------------------
  // Zoom y encuadre
  // ---------------------------------------------------------------
  const zoomBy = useCallback((factor: number) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const next = clamp(canvas.getZoom() * factor, 0.08, 8);
    canvas.zoomToPoint(new fabric.Point(canvas.getWidth() / 2, canvas.getHeight() / 2), next);
    setZoom(next);
  }, []);

  const resetZoom = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    canvas.requestRenderAll();
    setZoom(1);
  }, []);

  const fitToScreen = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const current = settingsRef.current;
    if (current.size.mode !== 'finite') {
      canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
      setZoom(1);
      canvas.requestRenderAll();
      return;
    }
    const { width, height } = current.size.dims;
    const scale = Math.min(
      (canvas.getWidth() - 96) / width,
      (canvas.getHeight() - 160) / height,
      1,
    );
    const next = clamp(scale, 0.08, 8);
    canvas.setViewportTransform([
      next,
      0,
      0,
      next,
      (canvas.getWidth() - width * next) / 2,
      (canvas.getHeight() - height * next) / 2,
    ]);
    setZoom(next);
    canvas.requestRenderAll();
  }, []);

  // ---------------------------------------------------------------
  // Atajos de teclado globales
  // ---------------------------------------------------------------
  useEffect(() => {
    const isEditable = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      if (!element) return false;
      return (
        element.tagName === 'INPUT' ||
        element.tagName === 'TEXTAREA' ||
        element.tagName === 'SELECT' ||
        element.isContentEditable
      );
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditable(event.target)) return;
      const canvas = fabricRef.current;
      if (!canvas) return;
      const active = canvas.getActiveObject() as
        | (fabric.Object & { isEditing?: boolean })
        | null;
      if (active?.isEditing) return;

      const mod = event.ctrlKey || event.metaKey;

      if (event.code === 'Space' && !event.repeat) {
        event.preventDefault();
        panModeRef.current = true;
        canvas.isDrawingMode = false;
        canvas.defaultCursor = 'grab';
        return;
      }

      if (mod) {
        const key = event.key.toLowerCase();
        if (key === 'z') {
          event.preventDefault();
          if (event.shiftKey) commandRef.current.redo();
          else commandRef.current.undo();
          return;
        }
        if (key === 'y') {
          event.preventDefault();
          commandRef.current.redo();
          return;
        }
        if (key === 's') {
          event.preventDefault();
          commandRef.current.save();
          return;
        }
        if (key === 'c') {
          event.preventDefault();
          commandRef.current.copy();
          return;
        }
        if (key === 'd') {
          event.preventDefault();
          commandRef.current.duplicate();
          return;
        }
        if (key === 'a') {
          event.preventDefault();
          commandRef.current.selectAll();
          return;
        }
        if (key === '0') {
          event.preventDefault();
          fitToScreen();
          return;
        }
        return;
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        commandRef.current.remove();
        return;
      }

      if (event.key === 'Escape') {
        if (toolRef.current.tool !== 'select') {
          setTool('select');
          return;
        }
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        setHasSelection(false);
        return;
      }

      const shortcuts: Record<string, Tool> = {
        v: 'select',
        q: 'lasso',
        i: 'eyedropper',
        p: 'pen',
        b: 'brush',
        e: 'eraser',
        g: 'fill',
        l: 'line',
        a: 'arrow',
        r: 'rect',
        o: 'ellipse',
        t: 'text',
      };
      const next = shortcuts[event.key.toLowerCase()];
      if (next) setTool(next);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        panModeRef.current = false;
        const canvas = fabricRef.current;
        if (canvas) {
          const current = toolRef.current.tool;
          canvas.isDrawingMode = current === 'pen' || current === 'brush';
          canvas.selection = current === 'select';
          canvas.defaultCursor =
            current === 'select' ? 'default' : current === 'eraser' ? 'cell' : 'crosshair';
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [fitToScreen]);

  // ---------------------------------------------------------------
  // Auto-recuperación
  // ---------------------------------------------------------------
  useEffect(() => {
    const persist = () => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      if (statusRef.current !== 'dirty' && statusRef.current !== 'recovered') return;
      void writeRecovery(board.id, JSON.stringify(canvas.toJSON(SERIALIZED_PROPS))).catch(
        (error) => console.error('Recuperación fallida:', error),
      );
    };

    const timer =
      autosaveSeconds > 0 ? window.setInterval(persist, autosaveSeconds * 1000) : null;
    const onBeforeUnload = () => persist();
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      if (timer !== null) window.clearInterval(timer);
      window.removeEventListener('beforeunload', onBeforeUnload);
      persist();
    };
  }, [board.id, autosaveSeconds]);

  useEffect(
    () => () => {
      if (historyTimerRef.current !== null) window.clearTimeout(historyTimerRef.current);
    },
    [],
  );

  // ---------------------------------------------------------------
  // Capas
  // ---------------------------------------------------------------
  const toggleLayerVisible = (id: string) => {
    const next = layers.map((layer) =>
      layer.id === id ? { ...layer, visible: !layer.visible } : layer,
    );
    setLayers(next);
    layersRef.current = next;
    const canvas = fabricRef.current;
    if (canvas) {
      applyLayerStyles(canvas, next);
      canvas.requestRenderAll();
    }
    setStatus('dirty');
  };

  const toggleLayerLock = (id: string) => {
    const next = layers.map((layer) =>
      layer.id === id ? { ...layer, locked: !layer.locked } : layer,
    );
    setLayers(next);
    layersRef.current = next;
    const canvas = fabricRef.current;
    if (canvas) {
      applyLayerStyles(canvas, next);
      canvas.requestRenderAll();
    }
    setStatus('dirty');
  };

  const addLayer = () => {
    const id = `layer-${Date.now()}`;
    const layer: Layer = {
      id,
      name: language === 'es' ? `Capa ${layers.length + 1}` : `Layer ${layers.length + 1}`,
      locked: false,
      visible: true,
      opacity: 1,
      blend_mode: 'source-over',
    };
    const next = [...layers, layer];
    setLayers(next);
    layersRef.current = next;
    setActiveLayer(id);
    setStatus('dirty');
  };

  const renameLayer = (id: string, name: string) => {
    const next = layers.map((layer) => (layer.id === id ? { ...layer, name } : layer));
    setLayers(next);
    layersRef.current = next;
    setStatus('dirty');
  };

  const moveLayer = (id: string, direction: 1 | -1) => {
    const index = layers.findIndex((layer) => layer.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= layers.length) return;
    const next = [...layers];
    [next[index], next[target]] = [next[target], next[index]];
    setLayers(next);
    layersRef.current = next;
    const canvas = fabricRef.current;
    if (canvas) {
      sortObjectsByLayer(canvas, next);
      canvas.requestRenderAll();
    }
    pushHistory();
    setStatus('dirty');
  };

  const setLayerOpacity = (id: string, value: number) => {
    const next = layers.map((layer) =>
      layer.id === id ? { ...layer, opacity: clamp(value, 0, 1) } : layer,
    );
    setLayers(next);
    layersRef.current = next;
    const canvas = fabricRef.current;
    if (canvas) {
      applyLayerStyles(canvas, next);
      canvas.requestRenderAll();
    }
    setStatus('dirty');
  };

  const setLayerBlend = (id: string, value: LayerBlendMode) => {
    const next = layers.map((layer) =>
      layer.id === id ? { ...layer, blend_mode: value } : layer,
    );
    setLayers(next);
    layersRef.current = next;
    const canvas = fabricRef.current;
    if (canvas) {
      applyLayerStyles(canvas, next);
      canvas.requestRenderAll();
    }
    setStatus('dirty');
  };

  const duplicateLayer = (id: string) => {
    const canvas = fabricRef.current;
    const source = layers.find((layer) => layer.id === id);
    if (!canvas || !source) return;
    const newId = `layer-${Date.now()}`;
    const index = layers.findIndex((layer) => layer.id === id);
    const copy: Layer = {
      ...source,
      id: newId,
      name: `${source.name} copy`,
      locked: false,
    };
    const next = [...layers.slice(0, index + 1), copy, ...layers.slice(index + 1)];
    setLayers(next);
    layersRef.current = next;
    setActiveLayer(newId);
    const objects = canvas
      .getObjects()
      .filter((object) => (object as LayerObject).layerId === id);
    const serialized = objects.map((object) => object.toObject(SERIALIZED_PROPS));
    fabric.util.enlivenObjects(
      serialized,
      (clones: fabric.Object[]) => {
        clones.forEach((clone) => {
          clone.set({ left: (clone.left ?? 0) + 16, top: (clone.top ?? 0) + 16 });
          clone.setCoords();
          addToLayer(canvas, clone, newId, next);
        });
        applyLayerStyles(canvas, next);
        canvas.requestRenderAll();
        pushHistory();
      },
      fabric as unknown as string,
    );
    setStatus('dirty');
  };

  const mergeDown = (id: string) => {
    const canvas = fabricRef.current;
    const index = layers.findIndex((layer) => layer.id === id);
    if (!canvas || index <= 0) return;
    const below = layers[index - 1];
    canvas.getObjects().forEach((object) => {
      if ((object as LayerObject).layerId === id) {
        (object as LayerObject).layerId = below.id;
      }
    });
    const next = layers.filter((layer) => layer.id !== id);
    setLayers(next);
    layersRef.current = next;
    setActiveLayer(below.id);
    sortObjectsByLayer(canvas, next);
    applyLayerStyles(canvas, next);
    canvas.requestRenderAll();
    pushHistory();
    setStatus('dirty');
  };

  const clearLayer = (id: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const doomed = canvas
      .getObjects()
      .filter((object) => (object as LayerObject).layerId === id);
    if (doomed.length === 0) return;
    doomed.forEach((object) => canvas.remove(object));
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setHasSelection(false);
    pushHistory();
    setStatus('dirty');
  };

  const requestRemoveLayer = (id: string) => {
    setLayerPendingDelete(layers.find((layer) => layer.id === id) ?? null);
  };

  const confirmRemoveLayer = () => {
    if (!layerPendingDelete) return;
    if (layers.length <= 1) {
      setLayerPendingDelete(null);
      return;
    }
    const id = layerPendingDelete.id;
    const canvas = fabricRef.current;
    if (canvas) {
      const doomed = canvas
        .getObjects()
        .filter((object) => (object as LayerObject).layerId === id);
      doomed.forEach((object) => canvas.remove(object));
      canvas.requestRenderAll();
    }
    const remaining = layers.filter((layer) => layer.id !== id);
    setLayers(remaining);
    layersRef.current = remaining;
    if (activeLayer === id) {
      setActiveLayer(remaining[remaining.length - 1]?.id ?? remaining[0]?.id ?? 'layer-1');
    }
    setLayerPendingDelete(null);
    setHasSelection(false);
    pushHistory();
    setStatus('dirty');
  };

  // ---------------------------------------------------------------
  // Acciones de selección
  // ---------------------------------------------------------------
  const flipSelection = (axis: 'x' | 'y') => {
    const canvas = fabricRef.current;
    const targets = selectionTargets();
    if (!canvas || targets.length === 0) return;
    targets.forEach((object) => {
      object.set(axis === 'x' ? { flipX: !object.flipX } : { flipY: !object.flipY });
      object.setCoords();
    });
    canvas.requestRenderAll();
    pushHistory();
    setStatus('dirty');
  };

  const rotateSelection = () => {
    const canvas = fabricRef.current;
    const targets = selectionTargets();
    if (!canvas || targets.length === 0) return;
    targets.forEach((object) => {
      object.set({ angle: (object.angle ?? 0) + 90 });
      object.setCoords();
    });
    canvas.requestRenderAll();
    pushHistory();
    setStatus('dirty');
  };

  const bringSelectionToFront = () => {
    const canvas = fabricRef.current;
    const targets = selectionTargets();
    if (!canvas || targets.length === 0) return;
    targets.forEach((object) => canvas.bringToFront(object));
    canvas.requestRenderAll();
    pushHistory();
    setStatus('dirty');
  };

  const sendSelectionToBack = () => {
    const canvas = fabricRef.current;
    const targets = selectionTargets();
    if (!canvas || targets.length === 0) return;
    targets.forEach((object) => canvas.sendToBack(object));
    canvas.requestRenderAll();
    pushHistory();
    setStatus('dirty');
  };

  const fillSelection = () => {
    const canvas = fabricRef.current;
    const targets = selectionTargets();
    if (!canvas || targets.length === 0) return;
    targets.forEach((object) => {
      if (isTextObject(object)) object.set({ fill: color });
      else if (object.type === 'line' || object.type === 'path') object.set({ stroke: color });
      else object.set({ fill: hexToRgba(color, 0.35) });
      object.setCoords();
    });
    canvas.requestRenderAll();
    pushHistory();
    setStatus('dirty');
  };

  // ---------------------------------------------------------------
  // Exportación
  // ---------------------------------------------------------------
  const runExport = useCallback(
    async (format: 'svg' | 'pdf' | 'png' | 'jpg', scale?: number) => {
      const canvas = fabricRef.current;
      if (!canvas) return null;
      exportingRef.current = true;
      try {
        if (format === 'svg') return await exportSVG(canvas, boardRef.current);
        if (format === 'pdf') return await exportPDF(canvas, boardRef.current);
        return await exportRaster(
          canvas,
          boardRef.current,
          format === 'jpg' ? 'jpeg' : 'png',
          scale ?? 2,
        );
      } finally {
        exportingRef.current = false;
        canvas.requestRenderAll();
      }
    },
    [],
  );

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="absolute inset-0">
        <canvas ref={canvasElRef} />
      </div>

      <Toolbar
        boardName={board.name}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        onSave={() => void handleSave()}
        onExport={() => setExportOpen(true)}
        onBack={onBack}
        zoom={zoom}
        onZoomIn={() => zoomBy(1.2)}
        onZoomOut={() => zoomBy(1 / 1.2)}
        onResetZoom={resetZoom}
        onFit={fitToScreen}
        status={status}
        saving={status === 'saving'}
        layersOpen={layersOpen}
        onToggleLayers={() => setLayersOpen((value) => !value)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <ToolRail
        tool={tool}
        onTool={setTool}
        eraserType={eraserType}
        onEraserType={setEraserType}
        brushOpen={brushOpen}
        onToggleBrush={() => setBrushOpen(true)}
        laserActive={laserActive}
        onToggleLaser={() => setLaserActive((v) => !v)}
        stickyActive={stickyActive}
        onToggleSticky={() => setStickyActive((v) => !v)}
        handedness={handedness}
        onSetHandedness={setHandedness}
        immersive={immersive}
        setImmersive={setImmersive}
      />

      {brushOpen ? (
        <BrushCreator open={brushOpen} onClose={() => setBrushOpen(false)} />
      ) : null}

      {stickyActive ? (
        <StickyNote
          canvas={fabricRef.current}
          activeLayer={activeLayer}
          onClose={() => setStickyActive(false)}
        />
      ) : null}

      {minimapOpen && fabricRef.current ? (
        <Minimap canvas={fabricRef.current} open={minimapOpen} onClose={() => setMinimapOpen(false)} />
      ) : null}

      {layersOpen ? (
        <LayersPanel
          layers={layers}
          activeLayer={activeLayer}
          onSelect={setActiveLayer}
          onAdd={addLayer}
          onRemove={requestRemoveLayer}
          onRename={renameLayer}
          onDuplicate={duplicateLayer}
          onMergeDown={mergeDown}
          onClear={clearLayer}
          onMoveUp={(id) => moveLayer(id, 1)}
          onMoveDown={(id) => moveLayer(id, -1)}
          onOpacity={setLayerOpacity}
          onBlend={setLayerBlend}
          onToggleVisible={toggleLayerVisible}
          onToggleLock={toggleLayerLock}
          onToggleAlphaLock={toggleAlphaLock}
          onClose={() => setLayersOpen(false)}
        />
      ) : null}

      <PropertiesBar
        tool={tool}
        color={color}
        onColor={handleColor}
        recentColors={recentColors}
        size={size}
        onSize={handleSize}
        opacity={opacity}
        onOpacity={handleOpacity}
        texture={texture}
        onTexture={setTexture}
        stabilization={stabilization}
        onStabilization={setStabilization}
        pressure={pressure}
        onPressure={setPressure}
        shapeFill={shapeFill}
        onShapeFill={handleShapeFill}
        fontFamily={fontFamily}
        onFontFamily={handleFontFamily}
        fontSize={fontSize}
        onFontSize={handleFontSize}
        bold={bold}
        onBold={handleBold}
        italic={italic}
        onItalic={handleItalic}
        underline={underline}
        onUnderline={handleUnderline}
        strikethrough={strikethrough}
        onStrikethrough={handleStrikethrough}
        letterSpacing={letterSpacing}
        onLetterSpacing={handleLetterSpacing}
        lineHeight={lineHeight}
        onLineHeight={handleLineHeight}
        textAlign={textAlign}
        onTextAlign={handleTextAlign}
        fonts={fonts}
        symmetry={symmetry}
        onSymmetry={handleSymmetry}
        snapToGrid={snapToGrid}
        onSnapToGrid={handleSnapToGrid}
        hasSelection={hasSelection}
        onDuplicate={duplicateSelection}
        onFlipHorizontal={() => flipSelection('x')}
        onFlipVertical={() => flipSelection('y')}
        onRotate={rotateSelection}
        onBringToFront={bringSelectionToFront}
        onSendToBack={sendSelectionToBack}
        onFillSelection={fillSelection}
        onDelete={deleteSelection}
      />

      {!ready ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="glass px-5 py-3 text-sm text-white/60">{t('loadingCanvas')}</div>
        </div>
      ) : null}

      {exportOpen ? (
        <ExportDialog onClose={() => setExportOpen(false)} onExport={runExport} />
      ) : null}

      {layerPendingDelete ? (
        <Modal
          title={t('deleteLayer')}
          subtitle={t('deleteLayerSubtitle')}
          width="max-w-md"
          onClose={() => setLayerPendingDelete(null)}
          footer={
            <>
              <GlassButton onClick={() => setLayerPendingDelete(null)} className="px-4">
                {t('cancel')}
              </GlassButton>
              <GlassButton
                onClick={confirmRemoveLayer}
                className="bg-red-500/25 px-5 font-semibold text-red-100 hover:!bg-red-500/40"
              >
                {t('deleteLayer')}
              </GlassButton>
            </>
          }
        >
          <p className="text-sm leading-relaxed text-white/55">
            {t('deleteLayerConfirmA')}{' '}
            <span className="font-semibold text-white">“{layerPendingDelete.name}”</span>{' '}
            {t('deleteLayerConfirmB')}
          </p>
        </Modal>
      ) : null}

      <AdvancedSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        boardSettings={settings}
        onBoardSettingsChange={handleBoardSettingsChange}
      />

      {showHints ? (
        <div className="hint-pill pointer-events-none absolute bottom-[104px] left-1/2 z-10 hidden -translate-x-1/2 md:inline-flex">
          {t('shortcutsHint')}
        </div>
      ) : null}
    </div>
  );
}




