import type {
  AtpSequenceMode,
  AtpTpItem,
  AtpTpSnapshot,
} from '../../types/atp';
import type {
  BloomLevel,
  ComplexityLevel,
  PedagogicalKnowledgeBaseState,
  SoloLevel,
} from '../../types/pedagogicalKb';

const BLOOM_RANK: Record<BloomLevel, number> = {
  C1: 1,
  C2: 2,
  C3: 3,
  C4: 4,
  C5: 5,
  C6: 6,
};

const SOLO_RANK: Record<SoloLevel, number> = {
  PRESTRUCTURAL: 0,
  UNISTRUCTURAL: 1,
  MULTISTRUCTURAL: 2,
  RELATIONAL: 3,
  EXTENDED_ABSTRACT: 4,
};

const COMPLEXITY_RANK: Record<ComplexityLevel, number> = {
  DASAR: 1,
  MENENGAH: 2,
  LANJUT: 3,
};

const COMPLEXITY_LABELS: Record<ComplexityLevel, string> = {
  DASAR: 'Dasar',
  MENENGAH: 'Menengah',
  LANJUT: 'Lanjut',
};

export interface ProgressionCandidateMeta {
  tpId: string;
  tpCode: string;
  title: string;
  materialScope: string;
  bloomLevel: BloomLevel;
  soloLevel: SoloLevel;
  complexity: ComplexityLevel;
  suggestedOrder: number;
}

export interface ProgressionRecommendationItem {
  itemId: string;
  tpId: string;
  tpCode: string;
  recommendedOrder: number;
  recommendedStageIndex: number; // 0 = Awal/Dasar, 1 = Menengah, 2 = Lanjut (disesuaikan jumlah stage)
  sequenceMode: AtpSequenceMode;
  reason: string;
  score: number;
}

export interface ProgressionRecommendationResult {
  hasCycle: boolean;
  cycleTpCodes: string[];
  orderedItems: AtpTpItem[];
  explanations: ProgressionRecommendationItem[];
  ruleSummary: string;
}

export interface DependencyGraphAnalysis {
  hasCycle: boolean;
  cycleNodes: string[]; // tpIds dalam siklus
  orderMismatchItemIds: string[]; // itemId yang muncul sebelum prasyaratnya
  missingPrerequisiteLinks: Array<{
    itemId: string;
    tpCode: string;
    missingTpId: string;
  }>;
}

/**
 * Deteksi siklus dependensi prasyarat pada graf berarah (prerequisiteTpId -> dependentTpId)
 * serta ketidakcocokan urutan & referensi prasyarat yang hilang.
 */
export function analyzeDependencyGraph(items: AtpTpItem[]): DependencyGraphAnalysis {
  const sorted = [...items].sort((a, b) => a.order - b.order);
  const indexByTpId = new Map<string, number>();
  const itemByTpId = new Map<string, AtpTpItem>();
  sorted.forEach((it, idx) => {
    indexByTpId.set(it.tpId, idx);
    itemByTpId.set(it.tpId, it);
  });

  const missingPrerequisiteLinks: DependencyGraphAnalysis['missingPrerequisiteLinks'] = [];
  const orderMismatchItemIds: string[] = [];

  for (const item of sorted) {
    const itemPos = indexByTpId.get(item.tpId) ?? 0;
    for (const prereqId of item.prerequisiteTpIds) {
      if (prereqId === item.tpId) {
        // Self-dependency selalu siklus
        continue;
      }
      if (!indexByTpId.has(prereqId)) {
        missingPrerequisiteLinks.push({
          itemId: item.id,
          tpCode: item.tpCode,
          missingTpId: prereqId,
        });
        continue;
      }
      const prereqPos = indexByTpId.get(prereqId)!;
      if (prereqPos > itemPos) {
        orderMismatchItemIds.push(item.id);
      }
    }
  }

  // DFS 3-warna untuk mendeteksi siklus pada graf prasyarat
  // Edge: item.tpId bergantung pada prereqId (cek apakah ada cycle)
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map<string, number>();
  sorted.forEach((it) => color.set(it.tpId, WHITE));

  const stack: string[] = [];
  const cycleSet = new Set<string>();

  const dfs = (tpId: string): boolean => {
    color.set(tpId, GRAY);
    stack.push(tpId);
    const node = itemByTpId.get(tpId);
    const deps = node?.prerequisiteTpIds ?? [];
    for (const depId of deps) {
      if (depId === tpId) {
        cycleSet.add(tpId);
        return true;
      }
      if (!itemByTpId.has(depId)) continue;
      const c = color.get(depId) ?? WHITE;
      if (c === GRAY) {
        const startIdx = stack.indexOf(depId);
        const slice = startIdx >= 0 ? stack.slice(startIdx) : [depId, tpId];
        slice.forEach((id) => cycleSet.add(id));
        return true;
      }
      if (c === WHITE) {
        if (dfs(depId)) return true;
      }
    }
    stack.pop();
    color.set(tpId, BLACK);
    return false;
  };

  let hasCycle = false;
  for (const it of sorted) {
    if ((color.get(it.tpId) ?? WHITE) === WHITE) {
      if (dfs(it.tpId)) {
        hasCycle = true;
      }
    }
  }

  return {
    hasCycle,
    cycleNodes: Array.from(cycleSet),
    orderMismatchItemIds: Array.from(new Set(orderMismatchItemIds)),
    missingPrerequisiteLinks,
  };
}

/**
 * Menghitung skor progresi pedagogis deterministik (0-token AI) untuk mengurutkan TP:
 * bobot utama Kompleksitas -> Taksonomi Bloom -> Taksonomi SOLO -> Urutan disarankan TP.
 */
function computePedagogicalProgressionScore(
  meta: ProgressionCandidateMeta,
  kb: PedagogicalKnowledgeBaseState
): number {
  const complexityRule = kb.complexityRules.find(
    (r) => r.level === meta.complexity
  );
  const complexityWeight =
    complexityRule?.sequencingWeight ?? COMPLEXITY_RANK[meta.complexity] ?? 2;
  const bloomRank = BLOOM_RANK[meta.bloomLevel] ?? 2;
  const soloRank = SOLO_RANK[meta.soloLevel] ?? 2;
  const orderHint = Math.min(meta.suggestedOrder || 1, 50);

  return complexityWeight * 1000 + bloomRank * 100 + soloRank * 10 + orderHint;
}

function buildTransparentReason(
  meta: ProgressionCandidateMeta,
  prereqCodes: string[],
  kb: PedagogicalKnowledgeBaseState
): string {
  const complexityLabel = COMPLEXITY_LABELS[meta.complexity] ?? meta.complexity;
  const rule = kb.learningProgressionRules.find(
    (r) =>
      (meta.complexity === 'MENENGAH' && r.toComplexity === 'MENENGAH') ||
      (meta.complexity === 'LANJUT' && r.toComplexity === 'LANJUT')
  );

  const parts: string[] = [
    `Kompleksitas ${complexityLabel}`,
    `Bloom ${meta.bloomLevel}`,
    `SOLO ${meta.soloLevel.replace('_', ' ')}`,
  ];

  if (prereqCodes.length > 0) {
    parts.push(`mengikuti prasyarat eksplisit (${prereqCodes.join(', ')})`);
  } else if (rule) {
    parts.push(`sesuai pola KB "${rule.ruleLabel}"`);
  } else {
    parts.push('pondasi pengenalan konsep awal');
  }

  return `${parts.join(' · ')}.`;
}

/**
 * Deterministic Learning Progression Engine (0 external AI APIs, 0 AI tokens).
 * Menggabungkan aturan Basis Pengetahuan (Bloom, SOLO, Kompleksitas, Progression Rules)
 * dan topological sort prasyarat eksplisit guru tanpa mengarang prasyarat yang tidak ada.
 */
export function computeDeterministicProgression(params: {
  items: AtpTpItem[];
  metaByTpId: Map<string, ProgressionCandidateMeta>;
  snapshotsByTpId?: Map<string, AtpTpSnapshot>;
  stageIds: string[];
  kb: PedagogicalKnowledgeBaseState;
}): ProgressionRecommendationResult {
  const { items, metaByTpId, snapshotsByTpId, stageIds, kb } = params;

  if (items.length === 0) {
    return {
      hasCycle: false,
      cycleTpCodes: [],
      orderedItems: [],
      explanations: [],
      ruleSummary: 'Belum ada TP pada draf ATP untuk disusun progresinya.',
    };
  }

  const graph = analyzeDependencyGraph(items);
  if (graph.hasCycle) {
    const cycleTpCodes = items
      .filter((it) => graph.cycleNodes.includes(it.tpId))
      .map((it) => it.tpCode);
    return {
      hasCycle: true,
      cycleTpCodes,
      orderedItems: items,
      explanations: [],
      ruleSummary: `Deteksi ketergantungan melingkar pada ${cycleTpCodes.join(' ↔ ')}. Selesaikan siklus prasyarat sebelum menyusun rekomendasi alur.`,
    };
  }

  const resolveMeta = (item: AtpTpItem): ProgressionCandidateMeta => {
    const live = metaByTpId.get(item.tpId);
    if (live) return live;
    const snap = snapshotsByTpId?.get(item.tpId);
    if (snap) {
      return {
        tpId: snap.tpId,
        tpCode: snap.code,
        title: snap.title,
        materialScope: snap.materialScope,
        bloomLevel: snap.bloomLevel,
        soloLevel: snap.soloLevel,
        complexity: snap.complexity,
        suggestedOrder: item.order,
      };
    }
    return {
      tpId: item.tpId,
      tpCode: item.tpCode,
      title: item.tpCode,
      materialScope: '',
      bloomLevel: 'C2',
      soloLevel: 'MULTISTRUCTURAL',
      complexity: 'MENENGAH',
      suggestedOrder: item.order,
    };
  };

  // Hitung skor deterministik tiap node
  const scoreMap = new Map<string, number>();
  const metaMap = new Map<string, ProgressionCandidateMeta>();
  items.forEach((it) => {
    const meta = resolveMeta(it);
    metaMap.set(it.tpId, meta);
    scoreMap.set(it.tpId, computePedagogicalProgressionScore(meta, kb));
  });

  // Topological sort (Kahn's algorithm) dengan priority queue berbasis skor pedagogis
  const itemByTpId = new Map<string, AtpTpItem>();
  items.forEach((it) => itemByTpId.set(it.tpId, it));

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  items.forEach((it) => {
    inDegree.set(it.tpId, 0);
    dependents.set(it.tpId, []);
  });

  items.forEach((it) => {
    const validPrereqs = Array.from(new Set(it.prerequisiteTpIds)).filter(
      (pid) => pid !== it.tpId && itemByTpId.has(pid)
    );
    inDegree.set(it.tpId, validPrereqs.length);
    validPrereqs.forEach((pid) => {
      dependents.get(pid)?.push(it.tpId);
    });
  });

  const ready: AtpTpItem[] = items.filter((it) => (inDegree.get(it.tpId) ?? 0) === 0);
  const sortReady = () => {
    ready.sort((a, b) => {
      const diff = (scoreMap.get(a.tpId) ?? 0) - (scoreMap.get(b.tpId) ?? 0);
      if (diff !== 0) return diff;
      return a.tpCode.localeCompare(b.tpCode, 'id');
    });
  };
  sortReady();

  const sortedResult: AtpTpItem[] = [];
  while (ready.length > 0) {
    const current = ready.shift()!;
    sortedResult.push(current);
    for (const depTpId of dependents.get(current.tpId) ?? []) {
      const nextDeg = (inDegree.get(depTpId) ?? 1) - 1;
      inDegree.set(depTpId, nextDeg);
      if (nextDeg === 0) {
        const depItem = itemByTpId.get(depTpId);
        if (depItem) {
          ready.push(depItem);
          sortReady();
        }
      }
    }
  }

  // Fallback pengaman jika masih ada node tersisa (seharusnya tidak terjadi karena cycle dicek)
  if (sortedResult.length < items.length) {
    const seen = new Set(sortedResult.map((i) => i.tpId));
    items.forEach((i) => {
      if (!seen.has(i.tpId)) sortedResult.push(i);
    });
  }

  const safeStageIds = stageIds.length > 0 ? stageIds : [items[0].stageId];
  const explanations: ProgressionRecommendationItem[] = [];

  const orderedItems: AtpTpItem[] = sortedResult.map((item, idx) => {
    const meta = metaMap.get(item.tpId)!;
    const complexityTier = (COMPLEXITY_RANK[meta.complexity] ?? 2) - 1; // 0..2
    const stageIdx = Math.min(
      safeStageIds.length - 1,
      Math.max(
        0,
        safeStageIds.length >= 3
          ? complexityTier
          : Math.floor((idx / Math.max(sortedResult.length, 1)) * safeStageIds.length)
      )
    );
    const prereqCodes = item.prerequisiteTpIds
      .map((pid) => itemByTpId.get(pid)?.tpCode)
      .filter((c): c is string => Boolean(c));

    const reason = buildTransparentReason(meta, prereqCodes, kb);
    explanations.push({
      itemId: item.id,
      tpId: item.tpId,
      tpCode: item.tpCode,
      recommendedOrder: idx + 1,
      recommendedStageIndex: stageIdx,
      sequenceMode: 'SYSTEM_RECOMMENDED',
      reason,
      score: scoreMap.get(item.tpId) ?? 0,
    });

    return {
      ...item,
      order: idx + 1,
      stageId: safeStageIds[stageIdx] ?? item.stageId,
      sequenceMode: 'SYSTEM_RECOMMENDED',
      recommendationReason: reason,
    };
  });

  return {
    hasCycle: false,
    cycleTpCodes: [],
    orderedItems,
    explanations,
    ruleSummary: `Mesin progresi lokal (0-token AI · ${kb.version}) menyusun ${orderedItems.length} TP secara deterministik berdasarkan kompleksitas (Dasar → Menengah → Lanjut), taksonomi Bloom & SOLO, serta prasyarat eksplisit guru.`,
  };
}

/**
 * Evaluasi status penandaan urutan (`SYSTEM_RECOMMENDED` / `TEACHER_CUSTOM` / `NEEDS_REVIEW`)
 * untuk setiap item ATP berdasarkan graf prasyarat dan penurunan kompleksitas tajam.
 */
export function evaluateItemSequenceStatuses(params: {
  items: AtpTpItem[];
  metaByTpId: Map<string, ProgressionCandidateMeta>;
  snapshotsByTpId?: Map<string, AtpTpSnapshot>;
}): AtpTpItem[] {
  const { items, metaByTpId, snapshotsByTpId } = params;
  const sorted = [...items].sort((a, b) => a.order - b.order);
  const graph = analyzeDependencyGraph(sorted);
  const mismatchSet = new Set(graph.orderMismatchItemIds);
  const cycleSet = new Set(graph.cycleNodes);
  const missingItemSet = new Set(graph.missingPrerequisiteLinks.map((m) => m.itemId));

  return sorted.map((item, idx) => {
    const hasDependencyIssue =
      mismatchSet.has(item.id) ||
      cycleSet.has(item.tpId) ||
      missingItemSet.has(item.id);

    // Cek penurunan kompleksitas drastis (mis. LANJUT sebelum DASAR pada CP yang sama)
    const curComplex =
      metaByTpId.get(item.tpId)?.complexity ??
      snapshotsByTpId?.get(item.tpId)?.complexity;
    let sharpComplexityDrop = false;
    if (idx > 0 && curComplex === 'DASAR') {
      const prev = sorted[idx - 1];
      const prevComplex =
        metaByTpId.get(prev.tpId)?.complexity ??
        snapshotsByTpId?.get(prev.tpId)?.complexity;
      if (prev.cpId === item.cpId && prevComplex === 'LANJUT') {
        sharpComplexityDrop = true;
      }
    }

    if (hasDependencyIssue || sharpComplexityDrop) {
      return {
        ...item,
        order: idx + 1,
        sequenceMode: 'NEEDS_REVIEW',
      };
    }

    return {
      ...item,
      order: idx + 1,
    };
  });
}
