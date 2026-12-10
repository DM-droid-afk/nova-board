import { create } from 'zustand';
import type { Tool, GridType } from '../types/board';

interface CanvasState {
  // Zoom / pan
  zoom: number;
  setZoom: (value: number) => void;
  zoomTo: (value: number, centerX?: number, centerY?: number) => void;
  resetZoom: () => void;

  // Paneo
  panX: number;
  panY: number;
  setPan: (x: number, y: number) => void;

  // Modo inmersivo (UI oculta mientras se dibuja)
  immersive: boolean;
  setImmersive: (value: boolean) => void;
  drawing: boolean;
  setDrawing: (value: boolean) => void;

  // Minimapa
  minimapOpen: boolean;
  setMinimapOpen: (value: boolean) => void;

  // Fondo / cuadrícula
  backgroundColor: string;
  setBackgroundColor: (color: string) => void;
  gridType: GridType;
  setGridType: (type: GridType) => void;
  gridSize: number;
  setGridSize: (size: number) => void;
  gridOpacity: number;
  setGridOpacity: (opacity: number) => void;

  // Herramienta activa
  activeTool: Tool;
  setActiveTool: (tool: Tool) => void;

  // Zurdo / diestro
  handedness: 'left' | 'right';
  setHandedness: (h: 'left' | 'right') => void;

  // Puntero láser
  laserActive: boolean;
  setLaserActive: (v: boolean) => void;
  laserX: number;
  laserY: number;
  setLaserPosition: (x: number, y: number) => void;
}

export const useCanvasStore = create<CanvasState>((set) => ({
  zoom: 1,
  setZoom: (v) => set({ zoom: Math.max(0.08, Math.min(8, v)) }),
  zoomTo: (v) => set({ zoom: Math.max(0.08, Math.min(8, v)) }),
  resetZoom: () => set({ zoom: 1, panX: 0, panY: 0 }),

  panX: 0,
  panY: 0,
  setPan: (x, y) => set({ panX: x, panY: y }),

  immersive: false,
  setImmersive: (v) => set({ immersive: v }),
  drawing: false,
  setDrawing: (v) => set({ drawing: v }),

  minimapOpen: false,
  setMinimapOpen: (v) => set({ minimapOpen: v }),

  backgroundColor: '#ffffff',
  setBackgroundColor: (c) => set({ backgroundColor: c }),
  gridType: 'none',
  setGridType: (t) => set({ gridType: t }),
  gridSize: 20,
  setGridSize: (s) => set({ gridSize: Math.max(8, Math.min(80, s)) }),
  gridOpacity: 0.5,
  setGridOpacity: (o) => set({ gridOpacity: Math.max(0, Math.min(1, o)) }),

  activeTool: 'select',
  setActiveTool: (t) => set({ activeTool: t }),

  handedness: 'right',
  setHandedness: (h) => set({ handedness: h }),

  laserActive: false,
  setLaserActive: (v) => set({ laserActive: v }),
  laserX: 0,
  laserY: 0,
  setLaserPosition: (x, y) => set({ laserX: x, laserY: y }),
}));