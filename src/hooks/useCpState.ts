import { useEffect, useState } from 'react';
import { cpService } from '../services/cp/cpService';
import type { CpModuleState } from '../types/cp';

export function useCpState(): CpModuleState {
  const [state, setState] = useState<CpModuleState>(() => cpService.getState());

  useEffect(() => {
    return cpService.subscribe(setState);
  }, []);

  return state;
}
