# TAMS — Laporan Audit Kelayakan & Proof of Concept (Phase 0)

**Baseline Target Terbaru:** **TAMS Master Framework v2.4** *(mencakup **D-49**: kapasitas 100 akun per lembaga, simulasi 50 pengguna bersamaan, serta validasi teknis **O-13**; seluruh keputusan baseline v2.3 dipertahankan)*  
**Status Berkas Governance di Workspace:** 6 berkas governance v2.3 (`README.md`, `docs/README.md`, `docs/governance/README.md`, `TAMS_MASTER_FRAMEWORK_v2.3.md`, `TAMS_DECISION_LOG_v2.3.md`, `TAMS_CHANGELOG_v2.3.md`) utuh tanpa perubahan; **berkas resmi `TAMS_MASTER_FRAMEWORK_v2.4.md` belum tersinkronisasi ke `docs/governance/` workspace ini** *(tidak dimodifikasi atau dikarang di lokal)*.  
**Tanggal Pembaruan Laporan:** 17 Desember 2026  
**Akun Pemilik Sesi:** `miewahyoedi@gmail.com` *(akun Google pribadi `@gmail.com`, bukan Workspace)*  
**Proyek Firebase (Starter Tier):** `vaulted-gear-9flln` *(tanpa Cloud Billing)*  
**Edisi & ID Database Aktual:** **Cloud Firestore Enterprise Edition (Free Tier)** — Named Database `ai-studio-tamsschoolmanage-ed70eef7-5003-44f0-a6f1-fdf1e61d5f2c`  
**Keputusan Kelayakan Phase 1:** **HOLD — PHASE 0 v2.4 BELUM SELESAI / BELUM BOLEH MEMULAI PHASE 1**

---

## 1. Ringkasan Status Seluruh Komponen Phase 0 (Baseline v2.4)

| No | Komponen Phase 0 | Status Aktual | Ringkasan Bukti & Batasan |
|---|---|---|---|
| 1 | Environment & Build | **PASS** *(dipertahankan)* | Node.js `v22.24.0`, React 19, Vite 6.2, TypeScript 5.8, Express 5.3, Tailwind 4.1. `tsc --noEmit`, `vite build`, `npx eslint firestore.rules`, dan anti-AI scan (`0` paket AI) lulus. |
| 2 | Authentication (Firebase Auth) | **PASS** *(Browser Sign-In & HTTP 401)* / **BLOCKED** *(Admin Token Revocation)* / **NOT TESTED** *(Live `/api/poc/auth/me` HTTP 200)* | Login Google browser terbukti (`uid: YZq0RbwEUXX9o37uKCS0WLcBjMd2`, `emailVerified: true`). Penolakan `HTTP 401` & normalisasi Gmail **PASS**. Revokasi token server via Identity Toolkit Admin terbukti **BLOCKED** (`HTTP 403`, proyek host `912520415470` tidak memiliki izin/API aktif). |
| 3 | Backend Security (Node.js + RBAC + Rules) | **PASS** *(Express, RBAC, PAUD, Rules Deploy & Unauth Deny)* / **BLOCKED** *(Server-Only Firestore via Admin SDK di Starter Tier)* | Express security headers, RBAC 4 peran (`D-46`), aturan `PAUD` (`D-39`), serta rules `/serverOnlyProbe`, `/pocDummyRecords`, dan `/pocDocumentSnapshots` ter-deploy (`HTTP 403` tanpa auth) **PASS**. Akses Firestore dari service account server terbukti empiris **`HTTP 403 PERMISSION_DENIED` (BLOCKED)** di Starter Tier tanpa billing. |
| 4 | Cloud Firestore (Edisi, Rules, CRUD, Beban Jaringan Nyata 50 Bersamaan) | **PASS** *(Edition Probe, Rules Deploy, Anti-Binary Unauth Deny)* / **PARTIAL (WARN)** *(Cold 50-way HTTPS Burst dari 1 Container: 43/50 HTTP 403, 7 timeout)* / **BLOCKED** *(Server Admin SDK)* / **NOT TESTED** *(Ulang CRUD & 50-Concurrent Authenticated Read/Write di Browser)* | Named DB Enterprise Edition terverifikasi; `(default)` = `HTTP 404`. Probe jaringan nyata 50 koneksi cold HTTPS serentak dari 1 container menghasilkan `43/50 HTTP 403`, `0` error 5xx, `7` connect timeout (`p95 10,4s`) — membuktikan risiko cold-TLS fan-out jika 50 klien ditumpuk ke 1 container tanpa pooling. Uji terautentikasi 50× `getDocFromServer` + 10× write burst telah dipasang di Card 04 (**NOT TESTED** di browser). |
| 5 | Google Drive API (`drive.file`) | **PASS** *(OAuth Config & Strict Non-Broad Scope Guard)* / **NOT TESTED** *(Live Browser Create, Read, Delete & Post-Delete HTTP 404 Verify, Google Picker O-02)* | Konfigurasi OAuth hanya meminta `https://www.googleapis.com/auth/drive.file`. `server/driveProxy.ts` diperketat untuk menolak **seluruh** scope Drive selain `drive.file` dan otomatis menjalankan verifikasi ulang `GET` pasca-`DELETE` (mengharapkan `HTTP 404` / `verifiedGone: true`). Eksekusi interaktif di browser menunggu uji pengguna (**NOT TESTED**). |
| 6 | XLSX Import & Export | **PASS** *(dipertahankan)* | Round-trip `TAMS_STUDENT_IMPORT_V1_DUMMY.xlsx` (`8.255–8.256 byte`) di memori, NISN nol di depan utuh (`0012345678`), `VALID=3`, `DUPLICATE=1`, `NEEDS_REVIEW=1`, `INVALID=1`, `skippedEmptyRows=1`, tolak 3 kolom terlarang & versi salah & file korup. |
| 7 | Document Generation (DOCX, PDF, Preview In-App, Metadata Snapshot & Anti-Binary Firestore) | **PASS** *(Server DOCX/PDF Content + Zero AI + Anti-Binary Rules Deploy & Unauth Reject)* / **NOT TESTED** *(Preview PDF In-App & Uji Authenticated Metadata Snapshot/Anti-Binary di Browser)* | DOCX (`10.665 B`) & PDF (`2.573 B`, `%PDF-1.7`, A4) terverifikasi isi aktualnya tanpa AI (**PASS**). Preview PDF in-app (`<iframe>` ObjectURL memori) dan koleksi Firestore `/pocDocumentSnapshots/{docId}` dengan aturan **anti-binary & immutable** (`hasOnly` menolak `Bytes`/`fileBase64`, wajib `aiApiUsed == false`) telah di-deploy (`unauth binary write = HTTP 403`). Pengujian klik tombol di browser berstatus **NOT TESTED**. |
| 8 | Firestore Quota Simulator (D-49: 100 Akun / 50 Bersamaan) & Cloud Run Starter Tier | **PASS** *(Perbaikan Preset/Slider Konsisten, Verifikasi Target & Stres D-49, Simpan Konfigurasi/Hasil, Live 50-Concurrent Express)* / **NOT TESTED** *(Riwayat Billing, Slot 2 App, Publish Cloud Run)* | Bug clamping DOM slider saat berpindah preset telah diperbaiki (fixed max slider + state preset aktif + echo konfigurasi server + simpan riwayat ke `localStorage`). Target D-49 (`100/50/50/18 kls`) = `20,01% RU / 23,64% WU`; Stres D-49 (`100/100/50/24 kls + backup`) = `45,40% RU / 35,02% WU`. |
| 9 | Validasi Teknis O-13 (Registri Platform, Isolasi Tenant, Admin SDK, IAM Starter Tier, Revokasi Token) | **PASS** *(Prototipe State Machine, Isolasi Tenant, D-46, Cap 100 Akun, Handover)* / **BLOCKED** *(Persistensi Server Admin SDK & Revokasi Token Paksa di Starter Tier)* | Prototipe O-13 + kapasitas 100 akun (2 tenant × 100 akun, tolak ke-101, D-46 mutlak) **PASS**. Investigasi empiris IAM membuktikan service account container (`project 912520415470`) ditolak `HTTP 403` oleh Firestore dan Identity Toolkit Admin API pada `vaulted-gear-9flln`. Alternatif zero-billing (Opsi A) telah dianalisis lengkap. |
| 10 | GitHub–AI Studio–Antigravity & Sync Baseline v2.4 | **NOT TESTED** *(Integritas 6 Berkas v2.3 PASS; Berkas v2.4 Belum Tersinkronisasi)* | Berkas governance v2.3 utuh 100%. Berkas resmi `TAMS_MASTER_FRAMEWORK_v2.4.md` belum ada di workspace; alur Antigravity lokal tetap **NOT TESTED** dari cloud sandbox. |

---

## 2. Detail Penyempurnaan & Bukti Aktual Per Prioritas

### 2.1 Prioritas 1 — Perbaikan Firestore Quota Simulator (D-49) — **PASS**
- **Akar masalah yang diperbaiki (`src/components/PocWorkbench.tsx`):**
  1. Sebelumnya, atribut `max` pada slider `Aktif Harian` (`max={simRegisteredAccounts}`) dan `Bersamaan` (`max={Math.min(simUsers, 50)}`) berubah dinamis bersamaan dengan `value` saat tombol preset diklik, sehingga browser berpotensi menjepit (*clamp*) nilai slider ke nilai `max` sebelumnya (mis. `10`).
  2. Tombol preset sebelumnya tidak mengatur ulang status `includePeakReportCardDay` dan `includeMonthlyBackup` serta tidak menampilkan status preset aktif maupun echo konfigurasi yang dihitung server.
- **Perbaikan yang diterapkan:**
  - Seluruh slider kini memakai batas `max` tetap (`Akun Terdaftar: 10–100`, `Aktif Harian: 5–100`, `Bersamaan: 5–50`, `Kelas: 6–30`) dengan penjagaan invarian di handler `onChange` (`userCount <= registeredAccounts`, `concurrentUsers <= min(userCount, 50)`).
  - Fungsi `applyQuotaPreset()` mengatur seluruh parameter secara atomik + menandai preset aktif (`BASELINE_V23` / `D49_TARGET` / `D49_STRESS` / `CUSTOM`).
  - Panel hasil menampilkan baris **`Konfigurasi Terhitung Server`** langsung dari `quotaResult.inputs` agar slider, label preset, dan perhitungan server selalu 100% sinkron.
  - Ditambahkan tombol **`Simpan Konfigurasi & Hasil`** beserta tabel **`Riwayat Konfigurasi & Hasil Tersimpan`** (`localStorage` key `tams_phase0_quota_snapshots_v24`).
- **Hasil pengujian ulang API live (`POST /api/poc/quota/simulate` via `scripts/run-phase0-v24-probes.ts`):**

| Skenario D-49 Terverifikasi | Konfigurasi Terhitung (`inputs`) | Read Units (4 KiB) | % Baca | Write Units (1 KiB+) | % Tulis | Storage | Egress/Bln | Target ≤50% |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **Preset D-49 Target** | `100` terdaftar · `50` aktif · `50` bersamaan · `18` kelas × 36 siswa · Puncak: `YA` · Backup: `TIDAK` | 10.006 | **20,01%** | 9.456 | **23,64%** | 15,94 MiB | 537,43 MiB | **PASS** |
| **Preset D-49 Stres** | `100` terdaftar · `100` aktif · `50` bersamaan · `24` kelas × 36 siswa · Puncak: `YA` · Backup: `YA` | 22.702 | **45,40%** | 14.008 | **35,02%** | 21,21 MiB | 1.219,35 MiB | **PASS** *(margin tipis 4,6%)* |

- **Analisis 1 Instance Cloud Run (`max_instances = 1`, 50 bersamaan):** Estimasi RAM burst `156 MiB / 512 MiB`, risiko antrean `MODERATE`; backup manual penuh tetap wajib dipisahkan dari hari puncak finalisasi raport.

### 2.2 Prioritas 2 — Penyempurnaan Google Drive API Test (`drive.file`) — **PASS (Konfigurasi & Kode) / NOT TESTED (Eksekusi Browser)**
- **Pengetatan validasi scope (`server/driveProxy.ts`):** Selain mengecek 4 scope luas baku, `handleVerifyDriveScope` kini secara dinamis menolak **semua** scope berawalan `googleapis.com/auth/drive*` selain `https://www.googleapis.com/auth/drive.file`, serta menampilkan daftar lengkap `grantedScopes` di UI Card 05.
- **Verifikasi penghapusan aktual (`handleDriveDeleteFile`):** Setelah `DELETE /drive/v3/files/{fileId}` berhasil (`HTTP 204`), server langsung memanggil `GET /drive/v3/files/{fileId}?fields=id,trashed` dan mengembalikan `postDeleteVerifyStatus` (`404`) serta `verifiedGone: true` untuk membuktikan berkas uji benar-benar terhapus.
- **Kemudahan uji sesi ulang:** Ditambahkan tombol **`Refresh Drive Token (Sign In)`** di Card 05 bila halaman dimuat ulang (karena token OAuth hanya hidup di memori sesi JS sesuai TAMS §9.1/D-37).
- **Status aktual:** Konfigurasi `set_up_oauth` (`drive.file` saja) & kode verifikasi **PASS**; eksekusi live Create -> Read -> Delete -> Verify HTTP 404 pada Drive pribadi `miewahyoedi@gmail.com` masih **`NOT TESTED`** hingga pengguna mengklik tombol di Card 05 browser.

### 2.3 Prioritas 3 — Penyempurnaan Document Generation, Preview PDF & Anti-Binary Firestore — **PASS (Server & Rules) / NOT TESTED (Browser Click)**
- **DOCX & PDF Server Tanpa AI (dipertahankan `PASS`):** DOCX (`10.665 B`, `word/document.xml` 8.146 karakter terverifikasi) dan PDF (`2.573 B`, `%PDF-1.7`, A4, stream teks FlateDecode terverifikasi, `aiApiUsed: false`).
- **In-App PDF Preview (`PocWorkbench.tsx` Card 07):** Ditambahkan tombol **`Preview PDF In-App`** yang memuat PDF biner dari `/api/poc/documents/pdf` ke `Blob` ObjectURL di memori browser dan menampilkannya langsung melalui `<iframe>` tersemat dengan tombol tutup + pembersihan `URL.revokeObjectURL`.
- **Metadata Dokumen, Snapshot Laporan & Penegakan Anti-Binary di Firestore:**
  - Koleksi baru `/pocDocumentSnapshots/{docId}` ditambahkan di `firebase-blueprint.json` dan `firestore.rules` (lulus `npx eslint firestore.rules` dengan `0` error dan sukses di-deploy via `rpc_action(fax.DeployRules)`).
  - Rules menerapkan `keys().hasOnly([...])` ketat (hanya metadata + `sha256Hex` + `snapshotSummary` teks ≤2.000 karakter + `aiApiUsed == false`), `allow update: if false` (immutable snapshot), sehingga **setiap upaya menyimpan `Bytes` biner atau `fileBase64` ditolak otomatis oleh Firestore Rules (`PERMISSION_DENIED`)**.
  - **Bukti jaringan nyata (unauthenticated probe):** `GET /pocDocumentSnapshots/unauth_probe` -> **`HTTP 403`**; `POST /pocDocumentSnapshots` membawa field `binaryPayload: { bytesValue: ... }` -> **`HTTP 403`**.
  - **Uji terautentikasi end-to-end di browser (`runDocumentMetadataAndAntiBinaryTest`):** Telah dipasang pada tombol **`Test Metadata Snapshot & Anti-Binary`** di Card 07 (menghitung SHA-256 PDF nyata, menyimpan metadata snapshot, memverifikasi `getDocFromServer`, menguji penolakan `Bytes.fromUint8Array` dan `fileBase64`, lalu menghapus data uji) — berstatus **`NOT TESTED`** hingga dijalankan pengguna di browser.

### 2.4 Prioritas 4 — Hasil PASS Sebelumnya yang Dipertahankan
Seluruh hasil **PASS** sebelumnya dipertahankan tanpa pengulangan yang tidak perlu:
- Environment & Build (`Node v22.24.0`, `tsc --noEmit`, `vite build`, 0 paket AI)
- Browser Google Sign-In (`YZq0RbwEUXX9o37uKCS0WLcBjMd2`, `miewahyoedi@gmail.com`), HTTP `401` Auth Negative Tests, RBAC 4 peran (`D-46`), aturan PAUD (`D-39`)
- Verifikasi edisi Firestore Enterprise Edition Named Database (`(default)` = `HTTP 404`)
- XLSX Round-Trip (`TAMS_STUDENT_IMPORT_V1_DUMMY.xlsx`, NISN nol di depan utuh, semua kasus positif & negatif)
- Pembuatan & verifikasi isi DOCX/PDF tanpa AI
- Prototipe logika O-13 & kapasitas 100 akun (200 akun multi-tenant, tolak akun ke-101)
- Benchmark live 50 permintaan simultan ke server Express (`50/50 HTTP 200` pada Light `136,7 ms`, Mixed `315,7 ms`, dan Heavy 50×PDF `412,0 ms`)
- Integritas 6 file governance v2.3 di workspace.

### 2.5 Prioritas 5 — Investigasi Mendalam O-13 (Registri, Admin SDK, IAM Starter Tier, Revokasi Token — Tanpa Billing)
Pengujian empiris langsung dijalankan dari container server (`scripts/run-phase0-v24-probes.ts`) **tanpa mengaktifkan billing**:
1. **Identitas Runtime Container:**
   - `GOOGLE_APPLICATION_CREDENTIALS`: `false` | `FIREBASE_SERVICE_ACCOUNT`: `false` | paket `firebase-admin`: tidak dipasang (`false`).
   - GCE/Cloud Run Metadata Server aktif (`metadataReachable: true`, `metadataServiceAccountPresent: true`), mengeluarkan token OAuth milik **proyek host internal AI Studio (`project 912520415470`)**, bukan proyek Firebase Starter Tier (`vaulted-gear-9flln` / `853401793389`).
2. **Bukti Empiris Blocker Persistensi Registri O-13 via Server Admin SDK (`BLOCKED`):**
   - Permintaan `GET` dengan Bearer token service account container ke `https://firestore.googleapis.com/v1/projects/vaulted-gear-9flln/databases/ai-studio-tamsschoolmanage-ed70eef7-5003-44f0-a6f1-fdf1e61d5f2c/documents/serverOnlyProbe/iam_check`:
   - **Respons aktual:** **`HTTP 403`** — `{"error":{"code":403,"message":"Missing or insufficient permissions.","status":"PERMISSION_DENIED"}}`.
3. **Bukti Empiris Blocker Revokasi Token via Identity Toolkit Admin API (`BLOCKED`):**
   - Permintaan `POST` dengan Bearer token service account container ke `https://identitytoolkit.googleapis.com/v1/projects/vaulted-gear-9flln/accounts:lookup`:
   - **Respons aktual:** **`HTTP 403`** — `"Identity Toolkit API has not been used in project 912520415470 before or it is disabled..."`.
4. **Analisis Arsitektur Alternatif Zero-Billing untuk O-13 (Opsi A — Tanpa Mengaktifkan Billing):**
   - **Persistensi Registri:** Memakai koleksi Firestore dengan Security Rules berlapis:
     - `/platformSuperAdmins/{uid}` (terpisah total dari koleksi lembaga; hanya dapat dibaca oleh pemilik/bootstrap)
     - `/platformInstitutions/{tenantId}` (menyimpan `accountCount`, `maxAccounts: 100`, `currentAdminUid`, `status`)
     - `/institutions/{tenantId}/accounts/{uid}` (isolasi per tenant; aturan batch atomik memverifikasi `newAccountCount == oldAccountCount + 1 && newAccountCount <= 100`)
     - `/institutions/{tenantId}/students/*` & seluruh koleksi akademik: penjagaan mutlak `!isSuperAdmin()` di setiap rule (**D-46**).
   - **Mitigasi Revokasi Token Tanpa `firebase-admin`:** Walaupun JWT Firebase secara kriptografis baru kedaluwarsa maksimal 60 menit tanpa `auth.revokeRefreshTokens`, **Firestore Security Rules mengevaluasi status akun secara real-time** pada setiap operasi (`get(/databases/$(database)/documents/institutions/$(tenantId)/accounts/$(request.auth.uid)).data.status == 'ACTIVE'`). Begitu `SUPER_ADMIN` melakukan handover/suspend, akses Firestore Administrator lama **langsung terputus dalam 0 detik**. Sisa celah hanyalah endpoint stateless server (XLSX/PDF) selama jendela cache maksimal 60 detik atau hingga JWT kedaluwarsa.
   - **Kesimpulan O-13:** Secara teknis, O-13 **tidak mungkin** memenuhi sekaligus dua syarat yang bertentangan (`Starter Tier tanpa billing` + `Server-Only Admin SDK & Auth Revocation`). Evaluasi mendalam tiga alternatif (**A: Zero Billing Rules**, **B: Central Control Plane Admin SDK & IAM**, **C: Hybrid Central Registry + Local Enforcement**) beserta PoC tanda tangan asimetris Ed25519 lintas proyek (`scripts/run-o13-crypto-poc.ts`, `PASS_CRYPTO_LAYER_ONLY`, `0,505 ms/verifikasi`) telah didokumentasikan lengkap di **`docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md`**. Keputusan arsitektur wajib dikunci pemilik proyek sebelum Phase 1.

### 2.6 Prioritas 6 — Pengujian Firestore Jaringan Nyata & Beban 50 Pengguna Bersamaan
1. **Bukti Jaringan Nyata dari Container (`scripts/run-phase0-v24-probes.ts`) — `PARTIAL / WARNING`:**
   - Target live HTTPS: `https://firestore.googleapis.com/v1/projects/vaulted-gear-9flln/databases/ai-studio-tamsschoolmanage-ed70eef7-5003-44f0-a6f1-fdf1e61d5f2c/documents` (50 permintaan paralel ke `/serverOnlyProbe` & `/pocDocumentSnapshots`).
   - **Hasil aktual:**
     - `http403Count`: **`43 / 50`** (aturan keamanan menolak akses tanpa autentikasi)
     - `http5xxCount`: **`0`** (tidak ada galat sisi server Firestore)
     - `networkErrorCount`: **`7 / 50`** (7 koneksi mengalami connect timeout di kisaran 10 detik saat 50 *cold TCP+TLS handshakes* dibuka serentak dari 1 container)
     - `totalWallMs`: `10.499,5 ms` | `p50Ms`: `3.964,3 ms` | `p95Ms`: `10.419,4 ms` | `maxMs`: `10.429,0 ms`
   - **Makna teknis penting:** Uji ini membuktikan bahwa menyalurkan 50 koneksi cold REST terpisah dari **1 instance container tunggal** memicu bottleneck handshake TLS/socket (`14%` timeout pada cold burst). Pada implementasi nyata, klien browser yang menggunakan Firestore SDK (gRPC/WebChannel HTTP/2 persisten masing-masing perangkat) atau server dengan *persistent HTTP/2 connection pool* + antrean ringan wajib diterapkan untuk skenario 50 pengguna bersamaan.
2. **Uji Terautentikasi Jaringan Nyata 50 Bersamaan di Browser (`src/lib/firebase.ts` & Card 04) — `NOT TESTED`:**
   - Fungsi `runFirestoreRealNetwork50ConcurrentTest()` telah tersedia pada tombol **`Run 50 Concurrent Firestore Test`** di Card 04: melakukan seed 1 dokumen dummy, menjalankan **50× `getDocFromServer()` serentak** (tanpa cache lokal), dilanjutkan **10× write serentak**, lalu menghapus seluruh 11 dokumen dummy secara otomatis. Menunggu eksekusi interaktif pengguna di browser untuk mencatat status `PASS`.

---

## 3. Daftar Komponen: PASS, FAIL, BLOCKED, NOT TESTED

### PASS
- Environment & Build (`Node v22.24.0`, `tsc --noEmit`, `vite build`, `eslint firestore.rules`, `0` paket AI)
- Google Sign-In Browser Auth (`miewahyoedi@gmail.com`, `emailVerified: true`) & Server Auth Negative Tests (`HTTP 401`, normalisasi Gmail)
- Server RBAC & PAUD Validation Rules (`D-46`, `D-39`)
- Firestore Actual Edition & Named Database Verification (`Enterprise Edition Free Tier`, `(default)` = `HTTP 404`), Rules Deploy (`/serverOnlyProbe`, `/pocDummyRecords`, `/pocDocumentSnapshots`), Unauthenticated Denial (`HTTP 403` termasuk penolakan tulis biner tanpa auth)
- Google Drive OAuth Least-Privilege Configuration (`drive.file` only) & Pengetatan Guard Non-Broad Scope + Post-Delete Verify 404
- XLSX Export & In-Memory Validation Round-Trip (`TAMS_STUDENT_IMPORT_V1_DUMMY.xlsx`, NISN nol di depan utuh, semua kasus uji)
- DOCX & PDF Server Generation dengan Verifikasi Isi Aktual & Tanpa AI (`word/document.xml` + FlateDecode stream)
- Perbaikan Firestore Quota Simulator D-49 (preset/slider konsisten, echo konfigurasi server, simpan riwayat) & Verifikasi Target D-49 (`20,01% RU / 23,64% WU`) dan Stres D-49 (`45,40% RU / 35,02% WU`)
- Benchmark Live 50 Permintaan HTTP Simultan ke Server Express (`50/50 HTTP 200` pada Light, Mixed, dan Heavy 50×PDF)
- Validasi Prototipe Logika O-13 & Kapasitas 100 Akun per Lembaga (2 tenant × 100 akun, tolak ke-101, D-46 mutlak, handover diaudit)
- Kelayakan Jenis Akun Pribadi (`@gmail.com`) & Status Tanpa Billing
- Integritas 6 Dokumen Governance v2.3 di Workspace

### FAIL
- *(Tidak ada pengujian permanen berstatus FAIL; catatan peringatan cold-TLS `7/50` timeout pada fan-out 50 koneksi serentak dari 1 container dicatat sebagai temuan performa jaringan yang wajib dimitigasi melalui HTTP/2 pooling / WebChannel per-klien.)*

### BLOCKED
- **Server-Side Firestore CRUD & Persistensi Registri O-13 / Atomic Cap 100 Akun via Firebase Admin SDK (`TAMS §4.3 / D-19 / D-29 / O-13`) di Starter Tier (`D-32`):** Terbukti empiris **`HTTP 403 PERMISSION_DENIED`** saat service account container (`project 912520415470`) mengakses `vaulted-gear-9flln` tanpa IAM/Cloud Billing.
- **Server-Side Auth Token Revocation (`auth.revokeRefreshTokens` / Identity Toolkit Admin) untuk O-13:** Terbukti empiris **`HTTP 403`** (`Identity Toolkit API` tidak aktif/tidak berizin pada proyek host `912520415470` tanpa IAM/Cloud Billing).

### NOT TESTED
- **Live Server ID Token Verification (`GET /api/poc/auth/me` HTTP 200)** — tombol **Verify ID Token** di Card 02–03.
- **Verifikasi Ulang Siklus Penuh Firestore Dummy CRUD (pasca-fix DELETE) & Uji Terautentikasi 50 Bersamaan Jaringan Nyata (`getDocFromServer`)** — tombol di Card 04.
- **Live Google Drive API (`drive.file`): Verify Scope (`tokeninfo`), Create, Read, Delete + Post-Delete HTTP 404 Verification & Google Picker (O-02)** — tombol di Card 05.
- **In-App PDF Preview & Uji Terautentikasi Penyimpanan Metadata Snapshot + Penolakan Binary/Base64 di Firestore** — tombol di Card 07.
- **Sinkronisasi Berkas Resmi `TAMS_MASTER_FRAMEWORK_v2.4.md` (beserta Decision Log/Changelog v2.4) ke `docs/governance/` Workspace**.
- **Pengecekan Riwayat Cloud Billing Akun, Slot 2 Aplikasi Starter Tier, dan Publikasi Cloud Run Starter Tier** *(publikasi dilarang di Phase 0)*.
- **Verifikasi End-to-End GitHub (`miwahyudi/tams-school-management`) ↔ Google Antigravity Lokal**.

---

## 4. Rekomendasi Gerbang Phase 0 -> Phase 1

**Keputusan: HOLD — PHASE 0 v2.4 BELUM SELESAI; JANGAN MEMULAI PHASE 1.**

Langkah wajib sebelum Phase 0 dapat dinyatakan **LULUS**:
1. **Jalankan 5 Uji Interaktif Browser yang Sudah Siap di Tab `Phase 0 PoC`** (setelah login Google):
   - Card 02–03: **Verify ID Token**
   - Card 04: **Run Firestore Dummy CRUD** dan **Run 50 Concurrent Firestore Test**
   - Card 05: **Verify Scope + Create & Read** lalu **Delete & Verify 404**
   - Card 07: **Preview PDF In-App** dan **Test Metadata Snapshot & Anti-Binary**
   - Card 08: Klik **Preset D-49 Target** & **Preset D-49 Stres**, lalu **Simpan Konfigurasi & Hasil** untuk verifikasi visual akhir.
2. **Putuskan Konflik Arsitektur `BLOCKED` pada O-13 & §4.3** (Opsi A: Zero-Billing Hardened Firestore Rules dengan cek `status == 'ACTIVE'` real-time & atomic counter `<= 100`, atau Opsi B: Proyek GCP ber-billing dengan `firebase-admin` + IAM) dan sinkronkan berkas resmi `TAMS_MASTER_FRAMEWORK_v2.4.md` dari GitHub.
3. **Verifikasi Sinkronisasi GitHub ↔ Antigravity Lokal** dan cek riwayat billing/slot akun Starter Tier secara manual.
