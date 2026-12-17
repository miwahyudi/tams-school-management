import { useState } from 'react';
import { Eye, FileDown } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Modal,
  SearchInput,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { useToast } from '../../hooks/useToast';
import { foundationService } from '../../services/foundationService';
import type { ReportCardRecord } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';

export function ReportCardsModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const reports = foundationService.getReportCards();
  const [preview, setPreview] = useState<ReportCardRecord | null>(null);

  const table = useTableState<ReportCardRecord>({
    data: reports,
    searchFields: (row) => [
      row.nisn,
      row.studentName,
      row.className,
      row.snapshotVersion,
    ],
    initialPageSize: 5,
  });

  const columns: ColumnDef<ReportCardRecord>[] = [
    {
      key: 'student',
      header: 'Peserta Didik',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">
            <span className="font-mono">{row.nisn}</span> · Kelas {row.className} ·{' '}
            {row.period}
          </p>
        </div>
      ),
    },
    {
      key: 'snapshot',
      header: 'Snapshot (A-45)',
      widthClass: 'w-44',
      render: (row) => (
        <span className="font-mono text-xs text-slate-700">
          {row.snapshotVersion}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status Kunci',
      widthClass: 'w-40',
      render: (row) => (
        <Badge
          variant={
            row.lockStatus === 'FINAL_SNAPSHOT'
              ? 'success'
              : row.lockStatus === 'MENUNGGU_VALIDASI'
                ? 'info'
                : 'warning'
          }
        >
          {row.lockStatus === 'FINAL_SNAPSHOT'
            ? 'Snapshot Final'
            : row.lockStatus === 'MENUNGGU_VALIDASI'
              ? 'Menunggu Validasi'
              : 'Draf'}
        </Badge>
      ),
    },
    {
      key: 'drive',
      header: 'Ekspor Drive',
      widthClass: 'w-40',
      render: (row) => (
        <Badge
          variant={
            row.driveExportStatus === 'TERSIMPAN_DRIVE' ? 'info' : 'neutral'
          }
        >
          {row.driveExportStatus === 'TERSIMPAN_DRIVE'
            ? 'Tersimpan di Drive'
            : 'Belum Diekspor'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Pratinjau',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setPreview(row)}
          leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Narasi
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Asesmen & Pelaporan · Narasi Deterministik 4 Bagian (A-54)"
        title="Raport"
        description="Penyusunan snapshot raport semester tanpa AI runtime, pratinjau narasi capaian terstruktur, dan kesiapan ekspor PDF/DOCX ke Google Drive pribadi guru."
        viewMode={mode}
        onViewModeChange={setMode}
      />

      <Alert variant="info" title="Arsitektur Snapshot & Penyimpanan Dokumen">
        Narasi raport disusun secara deterministik (Capaian, Kekuatan, Area Peningkatan, Tindak Lanjut). Berkas PDF/DOCX tidak pernah disimpan sebagai binary di database, melainkan diekspor ke Google Drive pengguna (scope terbatas <code>drive.file</code>).
      </Alert>

      <Card noPadding>
        <div className="p-4 border-b border-slate-200">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari nama siswa, NISN, atau versi snapshot..."
          />
        </div>

        <DataTable
          columns={columns}
          data={table.filteredData}
          rowKey={(row) => row.id}
          viewMode={mode}
          onRetry={simulateReload}
        />
      </Card>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={`Pratinjau Narasi Raport — ${preview?.studentName ?? ''}`}
        description={
          preview
            ? `NISN ${preview.nisn} · Kelas ${preview.className} · ${preview.period} · ${preview.snapshotVersion}`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setPreview(null)}>
              Tutup
            </Button>
            <Button
              leftIcon={<FileDown className="w-4 h-4" aria-hidden="true" />}
              onClick={() => {
                addToast({
                  variant: 'info',
                  title: 'Ekspor PDF/DOCX (Simulasi)',
                  description:
                    'Pembangkit PDF/DOCX sisi server telah lulus Phase 0 PoC dan akan dihubungkan setelah modul operasional aktif.',
                });
                setPreview(null);
              }}
            >
              Simulasikan Ekspor PDF
            </Button>
          </>
        }
      >
        {preview && (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500">1. Capaian Utama</p>
              <p className="text-sm text-slate-800 leading-relaxed">
                {preview.narrative.capaian}
              </p>
            </div>
            <div className="space-y-1 pt-3 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-500">2. Kekuatan</p>
              <p className="text-sm text-slate-800 leading-relaxed">
                {preview.narrative.kekuatan}
              </p>
            </div>
            <div className="space-y-1 pt-3 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-500">
                3. Area yang Perlu Ditingkatkan
              </p>
              <p className="text-sm text-slate-800 leading-relaxed">
                {preview.narrative.areaPeningkatan}
              </p>
            </div>
            <div className="space-y-1 pt-3 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-500">4. Tindak Lanjut</p>
              <p className="text-sm text-slate-800 leading-relaxed">
                {preview.narrative.tindakLanjut}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
