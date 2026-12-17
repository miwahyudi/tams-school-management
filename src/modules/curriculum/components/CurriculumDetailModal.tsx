import { Archive, Lock, Pencil, RotateCcw } from 'lucide-react';
import { Alert, Badge, Button, Modal } from '../../../components/ui';
import {
  formatCurriculumStatusLabel,
  formatSubjectGroupLabel,
  formatSubjectRequirementLabel,
} from '../../../services/curriculum/curriculumValidation';
import type {
  CurriculumEntity,
  ResolvedCurriculumStructure,
} from '../../../types/curriculum';
import { formatNumberID } from '../../../utils/format';

export interface CurriculumDetailModalProps {
  curriculum: CurriculumEntity | null;
  structures: ResolvedCurriculumStructure[];
  onClose: () => void;
  onEdit: (curriculum: CurriculumEntity) => void;
  onArchiveOrRestore: (curriculum: CurriculumEntity) => void;
}

export function CurriculumDetailModal({
  curriculum,
  structures,
  onClose,
  onEdit,
  onArchiveOrRestore,
}: CurriculumDetailModalProps) {
  if (!curriculum) return null;

  const totalJp = structures.reduce((sum, st) => sum + st.jpAllocation, 0);

  return (
    <Modal
      open={Boolean(curriculum)}
      onClose={onClose}
      size="xl"
      title={`Detail Kurikulum — ${curriculum.name}`}
      description={`Kode ${curriculum.code} · Jenjang ${curriculum.educationLevel} · TA ${curriculum.effectiveYear}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
          {!curriculum.archived && (
            <Button
              variant="secondary"
              onClick={() => onEdit(curriculum)}
              leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Ubah Identitas
            </Button>
          )}
          <Button
            variant={curriculum.archived ? 'primary' : 'danger'}
            onClick={() => onArchiveOrRestore(curriculum)}
            leftIcon={
              curriculum.archived ? (
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              )
            }
          >
            {curriculum.archived ? 'Pulihkan Kurikulum' : 'Arsipkan Kurikulum'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {curriculum.archived && (
          <Alert variant="warning" title="Arsip Kurikulum Historis">
            Kurikulum ini berstatus arsip sejak{' '}
            <strong>{curriculum.archivedAt ?? '—'}</strong>. Struktur pemetaan
            di bawah ini bersifat baca-saja (read-only) untuk menjaga
            ketertelusuran historis.
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-4 text-xs">
          <div>
            <p className="text-slate-500">Kode Kurikulum</p>
            <p className="mt-0.5 font-semibold text-slate-900">
              {curriculum.code}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Jenjang Pendidikan</p>
            <p className="mt-0.5 font-semibold text-slate-900 inline-flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#1E3A8A]" aria-hidden="true" />
              {curriculum.educationLevel} (Terkunci)
            </p>
          </div>
          <div>
            <p className="text-slate-500">Status</p>
            <div className="mt-0.5">
              {curriculum.archived ? (
                <Badge variant="neutral">Arsip Historis</Badge>
              ) : (
                <Badge
                  variant={curriculum.status === 'AKTIF' ? 'success' : 'warning'}
                >
                  {formatCurriculumStatusLabel(curriculum.status)}
                </Badge>
              )}
            </div>
          </div>
          <div>
            <p className="text-slate-500">Tahun Berlaku</p>
            <p className="mt-0.5 font-semibold text-slate-900">
              TA {curriculum.effectiveYear}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Tanggal Berlaku</p>
            <p className="mt-0.5 font-semibold text-slate-900">
              {curriculum.effectiveStartDate} s.d.{' '}
              {curriculum.effectiveEndDate || 'Masih berlaku'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Total Struktur Terpetakan</p>
            <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
              {formatNumberID(structures.length)} pemetaan (
              {formatNumberID(totalJp)} JP/minggu)
            </p>
          </div>
          <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-200/80">
            <p className="text-slate-500">Deskripsi</p>
            <p className="mt-0.5 text-slate-800 leading-relaxed">
              {curriculum.description}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Struktur Mata Pelajaran Terpetakan
            </h3>
            <span className="text-xs text-slate-500">
              Diperbarui terakhir: {curriculum.updatedAt}
            </span>
          </div>

          {structures.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
              Belum ada entri pemetaan struktur pada kurikulum ini.
            </div>
          ) : (
            <div className="rounded-md border border-slate-200 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="px-3 py-2 whitespace-nowrap">
                      Fase &amp; Tingkat
                    </th>
                    <th className="px-3 py-2">Mata Pelajaran</th>
                    <th className="px-3 py-2 whitespace-nowrap">Kelompok</th>
                    <th className="px-3 py-2 whitespace-nowrap">Status</th>
                    <th className="px-3 py-2 whitespace-nowrap text-right">
                      Alokasi JP
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {structures.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="font-medium text-slate-900">
                          {st.gradeLevel}
                        </span>{' '}
                        <span className="text-slate-500">({st.phase})</span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-medium text-slate-900">
                          {st.subjectName}
                        </span>{' '}
                        <span className="text-slate-500">
                          [{st.subjectCode}]
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                        {formatSubjectGroupLabel(st.subjectGroup)}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Badge
                            variant={
                              st.requirement === 'WAJIB' ? 'info' : 'warning'
                            }
                          >
                            {formatSubjectRequirementLabel(st.requirement)}
                          </Badge>
                          {st.isLocalContent && (
                            <Badge variant="success">Mulok</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-right font-semibold text-slate-900">
                        {formatNumberID(st.jpAllocation)} JP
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
