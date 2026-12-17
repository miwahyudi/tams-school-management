import { useEffect, useState } from 'react';
import { documentImportService } from '../services/documentProcessing/documentImportService';
import type { DocumentImportState } from '../types/documentImport';

export function useDocumentImportState(): DocumentImportState {
  const [state, setState] = useState<DocumentImportState>(() =>
    documentImportService.getState()
  );

  useEffect(() => {
    return documentImportService.subscribe(setState);
  }, []);

  return state;
}
