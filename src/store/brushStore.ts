import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BrushPreset, CustomBrush } from '../types/board';
import { DEFAULT_BRUSH_PRESETS } from '../types/board';

interface BrushState {
  active: BrushPreset | null;
  presets: BrushPreset[];
  customs: CustomBrush[];
  creatorOpen: boolean;
  eraserType: 'soft' | 'hard' | 'vector';
  slidersVisible: boolean;

  setActive: (brush: BrushPreset | null) => void;
  addCustom: (brush: CustomBrush) => void;
  removeCustom: (id: string) => void;
  updateCustom: (id: string, patch: Partial<BrushPreset>) => void;
  setCreatorOpen: (open: boolean) => void;
  setEraserType: (type: 'soft' | 'hard' | 'vector') => void;
  setSlidersVisible: (visible: boolean) => void;
  resetBrushes: () => void;
}

export const useBrushStore = create<BrushState>()(
  persist(
    (set) => ({
      active: DEFAULT_BRUSH_PRESETS[0],
      presets: [...DEFAULT_BRUSH_PRESETS],
      customs: [],
      creatorOpen: false,
      eraserType: 'soft',
      slidersVisible: true,

      setActive: (brush) => set({ active: brush }),

      addCustom: (brush) =>
        set((state): Partial<BrushState> => ({
          customs: [...state.customs, brush],
          active: brush,
        })),

      removeCustom: (id) =>
        set((state): Partial<BrushState> => {
          const next = state.customs.filter((b) => b.id !== id);
          return {
            customs: next,
            active: state.active?.id === id ? (next[0] ?? state.presets[0] ?? null) : state.active,
          };
        }),

      updateCustom: (id, patch) =>
        set((state): Partial<BrushState> => ({
          customs: state.customs.map((b) =>
            b.id === id ? ({ ...b, ...patch } as CustomBrush) : b,
          ),
          active:
            state.active?.id === id
              ? ({ ...state.active, ...patch } as BrushPreset)
              : state.active,
        })),

      setCreatorOpen: (open) => set({ creatorOpen: open }),

      setEraserType: (type) => set({ eraserType: type }),

      setSlidersVisible: (visible) => set({ slidersVisible: visible }),

      resetBrushes: () =>
        set({
          active: DEFAULT_BRUSH_PRESETS[0],
          presets: [...DEFAULT_BRUSH_PRESETS],
          customs: [],
          creatorOpen: false,
          eraserType: 'soft',
          slidersVisible: true,
        }),
    }),
    {
      name: 'nova-board.brushes',
      version: 1,
      partialize: (state) => ({
        customs: state.customs,
        activeId: state.active?.id ?? null,
        eraserType: state.eraserType,
      }),
      migrate: (persisted: any) => {
        if (!persisted) return {} as any;
        const activeId = persisted.activeId;
        const customs = persisted.customs ?? [];
        const presets = [...DEFAULT_BRUSH_PRESETS];
        const active = presets.find((p) => p.id === activeId) ?? presets[0] ?? null;
        const customActive = customs.find((c: any) => c.id === activeId);
        return {
          ...persisted,
          active: customActive ?? active,
          customs,
          presets,
        };
      },
    },
  ),
);