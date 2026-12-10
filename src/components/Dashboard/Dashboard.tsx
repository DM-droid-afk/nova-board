import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock3,
  Copy,
  Download,
  GripVertical,
  Infinity as InfinityIcon,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { getVersion } from '@tauri-apps/api/app';
import type { BoardListItem } from '../../types/board';
import {
  createBoard,
  deleteBoard,
  duplicateBoard,
  exportBoardFile,
  importBoardFile,
  loadBoard,
  saveBoard,
} from '../../lib/tauri';
import {
  boardsSummary,
  formatBoardDate,
  infiniteBoardLabel,
  openBoardLabel,
  useT,
} from '../../lib/i18n';
import { useDashboardStore } from '../../store/dashboardStore';
import { useBoardLoader } from '../../hooks/useBoardLoader';
import { GlassCard } from '../Glass/GlassCard';
import { GlassButton } from '../Glass/GlassButton';
import { Modal } from '../Glass/Modal';
import { BoardFormModal, toBoardSettings, type BoardFormValues } from './BoardFormModal';

const ORDER_KEY = 'nova-board.order';

function isLightColor(hex: string) {
  const value = hex.replace('#', '');
  if (value.length !== 6) return true;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

function previewStyle(item: BoardListItem): CSSProperties {
  const { settings } = item;
  if (!settings.grid_enabled || settings.grid_type === 'none') {
    return { backgroundColor: settings.background_color };
  }
  const step = Math.max(8, Math.min(48, settings.grid_size));
  if (settings.grid_type === 'dots') {
    return {
      backgroundColor: settings.background_color,
      backgroundImage: 'radial-gradient(rgba(0,0,0,0.22) 1px, transparent 1px)',
      backgroundSize: `${step}px ${step}px`,
    };
  }
  return {
    backgroundColor: settings.background_color,
    backgroundImage:
      'linear-gradient(rgba(0,0,0,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.10) 1px, transparent 1px)',
    backgroundSize: `${step}px ${step}px`,
  };
}

interface DashboardProps {
  onOpen: (id: string) => void;
  onOpenSettings: () => void;
}

export function Dashboard({ onOpen, onOpenSettings }: DashboardProps) {
  const { t, language } = useT();
  const { boards, setBoards, removeBoard } = useDashboardStore();
  const { loading, error, reload } = useBoardLoader();

  const [createOpen, setCreateOpen] = useState(false);
  const [renameItem, setRenameItem] = useState<BoardListItem | null>(null);
  const [settingsItem, setSettingsItem] = useState<BoardListItem | null>(null);
  const [deleteItem, setDeleteItem] = useState<BoardListItem | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [version, setVersion] = useState('');

  useEffect(() => {
    getVersion()
      .then(setVersion)
      .catch(() => setVersion(''));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const orderedBoards = useMemo(() => {
    let order: string[] = [];
    try {
      order = JSON.parse(localStorage.getItem(ORDER_KEY) ?? '[]') as string[];
    } catch {
      order = [];
    }
    return [...boards].sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      if (ia === -1 && ib === -1) return b.updated_at - a.updated_at;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [boards]);

  const visibleBoards = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return orderedBoards;
    return orderedBoards.filter((board) => board.name.toLowerCase().includes(query));
  }, [orderedBoards, search]);

  const showToast = (message: string) => setToast(message);

  const handleImport = async () => {
    try {
      const imported = await importBoardFile();
      if (imported) await reload();
    } catch (cause) {
      console.error('Import failed:', cause);
      showToast(t('importFailed'));
    }
  };

  const handleDuplicate = async (item: BoardListItem) => {
    try {
      await duplicateBoard(item.id, t('copySuffix'));
      await reload();
    } catch (cause) {
      console.error('Duplicate failed:', cause);
      showToast(t('duplicateFailed'));
    }
  };

  const handleExportCopy = async (item: BoardListItem) => {
    try {
      await exportBoardFile(item.id, `${item.name.trim() || 'pizarra'}.board`);
    } catch (cause) {
      console.error('Export copy failed:', cause);
      showToast(t('exportCopyFailed'));
    }
  };

  const handleCreate = async (values: BoardFormValues) => {
    const created = await createBoard(values.name);
    try {
      await saveBoard({
        ...created,
        settings: toBoardSettings(values),
        updated_at: Date.now(),
      });
    } catch (cause) {
      // Evita dejar una pizarra vacía si falla el guardado inicial.
      await deleteBoard(created.id).catch(() => undefined);
      throw cause;
    }
    await reload();
  };

  const handleRename = async (item: BoardListItem, values: BoardFormValues) => {
    const board = await loadBoard(item.id);
    await saveBoard({ ...board, name: values.name, updated_at: Date.now() });
    await reload();
  };

  const handleSettings = async (item: BoardListItem, values: BoardFormValues) => {
    const board = await loadBoard(item.id);
    await saveBoard({
      ...board,
      settings: toBoardSettings(values),
      updated_at: Date.now(),
    });
    await reload();
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setDeleting(true);
    try {
      await deleteBoard(deleteItem.id);
      removeBoard(deleteItem.id);
      const order = JSON.parse(localStorage.getItem(ORDER_KEY) ?? '[]') as string[];
      localStorage.setItem(ORDER_KEY, JSON.stringify(order.filter((id) => id !== deleteItem.id)));
      setDeleteItem(null);
    } catch (cause) {
      console.error('Delete failed:', cause);
      showToast(t('deleteFailed'));
    } finally {
      setDeleting(false);
    }
  };

  const handleDrop = (target: BoardListItem) => {
    if (!dragId || dragId === target.id) {
      setDragId(null);
      return;
    }
    const ids = orderedBoards.map((board) => board.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(target.id);
    if (from === -1 || to === -1) {
      setDragId(null);
      return;
    }
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    localStorage.setItem(ORDER_KEY, JSON.stringify(ids));
    const byId = new Map(boards.map((board) => [board.id, board]));
    setBoards(
      ids
        .map((id) => byId.get(id))
        .filter((board): board is BoardListItem => Boolean(board)),
    );
    setDragId(null);
  };

  return (
    <div className="relative h-full overflow-y-auto px-8 pb-12 pt-7">
      <div className="mx-auto max-w-[1400px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E879F9]/65">
              {t('localLibrary')}
            </p>
            <h1 className="gradient-text text-[28px] font-bold leading-tight tracking-tight">
              {t('yourBoards')}
            </h1>
            <p className="mt-1.5 text-sm text-white/40">
              {boards.length === 0 ? t('emptyBoardsHint') : boardsSummary(boards.length, language)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <GlassButton
              onClick={() => void handleImport()}
              className="h-11 px-4"
              aria-label={t('importBoard')}
              title={t('importBoard')}
            >
              <Upload size={16} />
              <span className="hidden md:inline">{t('importBoard')}</span>
            </GlassButton>
            <GlassButton
              onClick={onOpenSettings}
              className="h-11 w-11 px-0"
              aria-label={t('settings')}
              title={t('settings')}
            >
              <Settings2 size={17} />
            </GlassButton>
            <GlassButton active onClick={() => setCreateOpen(true)} className="h-11 px-5 font-semibold">
              <Plus size={17} />
              {t('newBoard')}
            </GlassButton>
          </div>
        </header>

        {!loading && !error && boards.length > 0 ? (
          <div className="relative mb-5 max-w-md">
            <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('searchBoards')}
              aria-label={t('searchBoards')}
              className="glass h-11 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] pl-11 pr-4 text-sm text-white placeholder-white/30 outline-none transition focus:border-[#BF5AF2]/45 focus:bg-white/[0.05]"
            />
          </div>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((key) => (
              <GlassCard key={key} className="h-[248px] animate-pulse-soft p-4">
                <div className="h-4 w-2/3 rounded-md bg-white/10" />
                <div className="mt-3 h-3 w-1/3 rounded-md bg-white/[0.06]" />
                <div className="mt-5 h-32 rounded-2xl bg-white/[0.05]" />
              </GlassCard>
            ))}
          </div>
        ) : error ? (
          <GlassCard className="mx-auto mt-16 max-w-md p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 text-amber-300" size={28} />
            <h2 className="text-base font-semibold text-white">{t('loadErrorTitle')}</h2>
            <p className="mt-2 break-words text-xs text-white/40">{error}</p>
            <GlassButton onClick={() => void reload()} className="mx-auto mt-5 px-5">
              {t('retry')}
            </GlassButton>
          </GlassCard>
        ) : visibleBoards.length === 0 && search.trim() ? (
          <GlassCard className="mx-auto mt-10 max-w-md p-8 text-center">
            <Search className="mx-auto mb-3 text-white/25" size={26} />
            <p className="text-sm text-white/50">{t('noSearchResults')}</p>
          </GlassCard>
        ) : orderedBoards.length === 0 ? (
          <GlassCard className="mx-auto mt-10 flex max-w-lg flex-col items-center p-12 text-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-[1.4rem] border border-[#BF5AF2]/30 bg-gradient-to-br from-[#8B5CF6]/35 via-[#BF5AF2]/20 to-[#FF8A00]/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_0_34px_-6px_rgba(191,90,242,0.55)]">
              <Sparkles className="text-[#E879F9]" size={28} />
            </div>
            <h2 className="gradient-text text-xl font-bold tracking-tight">{t('emptyTitle')}</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/40">
              {t('emptyBody')}
            </p>
            <GlassButton active onClick={() => setCreateOpen(true)} className="mt-6 px-5 font-semibold">
              <Plus size={16} />
              {t('createFirstBoard')}
            </GlassButton>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleBoards.map((item) => {
              const light = isLightColor(item.settings.background_color);
              return (
                <GlassCard
                  key={item.id}
                  draggable
                  onDragStart={() => setDragId(item.id)}
                  onDragEnd={() => setDragId(null)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => handleDrop(item)}
                  className={`group flex flex-col p-4 transition duration-200 ${
                    dragId === item.id ? 'scale-[0.97] opacity-50' : 'hover:-translate-y-0.5'
                  }`}
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-[15px] font-semibold tracking-tight text-white">
                        {item.name}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/35">
                        <Clock3 size={11} />
                        {formatBoardDate(item.updated_at, language)}
                      </p>
                    </div>
                    <span
                      className="mt-0.5 shrink-0 cursor-grab text-white/25 transition group-hover:text-white/50"
                      title={t('dragToReorder')}
                    >
                      <GripVertical size={16} />
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpen(item.id)}
                    style={previewStyle(item)}
                    className="relative h-32 w-full overflow-hidden rounded-2xl border border-black/10 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] outline-none transition focus-visible:ring-2 focus-visible:ring-[#BF5AF2]/70"
                    aria-label={openBoardLabel(item.name, language)}
                  >
                    <svg
                      viewBox="0 0 320 128"
                      className="absolute inset-0 h-full w-full"
                      style={{ opacity: light ? 0.24 : 0.3 }}
                      aria-hidden
                    >
                      <path
                        d="M42 86c22-34 44-46 62-30s24 40 48 24 30-46 56-38 26 34 70 18"
                        fill="none"
                        stroke={light ? '#0f172a' : '#e2e8f0'}
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <circle cx="252" cy="42" r="14" fill="none" stroke={light ? '#0f172a' : '#e2e8f0'} strokeWidth="2.5" />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/10 group-hover:opacity-100">
                      <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[11px] font-medium text-white/95 backdrop-blur-md">
                        {t('open')}
                        <ArrowUpRight size={12} />
                      </span>
                    </span>
                  </button>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-medium text-white/45">
                      {item.settings.size.mode === 'finite' ? (
                        <>
                          <Maximize2 size={10} />
                          {item.settings.size.dims.width} × {item.settings.size.dims.height}
                        </>
                      ) : (
                        <>
                          <InfinityIcon size={11} />
                          {infiniteBoardLabel(language)}
                        </>
                      )}
                    </span>

                    <div className="flex items-center gap-1 opacity-70 transition group-hover:opacity-100">
                      <GlassButton
                        size="sm"
                        onClick={() => setRenameItem(item)}
                        title={t('rename')}
                        aria-label={t('rename')}
                      >
                        <Pencil size={13} />
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() => setSettingsItem(item)}
                        title={t('configuration')}
                        aria-label={t('configuration')}
                      >
                        <Settings2 size={13} />
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() => void handleDuplicate(item)}
                        title={t('duplicate')}
                        aria-label={t('duplicate')}
                      >
                        <Copy size={13} />
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() => void handleExportCopy(item)}
                        title={t('exportBoardCopy')}
                        aria-label={t('exportBoardCopy')}
                      >
                        <Download size={13} />
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() => setDeleteItem(item)}
                        title={t('deleteBoard')}
                        aria-label={t('deleteBoard')}
                        className="hover:!bg-red-500/25 hover:!text-red-200"
                      >
                        <Trash2 size={13} />
                      </GlassButton>
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      {createOpen ? (
        <BoardFormModal
          mode="create"
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
        />
      ) : null}

      {renameItem ? (
        <BoardFormModal
          mode="rename"
          initialName={renameItem.name}
          onClose={() => setRenameItem(null)}
          onSubmit={(values) => handleRename(renameItem, values)}
        />
      ) : null}

      {settingsItem ? (
        <BoardFormModal
          mode="settings"
          initialName={settingsItem.name}
          initialSettings={settingsItem.settings}
          onClose={() => setSettingsItem(null)}
          onSubmit={(values) => handleSettings(settingsItem, values)}
        />
      ) : null}

      {deleteItem ? (
        <Modal
          title={t('deleteBoardTitle')}
          subtitle={t('deleteBoardSubtitle')}
          onClose={() => setDeleteItem(null)}
          width="max-w-md"
          footer={
            <>
              <GlassButton onClick={() => setDeleteItem(null)} className="px-4">
                {t('cancel')}
              </GlassButton>
              <GlassButton
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="bg-red-500/25 px-5 font-semibold text-red-100 hover:!bg-red-500/40"
              >
                {deleting ? t('deleting') : t('deleteBoard')}
              </GlassButton>
            </>
          }
        >
          <p className="text-sm leading-relaxed text-white/55">
            {t('deleteBoardConfirmA')}{' '}
            <span className="font-semibold text-white">“{deleteItem.name}”</span>
            {t('deleteBoardConfirmB')}
          </p>
        </Modal>
      ) : null}

      {version ? (
        <p className="pointer-events-none absolute bottom-2 left-4 select-none font-mono text-[10px] text-white/20">
          Nova Board v{version}
        </p>
      ) : null}

      {toast ? (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-red-400/25 bg-red-950/80 px-4 py-2 text-xs font-medium text-red-100/90 shadow-lg backdrop-blur-md">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
