import { useEffect, useMemo, useState } from 'react';
import { GitCompare } from 'lucide-react';
import { Alert, Badge, Button, Modal, Select } from '../../../components/ui';
import { atpService } from '../../../services/atp/atpService';
import { formatAtpStatusLabel } from '../../../services/atp/atpValidation';
import type { ResolvedAtpEntity } from '../../../types/atp';

export interface AtpVersionCompareModalProps {
  open: boolean;
  atp: ResolvedAtpEntity | null;
  onClose: () => void;
}

export function AtpVersionCompareModal({
  open,
  atp,
  onClose,
}: AtpVersionCompareModalProps) {
  const snapshots = useMemo(
    () => (atp ? atpService.getAllVersionSnapshots(atp.id) : []),
    [atp]
  );

  const [versionA, setVersionA] = useState('');
  const [versionB, setVersionB] = useState('');
  const [inspectVersion, setInspectVersion] = useState('');

  useEffect(() => {
    if (snapshots.length === 0) {
      setVersionA('');
      setVersionB('');
      setInspectVersion('');
      return;
    }
    const latest = snapshots[0].version;
    const prev = snapshots[1]?.version ?? snapshots[0].version;
    setVersionA(prev);
    setVersionB(latest);
    setInspectVersion(latest);
  }, [snapshots]);

  const comparison = useMemo(() => {
    if (!atp || !versionA || !versionB) return null;
    return atpService.compareAtpVersions(atp.id, versionA, versionB);
  }, [atp, versionA, versionB]);

  const inspectedSnapshot = useMemo(
    () => snapshots.find((s) => s.version === inspectVersion) ?? snapshots[0],
    [snapshots, inspectVersion]
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={
        atp
          ? `Riwayat Versi & Perbandingan · ${atp.code}`
          : 'Riwayat Versi ATP'
      }
      description={
        atp
          ? `${atp.title} · Setiap versi menyimpan snapshot CP dan TP historis yang bersifat immutable.`
          : undefined
      }
      footer={
        <Button variant="outline" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      {atp && (
        <div className="space-y-5">
          {/* Pemilih Perbandingan Dua Versi */}
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <GitCompare className="w-4 h-4 text-[#1E3A8A]" />
              Bandingkan Dua Versi ATP
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Versi Dasar (A)"
                value={versionA}
                onChange={(e) => setVersionA(e.target.value)}
                options={snapshots.map((s) => ({
                  value: s.version,
                  label: `${s.version} · ${formatAtpStatusLabel(s.status)} (${s.recordedAt})`,
                }))}
              />
              <Select
                label="Versi Pembanding (B)"
                value={versionB}
                onChange={(e) => setVersionB(e.target.value)}
                options={snapshots.map((s) => ({
                  value: s.version,
                  label: `${s.version} · ${formatAtpStatusLabel(s.status)} (${s.recordedAt})`,
                }))}
              />
            </div>

            {versionA === versionB ? (
              <Alert variant="info">
                Pilih dua versi yang berbeda untuk melihat selisih urutan TP,
                tahapan, CP rujukan, dan relasi prasyarat.
              </Alert>
            ) : comparison && comparison.diffs.length === 0 ? (
              <Alert variant="success">
                Tidak ada perbedaan struktur antara {versionA} dan {versionB}.
              </Alert>
            ) : (
              comparison && (
                <div className="rounded-md border border-slate-200 bg-white overflow-x-auto">
                  <table className="w-full min-w-[540px] text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Bagian</th>
                        <th className="px-3 py-2 font-semibold">Jenis</th>
                        <th className="px-3 py-2 font-semibold">{versionA}</th>
                        <th className="px-3 py-2 font-semibold">{versionB}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {comparison.diffs.map((d, idx) => (
                        <tr key={`${d.label}-${idx}`}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {d.label}
                          </td>
                          <td className="px-3 py-2">
                            <Badge
                              variant={
                                d.changeKind === 'ADDED'
                                  ? 'success'
                                  : d.changeKind === 'REMOVED'
                                    ? 'danger'
                                    : 'warning'
                              }
                            >
                              {d.changeKind}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-slate-500">
                            {d.versionAValue}
                          </td>
                          <td className="px-3 py-2 text-slate-900 font-medium">
                            {d.versionBValue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>

          {/* Linimasa Versi & Inspeksi Snapshot Immutable */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-xs font-semibold text-slate-900">
                Daftar Versi Tersimpan ({snapshots.length} versi)
              </p>
              <div className="w-full sm:w-64">
                <Select
                  aria-label="Pilih versi untuk inspeksi snapshot"
                  value={inspectVersion}
                  onChange={(e) => setInspectVersion(e.target.value)}
                  options={snapshots.map((s) => ({
                    value: s.version,
                    label: `Inspeksi Snapshot ${s.version}`,
                  }))}
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="px-3.5 py-2.5 text-xs flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-semibold text-slate-900">
                        {snap.version}
                      </span>
                      <Badge variant="neutral">
                        {formatAtpStatusLabel(snap.status)}
                      </Badge>
                      <span className="text-slate-500">{snap.recordedAt}</span>
                    </div>
                    <p className="text-slate-700">{snap.changeSummary}</p>
                    <p className="text-[11px] text-slate-500">
                      Oleh {snap.actorName} ({snap.actorRole}) ·{' '}
                      {snap.cpSnapshots.length} snapshot CP ·{' '}
                      {snap.tpSnapshots.length} snapshot TP
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {inspectedSnapshot && (
              <div className="rounded-md border border-slate-200 p-3.5 space-y-3 bg-white">
                <p className="text-xs font-semibold text-slate-900">
                  Isi Snapshot Historis {inspectedSnapshot.version} (Immutable)
                </p>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-600 uppercase">
                    Snapshot CP pada {inspectedSnapshot.version}
                  </p>
                  {inspectedSnapshot.cpSnapshots.map((cp) => (
                    <div
                      key={cp.cpId}
                      className="rounded border border-slate-100 bg-slate-50 px-2.5 py-2 text-xs"
                    >
                      <span className="font-mono font-semibold text-slate-900 mr-2">
                        {cp.code} ({cp.version})
                      </span>
                      <span className="text-slate-600">{cp.description}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-600 uppercase">
                    Snapshot TP & Urutan pada {inspectedSnapshot.version}
                  </p>
                  {inspectedSnapshot.items
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((it) => {
                      const tpSnap = inspectedSnapshot.tpSnapshots.find(
                        (s) => s.tpId === it.tpId
                      );
                      return (
                        <div
                          key={it.id}
                          className="rounded border border-slate-100 bg-slate-50 px-2.5 py-2 text-xs flex items-start justify-between gap-2"
                        >
                          <div>
                            <span className="font-mono font-semibold text-[#1E3A8A] mr-2">
                              #{it.order} {it.tpCode} ({tpSnap?.version ?? it.tpVersion})
                            </span>
                            <span className="text-slate-800">
                              {tpSnap?.formulation ?? tpSnap?.title ?? ''}
                            </span>
                          </div>
                          <span className="font-mono text-slate-600 shrink-0 tabular-nums">
                            {it.estimatedHours} JP
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
