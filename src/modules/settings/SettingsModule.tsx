import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  Select,
  Textarea,
} from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import type { ModuleId } from '../../types/navigation';

export interface SettingsModuleProps {
  onNavigate: (moduleId: ModuleId) => void;
}

export function SettingsModule({ onNavigate }: SettingsModuleProps) {
  const { addToast } = useToast();
  const [sampleModalOpen, setSampleModalOpen] = useState(false);
  const [dateFormat, setDateFormat] = useState('dd-MMM-yyyy');
  const [pageSizeDefault, setPageSizeDefault] = useState('10');
  const [notes, setNotes] = useState(
    'Preferensi ini hanya digunakan untuk pengujian komponen fondasi UI.'
  );

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Administrasi & Sistem · Konfigurasi & Validasi Design System"
        title="Pengaturan"
        description="Preferensi antarmuka lokal, status komponen arsitektur yang masih ditunda (O-13 & autentikasi produksi), serta panel uji komponen Design System."
        primaryAction={
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigate('phase0-reference')}
            leftIcon={<FlaskConical className="w-4 h-4" aria-hidden="true" />}
          >
            Buka Referensi Phase 0 &amp; Governance
          </Button>
        }
      />

      <Alert variant="warning" title="Item yang Sengaja Belum Diaktifkan pada Tahap Fondasi">
        Autentikasi produksi, pengelolaan multi-instalasi lintas proyek (O-13), skema database final, dan deployment publik ditunda hingga keputusan arsitektur terkait disahkan.
      </Alert>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Card
          title="Preferensi Antarmuka (Simulasi)"
          description="Pengaturan tampilan dasar untuk operasional harian lembaga."
        >
          <div className="space-y-4">
            <Select
              label="Format Tanggal Tampilan"
              value={dateFormat}
              onChange={(e) => setDateFormat(e.target.value)}
              options={[
                { value: 'dd-MMM-yyyy', label: '17 Des 2026 (Indonesia Standar)' },
                { value: 'dd/MM/yyyy', label: '17/12/2026 (Numerik Ringkas)' },
                { value: 'yyyy-MM-dd', label: '2026-12-17 (ISO 8601)' },
              ]}
            />
            <Select
              label="Jumlah Baris Default Tabel"
              value={pageSizeDefault}
              onChange={(e) => setPageSizeDefault(e.target.value)}
              options={[
                { value: '5', label: '5 baris per halaman' },
                { value: '10', label: '10 baris per halaman' },
                { value: '20', label: '20 baris per halaman' },
              ]}
            />
            <Input
              label="Mode Runtime"
              value="Tanpa Billing · Tanpa AI Runtime · Data Mock Lokal"
              disabled
            />
            <Textarea
              label="Catatan Administratif Lokal"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex justify-end">
              <Button
                onClick={() =>
                  addToast({
                    variant: 'success',
                    title: 'Preferensi antarmuka disimpan',
                    description: `Format tanggal ${dateFormat} dan ${pageSizeDefault} baris/halaman diterapkan pada sesi ini.`,
                  })
                }
              >
                Simpan Preferensi
              </Button>
            </div>
          </div>
        </Card>

        <Card
          title="Panel Uji Komponen Design System"
          description="Verifikasi langsung Toast notification, Modal, Badge, dan komponen state UI."
        >
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600">
                Uji Notifikasi Toast
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    addToast({
                      variant: 'info',
                      title: 'Informasi sistem',
                      description: 'Contoh notifikasi informatif TAMS.',
                    })
                  }
                >
                  Toast Info
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    addToast({
                      variant: 'success',
                      title: 'Berhasil diproses',
                      description: 'Operasi simulasi selesai tanpa galat.',
                    })
                  }
                >
                  Toast Sukses
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    addToast({
                      variant: 'warning',
                      title: 'Peringatan validasi',
                      description: 'Terdapat data yang perlu ditinjau ulang.',
                    })
                  }
                >
                  Toast Peringatan
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    addToast({
                      variant: 'danger',
                      title: 'Simulasi galat',
                      description: 'Contoh pesan kesalahan akses atau validasi.',
                    })
                  }
                >
                  Toast Galat
                </Button>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-600">
                Varian Status Badge
              </p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="neutral">Arsip</Badge>
                <Badge variant="info">Terjadwal</Badge>
                <Badge variant="success">Aktif / Disetujui</Badge>
                <Badge variant="warning">Draf / Revisi</Badge>
                <Badge variant="danger">Nonaktif / Ditolak</Badge>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-600">
                Uji Dialog Modal
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setSampleModalOpen(true)}
              >
                Buka Contoh Modal
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Card
        title="Pratinjau State Antarmuka (Loading, Empty, Error)"
        description="Komponen state standar yang digunakan konsisten di seluruh 14 modul."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-md border border-slate-200 overflow-hidden">
            <LoadingState label="Memuat data tabel..." />
          </div>
          <div className="rounded-md border border-slate-200 overflow-hidden">
            <EmptyState
              title="Belum ada entri"
              description="Tampilan kosong standar dengan panduan tindakan."
            />
          </div>
          <div className="rounded-md border border-slate-200 overflow-hidden">
            <ErrorState
              title="Gagal memuat data"
              description="Tampilan galat standar dengan tombol muat ulang."
              onRetry={() =>
                addToast({
                  variant: 'info',
                  title: 'Percobaan muat ulang dipicu',
                  description: 'Handler onRetry pada ErrorState berfungsi normal.',
                })
              }
            />
          </div>
        </div>
      </Card>

      <Modal
        open={sampleModalOpen}
        onClose={() => setSampleModalOpen(false)}
        title="Contoh Dialog Modal TAMS"
        description="Verifikasi aksesibilitas fokus, penutupan Escape, dan tata letak tombol aksi."
        footer={
          <>
            <Button variant="outline" onClick={() => setSampleModalOpen(false)}>
              Tutup
            </Button>
            <Button
              onClick={() => {
                setSampleModalOpen(false);
                addToast({
                  variant: 'success',
                  title: 'Konfirmasi modal diterima',
                  description: 'Interaksi komponen Modal berfungsi dengan baik.',
                });
              }}
            >
              Konfirmasi
            </Button>
          </>
        }
      >
        <p className="leading-relaxed">
          Komponen Modal ini mendukung penutupan melalui tombol silang, klik area latar, serta tombol <code>Escape</code> pada keyboard.
        </p>
      </Modal>
    </div>
  );
}
