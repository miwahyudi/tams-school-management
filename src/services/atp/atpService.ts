import { MOCK_ATPS } from '../../mocks/tamsMockData';
import type { AtpRecord } from '../../types/domain';
import type { ResolvedTpEntity } from '../../types/tp';
import { tpService } from '../tp/tpService';

export interface AtpEntity extends AtpRecord {
  tpId?: string | null;
  cpCode?: string;
  element?: string;
  updatedAt: string;
}

export interface AtpModuleState {
  items: AtpEntity[];
  updatedAt: string;
}

const ATP_STORAGE_KEY = 'tams_atp_module_v1';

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

function buildSeedState(): AtpModuleState {
  const nowLabel = formatNowLabel(new Date());
  const existingTps = tpService.getState().tps;
  const items: AtpEntity[] = MOCK_ATPS.map((item) => {
    const matchedTp = existingTps.find((t) => t.code === item.tpCode);
    return {
      ...item,
      tpId: matchedTp?.id ?? null,
      element: matchedTp?.element,
      updatedAt: nowLabel,
    };
  });
  return {
    items,
    updatedAt: nowLabel,
  };
}

function loadAtpState(): AtpModuleState {
  if (typeof window === 'undefined') return buildSeedState();
  try {
    const raw = window.localStorage.getItem(ATP_STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedState();
      window.localStorage.setItem(ATP_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as AtpModuleState;
    if (Array.isArray(parsed?.items)) {
      return parsed;
    }
  } catch {
    // Abaikan error parse localStorage dan kembali ke seed
  }
  const seed = buildSeedState();
  try {
    window.localStorage.setItem(ATP_STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // Abaikan error storage quota
  }
  return seed;
}

function saveAtpState(state: AtpModuleState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ATP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan error storage quota
  }
}

type AtpListener = (state: AtpModuleState) => void;

export class AtpService {
  private state: AtpModuleState;
  private readonly listeners = new Set<AtpListener>();

  constructor() {
    this.state = loadAtpState();

    tpService.registerAtpUsageProvider(
      (tp) => {
        const matched = this.state.items.filter(
          (item) => item.tpId === tp.id || item.tpCode === tp.code
        );
        return {
          tpId: tp.id,
          atpCount: matched.length,
          atpCodes: matched.map((item) => item.id.toUpperCase()),
        };
      },
      { replaceDefault: true }
    );
  }

  getState(): AtpModuleState {
    return this.state;
  }

  getItems(): AtpEntity[] {
    return [...this.state.items].sort((a, b) => {
      if (a.semester !== b.semester) {
        return a.semester === 'Ganjil' ? -1 : 1;
      }
      if (a.subject !== b.subject) {
        return a.subject.localeCompare(b.subject, 'id');
      }
      if (a.phase !== b.phase) {
        return a.phase.localeCompare(b.phase, 'id');
      }
      return a.sequenceOrder - b.sequenceOrder;
    });
  }

  subscribe(listener: AtpListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(next: AtpModuleState): AtpModuleState {
    this.state = next;
    saveAtpState(next);
    this.listeners.forEach((l) => l(next));
    return next;
  }

  isTpScheduled(tp: Pick<ResolvedTpEntity, 'id' | 'code'>): boolean {
    return this.state.items.some(
      (item) => item.tpId === tp.id || item.tpCode === tp.code
    );
  }

  getNextSequenceOrder(subject: string, semester: 'Ganjil' | 'Genap'): number {
    const sameGroup = this.state.items.filter(
      (item) => item.subject === subject && item.semester === semester
    );
    if (sameGroup.length === 0) return 1;
    return Math.max(...sameGroup.map((item) => item.sequenceOrder)) + 1;
  }

  addFromMasterTp(
    tp: ResolvedTpEntity,
    options: {
      semester: 'Ganjil' | 'Genap';
      estimatedHours: number;
      status: AtpRecord['status'];
      sequenceOrder?: number;
    }
  ): { ok: boolean; message: string } {
    if (tp.archived || tp.status !== 'APPROVED') {
      return {
        ok: false,
        message: 'Hanya Master TP berstatus Disetujui yang dapat disusun ke ATP.',
      };
    }

    if (this.isTpScheduled(tp)) {
      return {
        ok: false,
        message: `TP ${tp.code} sudah terdaftar pada Alur Tujuan Pembelajaran.`,
      };
    }

    const hours = Math.max(1, Math.min(60, Math.round(options.estimatedHours || 6)));
    const nextOrder =
      options.sequenceOrder && options.sequenceOrder > 0
        ? Math.round(options.sequenceOrder)
        : this.getNextSequenceOrder(tp.subjectName, options.semester);
    const nowLabel = formatNowLabel(new Date());

    const created: AtpEntity = {
      id: `atp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sequenceOrder: nextOrder,
      subject: tp.subjectName,
      phase: tp.phase,
      semester: options.semester,
      tpCode: tp.code,
      tpId: tp.id,
      cpCode: tp.cpCode,
      element: tp.element,
      tpSummary: `${tp.title} — ${tp.formulation}`,
      estimatedHours: hours,
      status: options.status,
      updatedAt: nowLabel,
    };

    this.commit({
      items: [...this.state.items, created],
      updatedAt: nowLabel,
    });

    return {
      ok: true,
      message: `${tp.code} berhasil ditambahkan ke ATP (${tp.subjectName} · Semester ${options.semester}, Urutan #${nextOrder}).`,
    };
  }

  addAllUnscheduledMasterTps(
    tps: ResolvedTpEntity[],
    semester: 'Ganjil' | 'Genap' = 'Ganjil',
    defaultHours = 6
  ): { ok: boolean; addedCount: number; message: string } {
    const candidates = tps
      .filter(
        (tp) => !tp.archived && tp.status === 'APPROVED' && !this.isTpScheduled(tp)
      )
      .sort((a, b) => a.suggestedOrder - b.suggestedOrder);

    if (candidates.length === 0) {
      return {
        ok: false,
        addedCount: 0,
        message: 'Seluruh Master TP disetujui pada filter ini sudah masuk ke ATP.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const added: AtpEntity[] = [];
    const currentItems = [...this.state.items];

    for (const tp of candidates) {
      const sameGroup = [...currentItems, ...added].filter(
        (item) => item.subject === tp.subjectName && item.semester === semester
      );
      const nextOrder =
        sameGroup.length === 0
          ? 1
          : Math.max(...sameGroup.map((item) => item.sequenceOrder)) + 1;

      added.push({
        id: `atp-${Date.now()}-${added.length}-${Math.random().toString(36).slice(2, 5)}`,
        sequenceOrder: nextOrder,
        subject: tp.subjectName,
        phase: tp.phase,
        semester,
        tpCode: tp.code,
        tpId: tp.id,
        cpCode: tp.cpCode,
        element: tp.element,
        tpSummary: `${tp.title} — ${tp.formulation}`,
        estimatedHours: defaultHours,
        status: 'TERJADWAL',
        updatedAt: nowLabel,
      });
    }

    this.commit({
      items: [...currentItems, ...added],
      updatedAt: nowLabel,
    });

    return {
      ok: true,
      addedCount: added.length,
      message: `${added.length} Master TP disetujui berhasil disusun ke ATP Semester ${semester}.`,
    };
  }

  updateAtpItem(
    id: string,
    patch: Partial<
      Pick<
        AtpEntity,
        'semester' | 'estimatedHours' | 'status' | 'sequenceOrder' | 'tpSummary'
      >
    >
  ): { ok: boolean; message: string } {
    const existing = this.state.items.find((item) => item.id === id);
    if (!existing) {
      return { ok: false, message: 'Entri ATP tidak ditemukan.' };
    }
    const nowLabel = formatNowLabel(new Date());
    const nextItems = this.state.items.map((item) =>
      item.id === id
        ? {
            ...item,
            ...patch,
            estimatedHours:
              patch.estimatedHours !== undefined
                ? Math.max(1, Math.min(60, Math.round(patch.estimatedHours)))
                : item.estimatedHours,
            sequenceOrder:
              patch.sequenceOrder !== undefined
                ? Math.max(1, Math.round(patch.sequenceOrder))
                : item.sequenceOrder,
            updatedAt: nowLabel,
          }
        : item
    );

    this.commit({
      items: nextItems,
      updatedAt: nowLabel,
    });

    return {
      ok: true,
      message: `Entri ATP ${existing.tpCode} berhasil diperbarui.`,
    };
  }

  moveSequenceOrder(
    id: string,
    direction: -1 | 1
  ): { ok: boolean; message: string } {
    const target = this.state.items.find((item) => item.id === id);
    if (!target) return { ok: false, message: 'Entri ATP tidak ditemukan.' };

    const group = this.state.items
      .filter(
        (item) =>
          item.subject === target.subject && item.semester === target.semester
      )
      .sort((a, b) => a.sequenceOrder - b.sequenceOrder);

    const idx = group.findIndex((item) => item.id === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= group.length) {
      return { ok: false, message: 'Urutan sudah berada pada posisi ujung.' };
    }

    const neighbor = group[swapIdx];
    const nowLabel = formatNowLabel(new Date());
    const nextItems = this.state.items.map((item) => {
      if (item.id === target.id) {
        return { ...item, sequenceOrder: neighbor.sequenceOrder, updatedAt: nowLabel };
      }
      if (item.id === neighbor.id) {
        return { ...item, sequenceOrder: target.sequenceOrder, updatedAt: nowLabel };
      }
      return item;
    });

    this.commit({
      items: nextItems,
      updatedAt: nowLabel,
    });

    return {
      ok: true,
      message: `Urutan ${target.tpCode} disesuaikan.`,
    };
  }

  removeAtpItem(id: string): { ok: boolean; message: string } {
    const target = this.state.items.find((item) => item.id === id);
    if (!target) return { ok: false, message: 'Entri ATP tidak ditemukan.' };
    const nowLabel = formatNowLabel(new Date());
    this.commit({
      items: this.state.items.filter((item) => item.id !== id),
      updatedAt: nowLabel,
    });
    return {
      ok: true,
      message: `${target.tpCode} dikeluarkan dari daftar ATP.`,
    };
  }

  resetToSeed(): AtpModuleState {
    const seed = buildSeedState();
    return this.commit(seed);
  }
}

export const atpService = new AtpService();
