import {
  Archive,
  GitBranchPlus,
  Link2,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Alert, Badge, Button, Modal } from '../../../components/ui';
import { formatCpStatusLabel } from '../../../services/cp/cpValidation';
import type { ResolvedCpEntity } from '../../../types/cp';

export interface CpDetailModalProps {
  cp: ResolvedCpEntity | null;
  onClose: () => void;
  onEdit: (cp: ResolvedCpEntity) => void;
  onNewVersion: (cp: ResolvedCpEntity) => void;
  onArchiveOrRestore: (cp: ResolvedCpEntity) => void;
  onDelete: (cp: ResolvedCpEntity) => void;
}

export function CpDetailModal({
  cp,
  onClose,
  onEdit,
  onNewVersion,
  onArchiveOrRestore,
  onDelete,
}: CpDetailModalProps) {
  if (!cp) return null;

  return (
    <Modal
      open={Boolean(cp)}
      onClose={onClose}
      size="xl"
      title={`Detail Capaian Pembelajaran — ${cp.code}`}
      description={`${cp.subjectName} (${cp.subjectCode}) · ${cp.phase} · Elemen ${cp.element} · Versi ${cp.version}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
          {!cp.archived && !cp.curriculumArchived && (
            <>
              <Button
                variant="secondary"
                onClick={() => onEdit(cp)}
                leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Ubah CP
              </Button>
              <Button
                variant="secondary"
                onClick={() => onNewVersion(cp)}
                leftIcon={
                  <GitBranchPlus className="w-3.5 h-3.5" aria-hidden="true" />
                }
              >
                Terbitkan Versi Baru
              </Button>
              <Button
                variant="outline"
                onClick={() => onDelete(cp)}
                leftIcon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Hapus
              </Button>
            </>
          )}
          <Button
            variant={cp.archived ? 'primary' : 'danger'}
            onClick={() => onArchiveOrRestore(cp)}
            leftIcon={
              cp.archived ? (
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              )
            }
          >
            {cp.archived ? 'Pulihkan CP' : 'Arsipkan CP'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {cp.archived && (
          <Alert variant="warning" title="Capaian Pembelajaran Diarsipkan">
            CP ini berstatus arsip sejak{' '}
            <strong>{cp.archivedAt ?? '—'}</strong>. Seluruh rumusan dan
            riwayat versinya tetap dipertahankan untuk ketertelusuran historis.
          </Alert>
        )}

        {cp.linkedTpCount > 0 && (
          <Alert
            variant="info"
            title="Perlindungan Integritas Referensi Modul TP"
          >
            CP ini sedang dirujuk oleh{' '}
            <strong>{cp.linkedTpCount} Tujuan Pembelajaran</strong> (
            {cp.linkedTpCodes.join(', ')}). Penghapusan dikunci secara otomatis
            untuk menjaga integritas data TP; gunakan fitur Arsipkan atau
            Terbitkan Versi Baru bila diperlukan.
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-4 text-xs">
          <div>
            <p className="text-slate-500">Kode CP &amp; ID Stabil</p>
            <p className="mt-0.5 font-mono font-semibold text-slate-900">
              {cp.code}
            </p>
            <p className="text-[11px] font-mono text-slate-500">ID: {cp.id}</p>
          </div>
          <div>
            <p className="text-slate-500">Kurikulum Rujukan</p>
            <p className="mt-0.5 font-semibold text-slate-900">
              {cp.curriculumCode} — {cp.curriculumName}
            </p>
            <p className="text-[11px] font-mono text-slate-500">
              Ref ID: {cp.curriculumId}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Mata Pelajaran</p>
            <p className="mt-0.5 font-semibold text-slate-900">
              {cp.subjectCode} — {cp.subjectName}
            </p>
            <p className="text-[11px] font-mono text-slate-500">
              Ref ID: {cp.subjectId}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Fase &amp; Elemen</p>
            <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
              <Badge variant="info">{cp.phase}</Badge>
              <span className="font-semibold text-slate-900">{cp.element}</span>
            </div>
          </div>
          <div>
            <p className="text-slate-500">Versi &amp; Status</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <Badge variant="neutral">{cp.version}</Badge>
              <Badge
                variant={
                  cp.archived
                    ? 'neutral'
                    : cp.status === 'AKTIF'
                      ? 'success'
                      : cp.status === 'REVISI'
                        ? 'warning'
                        : 'neutral'
                }
              >
                {cp.archived ? 'Arsip' : formatCpStatusLabel(cp.status)}
              </Badge>
            </div>
          </div>
          <div>
            <p className="text-slate-500">Referensi TP Terkait</p>
            <p className="mt-0.5 font-semibold text-slate-900 inline-flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
              {cp.linkedTpCount > 0
                ? `${cp.linkedTpCount} TP (${cp.linkedTpCodes.join(', ')})`
                : 'Belum dirujuk TP'}
            </p>
          </div>
          <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-200/80">
            <p className="text-slate-500">Deskripsi Capaian Pembelajaran</p>
            <p className="mt-1 text-sm text-slate-900 leading-relaxed">
              {cp.description}
            </p>
          </div>
          {cp.notes && (
            <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-200/80">
              <p className="text-slate-500">Keterangan</p>
              <p className="mt-0.5 text-slate-700 leading-relaxed">
                {cp.notes}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Riwayat Versi &amp; Perubahan ({cp.versionHistory.length})
            </h3>
            <span className="text-xs text-slate-500">
              Diperbarui terakhir: {cp.updatedAt}
            </span>
          </div>

          {cp.versionHistory.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500">
              Belum ada versi sebelumnya untuk CP ini. Setiap penerbitan versi
              baru atau revisi rumusan akan tercatat otomatis di sini.
            </div>
          ) : (
            <div className="rounded-md border border-slate-200 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="px-3 py-2 whitespace-nowrap">Versi</th>
                    <th className="px-3 py-2 whitespace-nowrap">Elemen</th>
                    <th className="px-3 py-2">Rumusan Versi Sebelumnya</th>
                    <th className="px-3 py-2 whitespace-nowrap">
                      Catatan &amp; Waktu
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {cp.versionHistory.map((snap) => (
                    <tr key={snap.id}>
                      <td className="px-3 py-2 whitespace-nowrap align-top">
                        <Badge variant="neutral">{snap.version}</Badge>
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-800 whitespace-nowrap align-top">
                        {snap.element}
                      </td>
                      <td className="px-3 py-2 text-slate-700 leading-relaxed align-top">
                        {snap.description}
                      </td>
                      <td className="px-3 py-2 text-slate-500 align-top whitespace-nowrap">
                        <p className="text-slate-700 font-medium">
                          {snap.recordedAt}
                        </p>
                        <p className="text-[11px]">{snap.actorName}</p>
                        <p className="text-[11px] max-w-xs whitespace-normal mt-0.5">
                          {snap.changeSummary}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
