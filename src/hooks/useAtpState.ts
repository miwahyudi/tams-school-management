import { useEffect, useState } from 'react';
import { atpService, type AtpModuleState } from '../services/atp/atpService';

export function useAtpState(): AtpModuleState {
  const [state, setState] = useState<AtpModuleState>(() => atpService.getState());

  useEffect(() => {
    return atpService.subscribe(setState);
  }, []);

  return state;
}
