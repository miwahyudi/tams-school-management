import { CheckCircle2, Copy, Pencil, ShieldAlert } from 'lucide-react';
import { Alert, Badge, Button, Modal } from '../../../components/ui';
import {
  formatBloomLabel,
  formatComplexityLabel,
  formatSoloLabel,
} from '../../../services/tp/tpGeneratorEngine';
import {
  formatTpSourceLabel,
  formatTpStatusLabel,
} from '../../../services/tp/tpValidation';
import type { ResolvedTpEntity } from '../../../types/tp';

export interface TpDetailModalProps {
  tp: ResolvedTpEntity | null;
  onClose: () => void;
  onEdit: (tp: ResolvedTpEntity) => void;
  onApprove: (tp: ResolvedTpEntity) => void;
  onDuplicate: (tp: ResolvedTpEntity) => void;
}

export function TpDetailModal({
  tp,
  onClose,
  onEdit,
  onApprove,
  onDuplicate,
}: TpDetailModalProps) {
  return (
    <Modal
      open={Boolean(tp)}
      onClose={onClose}
      size="xl"
      title={tp ? `Detail Tujuan Pembelajaran · ${tp.code}` : 'Detail TP'}
      description={
        tp
          ? `${tp.subjectName} · ${tp.phase} · Elemen ${tp.element} · Versi ${tp.version}`
          : undefined
      }
      footer={
        tp ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Tutup
            </Button>
            {!tp.archived && (
              <>
                <Button
                  variant="outline"
                  onClick={() => onDuplicate(tp)}
                  leftIcon={<Copy className="w-3.5 h-3.5" />}
                >
                  Duplikasi Draf
                </Button>
                <Button
                  variant="outline"
                  onClick={() => onEdit(tp)}
                  leftIcon={<Pencil className="w-3.5 h-3.5" />}
                >
                  Ubah TP
                </Button>
                {tp.status !== 'APPROVED' && (
                  <Button
                    onClick={() => onApprove(tp)}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  >
                    Setujui TP (Siap ATP)
                  </Button>
                )}
              </>
            )}
          </>
        ) : undefined
      }
    >
      {tp && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                tp.status === 'APPROVED'
                  ? 'success'
                  : tp.status === 'NEEDS_REVIEW'
                    ? 'warning'
                    : 'info'
              }
            >
              {formatTpStatusLabel(tp.status)}
            </Badge>
            <Badge variant="neutral">Urutan #{tp.suggestedOrder}</Badge>
            <Badge variant="info">{formatBloomLabel(tp.bloomLevel)}</Badge>
            <Badge variant="neutral">{formatSoloLabel(tp.soloLevel)}</Badge>
            <Badge variant="neutral">
              Kompleksitas: {formatComplexityLabel(tp.complexity)}
            </Badge>
            <Badge variant="neutral">{formatTpSourceLabel(tp.source)}</Badge>
          </div>

          {tp.cpVersionOutdated && (
            <Alert
              variant="warning"
              title="Tersedia Versi CP Lebih Baru (Tidak Mengubah TP Otomatis)"
            >
              TP ini disusun mengacu pada CP{' '}
              <strong>
                {tp.cpCode} ({tp.cpVersion})
              </strong>
              , sementara versi aktif CP saat ini adalah{' '}
              <strong>{tp.cpCurrentVersion}</strong>. Sesuai aturan integritas
              TAMS, TP yang sudah disetujui tidak diubah otomatis—guru dapat
              meninjau atau menduplikasi draf jika ingin menyelaraskan.
            </Alert>
          )}

          {tp.linkedAtpCount > 0 && (
            <Alert
              variant="info"
              title="Terhubung ke Modul Alur Tujuan Pembelajaran (ATP)"
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                TP ini direferensikan oleh{' '}
                <strong>{tp.linkedAtpCount} ATP</strong> (
                {tp.linkedAtpCodes.join(', ')}) sehingga penghapusan permanen
                diblokir untuk menjaga integritas alur belajar.
              </span>
            </Alert>
          )}

          {tp.unidentifiedParts && tp.unidentifiedParts.length > 0 && (
            <Alert variant="warning" title="Catatan Bagian Perlu Tinjauan Guru">
              <ul className="list-disc pl-4 space-y-0.5 text-xs">
                {tp.unidentifiedParts.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </Alert>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Judul Singkat
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">
                {tp.title}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Rumusan Tujuan Pembelajaran
              </p>
              <p className="text-sm text-slate-800 leading-relaxed mt-0.5">
                {tp.formulation}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Kompetensi Target
                </p>
                <p className="text-xs text-slate-800 mt-0.5">
                  {tp.targetCompetency}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Lingkup Materi
                </p>
                <p className="text-xs text-slate-800 mt-0.5">
                  {tp.materialScope}
                </p>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Indikator Ketercapaian
              </p>
              <p className="text-xs text-slate-800 leading-relaxed mt-0.5">
                {tp.achievementIndicator}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-md border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">ID CP Stabil</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">
                {tp.cpCode}
              </p>
              <p className="text-[11px] text-slate-400 font-mono truncate">
                {tp.cpId} ({tp.cpVersion})
              </p>
            </div>
            <div className="rounded-md border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">Kurikulum</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {tp.curriculumCode}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {tp.curriculumName}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">Penyusun</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {tp.ownerName}
              </p>
              <p className="text-[11px] text-slate-400">{tp.updatedAt}</p>
            </div>
            <div className="rounded-md border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">Persetujuan</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {tp.approvedBy ?? 'Belum disetujui'}
              </p>
              <p className="text-[11px] text-slate-400">
                {tp.approvedAt ?? '—'}
              </p>
            </div>
          </div>

          {tp.notes && (
            <div className="rounded-md border border-slate-200 bg-white p-3 text-xs">
              <p className="font-semibold text-slate-700">Catatan Pedagogis</p>
              <p className="text-slate-600 mt-0.5">{tp.notes}</p>
            </div>
          )}

          {/* Riwayat Versi TP */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-900">
              Riwayat Versi TP ({tp.versionHistory.length} versi sebelumnya)
            </p>
            {tp.versionHistory.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada riwayat perubahan versi sebelumnya.
              </p>
            ) : (
              <div className="rounded-md border border-slate-200 overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Versi</th>
                      <th className="px-3 py-2 font-semibold">Ringkasan</th>
                      <th className="px-3 py-2 font-semibold">Waktu & Aktor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tp.versionHistory.map((snap) => (
                      <tr key={snap.id}>
                        <td className="px-3 py-2 font-mono font-semibold text-slate-800">
                          {snap.version}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          <p className="font-medium">{snap.changeSummary}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {snap.formulation}
                          </p>
                        </td>
                        <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                          {snap.recordedAt} · {snap.actorName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
