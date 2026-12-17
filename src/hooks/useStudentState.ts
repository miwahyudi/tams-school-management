import { useEffect, useState } from 'react';
import { studentService } from '../services/student/studentService';
import type { StudentModuleState } from '../types/student';

export function useStudentState(): StudentModuleState {
  const [state, setState] = useState<StudentModuleState>(() =>
    studentService.getState()
  );

  useEffect(() => {
    return studentService.subscribe(setState);
  }, []);

  return state;
}
