import { useEffect, useState } from 'react';
import { knowledgeBaseService } from '../services/knowledgeBase/knowledgeBaseService';
import type { PedagogicalKnowledgeBaseState } from '../types/pedagogicalKb';

export function useKnowledgeBaseState(): PedagogicalKnowledgeBaseState {
  const [state, setState] = useState<PedagogicalKnowledgeBaseState>(() =>
    knowledgeBaseService.getState()
  );

  useEffect(() => {
    return knowledgeBaseService.subscribe(setState);
  }, []);

  return state;
}
