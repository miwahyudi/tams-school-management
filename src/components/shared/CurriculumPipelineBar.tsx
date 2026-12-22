import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  GitBranch,
  ListChecks,
  Target,
} from 'lucide-react';
import { useAtpState } from '../../hooks/useAtpState';
import { useCpState } from '../../hooks/useCpState';
import { useDocumentImportState } from '../../hooks/useDocumentImportState';
import { useTpState } from '../../hooks/useTpState';
import { atpService } from '../../services/atp/atpService';
import { cpService } from '../../services/cp/cpService';
import { tpService } from '../../services/tp/tpService';
import type { ModuleId } from '../../types/navigation';
import { cn } from '../../utils/cn';
import { formatNumberID } from '../../utils/format';

export interface PipelineNavigationOptions {
  tab?: string;
  documentId?: string;
  cpId?: string;
}

export interface CurriculumPipelineBarProps {
  activeStage: 'curriculum' | 'cp' | 'tp' | 'atp';
  onNavigate: (moduleId: ModuleId, options?: PipelineNavigationOptions) => void;
}

export function CurriculumPipelineBar({
  activeStage,
  onNavigate,
}: CurriculumPipelineBarProps) {
  const docState = useDocumentImportState();
  useAtpState();
  useCpState();
  useTpState();

  const cpStats = cpService.getSummaryStats();
  const tpStats = tpService.getSummaryStats();
  const atpStats = atpService.getSummaryStats();

  const totalDocs = docState.documents.filter((d) => !d.archived).length;
  const pendingValidationCount = docState.candidates.filter(
    (c) =>
      c.extractionStatus === 'PENDING_REVIEW' ||
      c.extractionStatus === 'NEEDS_MAPPING' ||
      c.extractionStatus === 'VALIDATED' ||
      c.extractionStatus === 'APPROVED'
  ).length;
  const approvedReadyForMasterCp = docState.candidates.filter(
    (c) => c.extractionStatus === 'APPROVED'
  ).length;

  const stages: Array<{
    id: 'curriculum' | 'cp' | 'tp' | 'atp';
    moduleId: ModuleId;
    stepNumber: string;
    title: string;
    substeps: string;
    metricLabel: string;
    highlightNote?: string;
    icon: typeof BookOpen;
    defaultTab?: string;
  }> = [
    {
      id: 'curriculum',
      moduleId: 'curriculum',
      stepNumber: '01',
      title: 'Modul Kurikulum',
      substeps:
        'Upload Dokumen Resmi → Pustaka Dokumen → Document Reader → Ekstraksi & Pemetaan CP',
      metricLabel: `${formatNumberID(totalDocs)} dokumen · ${formatNumberID(docState.candidates.length)} kandidat`,
      icon: FileText,
      defaultTab: 'documents',
    },
    {
      id: 'cp',
      moduleId: 'cp',
      stepNumber: '02',
      title: 'Modul CP',
      substeps: 'Validasi & Persetujuan → Master CP',
      metricLabel: `${formatNumberID(cpStats.activeCps)} Master CP`,
      highlightNote:
        pendingValidationCount > 0
          ? `${formatNumberID(pendingValidationCount)} antrean validasi${approvedReadyForMasterCp > 0 ? ` (${approvedReadyForMasterCp} siap impor)` : ''}`
          : undefined,
      icon: Target,
      defaultTab: pendingValidationCount > 0 ? 'validation' : 'active',
    },
    {
      id: 'tp',
      moduleId: 'tp',
      stepNumber: '03',
      title: 'Modul TP',
      substeps: 'Automatic TP Generator → Master TP',
      metricLabel: `${formatNumberID(tpStats.totalTps)} Master TP`,
      highlightNote: `${formatNumberID(tpStats.approvedTps)} disetujui siap ATP`,
      icon: ListChecks,
      defaultTab: 'manage',
    },
    {
      id: 'atp',
      moduleId: 'atp',
      stepNumber: '04',
      title: 'Modul ATP',
      substeps: 'Pemilihan CP/TP Disetujui → Tahapan & Progresi Alur → Persetujuan ATP',
      metricLabel: `${formatNumberID(atpStats.totalAtps)} dokumen ATP · ${formatNumberID(atpStats.totalItems)} TP`,
      highlightNote: `${formatNumberID(atpStats.approvedCount)} disetujui`,
      icon: GitBranch,
    },
  ];

  const activeIndex = stages.findIndex((s) => s.id === activeStage);

  return (
    <nav
      aria-label="Alur Terpadu Kurikulum hingga ATP"
      className="rounded-lg border border-slate-200 bg-white p-3.5"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
          Alur Terpadu Kurikulum → Dokumen Resmi → CP → TP → ATP
        </p>
        <span className="text-[11px] text-slate-500 hidden sm:inline">
          Klik tahap untuk berpindah langsung antar modul
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
        {stages.map((stage, idx) => {
          const Icon = stage.icon;
          const isCurrent = stage.id === activeStage;
          const isCompleted = idx < activeIndex;
          return (
            <div key={stage.id} className="flex items-stretch gap-2 min-w-0">
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    stage.moduleId,
                    stage.defaultTab ? { tab: stage.defaultTab } : undefined
                  )
                }
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'flex-1 text-left rounded-md border px-3 py-2.5 transition-colors cursor-pointer min-w-0',
                  isCurrent
                    ? 'border-[#1E3A8A] bg-[#1E3A8A]/5'
                    : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/70'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/80'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={cn(
                        'font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0',
                        isCurrent
                          ? 'bg-[#1E3A8A] text-white'
                          : isCompleted
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-200 text-slate-700'
                      )}
                    >
                      {stage.stepNumber}
                    </span>
                    <Icon
                      className={cn(
                        'w-3.5 h-3.5 shrink-0',
                        isCurrent
                          ? 'text-[#1E3A8A]'
                          : isCompleted
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cn(
                        'text-xs font-semibold truncate',
                        isCurrent ? 'text-[#1E3A8A]' : 'text-slate-900'
                      )}
                    >
                      {stage.title}
                    </span>
                  </div>
                  {isCompleted && (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-snug">
                  {stage.substeps}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-800">
                    {stage.metricLabel}
                  </span>
                  {stage.highlightNote && (
                    <span className="text-[10px] font-medium text-[#1E3A8A] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                      {stage.highlightNote}
                    </span>
                  )}
                </div>
              </button>

              {idx < stages.length - 1 && (
                <div className="hidden md:flex items-center justify-center text-slate-300 shrink-0">
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
