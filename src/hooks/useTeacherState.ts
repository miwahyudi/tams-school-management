import { useEffect, useState } from 'react';
import { teacherService } from '../services/teacher/teacherService';
import type { TeacherModuleState } from '../types/teacher';

export function useTeacherState(): TeacherModuleState {
  const [state, setState] = useState<TeacherModuleState>(() =>
    teacherService.getState()
  );

  useEffect(() => {
    return teacherService.subscribe(setState);
  }, []);

  return state;
}
