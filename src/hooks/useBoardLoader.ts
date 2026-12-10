import { useCallback, useEffect, useState } from 'react';
import { listBoards } from '../lib/tauri';
import { useDashboardStore } from '../store/dashboardStore';

export const useBoardLoader = () => {
  const setBoards = useDashboardStore((state) => state.setBoards);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const boards = await listBoards();
      setBoards(boards);
      setError(null);
    } catch (err) {
      console.error('Error cargando pizarras:', err);
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [setBoards]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { loading, error, reload };
};
