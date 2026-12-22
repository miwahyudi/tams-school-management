import { Copy, GitBranch, GitCompare, Pencil } from 'lucide-react';
import { Alert, Badge, Button, Modal } from '../../../components/ui';
import {
  formatAtpSequenceModeLabel,
  formatAtpStatusLabel,
} from '../../../services/atp/atpValidation';
import type { ResolvedAtpEntity } from '../../../types/atp';
import { formatNumberID } from '../../../utils/format';

export interface AtpDetailModalProps {
  open: boolean;
  atp: ResolvedAtpEntity | null;
  onClose: () => void;
  onEditInBuilder: (atp: ResolvedAtpEntity) => void;
  onOpenVersions: (atp: ResolvedAtpEntity) => void;
  onDuplicate: (atp: ResolvedAtpEntity) => void;
}

export function AtpDetailModal({
  open,
  atp,
  onClose,
  onEditInBuilder,
  onOpenVersions,
  onDuplicate,
}: AtpDetailModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={atp ? `${atp.code} — ${atp.title}` : 'Detail Dokumen ATP'}
      description={
        atp
          ? `${atp.curriculumName} · ${atp.subjectName} · ${atp.phase} · TA ${atp.academicYear}`
          : undefined
      }
      footer={
        atp && (
          <div className="flex items-center justify-between w-full gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onOpenVersions(atp)}
                leftIcon={<GitCompare className="w-3.5 h-3.5" />}
              >
                Riwayat Versi ({atp.versionHistory.length + 1})
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onDuplicate(atp)}
                leftIcon={<Copy className="w-3.5 h-3.5" />}
              >
                Duplikasi Draf
              </Button>
            </div>
            <div className="flex items-center gap-2">
              {!atp.archived && (
                <Button
                  size="sm"
                  onClick={() => onEditInBuilder(atp)}
                  leftIcon={<Pencil className="w-3.5 h-3.5" />}
                >
                  Sunting di Builder
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={onClose}>
                Tutup
              </Button>
            </div>
          </div>
        )
      }
    >
      {atp && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge
              variant={
                atp.status === 'APPROVED'
                  ? 'success'
                  : atp.status === 'REVISED'
                    ? 'warning'
                    : atp.status === 'IN_REVIEW'
                      ? 'info'
                      : 'neutral'
              }
            >
              {formatAtpStatusLabel(atp.status)}
            </Badge>
            <Badge variant="neutral">{atp.version}</Badge>
            <Badge variant="neutral">
              {formatNumberID(atp.stages.length)} Tahapan ·{' '}
              {formatNumberID(atp.items.length)} TP ·{' '}
              {formatNumberID(atp.totalEstimatedHours)} JP
            </Badge>
            {atp.linkedRpmCount > 0 && (
              <Badge variant="info">
                Dirujuk {atp.linkedRpmCount} RPM ({atp.linkedRpmCodes.join(', ')})
              </Badge>
            )}
          </div>

          {atp.description && (
            <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3">
              {atp.description}
            </p>
          )}

          {(atp.cpDriftCount > 0 || atp.tpDriftCount > 0) && (
            <Alert variant="warning" title="Perubahan Terdeteksi pada CP/TP Sumber">
              Terdapat pembaruan pada {atp.cpDriftCount} CP dan {atp.tpDriftCount}{' '}
              TP sejak snapshot ATP ini dibuat. Versi historis ATP tetap aman
              menggunakan snapshot yang tersimpan.
            </Alert>
          )}

          {atp.validation.errorCount > 0 && (
            <Alert variant="danger" title="Temuan Error Validasi">
              {atp.validation.issues
                .filter((i) => i.severity === 'ERROR')
                .map((i) => i.message)
                .join(' ')}
            </Alert>
          )}

          {/* Daftar CP Rujukan */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-900">
              Capaian Pembelajaran Rujukan ({atp.cpSnapshots.length} CP)
            </p>
            <div className="space-y-1.5">
              {atp.cpSnapshots.map((cp) => (
                <div
                  key={cp.cpId}
                  className="rounded-md border border-slate-200 px-3 py-2 text-xs space-y-0.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900">
                      {cp.code}
                    </span>
                    <Badge variant="neutral">{cp.version}</Badge>
                    <Badge variant="info">{cp.element}</Badge>
                  </div>
                  <p className="text-slate-600">{cp.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Tahapan & Alur TP */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-900">
              Struktur Tahapan & Alur Tujuan Pembelajaran
            </p>
            {atp.stages
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((stage) => {
                const items = atp.resolvedItems.filter(
                  (it) => it.stageId === stage.id
                );
                return (
                  <div
                    key={stage.id}
                    className="rounded-md border border-slate-200 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-xs font-semibold text-slate-900">
                        {stage.order}. {stage.name}
                      </p>
                      <Badge variant="neutral">
                        {stage.semesterHint ?? 'Ganjil'} · {items.length} TP
                      </Badge>
                    </div>
                    {stage.progressionDescription && (
                      <p className="text-xs text-slate-600">
                        {stage.progressionDescription}
                      </p>
                    )}
                    <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1">
                      {items.map((it) => {
                        const prereqCodes = it.prerequisiteTpIds
                          .map(
                            (pid) =>
                              atp.resolvedItems.find((x) => x.tpId === pid)
                                ?.tpCode
                          )
                          .filter(Boolean);
                        return (
                          <div key={it.id} className="py-2 space-y-1 text-xs">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-semibold text-slate-900">
                                  #{it.order} {it.tpCode}
                                </span>
                                <Badge variant="neutral">
                                  {it.tpComplexity} · {it.tpBloomLevel}
                                </Badge>
                                <Badge variant="info">
                                  {formatAtpSequenceModeLabel(it.sequenceMode)}
                                </Badge>
                              </div>
                              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                                {it.estimatedHours} JP
                              </span>
                            </div>
                            <p className="font-medium text-slate-900">
                              {it.tpTitle}
                            </p>
                            <p className="text-slate-600">{it.tpFormulation}</p>
                            {it.progressionNote && (
                              <p className="text-[11px] text-slate-500">
                                Catatan progresi: {it.progressionNote}
                              </p>
                            )}
                            {prereqCodes.length > 0 && (
                              <p className="text-[11px] text-[#1E3A8A] flex items-center gap-1">
                                <GitBranch className="w-3 h-3" />
                                Prasyarat: {prereqCodes.join(', ')}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </Modal>
  );
}
