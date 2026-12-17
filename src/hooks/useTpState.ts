import { useEffect, useState } from 'react';
import { tpService } from '../services/tp/tpService';
import type { TpModuleState } from '../types/tp';

export function useTpState(): TpModuleState {
  const [state, setState] = useState<TpModuleState>(() => tpService.getState());

  useEffect(() => {
    return tpService.subscribe(setState);
  }, []);

  return state;
}
