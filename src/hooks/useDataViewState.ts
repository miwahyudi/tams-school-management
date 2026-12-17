import { useCallback, useState } from 'react';
import type { DataViewMode } from '../types/ui';

export function useDataViewState(initialMode: DataViewMode = 'ready') {
  const [mode, setMode] = useState<DataViewMode>(initialMode);

  const simulateReload = useCallback(() => {
    setMode('loading');
    window.setTimeout(() => {
      setMode('ready');
    }, 450);
  }, []);

  return {
    mode,
    setMode,
    simulateReload,
  };
}
