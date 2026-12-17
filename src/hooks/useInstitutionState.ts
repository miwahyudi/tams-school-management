import { useEffect, useState } from 'react';
import { institutionService } from '../services/institution/institutionService';
import type { InstitutionModuleState } from '../types/institution';

export function useInstitutionState(): InstitutionModuleState {
  const [state, setState] = useState<InstitutionModuleState>(() =>
    institutionService.getState()
  );

  useEffect(() => {
    return institutionService.subscribe(setState);
  }, []);

  return state;
}
