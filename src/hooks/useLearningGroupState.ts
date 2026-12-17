import { useEffect, useState } from 'react';
import { learningGroupService } from '../services/learningGroup/learningGroupService';
import type { LearningGroupModuleState } from '../types/learningGroup';

export function useLearningGroupState(): LearningGroupModuleState {
  const [state, setState] = useState<LearningGroupModuleState>(() =>
    learningGroupService.getState()
  );

  useEffect(() => {
    return learningGroupService.subscribe(setState);
  }, []);

  return state;
}
