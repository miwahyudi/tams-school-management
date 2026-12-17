import { useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { StatCard } from '../../components/shared/StatCard';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Select,
  Textarea,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useToast } from '../../hooks/useToast';
import { foundationService } from '../../services/foundationService';
import type { AcademicPeriod, InstitutionLevel } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';
import { formatNumberID } from '../../utils/format';

export function InstitutionModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const initial = foundationService.getInstitution();
  const periods = foundationService.getAcademicPeriods();

  const [name, setName] = useState(initial.name);
  const [npsn, setNpsn] = useState(initial.npsn);
  const [level, setLevel] = useState<InstitutionLevel>(initial.level);
  const [principalName, setPrincipalName] = useState(initial.principalName);
  const [email, setEmail] = useState(initial.email);
  const [address, setAddress] = useState(initial.address);
  const [capacity, setCapacity] = useState(String(initial.accountCapacityLimit));

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    addToast({
      variant: 'success',
      title: 'Perubahan simulasi disimpan',
      description: `Profil ${name} (jenjang ${level}) diperbarui pada state lokal UI.`,
    });
  };

  const periodColumns: ColumnDef<AcademicPeriod>[] = [
    {
      key: 'year',
      header: 'Tahun Ajaran',
      render: (row) => <span className="font-medium text-slate-900">{row.year}</span>,
    },
    {
      key: 'semester',
      header: 'Semester',
      render: (row) => row.semester,
    },
    {
      key: 'range',
      header: 'Rentang Waktu',
      render: (row) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {row.startDate} – {row.endDate}
        </span>
      ),
    },
    {
      key: 'rombel',
      header: 'Rombel',
      align: 'right',
      render: (row) => formatNumberID(row.rombelCount),
    },
    {
      key: 'students',
      header: 'Peserta Didik',
      align: 'right',
      render: (row) => formatNumberID(row.studentCount),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge
          variant={
            row.status === 'AKTIF'
              ? 'success'
              : row.status === 'TERJADWAL'
                ? 'info'
                : 'neutral'
          }
        >
          {row.status === 'AKTIF'
            ? 'Aktif'
            : row.status === 'TERJADWAL'
              ? 'Terjadwal'
              : 'Arsip'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Master & Kelembagaan · Isolasi Satu Lembaga per Instalasi"
        title="Manajemen Lembaga"
        description="Konfigurasi identitas satuan pendidikan, jenjang operasional (PAUD/SD/SMP/SMA), tahun ajaran aktif, dan kuota akun lembaga."
        viewMode={mode}
        onViewModeChange={setMode}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Jenjang Terkonfigurasi"
          value={level}
          caption="Menentukan aturan penugasan guru & format raport"
        />
        <StatCard
          label="Batas Kapasitas Akun"
          value={capacity}
          unit="akun"
          caption="Default D-49 adalah 100 akun per lembaga"
        />
        <StatCard
          label="Periode Akademik Aktif"
          value={`${initial.activeAcademicYear}`}
          unit={initial.activeSemester}
          caption="1 periode aktif pada satu waktu"
        />
      </div>

      <Alert variant="warning" title="Batasan Ruang Lingkup Fondasi">
        Pengelolaan lintas instalasi dan peran pengelola pusat (O-13) belum diimplementasikan. Perubahan formulir di bawah ini hanya berlaku pada state lokal browser.
      </Alert>

      <Card
        title="Identitas Satuan Pendidikan"
        description="Formulir placeholder menggunakan komponen Input, Select, dan Textarea dari Design System."
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nama Satuan Pendidikan"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="NPSN"
              required
              value={npsn}
              onChange={(e) => setNpsn(e.target.value)}
              helperText="8 digit kode referensi lembaga (simulasi)"
            />
            <Select
              label="Jenjang Pendidikan"
              required
              value={level}
              onChange={(e) => setLevel(e.target.value as InstitutionLevel)}
              options={[
                { value: 'PAUD', label: 'PAUD (Aturan Penugasan D-39)' },
                { value: 'SD', label: 'Sekolah Dasar (SD)' },
                { value: 'SMP', label: 'Sekolah Menengah Pertama (SMP)' },
                { value: 'SMA', label: 'Sekolah Menengah Atas (SMA)' },
              ]}
            />
            <Input
              label="Kapasitas Maksimal Akun (D-49)"
              type="number"
              min={10}
              max={500}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              helperText="Nilai baku arsitektur v2.4: 100 akun"
            />
            <Input
              label="Nama Kepala Sekolah"
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
            />
            <Input
              label="Email Resmi Lembaga"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <Textarea
            label="Alamat Lengkap Satuan Pendidikan"
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
            <Button
              variant="outline"
              onClick={() => {
                setName(initial.name);
                setNpsn(initial.npsn);
                setLevel(initial.level);
                setPrincipalName(initial.principalName);
                setEmail(initial.email);
                setAddress(initial.address);
                setCapacity(String(initial.accountCapacityLimit));
                addToast({
                  variant: 'info',
                  title: 'Formulir dikembalikan',
                  description: 'Data lembaga kembali ke nilai awal simulasi.',
                });
              }}
            >
              Reset
            </Button>
            <Button
              type="submit"
              leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
            >
              Simpan Simulasi
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Daftar Tahun Ajaran & Semester"
        description="Riwayat periode akademik lembaga beserta jumlah rombongan belajar."
        noPadding
      >
        <DataTable
          columns={periodColumns}
          data={periods}
          rowKey={(row) => row.id}
          viewMode={mode}
          onRetry={simulateReload}
        />
      </Card>
    </div>
  );
}
