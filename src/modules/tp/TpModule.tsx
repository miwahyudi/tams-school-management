import { useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  Pagination,
  SearchInput,
  Select,
  Textarea,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { useToast } from '../../hooks/useToast';
import { foundationService } from '../../services/foundationService';
import type { TpRecord, TpSource } from '../../types/domain';
import type { ColumnDef, SemanticVariant } from '../../types/ui';

function tpSourceVariant(source: TpSource): SemanticVariant {
  switch (source) {
    case 'GENERATED':
      return 'info';
    case 'MANUAL':
      return 'neutral';
    case 'COMBINED':
      return 'warning';
  }
}

export function TpModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const [tps, setTps] = useState<TpRecord[]>(() => foundationService.getTps());
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [cpCode, setCpCode] = useState('CP-MTK-B-01');
  const [tpCode, setTpCode] = useState('');
  const [description, setDescription] = useState('');

  const filtered = useMemo(() => {
    if (sourceFilter === 'ALL') return tps;
    return tps.filter((item) => item.source === sourceFilter);
  }, [tps, sourceFilter]);

  const table = useTableState<TpRecord>({
    data: filtered,
    searchFields: (row) => [
      row.code,
      row.cpCode,
      row.subject,
      row.description,
      row.ownerTeacher,
    ],
    initialPageSize: 5,
  });

  const handleCreate = (event: FormEvent) => {
    event.preventDefault();
    if (!tpCode.trim() || !description.trim()) return;
    const next: TpRecord = {
      id: `tp-sim-${Date.now()}`,
      code: tpCode.trim(),
      cpCode,
      subject: cpCode.includes('IPAS') ? 'IPAS' : 'Matematika',
      phase: 'Fase B',
      description: description.trim(),
      source: 'MANUAL',
      status: 'DRAFT',
      ownerTeacher: 'Siti Rahmawati, S.Pd.',
    };
    setTps((prev) => [next, ...prev]);
    setTpCode('');
    setDescription('');
    setModalOpen(false);
    addToast({
      variant: 'success',
      title: 'Draf TP ditambahkan (Simulasi)',
      description: `${next.code} dicatat dengan sumber MANUAL dan status DRAFT.`,
    });
  };

  const columns: ColumnDef<TpRecord>[] = [
    {
      key: 'code',
      header: 'Kode TP & CP',
      widthClass: 'w-40',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">
            {row.code}
          </p>
          <p className="font-mono text-[11px] text-slate-500 mt-0.5">
            {row.cpCode}
          </p>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Rumusan Tujuan Pembelajaran',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800 leading-relaxed">
            {row.description}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {row.subject} · {row.phase} · {row.ownerTeacher}
          </p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Sumber (A-39)',
      widthClass: 'w-32',
      render: (row) => (
        <Badge variant={tpSourceVariant(row.source)}>{row.source}</Badge>
      ),
    },
    {
      key: 'status',
      header: 'Persetujuan (A-42)',
      widthClass: 'w-32',
      render: (row) => (
        <Badge variant={row.status === 'APPROVED' ? 'success' : 'warning'}>
          {row.status === 'APPROVED' ? 'Disetujui' : 'Draf'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Kurikulum & Pembelajaran · Zero AI Deterministik (A-29/A-39)"
        title="Tujuan Pembelajaran (TP)"
        description="Penyusunan dan persetujuan Tujuan Pembelajaran berbasis templat deterministik dan input manual guru tanpa layanan AI runtime."
        viewMode={mode}
        onViewModeChange={setMode}
        primaryAction={
          <Button
            size="sm"
            onClick={() => setModalOpen(true)}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Susun TP (Simulasi)
          </Button>
        }
      />

      <Alert variant="info" title="Kepatuhan Zero AI Runtime">
        Label <strong>GENERATED</strong> pada kolom sumber TP menandakan penurunan aturan/templat deterministik berbasis struktur CP — bukan keluaran model AI eksternal.
      </Alert>

      <Card noPadding>
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari kode TP, CP, atau rumusan..."
          />
          <div className="w-full sm:w-52">
            <Select
              aria-label="Filter sumber TP"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Sumber TP' },
                { value: 'GENERATED', label: 'GENERATED (Templat)' },
                { value: 'MANUAL', label: 'MANUAL' },
                { value: 'COMBINED', label: 'COMBINED' },
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={table.paginate(table.filteredData)}
          rowKey={(row) => row.id}
          viewMode={mode}
          onRetry={simulateReload}
        />

        {mode === 'ready' && (
          <Pagination
            page={table.page}
            totalPages={table.totalPages}
            totalItems={table.totalItems}
            pageSize={table.pageSize}
            onPageChange={table.setPage}
            onPageSizeChange={table.setPageSize}
          />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Tujuan Pembelajaran (Simulasi)"
        description="Draf TP baru dicatat dengan status DRAFT sebelum disetujui (A-42)."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="add-tp-form">
              Simpan Draf TP
            </Button>
          </>
        }
      >
        <form id="add-tp-form" onSubmit={handleCreate} className="space-y-4">
          <Select
            label="Capaian Pembelajaran Induk"
            value={cpCode}
            onChange={(e) => setCpCode(e.target.value)}
            options={[
              { value: 'CP-MTK-B-01', label: 'CP-MTK-B-01 — Matematika (Bilangan)' },
              { value: 'CP-MTK-B-02', label: 'CP-MTK-B-02 — Matematika (Pengukuran)' },
              { value: 'CP-IPAS-B-01', label: 'CP-IPAS-B-01 — IPAS (Pemahaman IPAS)' },
            ]}
          />
          <Input
            label="Kode TP"
            required
            placeholder="Contoh: TP-MTK-B-01.3"
            value={tpCode}
            onChange={(e) => setTpCode(e.target.value)}
          />
          <Textarea
            label="Rumusan Tujuan Pembelajaran"
            required
            rows={4}
            placeholder="Tuliskan kompetensi dan lingkup materi secara operasional..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
}
