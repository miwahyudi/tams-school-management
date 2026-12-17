import type {
  BloomLevel,
  CompetencyDomain,
  ComplexityLevel,
  PedagogicalKnowledgeBaseState,
  SoloLevel,
  ValidatedTpExample,
  VerbEntry,
} from '../../types/pedagogicalKb';
import { createDefaultKnowledgeBase } from './kbData';

export const PEDAGOGICAL_KB_STORAGE_KEY = 'tams_sprint7_pedagogical_kb_v1';

export interface KnowledgeBaseRepository {
  load(): PedagogicalKnowledgeBaseState;
  save(state: PedagogicalKnowledgeBaseState): void;
  reset(): PedagogicalKnowledgeBaseState;
}

export class LocalStorageKnowledgeBaseRepository
  implements KnowledgeBaseRepository
{
  private readonly storageKey: string;

  constructor(storageKey: string = PEDAGOGICAL_KB_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): PedagogicalKnowledgeBaseState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultKnowledgeBase();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createDefaultKnowledgeBase();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<PedagogicalKnowledgeBaseState>;
      if (!Array.isArray(parsed.verbDictionary)) {
        const seed = createDefaultKnowledgeBase();
        this.save(seed);
        return seed;
      }
      return {
        ...createDefaultKnowledgeBase(),
        ...parsed,
      };
    } catch {
      const seed = createDefaultKnowledgeBase();
      this.save(seed);
      return seed;
    }
  }

  save(state: PedagogicalKnowledgeBaseState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Abaikan error kuota
    }
  }

  reset(): PedagogicalKnowledgeBaseState {
    const seed = createDefaultKnowledgeBase();
    this.save(seed);
    return seed;
  }
}

function formatNowLabel(now: Date): string {
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return `${datePart} · ${timePart}`;
}

type KbListener = (state: PedagogicalKnowledgeBaseState) => void;

export class PedagogicalKnowledgeBaseService {
  private readonly repository: KnowledgeBaseRepository;
  private state: PedagogicalKnowledgeBaseState;
  private readonly listeners = new Set<KbListener>();

  constructor(repository: KnowledgeBaseRepository) {
    this.repository = repository;
    this.state = this.repository.load();
  }

  getState(): PedagogicalKnowledgeBaseState {
    return this.state;
  }

  subscribe(listener: KbListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(
    nextState: PedagogicalKnowledgeBaseState
  ): PedagogicalKnowledgeBaseState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((l) => l(nextState));
    return nextState;
  }

  /**
   * Perbarui VerbDictionary secara dinamis tanpa mengubah kode inti generator.
   */
  addVerbEntry(input: {
    verb: string;
    aliases: string[];
    bloomLevel: BloomLevel;
    soloLevel: SoloLevel;
    domain: CompetencyDomain;
    complexity: ComplexityLevel;
    prerequisiteHint: string;
  }): { ok: boolean; message: string } {
    const cleanVerb = input.verb.trim().toLowerCase();
    if (cleanVerb.length < 3) {
      return { ok: false, message: 'Kata kerja operasional minimal 3 karakter.' };
    }
    const exists = this.state.verbDictionary.some(
      (v) => v.verb.toLowerCase() === cleanVerb
    );
    if (exists) {
      return {
        ok: false,
        message: `Kata kerja "${cleanVerb}" sudah tersedia di kamus pedagogis.`,
      };
    }

    const entry: VerbEntry = {
      id: `verb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      verb: cleanVerb,
      aliases: input.aliases
        .map((a) => a.trim().toLowerCase())
        .filter(Boolean),
      bloomLevel: input.bloomLevel,
      soloLevel: input.soloLevel,
      domain: input.domain,
      complexity: input.complexity,
      prerequisiteHint:
        input.prerequisiteHint.trim() ||
        'Pemahaman konsep prasyarat sesuai fase belajar',
    };

    this.commit({
      ...this.state,
      updatedAt: formatNowLabel(new Date()),
      verbDictionary: [entry, ...this.state.verbDictionary],
    });

    return {
      ok: true,
      message: `Kata kerja "${cleanVerb}" (${entry.bloomLevel} · ${entry.soloLevel}) ditambahkan ke Basis Pengetahuan.`,
    };
  }

  addValidatedExample(
    example: Omit<ValidatedTpExample, 'id'>
  ): { ok: boolean; message: string } {
    if (!example.formulation.trim() || example.formulation.trim().length < 15) {
      return {
        ok: false,
        message: 'Contoh rumusan TP minimal 15 karakter.',
      };
    }
    const nextItem: ValidatedTpExample = {
      ...example,
      id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    this.commit({
      ...this.state,
      updatedAt: formatNowLabel(new Date()),
      validatedExamples: [nextItem, ...this.state.validatedExamples],
    });
    return {
      ok: true,
      message: 'Contoh TP tervalidasi berhasil ditambahkan ke Basis Pengetahuan.',
    };
  }

  resetToSeed(): PedagogicalKnowledgeBaseState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((l) => l(seed));
    return seed;
  }
}

export const knowledgeBaseService = new PedagogicalKnowledgeBaseService(
  new LocalStorageKnowledgeBaseRepository()
);
