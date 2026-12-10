import { create } from 'zustand';
import type { BoardListItem } from '../types/board';

interface DashboardState {
  boards: BoardListItem[];
  setBoards: (boards: BoardListItem[]) => void;
  addBoard: (board: BoardListItem) => void;
  removeBoard: (id: string) => void;
  reorder: (fromId: string, toId: string) => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  boards: [],
  setBoards: (boards) => set({ boards }),
  addBoard: (board) => set((state) => ({ boards: [board, ...state.boards] })),
  removeBoard: (id) => set((state) => ({ boards: state.boards.filter((b) => b.id !== id) })),
  reorder: (fromId, toId) =>
    set((state) => {
      const from = state.boards.findIndex((b) => b.id === fromId);
      const to = state.boards.findIndex((b) => b.id === toId);
      if (from === -1 || to === -1 || from === to) return state;
      const next = [...state.boards];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return { boards: next };
    }),
}));
