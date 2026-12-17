/**
 * Penyimpanan sementara biner dokumen (PDF/DOCX) selama sesi pemrosesan.
 * Memisahkan biner berukuran besar dari localStorage agar kuota browser tidak terlampaui
 * serta menyiapkan kontrak penyimpanan yang dapat diganti dengan Object Storage di produksi.
 */
export interface DocumentBinaryStore {
  put(documentId: string, buffer: ArrayBuffer): void;
  get(documentId: string): ArrayBuffer | null;
  remove(documentId: string): void;
  clear(): void;
}

class InMemoryDocumentBinaryStore implements DocumentBinaryStore {
  private readonly store = new Map<string, ArrayBuffer>();

  put(documentId: string, buffer: ArrayBuffer): void {
    this.store.set(documentId, buffer.slice(0));
  }

  get(documentId: string): ArrayBuffer | null {
    const found = this.store.get(documentId);
    return found ? found.slice(0) : null;
  }

  remove(documentId: string): void {
    this.store.delete(documentId);
  }

  clear(): void {
    this.store.clear();
  }
}

export const documentBinaryStore: DocumentBinaryStore =
  new InMemoryDocumentBinaryStore();
