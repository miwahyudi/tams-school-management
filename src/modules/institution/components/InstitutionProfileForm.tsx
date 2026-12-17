import { useEffect, useState, type FormEvent } from 'react';
import { Lock, RotateCcw, Save } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import {
  institutionService,
  type AuditActor,
} from '../../../services/institution/institutionService';
import {
  hasErrors,
  validateInstitutionProfile,
  validatePrincipalIdentity,
} from '../../../services/institution/institutionValidation';
import type {
  FieldChangeDiff,
  InstitutionProfileDetails,
  PrincipalIdentity,
  SchoolStatus,
  ValidationErrors,
} from '../../../types/institution';

export interface InstitutionProfileFormProps {
  profile: InstitutionProfileDetails;
  principal: PrincipalIdentity;
  actor: AuditActor;
}

const LEVEL_LABELS: Record<InstitutionProfileDetails['level'], string> = {
  PAUD: 'PAUD (Terkunci sesuai instalasi)',
  SD: 'Sekolah Dasar / SD (Terkunci sesuai instalasi)',
  SMP: 'Sekolah Menengah Pertama / SMP (Terkunci sesuai instalasi)',
  SMA: 'Sekolah Menengah Atas / SMA (Terkunci sesuai instalasi)',
};

export function InstitutionProfileForm({
  profile,
  principal,
  actor,
}: InstitutionProfileFormProps) {
  const { addToast } = useToast();

  const [profileDraft, setProfileDraft] =
    useState<InstitutionProfileDetails>(profile);
  const [profileErrors, setProfileErrors] = useState<
    ValidationErrors<keyof InstitutionProfileDetails>
  >({});

  const [principalDraft, setPrincipalDraft] =
    useState<PrincipalIdentity>(principal);
  const [principalErrors, setPrincipalErrors] = useState<
    ValidationErrors<keyof PrincipalIdentity>
  >({});

  const [pendingConfirm, setPendingConfirm] = useState<{
    target: 'profile' | 'principal';
    diffs: FieldChangeDiff[];
  } | null>(null);

  useEffect(() => {
    setProfileDraft(profile);
  }, [profile]);

  useEffect(() => {
    setPrincipalDraft(principal);
  }, [principal]);

  const updateProfileField = <K extends keyof InstitutionProfileDetails>(
    field: K,
    value: InstitutionProfileDetails[K]
  ) => {
    setProfileDraft((prev) => ({ ...prev, [field]: value }));
    setProfileErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const updatePrincipalField = <K extends keyof PrincipalIdentity>(
    field: K,
    value: PrincipalIdentity[K]
  ) => {
    setPrincipalDraft((prev) => ({ ...prev, [field]: value }));
    setPrincipalErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleProfileSubmit = (event: FormEvent) => {
    event.preventDefault();
    const errors = validateInstitutionProfile(profileDraft);
    setProfileErrors(errors);
    if (hasErrors(errors)) {
      addToast({
        variant: 'danger',
        title: 'Validasi profil lembaga gagal',
        description:
          'Lengkapi seluruh kolom wajib dan pastikan format NPSN/kontak sudah benar.',
      });
      return;
    }

    const diffs = institutionService.previewProfileDiff(profileDraft);
    if (diffs.length === 0) {
      addToast({
        variant: 'info',
        title: 'Belum ada perubahan',
        description: 'Data profil lembaga masih sama dengan data tersimpan.',
      });
      return;
    }

    setPendingConfirm({ target: 'profile', diffs });
  };

  const handlePrincipalSubmit = (event: FormEvent) => {
    event.preventDefault();
    const errors = validatePrincipalIdentity(principalDraft);
    setPrincipalErrors(errors);
    if (hasErrors(errors)) {
      addToast({
        variant: 'danger',
        title: 'Validasi identitas kepala sekolah gagal',
        description:
          'Periksa nama, email, telepon, serta format 18 digit jika NIP diisi.',
      });
      return;
    }

    const diffs = institutionService.previewPrincipalDiff(principalDraft);
    if (diffs.length === 0) {
      addToast({
        variant: 'info',
        title: 'Belum ada perubahan',
        description: 'Identitas kepala sekolah masih sama dengan data tersimpan.',
      });
      return;
    }

    setPendingConfirm({ target: 'principal', diffs });
  };

  const handleConfirmSave = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.target === 'profile') {
      const result = institutionService.updateProfile(profileDraft, actor);
      if (result.ok) {
        addToast({
          variant: 'success',
          title: 'Profil lembaga tersimpan',
          description: result.message,
        });
      } else {
        setProfileErrors(
          (result.errors as ValidationErrors<keyof InstitutionProfileDetails>) ??
            {}
        );
        addToast({
          variant: 'danger',
          title: 'Gagal menyimpan profil lembaga',
          description: result.message,
        });
      }
    } else {
      const result = institutionService.updatePrincipal(principalDraft, actor);
      if (result.ok) {
        addToast({
          variant: 'success',
          title: 'Identitas kepala sekolah tersimpan',
          description: result.message,
        });
      } else {
        setPrincipalErrors(
          (result.errors as ValidationErrors<keyof PrincipalIdentity>) ?? {}
        );
        addToast({
          variant: 'danger',
          title: 'Gagal menyimpan identitas kepala sekolah',
          description: result.message,
        });
      }
    }
    setPendingConfirm(null);
  };

  return (
    <div className="space-y-6">
      <Alert variant="info" title="Konfigurasi Instalasi Satu Lembaga">
        Jenjang pendidikan <strong>{profile.level}</strong> dikunci sesuai instalasi TAMS dan tidak dapat diubah langsung melalui formulir profil. Seluruh perubahan identitas memerlukan konfirmasi dan tercatat otomatis di tab Audit Perubahan.
      </Alert>

      {/* Section 1: Profil Lembaga */}
      <Card
        title="Profil Lembaga"
        description="Identitas administratif, domisili, dan saluran komunikasi resmi satuan pendidikan."
      >
        <form
          onSubmit={handleProfileSubmit}
          noValidate
          className="space-y-5"
          aria-label="Formulir profil lembaga"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2 lg:col-span-2">
              <Input
                label="Nama Sekolah"
                required
                value={profileDraft.name}
                onChange={(e) => updateProfileField('name', e.target.value)}
                error={profileErrors.name}
                placeholder="Contoh: SDN Dummy Percontohan 01"
              />
            </div>

            <Input
              label="NPSN"
              required
              inputMode="numeric"
              maxLength={8}
              value={profileDraft.npsn}
              onChange={(e) => updateProfileField('npsn', e.target.value)}
              error={profileErrors.npsn}
              helperText="Tepat 8 digit angka (nol di depan dipertahankan)"
              className="font-mono"
            />

            <Input
              label="Jenjang Pendidikan"
              value={LEVEL_LABELS[profileDraft.level]}
              disabled
              leftAdornment={<Lock className="w-3.5 h-3.5" aria-hidden="true" />}
              helperText="Dikunci sesuai instalasi lembaga"
            />

            <Select
              label="Status Sekolah"
              required
              value={profileDraft.schoolStatus}
              onChange={(e) =>
                updateProfileField('schoolStatus', e.target.value as SchoolStatus)
              }
              error={profileErrors.schoolStatus}
              options={[
                { value: 'NEGERI', label: 'Negeri' },
                { value: 'SWASTA', label: 'Swasta' },
              ]}
            />

            <Input
              label="Kode Pos"
              inputMode="numeric"
              maxLength={5}
              value={profileDraft.postalCode}
              onChange={(e) => updateProfileField('postalCode', e.target.value)}
              error={profileErrors.postalCode}
              placeholder="Contoh: 10110"
              className="font-mono"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <h3 className="text-xs font-semibold text-slate-600">
              Alamat &amp; Wilayah Administratif
            </h3>

            <Textarea
              label="Alamat Jalan / Nomor"
              required
              rows={2}
              value={profileDraft.address}
              onChange={(e) => updateProfileField('address', e.target.value)}
              error={profileErrors.address}
              placeholder="Contoh: Jl. Pendidikan No. 14"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Input
                label="Desa / Kelurahan"
                required
                value={profileDraft.village}
                onChange={(e) => updateProfileField('village', e.target.value)}
                error={profileErrors.village}
              />
              <Input
                label="Kecamatan"
                required
                value={profileDraft.subDistrict}
                onChange={(e) =>
                  updateProfileField('subDistrict', e.target.value)
                }
                error={profileErrors.subDistrict}
              />
              <Input
                label="Kabupaten / Kota"
                required
                value={profileDraft.regencyCity}
                onChange={(e) =>
                  updateProfileField('regencyCity', e.target.value)
                }
                error={profileErrors.regencyCity}
              />
              <Input
                label="Provinsi"
                required
                value={profileDraft.province}
                onChange={(e) => updateProfileField('province', e.target.value)}
                error={profileErrors.province}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <h3 className="text-xs font-semibold text-slate-600">
              Kontak &amp; Laman Resmi
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Email Lembaga"
                type="email"
                required
                value={profileDraft.email}
                onChange={(e) => updateProfileField('email', e.target.value)}
                error={profileErrors.email}
                placeholder="tatausaha@sekolah.sch.id"
              />
              <Input
                label="Nomor Telepon"
                type="tel"
                required
                value={profileDraft.phone}
                onChange={(e) => updateProfileField('phone', e.target.value)}
                error={profileErrors.phone}
                placeholder="021-5550192"
              />
              <Input
                label="Website"
                type="url"
                value={profileDraft.website}
                onChange={(e) => updateProfileField('website', e.target.value)}
                error={profileErrors.website}
                placeholder="https://sekolah.sch.id"
                helperText="Opsional (awali dengan https://)"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <Button
              variant="outline"
              onClick={() => {
                setProfileDraft(profile);
                setProfileErrors({});
              }}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Batalkan Perubahan
            </Button>
            <Button
              type="submit"
              leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
            >
              Simpan Profil Lembaga
            </Button>
          </div>
        </form>
      </Card>

      {/* Section 2: Identitas Kepala Sekolah */}
      <Card
        title="Identitas Kepala Sekolah"
        description="Pejabat penanggung jawab akademik dan penandatangan dokumen resmi lembaga."
      >
        <form
          onSubmit={handlePrincipalSubmit}
          noValidate
          className="space-y-5"
          aria-label="Formulir identitas kepala sekolah"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nama Kepala Sekolah"
              required
              value={principalDraft.name}
              onChange={(e) => updatePrincipalField('name', e.target.value)}
              error={principalErrors.name}
              placeholder="Nama lengkap beserta gelar"
            />
            <Input
              label="NIP Kepala Sekolah"
              inputMode="numeric"
              maxLength={18}
              value={principalDraft.nip}
              onChange={(e) => updatePrincipalField('nip', e.target.value)}
              error={principalErrors.nip}
              helperText="Opsional (jika diisi wajib tepat 18 digit angka)"
              placeholder="Kosongkan jika non-ASN"
              className="font-mono"
            />
            <Input
              label="Nomor Telepon Kepala Sekolah"
              type="tel"
              required
              value={principalDraft.phone}
              onChange={(e) => updatePrincipalField('phone', e.target.value)}
              error={principalErrors.phone}
              placeholder="0812-xxxx-xxxx"
            />
            <Input
              label="Email Kepala Sekolah"
              type="email"
              required
              value={principalDraft.email}
              onChange={(e) => updatePrincipalField('email', e.target.value)}
              error={principalErrors.email}
              placeholder="kepsek@sekolah.sch.id"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <Button
              variant="outline"
              onClick={() => {
                setPrincipalDraft(principal);
                setPrincipalErrors({});
              }}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Batalkan Perubahan
            </Button>
            <Button
              type="submit"
              leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
            >
              Simpan Identitas Kepala Sekolah
            </Button>
          </div>
        </form>
      </Card>

      {/* Confirmation Modal Before Saving */}
      <Modal
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        title={
          pendingConfirm?.target === 'profile'
            ? 'Konfirmasi Perubahan Profil Lembaga'
            : 'Konfirmasi Perubahan Identitas Kepala Sekolah'
        }
        description="Periksa ringkasan perubahan sebelum menyimpan. Setiap perubahan akan dicatat pada Audit Perubahan."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingConfirm(null)}>
              Batal
            </Button>
            <Button onClick={handleConfirmSave}>Ya, Simpan Perubahan</Button>
          </>
        }
      >
        {pendingConfirm && (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-3 py-2 font-semibold">Kolom</th>
                  <th className="px-3 py-2 font-semibold">Sebelum</th>
                  <th className="px-3 py-2 font-semibold">Sesudah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pendingConfirm.diffs.map((diff) => (
                  <tr key={diff.field}>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {diff.label}
                    </td>
                    <td className="px-3 py-2 text-slate-500">{diff.before}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {diff.after}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
