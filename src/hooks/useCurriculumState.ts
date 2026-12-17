import { useEffect, useState } from 'react';
import { curriculumService } from '../services/curriculum/curriculumService';
import type { CurriculumModuleState } from '../types/curriculum';

export function useCurriculumState(): CurriculumModuleState {
  const [state, setState] = useState<CurriculumModuleState>(() =>
    curriculumService.getState()
  );

  useEffect(() => {
    return curriculumService.subscribe(setState);
  }, []);

  return state;
}
