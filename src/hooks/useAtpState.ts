import { useEffect, useState } from 'react';
import { atpService } from '../services/atp/atpService';
import type { AtpModuleState } from '../types/atp';

export function useAtpState(): AtpModuleState {
  const [state, setState] = useState<AtpModuleState>(() => atpService.getState());

  useEffect(() => {
    return atpService.subscribe(setState);
  }, []);

  return state;
}
