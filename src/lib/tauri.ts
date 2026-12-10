import { invoke } from '@tauri-apps/api/core';
import type { Board, BoardListItem } from '../types/board';

export const listBoards = () => invoke<BoardListItem[]>('list_boards');

export const createBoard = (name: string) => invoke<Board>('create_board', { name });

export const loadBoard = (id: string) => invoke<Board>('load_board', { id });

export const saveBoard = (board: Board) => invoke<void>('save_board', { board });

export const deleteBoard = (id: string) => invoke<void>('delete_board', { id });

export const writeRecovery = (id: string, json: string) =>
  invoke<void>('write_recovery', { id, json });

export const readRecovery = (id: string) => invoke<string | null>('read_recovery', { id });

export const clearRecovery = (id: string) => invoke<void>('clear_recovery', { id });

export const appDataDir = () => invoke<string>('app_data_dir');

/** Importa un archivo .board nativo elegido en el diálogo nativo. */
export const importBoardFile = () => invoke<BoardListItem | null>('import_board_file');

/** Duplica una pizarra existente; `suffix` se añade al nombre. */
export const duplicateBoard = (id: string, suffix: string) =>
  invoke<BoardListItem>('duplicate_board', { id, suffix });

/** Exporta una copia del archivo .board nativo con el diálogo nativo. */
export const exportBoardFile = (id: string, defaultName: string) =>
  invoke<string | null>('export_board_file', { id, defaultName });

/**
 * Abre el diálogo nativo "Guardar como" de Windows y escribe el archivo.
 * `contents` puede ser texto plano (SVG) o base64 (PNG/JPG/PDF).
 */
export const exportFile = (
  defaultName: string,
  contents: string,
  base64Encoded: boolean,
  filterName: string,
  extensions: string[],
) =>
  invoke<string | null>('export_file', {
    defaultName,
    contents,
    base64Encoded,
    filterName,
    extensions,
  });
