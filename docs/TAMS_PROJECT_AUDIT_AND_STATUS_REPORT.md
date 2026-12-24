# TAMS — Project Log, Governance & Architecture Audit Report

**Dokumen:** `docs/TAMS_PROJECT_AUDIT_AND_STATUS_REPORT.md`  
**Tanggal Audit:** 25 Desember 2026  
**Mode Audit:** `AUDIT ONLY` (tanpa modifikasi source code, database, API, RBAC, autentikasi, maupun dokumen governance)  
**Baseline Governance Acuan:** `TAMS Master Framework v2.4` (`docs/governance/TAMS_MASTER_FRAMEWORK_v2.4.md`), `TAMS Decision Log v2.4`, `TAMS Changelog v2.4`  
**Commit HEAD yang Diaudit:** `17fa23c` (`main`, sinkron dengan `origin/main`, working tree bersih)

---

## 1. Executive Summary

Audit menyeluruh terhadap repositori `tams-school-management` (dokumentasi governance, decision log, changelog, laporan Phase 0, analisis O-13, backend `server.ts` / `server/*`, `firestore.rules`, `firebase-blueprint.json`, serta seluruh frontend `src/*`) menunjukkan kondisi aktual yang **berbeda secara signifikan** antara status formal tata kelola dengan implementasi source code aktual:

1. **Pelanggaran Gerbang Phase 0 → Phase 1 (`CRITICAL`):** Secara formal, `docs/PHASE_0_POC_REPORT.md` dan `docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md` menetapkan status **`HOLD — PHASE 0 v2.4 BELUM SELESAI / JANGAN MEMULAI PHASE 1`** karena blocker IAM Starter Tier (`HTTP 403` pada Firestore Admin SDK & Identity Toolkit Admin), isu `O-13` yang belum diputuskan, dan 5 uji interaktif browser yang masih `NOT TESTED`. Namun pada source code aktual, pengembangan UI dan logika bisnis sisi klien untuk modul **Phase 2, Phase 3 (parsial), dan Phase 4** telah berjalan jauh tanpa menyelesaikan Phase 0 maupun Phase 1.
2. **Ketidaksesuaian Arsitektur Database, API, Autentikasi, dan RBAC (`CRITICAL`):**
   - **0 koleksi Firestore produksi** dan **0 endpoint API operasional produksi** yang telah dibuat (`server.ts` hanya memiliki 11 endpoint `/api/poc/*`; `firestore.rules` dan `firebase-blueprint.json` hanya memuat 3 koleksi PoC).
   - Seluruh 8 modul frontend yang telah dibangun (`Institution`, `Teachers`, `Students`, `LearningGroups`, `Curriculum`, `CP`, `TP`, `ATP`, ditambah `DocumentImport` dan `KnowledgeBase`) menyimpan data hanya di **`window.localStorage`** browser dan `InMemoryDocumentBinaryStore` — bertentangan dengan ketentuan single source of truth Cloud Firestore melalui server API (`§4.3`, `§8`, `§13`, `D-07`, `D-19`, `D-29`).
   - Aplikasi utama (`src/App.tsx`) **tidak memiliki gerbang login Firebase Auth** dan hanya memakai pemilih profil simulasi (`MOCK_PROFILES`, tanpa peran `SUPER_ADMIN`). Profil simulasi hanya dipakai sebagai label aktor audit log dan **tidak menegakkan RBAC** pada aksi mutasi data.
3. **Kepatuhan Positif terhadap Prinsip Inti Tertentu:**
   - **NO AI RUNTIME (`A-30`, `D-06`, `D-33`):** **PATUH.** Pemindaian penuh pada `package.json`, `server.ts`, `server/`, dan `src/` mengonfirmasi **0 paket SDK AI** (`@google/genai`, `openai`, `anthropic`, dll.) dan **0 endpoint inferensi AI**. Generator TP (`tpGeneratorEngine.ts`) dan narasi dokumen (`documentService.ts`) berjalan 100% deterministik berbasis aturan/template.
   - **NO BILLING (`D-32`):** **PATUH** pada konfigurasi proyek saat ini (`vaulted-gear-9flln` Starter Tier tanpa Cloud Billing), meski hal ini menjadi akar konflik teknis `O-13` terhadap `D-19`/`D-29`.
4. **Celah Pengujian & Dokumentasi (`HIGH`):**
   - **0 file unit/integration test** (`*.test.*` / `*.spec.*`) dan tidak ada test runner terpasang di `package.json`. Hanya terdapat 3 skrip verifikasi ad-hoc Phase 0 di `scripts/`. Karena itu, **tidak ada satu pun modul operasional yang berstatus `VERIFIED`**.
   - Sebagian besar dokumen teknis turunan yang disyaratkan (`AUTHENTICATION_AND_SECURITY.md`, `RBAC_AND_MODULE_ACCESS.md`, `DATABASE_SCHEMA.md`, `DATA_DICTIONARY.md`, `API_DESIGN.md`, `PHASE_0_FINAL_AUDIT_REPORT.md`, `IMPLEMENTATION_STATUS.md`, dokumentasi sprint) **belum tersedia (MISSING)**, dan dokumen yang ada (`README.md`, `PHASE_0_POC_REPORT.md`, `O13_ARCHITECTURE_DECISION_ANALYSIS.md`) masih memuat referensi versi **v2.3** yang sudah usang.

---

## 2. Repository Inventory

Inventaris aktual repositori per commit `17fa23c` (`main`):

| Direktori / File | Jumlah File | Peran Aktual | Catatan Audit |
|---|---:|---|---|
| Root config (`package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.mjs`, `index.html`, `metadata.json`, `bun.lock`) | 7 | Konfigurasi proyek React 19 + Vite 6.2 + TypeScript 5.8 + Tailwind 4.1 + Express 5.3 | `node_modules/` tidak terpasang di checkout lokal ini; tidak ada test runner (`vitest`/`jest`). |
| Firebase config (`firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`) | 3 | Konfigurasi Firebase Starter Tier (`vaulted-gear-9flln`), blueprint 3 koleksi PoC, rules Firestore | Hanya mencakup 3 koleksi PoC (`/serverOnlyProbe`, `/pocDummyRecords`, `/pocDocumentSnapshots`). |
| Dokumentasi (`README.md`, `docs/*`, `docs/governance/*`) | 8 | Governance v2.4 (3 file), laporan Phase 0 & analisis O-13 (2 file), README (3 file) | 8+ dokumen teknis arsitektur & sprint belum tersedia. |
| Backend (`server.ts`, `server/*.ts`) | 7 | Server Express PoC: auth JWKS, Drive proxy, DOCX/PDF, XLSX, quota simulator, prototipe O-13 | 100% masih berlabel Phase 0 (`/api/poc/*`); belum ada API operasional produksi. |
| Skrip verifikasi (`scripts/*.ts`) | 3 | `run-phase0-checks.ts`, `run-phase0-v24-probes.ts`, `run-o13-crypto-poc.ts` | Skrip uji ad-hoc Phase 0; belum ada test suite untuk modul frontend. |
| Aset referensi (`public/assets/aistudio/*.pdf`) | 2 | Dokumen PDF referensi CP BSKAP (SK 046/2025 & Draf Master CP SD/MI) | Digunakan sebagai referensi uji ekstraksi dokumen CP. |
| Frontend Core (`src/App.tsx`, `src/main.tsx`, `src/index.css`, `src/config/*`, `src/layouts/*`, `src/lib/firebase.ts`, `src/pages/*`, `src/utils/*`, `src/mocks/*`) | 16 | Shell aplikasi, router 15 rute, Firebase client SDK (khusus tab Phase 0), data mock terpusat | `App.tsx` tidak memanggil Firebase Auth; memakai `MOCK_PROFILES`. |
| Frontend UI & Shared Components (`src/components/*`) | 22 | Design system UI (16 komponen), 3 shared components, `GovernanceViewer`, `PocWorkbench` | Konsisten secara visual; `PocWorkbench` hanya diakses via tab referensi Phase 0. |
| Frontend Hooks (`src/hooks/*.ts`) | 14 | State hooks per modul (`useInstitutionState`, `useTeacherState`, `useStudentState`, `useLearningGroupState`, `useCurriculumState`, `useCpState`, `useTpState`, `useAtpState`, `useDocumentImportState`, `useKnowledgeBaseState`, dll.) | Seluruh domain hooks membaca/menulis ke repository `localStorage`. |
| Frontend Modules (`src/modules/*`) | 57 | 14 modul UI (`dashboard`, `institution`, `teachers`, `students`, `learning-groups`, `curriculum`, `cp`, `tp`, `atp`, `assessment`, `grade-processing`, `report-cards`, `administration`, `settings`) | 8 modul memiliki CRUD lokal `localStorage`; 4 modul read-only mock; 1 modul UI sandbox; modul `Graduation`, `Account Management`, `Super Admin`, `Backup/Restore` tidak ada. |
| Frontend Services (`src/services/*`) | 34 | Service, repository `localStorage`, validasi, `documentProcessing` (PDF/DOCX/OCR), `knowledgeBase`, `tpGeneratorEngine`, `atpProgressionEngine`, `foundationService` | Logika domain sisi klien cukup kaya, namun sepenuhnya terputus dari server/Firestore. |
| Frontend Types (`src/types/*.ts`) | 13 | Definisi tipe TypeScript domain & UI | Ditemukan duplikasi dan ketidaksesuaian enum antarfile (`domain.ts` vs `tp.ts`/`teacher.ts`). |
| CI/CD (`.github/workflows`) | 0 | Tidak ditemukan | Belum ada pipeline CI untuk lint, typecheck, anti-AI scan, atau test otomatis. |

---

## 3. Documentation Inventory

Inventaris lengkap terhadap seluruh dokumen yang diminta pada ruang lingkup audit:

| No | Dokumen yang Diperiksa | Status Keberadaan | File Path | Temuan & Kesesuaian |
|---|---|---|---|---|
| 1 | `TAMS_MASTER_FRAMEWORK_v2.4.md` | **TERSEDIA** | `docs/governance/TAMS_MASTER_FRAMEWORK_v2.4.md` | Utuh (1.256 baris). Catatan minor: prompt awal §25 (baris 1043) masih menyebut `TAMS_MASTER_FRAMEWORK_v2.3.md`; terdapat dua judul bernomor `## 28.` (baris 1070 & 1205). |
| 2 | `TAMS_DECISION_LOG_v2.4.md` | **TERSEDIA** | `docs/governance/TAMS_DECISION_LOG_v2.4.md` | Utuh (144 baris). Mencatat A-17 s.d. A-56, D-38 s.d. D-49, pembaruan D-04/D-27, dan O-02 s.d. O-13. |
| 3 | `TAMS_CHANGELOG_v2.4.md` | **TERSEDIA** | `docs/governance/TAMS_CHANGELOG_v2.4.md` | Utuh (131 baris). Riwayat v2.0 s.d. v2.4 lengkap dan konsisten dengan Decision Log. |
| 4 | `AUTHENTICATION_AND_SECURITY.md` | **HILANG (MISSING)** | — | Belum dibuat sebagai dokumen spesifikasi teknis terpisah (hanya tercantum ringkas di Master Framework §5 & §15). |
| 5 | `RBAC_AND_MODULE_ACCESS.md` | **HILANG (MISSING)** | — | Belum dibuat sebagai dokumen spesifikasi matriks izin endpoint & modul terpisah (hanya ada tabel ringkas di §6.5). |
| 6 | `DATABASE_SCHEMA.md` | **HILANG (MISSING)** | — | Belum dibuat. Hanya ada `firebase-blueprint.json` yang hanya mendefinisikan 3 koleksi PoC, bukan 38+ koleksi produksi §13.2. |
| 7 | `DATA_DICTIONARY.md` | **HILANG (MISSING)** | — | Belum dibuat. Field standar & enum tersebar di `src/types/*.ts` dengan beberapa ketidakkonsistenan. |
| 8 | `API_DESIGN.md` | **HILANG (MISSING)** | — | Belum dibuat. Tidak ada kontrak REST API produksi (request/response/error/auth header). |
| 9 | `PHASE_0_FINAL_AUDIT_REPORT.md` | **HILANG (MISSING)** | — | Belum ada laporan final kelulusan Phase 0. Hanya ada `docs/PHASE_0_POC_REPORT.md` yang berstatus **HOLD**. |
| 10 | `IMPLEMENTATION_STATUS.md` | **HILANG (MISSING)** | — | Belum dibuat. Tidak ada pelacakan resmi atas modul frontend yang sudah dibangun di luar gerbang Phase 0. |
| 11 | Sprint Documentation | **HILANG (MISSING)** | — | Tidak ada folder/file perencanaan, backlog, atau log sprint di repositori. |
| 12 | `PHASE_0_POC_REPORT.md` | **TERSEDIA (USANG SEBAGIAN)** | `docs/PHASE_0_POC_REPORT.md` | Masih menyatakan berkas governance di workspace adalah v2.3 dan `TAMS_MASTER_FRAMEWORK_v2.4.md` belum tersinkronisasi (padahal v2.4 sudah masuk dan v2.3 sudah dihapus). |
| 13 | `O13_ARCHITECTURE_DECISION_ANALYSIS.md` | **TERSEDIA (USANG SEBAGIAN)** | `docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md` | Analisis mendalam A vs B vs C (350 baris) sangat baik, namun header masih menyebut workspace berisi v2.3. Keputusan final pemilik proyek belum dikunci. |
| 14 | `README.md` | **TERSEDIA (USANG)** | `README.md` | Masih mencantumkan **Version: 2.3**, merujuk `TAMS_MASTER_FRAMEWORK_v2.3.md` (yang sudah dihapus di git), dan menyatakan `Phase 1 — Not Started`. |
| 15 | `docs/README.md` & `docs/governance/README.md` | **TERSEDIA** | `docs/README.md`, `docs/governance/README.md` | Berisi deskripsi singkat 3–5 baris; tidak memuat indeks dokumen terbaru. |

### Temuan Dokumentasi Utama

- **Temuan DOC-01 — Ketidaksinkronan Versi di `README.md` dan Laporan Phase 0**
  - **Evidence:** `README.md` baris 3 (`**Version:** 2.3`) dan baris 102–104 merujuk file `v2.3` yang sudah dihapus pada commit `0d51845`, `e3c4888`, `521e33d`. `docs/PHASE_0_POC_REPORT.md` baris 4 dan `docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md` baris 5 masih menyatakan workspace hanya berisi v2.3.
  - **File path:** `README.md`, `docs/PHASE_0_POC_REPORT.md`, `docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md`
  - **Current status:** Tidak sinkron dengan `docs/governance/*_v2.4.md` dan kondisi repositori aktual.
  - **Expected condition:** Seluruh dokumen merujuk baseline `v2.4` secara konsisten (`TAMS_MASTER_FRAMEWORK_v2.4.md` §20 & §25 poin 20).
  - **Gap:** Pembaruan governance v2.4 tidak diikuti pembaruan `README.md` maupun catatan sinkronisasi laporan Phase 0.
  - **Risk:** `MEDIUM`
  - **Recommendation:** Perbarui `README.md` dan catatan sinkronisasi laporan setelah disetujui pemilik proyek; tambahkan `IMPLEMENTATION_STATUS.md` dan spesifikasi teknis yang hilang.

- **Temuan DOC-02 — Ketiadaan 8 Dokumen Spesifikasi Teknis & Pelacakan Sprint**
  - **Evidence:** Pencarian seluruh pohon direktori `docs/` hanya menemukan 7 file (3 governance v2.4, 2 laporan Phase 0/O-13, 2 README).
  - **File path:** `docs/`
  - **Current status:** `MISSING` untuk `AUTHENTICATION_AND_SECURITY.md`, `RBAC_AND_MODULE_ACCESS.md`, `DATABASE_SCHEMA.md`, `DATA_DICTIONARY.md`, `API_DESIGN.md`, `PHASE_0_FINAL_AUDIT_REPORT.md`, `IMPLEMENTATION_STATUS.md`, dan dokumentasi sprint.
  - **Expected condition:** Desain skema, kontrak API, matriks RBAC, dan log implementasi terdokumentasi sebelum coding operasional (`§6.4`, `§25` poin 20).
  - **Gap:** Implementasi frontend berkembang tanpa spesifikasi skema database, kontrak API, dan data dictionary tertulis, menyebabkan divergensi nama field dan enum.
  - **Risk:** `HIGH`
  - **Recommendation:** Susun dokumen spesifikasi teknis inti (`DATABASE_SCHEMA.md`, `API_DESIGN.md`, `RBAC_AND_MODULE_ACCESS.md`, `AUTHENTICATION_AND_SECURITY.md`, `DATA_DICTIONARY.md`) sebelum memulai integrasi backend Phase 1.

---

## 4. Governance Compliance Audit

Evaluasi kepatuhan source code aktual terhadap prinsip normatif **Governance v2.4**:

| Prinsip / Ketentuan v2.4 | Status Kepatuhan | Ringkasan Bukti & Celah | Risiko |
|---|---|---|---|
| **Gerbang Phase 0 Wajib Sebelum Phase 1 (`§19`, `§27`)** | **NON-COMPLIANT** | `docs/PHASE_0_POC_REPORT.md` berstatus `HOLD`, tetapi 8 modul UI + logika domain Phase 2–4 sudah diimplementasikan di `src/modules/` dan `src/services/`. | `CRITICAL` |
| **NO AI RUNTIME (`§3.1`, `A-30`, `D-06`, `D-33`)** | **COMPLIANT** | Hasil scan seluruh `package.json`, `server.ts`, `server/`, `src/` = `0` SDK AI, `0` endpoint model AI, `0` AI API key. Generator TP (`tpGeneratorEngine.ts`) dan dokumen (`documentService.ts`) 100% deterministik. | `LOW` |
| **NO BILLING (`§3.1`, `D-32`)** | **COMPLIANT (SAAT INI)** | Proyek `vaulted-gear-9flln` berjalan di Starter Tier tanpa billing. Namun prinsip ini berkonflik langsung secara fisik dengan `D-19`/`D-29` & `O-13` (server Admin SDK `HTTP 403`). | `CRITICAL` |
| **Firestore sebagai Database Utama (`§8`, `§13`, `D-07`)** | **NON-COMPLIANT** | 0 koleksi produksi di Firestore; 8 modul operasional menyimpan seluruh data di `window.localStorage` browser; 4 modul memakai array mock statis. | `CRITICAL` |
| **Server-Side Authorization & Deny Client Firestore (`§4.3`, `D-19`, `D-29`)** | **NON-COMPLIANT** | `firestore.rules` membuka akses klien langsung pada `/pocDummyRecords` dan `/pocDocumentSnapshots`; backend `server.ts` tidak memiliki endpoint operasional; frontend tidak memanggil API server untuk data modul. | `CRITICAL` |
| **Pemisahan 4 Peran & Batas `SUPER_ADMIN` (`§5.2`, `§6.0`, `D-44`–`D-47`)** | **PARTIAL / NON-COMPLIANT DI UI** | Di backend PoC (`server/auth.ts`, `server/o13Prototype.ts`), aturan 4 peran & larangan `D-46` sudah diimplementasikan sebagai fungsi/prototipe in-memory. Di aplikasi utama (`src/App.tsx`, `src/config/app.ts`), `SUPER_ADMIN` tidak ada dan RBAC tidak ditegakkan sama sekali. | `CRITICAL` |
| **Kapasitas Akun 100 & Uji Beban 50 Bersamaan (`D-49`)** | **PARTIAL (POC ONLY)** | Diuji di prototipe in-memory (`server/o13Prototype.ts`) & simulator kuota (`server/quotaSimulator.ts`). Penegakan transaksional atomik di Firestore produksi belum ada; uji jaringan nyata 50 bersamaan terautentikasi di browser masih `NOT TESTED`. | `HIGH` |
| **Google Drive Pribadi `drive.file` & Tanpa Arsip Sekolah Otomatis (`§9`, `A-56`, `D-30`, `D-37`)** | **PARTIAL (POC ONLY)** | Kode `server/driveProxy.ts` dan `src/lib/firebase.ts` patuh pada scope `drive.file` saja dan token memori-saja. Namun fitur Drive belum terhubung ke menu `SettingsModule` maupun modul operasional, dan uji live browser masih `NOT TESTED`. | `MEDIUM` |
| **Toolchain AI Studio + Antigravity + GitHub (`§30`, `D-48`)** | **PARTIAL** | Repositori GitHub aktif (`17` commit di `main`, sinkron `origin/main`). Namun tidak ada CI workflow (`.github/workflows`) dan sinkronisasi end-to-end belum dicatat lulus pada laporan Phase 0. | `MEDIUM` |
| **Ruang Lingkup Teknologi Terkunci (`§4.1.1`, `D-38`)** | **PARTIAL (DEVIASI MINOR)** | Stack utama sesuai (React, Node.js, Express, Firebase Auth, Firestore, `exceljs`, `docx`, `pdf-lib`). Namun ditambahkan `tesseract.js`, `pdfjs-dist`, dan `mammoth` di sisi klien untuk OCR/ekstraksi PDF/DOCX kurikulum yang tidak tercantum pada D-38/§10.4 (walau bukan AI API berbayar). | `MEDIUM` |

---

## 5. Decision Log Consistency

Audit konsistensi terhadap `docs/governance/TAMS_DECISION_LOG_v2.4.md`:

### 5.1 Keputusan A-17 sampai A-56 (Fungsional & Produk)

| Kelompok ID | Ringkasan Ketentuan | Status di Source Code | Konflik / Celah Spesifik | Risiko |
|---|---|---|---|---|
| **A-17 – A-28** (Kurikulum, Regulasi, Versi CP, Perbandingan, Dampak, Audit) | Modul kurikulum, versi CP historis, perbandingan versi, deteksi dampak TP/ATP, audit trail, impor XLSX CP. | **PARSIAL (`localStorage` only)** | `CurriculumModule` & `CpModule` sudah memiliki UI multi-versi, audit log, serta ekstraksi PDF/DOCX. **Celah:** (1) data hanya di `localStorage`, bukan Firestore; (2) impor CP via **XLSX** (`A-19`) belum tersedia (hanya PDF/DOCX & manual); (3) RBAC pemisahan Admin vs Guru (`A-18`, `A-25`) tidak ditegakkan. | `HIGH` |
| **A-29 – A-37** (Generator TP Tanpa AI, KKO per Jenjang, Status DRAFT, Tautan CP) | Rule/template engine 0-AI, bank KKO per jenjang, alternatif draf, status `DRAFT` wajib ditinjau guru. | **IMPLEMENTED DI KLIEN (BELUM TERVERIFIKASI)** | `tpGeneratorEngine.ts` & `knowledgeBaseService.ts` menerapkan analisis 7-langkah rule-based 0-AI dengan KKO Bloom/SOLO. **Celah:** persistensi hanya `localStorage`; tidak ada unit test. | `MEDIUM` |
| **A-38 – A-42** (TP Manual, Sumber `GENERATED`/`MANUAL`/`COMBINED`, Status `DRAFT`/`APPROVED`) | Guru dapat membuat TP manual; sumber dicatat `GENERATED`, `MANUAL`, atau `COMBINED`; TP direferensikan tidak dihapus fisik. | **KONFLIK ENUM** | **Evidence:** `src/types/domain.ts:111` memakai `TpSource = 'GENERATED' \| 'MANUAL' \| 'COMBINED'`, tetapi modul operasional aktual `src/types/tp.ts:16` memakai `TpGenerationSource = 'RULE_GENERATED' \| 'MANUAL' \| 'DUPLICATED'` (nilai `COMBINED` hilang!). | `MEDIUM` |
| **A-43 – A-48, A-54** (Narasi Raport Individual Berbasis Bukti, Snapshot Final) | Narasi 4 bagian deterministik berbasis TP & bukti asesmen; `EVIDENCE_INSUFFICIENT`; snapshot final immutable. | **NOT STARTED (HANYA MOCK UI)** | `ReportCardsModule.tsx` hanya menampilkan 3 baris statis dari `foundationService.getReportCards()`. Belum ada mesin pembuat narasi dari data asesmen/TP, validasi guru, maupun snapshot Firestore. | `HIGH` |
| **A-49 – A-50** (Rollover Tahun Ajaran, Promosi/Mutasi, 5 Status Siswa) | Status `AKTIF`, `PINDAH MASUK`, `PINDAH KELUAR`, `LULUS`, `TIDAK AKTIF`; rollover idempotent dengan persetujuan Kepsek. | **PARSIAL** | 5 status siswa sudah diterapkan di `studentValidation.ts` & `studentService.ts` (format underscore `PINDAH_MASUK`, dll.). **Celah:** alur rollover/kenaikan kelas massal + persetujuan Kepala Sekolah (`A-49`) belum diimplementasikan. | `HIGH` |
| **A-51 – A-53** (Kategori Asesmen, Ketercapaian TP, Penguncian & Reopen Nilai) | Kategori `DIAGNOSTIK`, `FORMATIF`, `SUMATIF`; kombinasi skor+rubrik+bukti; penguncian & `REOPEN` beraudit. | **NOT STARTED (HANYA MOCK UI)** | `AssessmentModule.tsx` dan `GradeProcessingModule.tsx` hanya memakai data mock statis. Ditemukan typo enum `'SUMMATIF'` (bukan `'SUMATIF'`) di `src/types/domain.ts` & `AssessmentModule.tsx`. Belum ada mekanisme `REOPEN` beraudit. | `HIGH` |
| **A-55** (Prioritas MVP: Kalender, Jadwal, Bank Instrumen, Notifikasi) | Kalender, jadwal, bank instrumen/rubrik, notifikasi dalam aplikasi masuk MVP. | **NOT STARTED** | Belum ada modul/layanan untuk kalender akademik operasional, jadwal pelajaran, bank instrumen/rubrik, maupun `notificationInbox`. | `MEDIUM` |
| **A-56** (Drive Pribadi, Tanpa Arsip Sekolah Otomatis) | Simpan di Drive pribadi (`drive.file`) atau unduh lokal; tanpa arsip sekolah otomatis. | **POC ONLY** | Hanya tersedia di `server/driveProxy.ts` & `PocWorkbench.tsx`; belum terintegrasi ke modul operasional. | `MEDIUM` |

### 5.2 Keputusan D-38 sampai D-49 & Isu Terbuka O-13

| ID | Ketentuan | Status di Kode | Gap / Konflik | Risiko |
|---|---|---|---|---|
| **D-38** | Stack terkunci (AI Studio, React, Node.js, Cloud Run Starter, Firestore, Firebase Auth, Drive `drive.file`, npm docs, XLSX). | **PARTIAL** | Penambahan `tesseract.js` + `pdfjs-dist` + `mammoth` di browser belum dicatat di Decision Log. | `MEDIUM` |
| **D-39** | Penugasan `teacherAssignments` dibatasi jenjang; PAUD wajib `KELAS` saja (`MAPEL`/`WALI` ditolak server). | **PARTIAL / KONFLIK DI FRONTEND** | Validasi server ada di `server/auth.ts:validateAssignmentForLevel`, tetapi **belum diterapkan di modul frontend** `TeachersModule` / `LearningGroupsModule` (`src/types/teacher.ts` memakai `PtkType` tanpa entitas `teacherAssignments` dan tanpa kunci jenjang PAUD). | `HIGH` |
| **D-40** | Satu akun = satu peran; Admin tidak merangkap Guru; email Admin institusional tetap. | **POC ONLY** | Diuji di `server/o13Prototype.ts` in-memory; belum ada sistem akun produksi. | `HIGH` |
| **D-41** | Model `academicGroups`, `academicGroupMembers`, `teacherAssignments`, `studentClassHistory`. | **PARSIAL (`localStorage`)** | `learningGroupService.ts` mengelola `learningGroups` & `membershipHistory` di `localStorage`, belum memakai skema koleksi Firestore sesuai nama entitas D-41. | `MEDIUM` |
| **D-42** | Guru Kelas/Wali Kelas kompilasi, validasi, finalisasi raport; Kepsek monitoring. | **NOT STARTED** | Belum ada alur operasional raport. | `HIGH` |
| **D-43** | Unduhan data siswa sesuai peran; penghapusan perlu persetujuan Kepsek; backup akhir tahun. | **NOT STARTED** | Belum ada fitur ekspor beraudit, alur persetujuan penghapusan Kepsek, maupun modul backup/restore. | `HIGH` |
| **D-44 – D-47** | 4 peran (`SUPER_ADMIN` platform + 3 peran lembaga); larangan mutlak `D-46` bagi `SUPER_ADMIN`. | **POC ONLY / BLOCKED BY O-13** | Hanya ada di `server/auth.ts` & `server/o13Prototype.ts`. Tidak ada di UI utama (`MOCK_PROFILES` hanya 3 peran). | `CRITICAL` |
| **D-48** | Toolchain AI Studio + Antigravity + GitHub. | **IMPLEMENTED (PARSIAL)** | Repo GitHub sinkron, namun tanpa CI dan tanpa catatan verifikasi end-to-end di laporan Phase 0. | `LOW` |
| **D-49** | Kapasitas akun lembaga (default 100, dapat diubah Super Admin tanpa ubah kode, validasi atomik server, uji 50 bersamaan). | **POC ONLY / BLOCKED BY O-13** | Di `server/o13Prototype.ts`, konstanta `MAX_ACCOUNTS_PER_INSTITUTION = 100` masih in-memory; `server/quotaSimulator.ts` lulus simulasi; persistensi atomik Firestore di server **BLOCKED** di Starter Tier. | `CRITICAL` |
| **O-13** | Registri platform Super Admin lintas proyek, isolasi tenant, provisioning Admin dinamis, pengganti `ADMIN_EMAILS`, enforcement kapasitas. | **BLOCKED / OPEN** | `docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md` membuktikan secara empiris tidak mungkin memenuhi `D-32` (0 billing) dan `D-19/D-29` (server-only Admin SDK + revokasi token) sekaligus. Menunggu keputusan resmi pemilik proyek (Opsi C2 vs C1). | `CRITICAL` |

---

## 6. Database Architecture Status

### 6.1 Inventaris Koleksi Firestore Aktual vs Governance v2.4 (§13.2)

- **Evidence:** `firebase-blueprint.json`, `firestore.rules`, `firebase-applet-config.json`.
- **Database Aktual:** Cloud Firestore Enterprise Edition (Free Tier), proyek `vaulted-gear-9flln`, Named Database `ai-studio-tamsschoolmanage-ed70eef7-5003-44f0-a6f1-fdf1e61d5f2c`.
- **Koleksi yang Ada Saat Ini (3 Koleksi PoC saja):**
  1. `/serverOnlyProbe/{docId}` — `allow read, write: if false` (uji penolakan klien).
  2. `/pocDummyRecords/{recordId}` — CRUD dummy Phase 0 (akses klien langsung berdasarkan `ownerUid`).
  3. `/pocDocumentSnapshots/{docId}` — Snapshot metadata anti-binary Phase 0 (akses klien langsung, immutable).
- **Koleksi Produksi yang Disyaratkan (§13.2 — 40+ koleksi) yang BELUM ADA (0% di Firestore):**
  - Sistem: `accounts`, `userSettings`, `systemConfig`, `auditLog`, `templateRegistry`, `documentIndex`, `stats`.
  - Master: `school`, `academicYears`, `semesters`, `teachers`, `academicGroups`, `academicGroupMembers`, `subjects`, `teacherAssignments`, `academicCalendar`, `timetables`, `instrumentBank`, `notificationInbox`.
  - Siswa: `students`, `studentClassHistory`, `studentImportLogs`, `studentYearRolloverLogs`.
  - Kurikulum: `regulations`, `curriculumVersions`, `curriculumStructures`, `curriculumAdoptions`, `cp`, `cpChangeLogs`, `cpComparisons`, `curriculumReviewTasks`, `tp`, `atp`, `materials`, `mappings`.
  - Pembelajaran: `rpm`, `journals`.
  - Asesmen & Raport: `assessmentTypes`, `assessments`, `rubrics`, `scoreSheets`, `assessmentEvidence`, `tpAttainments`, `gradeReopenLogs`, `reportCards`, `reportApprovals`, `reportNarratives`, `graduationRecords`.

### 6.2 Temuan Database

- **Temuan DB-01 — Seluruh Modul Operasional Menggunakan `localStorage` Browser, Bukan Cloud Firestore**
  - **Evidence:** `institutionRepository.ts`, `teacherRepository.ts`, `studentRepository.ts`, `learningGroupRepository.ts`, `curriculumRepository.ts`, `cpRepository.ts`, `tpRepository.ts`, `atpRepository.ts`, `documentImportRepository.ts`, `knowledgeBaseService.ts` semuanya memakai `window.localStorage.getItem/setItem`.
  - **File path:** `src/services/*/*Repository.ts`, `src/services/documentProcessing/documentBinaryStore.ts`
  - **Current status:** Data terisolasi per browser lokal pengguna, hilang jika cache dibersihkan, rentan batas kuota ~5 MB `localStorage`, tidak terbagi antarperangkat/pengguna, dan tidak memiliki transaksi atomik maupun `rev` server.
  - **Expected condition:** Cloud Firestore sebagai satu-satunya database operasional (`§8`, `§13`, `D-07`, `D-10`).
  - **Gap:** 100% persistensi operasional belum terhubung ke Firestore.
  - **Risk:** `CRITICAL`
  - **Recommendation:** Setelah keputusan `O-13` dikunci, bangun layer repository backend/Firestore sesuai `DATABASE_SCHEMA.md` dan migrasikan seluruh service frontend untuk memanggil API server.

- **Temuan DB-02 — Aturan Firestore Rules Membuka Akses Klien Langsung & Server Admin SDK Terblokir `HTTP 403`**
  - **Evidence:** `firestore.rules:122-173` mengizinkan `get/list/create/update/delete` langsung dari client SDK untuk `/pocDummyRecords` dan `/pocDocumentSnapshots`. Sementara `docs/PHASE_0_POC_REPORT.md` §2.5 membuktikan service account container (`project 912520415470`) ditolak `HTTP 403 PERMISSION_DENIED` saat mengakses Firestore `vaulted-gear-9flln`.
  - **File path:** `firestore.rules`, `src/lib/firebase.ts`, `docs/PHASE_0_POC_REPORT.md`
  - **Current status:** `BLOCKED` untuk pola server-only di Starter Tier tanpa billing.
  - **Expected condition:** `allow read, write: if false` di seluruh koleksi produksi bagi klien; server mengakses Firestore secara terotorisasi (`§4.3`, `D-19`, `D-29`).
  - **Gap:** Konflik fisik Starter Tier yang belum diputuskan pemilik proyek (`O-13`).
  - **Risk:** `CRITICAL`
  - **Recommendation:** Kunci keputusan arsitektur `O-13` (Opsi C2 dengan revisi terbatas `D-32` vs Opsi C1 dengan revisi eksplisit `D-19`/`D-29`).

---

## 7. Authentication & RBAC Status

- **Temuan AUTH-01 — Aplikasi Utama Tidak Memiliki Autentikasi Produksi (Memakai `MOCK_PROFILES`)**
  - **Evidence:** `src/App.tsx:21-23` menginisialisasi `useState<MockUserProfile>(MOCK_PROFILES[0])` tanpa memeriksa sesi Firebase Auth. `src/config/app.ts:12-39` hanya memuat 3 profil tiruan (`ADMINISTRATOR`, `KEPALA_SEKOLAH`, `GURU`); `SUPER_ADMIN` tidak tersedia. Login Google nyata hanya terpasang di tab referensi `src/pages/Phase0ReferencePage.tsx`.
  - **File path:** `src/App.tsx`, `src/config/app.ts`, `src/pages/Phase0ReferencePage.tsx`
  - **Current status:** `NOT STARTED` untuk autentikasi aplikasi utama (`IMPLEMENTED (POC)` di tab Phase 0).
  - **Expected condition:** Hanya akun terdaftar berstatus `ACTIVE` dengan login Google (`email_verified = true`) yang dapat mengakses aplikasi (`§5.1`, `D-25`).
  - **Gap:** Pengguna anonim langsung masuk ke seluruh 14 modul dan dapat memodifikasi data simulasi tanpa login.
  - **Risk:** `CRITICAL`
  - **Recommendation:** Implementasikan auth gate & alur akun `PENDING`/`ACTIVE`/`SUSPENDED`/`REJECTED` pada Phase 1 setelah gerbang Phase 0 dan `O-13` diselesaikan.

- **Temuan AUTH-02 — Registry Akun Server Masih Hardcoded In-Memory (`POC_ACCOUNTS`)**
  - **Evidence:** `server/auth.ts:62-64` menggunakan `const POC_ACCOUNTS = new Map([[normalizeEmailKey('miewahyoedi@gmail.com'), { role: 'ADMINISTRATOR', status: 'ACTIVE' }]])`. Tidak ada pembacaan dari koleksi `accounts`, tidak ada pengecekan `sessions_valid_after`, dan tidak ada mekanisme revokasi token (`auth.revokeRefreshTokens` terbukti `HTTP 403` di Starter Tier).
  - **File path:** `server/auth.ts`
  - **Current status:** `BLOCKED` (oleh `O-13` & IAM Starter Tier).
  - **Expected condition:** Sumber peran dan status akun berasal dari sumber otoritatif persisten dengan cache maks 60 detik, invalidasi eksplisit, dan `sessions_valid_after` (`§5.6`, `§5.7`).
  - **Gap:** Perubahan status/penangguhan akun tidak bertahan lintas restart container dan tidak dapat menonaktifkan sesi secara persisten.
  - **Risk:** `CRITICAL`
  - **Recommendation:** Selesaikan keputusan `O-13` dan ganti `POC_ACCOUNTS` dengan persistensi akun resmi + mekanisme revokasi sesuai opsi yang dipilih.

- **Temuan RBAC-01 — Tidak Ada Penegakan RBAC pada Seluruh Modul Frontend Operasional**
  - **Evidence:** Pencarian `currentProfile` di seluruh `src/modules/` menunjukkan `currentProfile` hanya dipakai untuk menampilkan nama/label peran di header dan mengisi kolom aktor audit (`{ name: currentProfile.name, roleLabel: currentProfile.roleLabel }`). Tidak ada pemeriksaan `if (currentProfile.role !== 'ADMINISTRATOR')` untuk memblokir aksi ubah profil lembaga, tambah/arsip guru, siswa, rombel, atau master kurikulum.
  - **File path:** `src/modules/institution/InstitutionModule.tsx`, `src/modules/teachers/TeachersModule.tsx`, `src/modules/students/StudentsModule.tsx`, `src/modules/learning-groups/LearningGroupsModule.tsx`, `src/modules/curriculum/CurriculumModule.tsx`, `src/modules/cp/CpModule.tsx`, `src/modules/tp/TpModule.tsx`, `src/modules/atp/AtpModule.tsx`
  - **Current status:** `NOT STARTED` di lapisan operasional.
  - **Expected condition:** Otorisasi ketat per peran dan penugasan ditegakkan di server pada setiap operasi (`§6`, `§6.5`, `D-19`, `D-22`, `D-46`), disertai penyesuaian UI sesuai hak akses.
  - **Gap:** Peran `GURU` dan `KEPALA_SEKOLAH` dapat mengubah data master lembaga dan data seluruh kelas tanpa pembatasan.
  - **Risk:** `CRITICAL`
  - **Recommendation:** Bangun middleware otorisasi server per endpoint & scope penugasan (`tenantId`, `role`, `teacherAssignments`) pada Phase 1, serta tambahkan guard UI yang selaras dengan matriks `§6.5`.

---

## 8. API Architecture Status

Inventaris seluruh endpoint pada `server.ts` (total **11 endpoint**, seluruhnya berprefix `/api/poc/*`):

| Method | Endpoint | Middleware Auth / RBAC | Status | Catatan Audit |
|---|---|---|---|---|
| `GET` | `/api/poc/health` | Publik | `IMPLEMENTED` | Metadata runtime & Firebase (tanpa secret). |
| `GET` | `/api/poc/auth/me` | `requireVerifiedAuth` | `NOT VERIFIED` | Verifikasi JWT RS256 JWKS; uji live HTTP 200 browser masih `NOT TESTED`. |
| `GET` | `/api/poc/academic/students` | `requireVerifiedAuth`, `requireActiveAccount`, `requireRoles([ADMIN, KEPSEK, GURU])` | `IMPLEMENTED` | Data dummy statis 2 siswa; memblokir `SUPER_ADMIN` (`D-46`). |
| `POST` | `/api/poc/security/evaluate-rules` | `requireVerifiedAuth` | `IMPLEMENTED` | Evaluator deterministik aturan RBAC & PAUD (`D-39`). |
| `POST` | `/api/poc/drive/verify-scope` | `requireVerifiedAuth` | `NOT VERIFIED` | Guard ketat `drive.file`; belum diuji live di browser. |
| `POST` | `/api/poc/drive/create-and-read` | `requireVerifiedAuth` | `NOT VERIFIED` | Create+Read file dummy Drive; belum diuji live di browser. |
| `DELETE` | `/api/poc/drive/file/:fileId` | `requireVerifiedAuth` | `NOT VERIFIED` | Delete + verifikasi ulang `GET` 404; belum diuji live di browser. |
| `GET` | `/api/poc/xlsx/template` | **TIDAK ADA AUTH** | `VERIFIED (POC)` | Menghasilkan template `TAMS_STUDENT_IMPORT_V1` di memori. |
| `POST` | `/api/poc/xlsx/validate` | **TIDAK ADA AUTH** | `VERIFIED (POC)` | Validasi XLSX in-memory (`multer.memoryStorage`, maks 5 MB). |
| `POST` | `/api/poc/documents/docx` | **TIDAK ADA AUTH** | `VERIFIED (POC)` | Generate DOCX in-memory 0-AI (`docx`). |
| `POST` | `/api/poc/documents/pdf` | **TIDAK ADA AUTH** | `VERIFIED (POC)` | Generate PDF in-memory 0-AI (`pdf-lib`). |
| `POST` | `/api/poc/quota/simulate` | **TIDAK ADA AUTH** | `VERIFIED (POC)` | Simulasi kuota Firestore Enterprise Free Tier (D-49). |
| `POST` | `/api/poc/o13/validate` | **TIDAK ADA AUTH** | `VERIFIED (POC)` | Menjalankan suite prototipe in-memory O-13. |

### Temuan API

- **Temuan API-01 — Tidak Ada Satu Pun Endpoint API Operasional Produksi**
  - **Evidence:** `server.ts` hanya mendefinisikan 13 rute (semua `/api/poc/*`). Tidak ada rute `/api/v1/*` untuk `accounts`, `institution`, `teachers`, `students`, `learning-groups`, `curriculum`, `cp`, `tp`, `atp`, `rpm`, `journals`, `assessments`, `grades`, `report-cards`, `graduation`, `settings`, `audit-logs`, maupun `backup`.
  - **File path:** `server.ts`
  - **Current status:** `NOT STARTED` (untuk API produksi).
  - **Expected condition:** Seluruh operasi CRUD dan bisnis melewati API server Node.js terotorisasi (`§4.3`, `D-09`, `D-29`).
  - **Gap:** Frontend sama sekali tidak berkomunikasi dengan backend untuk operasional harian.
  - **Risk:** `CRITICAL`
  - **Recommendation:** Rancang `docs/API_DESIGN.md` terlebih dahulu, lalu implementasikan API per fase secara bertahap mulai dari Phase 1.

- **Temuan API-02 — Enam Endpoint PoC Bersifat Publik Tanpa Autentikasi & Tanpa Rate Limiting**
  - **Evidence:** `server.ts:144-230` tidak memasang `requireVerifiedAuth` maupun throttle per akun (`§15.1`) pada endpoint `/api/poc/xlsx/*`, `/api/poc/documents/*`, `/api/poc/quota/simulate`, dan `/api/poc/o13/validate`.
  - **File path:** `server.ts`
  - **Current status:** Terbuka untuk pemanggilan tanpa token (masih berstatus PoC lokal/sandbox).
  - **Expected condition:** Semua endpoint selain health check wajib terautentikasi dan memiliki rate-limiting/throttle per akun (`§15.1`).
  - **Gap:** Berisiko penyalahgunaan CPU/RAM (terutama upload XLSX & generate DOCX/PDF in-memory) bila dipublikasikan.
  - **Risk:** `HIGH`
  - **Recommendation:** Pastikan seluruh endpoint produksi dilindungi `requireVerifiedAuth`, `requireActiveAccount`, RBAC, dan rate-limiter; nonaktifkan atau lindungi endpoint `/api/poc/*` sebelum publikasi.

---

## 9. Module Implementation Status

Status aktual setiap modul berdasarkan bukti source code dan bukti pengujian (aturan ketat: `VERIFIED` **hanya** diberikan jika ada bukti pengujian memadai):

| No | Modul (Mengacu §10 & Navigasi) | Fase Target | Status Aktual | Lapisan Kode yang Ada | Celah Utama vs Governance v2.4 |
|---|---|---|---|---|---|
| 1 | **Phase 0 PoC & Governance Workbench** | Phase 0 | **BLOCKED / IN PROGRESS** | `server.ts`, `server/*`, `PocWorkbench.tsx`, `Phase0ReferencePage.tsx`, `scripts/*` | 5 uji browser masih `NOT TESTED`; `O-13` & Admin SDK `BLOCKED` (`HTTP 403`). |
| 2 | **Platform Super Admin & Kapasitas Lembaga (`D-44`–`D-49`)** | Phase 0 / 1 | **BLOCKED** | Prototipe in-memory `server/o13Prototype.ts` & crypto PoC `scripts/run-o13-crypto-poc.ts` | Belum ada UI, API produksi, maupun persistensi; menunggu keputusan `O-13`. |
| 3 | **Autentikasi & Manajemen Akun (`§5`)** | Phase 1 | **BLOCKED** | `server/auth.ts` (JWKS + `POC_ACCOUNTS` hardcoded) | Belum ada login wall di `App.tsx`, manajemen akun `PENDING`/`ACTIVE`, maupun `accounts` di Firestore. |
| 4 | **Backup & Pemulihan (`§17`)** | Phase 1 | **NOT STARTED** | Tidak ada kode | Gerbang wajib sebelum data nyata; belum ada ekspor/impor JSON/XLSX cadangan. |
| 5 | **Dashboard (`§10.1`)** | Bertahap | **IN PROGRESS (NOT VERIFIED)** | `DashboardModule.tsx` | Menggabungkan stats `localStorage` dengan angka hardcoded (`'5 TP terdaftar'`, `'3 terkunci'`) dan mock `foundationService`; belum dibedakan per peran secara nyata. |
| 6 | **Manajemen Lembaga & Periode Akademik (`§10.2`)** | Phase 2 | **IMPLEMENTED (NOT VERIFIED — LOCAL ONLY)** | `InstitutionModule.tsx`, `institutionService.ts`, `institutionRepository.ts`, `institutionValidation.ts` | CRUD profil sekolah, kepala sekolah, tahun ajaran/semester, audit log berjalan di `localStorage`. Belum ada API/Firestore, belum ada RBAC, belum ada unit test. |
| 7 | **Manajemen Guru (`§10.2`)** | Phase 2 | **IMPLEMENTED (NOT VERIFIED — LOCAL ONLY)** | `TeachersModule.tsx`, `teacherService.ts`, `teacherRepository.ts`, `teacherValidation.ts` | CRUD guru & audit log di `localStorage`. **Celah:** belum ada `teacherAssignments` per jenjang (`D-39` PAUD) dan belum ada tautan ke `accounts.teacher_id`. |
| 8 | **Rombongan Belajar (`§6.4`, `§10.2`)** | Phase 2 | **IMPLEMENTED (NOT VERIFIED — LOCAL ONLY)** | `LearningGroupsModule.tsx`, `learningGroupService.ts`, `learningGroupRepository.ts`, `learningGroupValidation.ts` | CRUD rombel, keanggotaan siswa, riwayat mutasi, audit log di `localStorage`. Belum terhubung ke Firestore/API; belum ada RBAC; belum ada unit test. |
| 9 | **Manajemen Peserta Didik (`§10.3`, `§11`)** | Phase 3 | **IN PROGRESS (NOT VERIFIED — LOCAL ONLY)** | `StudentsModule.tsx`, `studentService.ts`, `studentRepository.ts`, `studentValidation.ts` | CRUD manual, validasi NISN nol di depan, 5 status siklus, audit log di `localStorage`. **Belum ada di modul UI:** impor massal XLSX (`server/xlsxService.ts` belum disambungkan ke `StudentsModule`), rollover/kenaikan kelas massal (`A-49`), ekspor beraudit (`D-43`). |
| 10 | **Kurikulum & Pustaka Dokumen (`§10.4`)** | Phase 4 | **IMPLEMENTED (NOT VERIFIED — LOCAL ONLY)** | `CurriculumModule.tsx`, `curriculumService.ts`, `documentProcessing/*` (PDF/DOCX/OCR) | Struktur kurikulum, mapel, upload & pembaca dokumen PDF/DOCX/OCR, ekstraksi kandidat CP di `localStorage` + memori. **Celah:** belum ada impor CP via XLSX (`A-19`), belum ada Firestore/API, `tesseract.js` tidak tercatat di `D-38`, belum ada test. |
| 11 | **Capaian Pembelajaran / CP (`§10.4`)** | Phase 4 | **IMPLEMENTED (NOT VERIFIED — LOCAL ONLY)** | `CpModule.tsx`, `cpService.ts`, `cpRepository.ts`, `cpValidation.ts` | CRUD CP multi-versi, validasi kandidat dari dokumen, riwayat versi, audit log di `localStorage`. **Celah:** `cpService.ts` masih mengimpor `foundationService` (sumber data ganda); belum ada perbandingan diff antarversi penuh (`A-22`) ke Firestore; belum ada test. |
| 12 | **Tujuan Pembelajaran / TP & Pedagogical KB (`§12`, `A-29`–`A-42`)** | Phase 4 | **IMPLEMENTED (NOT VERIFIED — LOCAL ONLY)** | `TpModule.tsx`, `tpService.ts`, `tpGeneratorEngine.ts`, `knowledgeBaseService.ts` | Generator TP deterministik 0-AI, KKO Bloom/SOLO, TP manual, audit log di `localStorage`. **Celah:** konflik enum `TpGenerationSource` (`COMBINED` hilang), `tpService.ts` masih memanggil `foundationService.getAtps()`, belum ada Firestore/API & unit test. |
| 13 | **Alur Tujuan Pembelajaran / ATP (`§10.4`, `§12`)** | Phase 4 | **IMPLEMENTED (NOT VERIFIED — LOCAL ONLY)** | `AtpModule.tsx`, `atpService.ts`, `atpProgressionEngine.ts`, `atpRepository.ts` | Wizard penyusun ATP, pengurutan TP, estimasi JP, perbandingan versi, audit log di `localStorage`. Belum ada Firestore/API, belum ada RBAC, belum ada test. |
| 14 | **Google Drive Pribadi & Document Engine (`§9`, `§14`)** | Phase 5 | **IN PROGRESS (POC ONLY)** | `server/driveProxy.ts`, `server/documentService.ts` | Hanya berupa endpoint PoC; belum ada `templateRegistry`, `documentIndex`, maupun integrasi ke modul operasional/Pengaturan. |
| 15 | **RPM Generator & Learning Journal (`§10.5`, `§10.6`)** | Phase 6 | **NOT STARTED** | `AdministrationModule.tsx` (hanya tabel baca-saja dari `foundationService`) | Tombol "Buat Dokumen" hanya menampilkan Toast placeholder. |
| 16 | **Penilaian & Pengolahan Nilai (`§10.7`)** | Phase 7 | **NOT STARTED** | `AssessmentModule.tsx`, `GradeProcessingModule.tsx` (mock statis) | Hanya menampilkan data `foundationService`; formula `O-05` belum diputuskan; belum ada rubrik, bukti belajar, ketercapaian TP, maupun `REOPEN` beraudit. |
| 17 | **Raport (`§10.8`)** | Phase 8 | **NOT STARTED** | `ReportCardsModule.tsx` (mock statis) | Hanya pratinjau modal dari 3 record mock; belum ada mesin narasi berbasis bukti (`A-43`–`A-48`), kompilasi wali kelas (`D-42`), maupun snapshot Firestore. |
| 18 | **Kelulusan (`§10.9`)** | Phase 9 | **NOT STARTED** | Tidak ada modul maupun rute | Belum ada UI, service, maupun skema kelulusan. |
| 19 | **Pengaturan Akun (`§7`)** | Phase 1 / 5 | **NOT STARTED (SANDBOX UI)** | `SettingsModule.tsx` | Saat ini hanya panel uji komponen Design System (Toast, Modal, Badge, Loading/Empty/Error); belum ada profil akun, koneksi Google Drive, preferensi default, maupun "Keluar dari semua perangkat". |
| 20 | **Fitur MVP Tambahan (`A-55`: Kalender, Jadwal, Bank Instrumen, Notifikasi)** | Phase 2 / 7 | **NOT STARTED** | Tidak ada modul operasional | Hanya muncul sebagai kategori dokumen mock di `AdministrationModule`. |

---

## 10. Sprint Progress

Karena dokumentasi sprint tidak tersedia di repositori, progres diaudit terhadap **11 Fase Implementasi Resmi** pada `TAMS_MASTER_FRAMEWORK_v2.4.md` §19 serta riwayat commit Git (`17` commit):

| Fase | Ruang Lingkup Resmi (§19) | Status Aktual | Bukti & Catatan Kritis |
|---|---|---|---|
| **Phase 0 — Feasibility & PoC** | Auth token, Firestore rules + API server, O-13, kapasitas 100 akun & 50 bersamaan, Drive `drive.file`, XLSX, kuota, Starter Tier, sync GitHub–Antigravity, anti-AI scan | **BLOCKED** | 7 komponen lulus di level skrip/konfigurasi; 5 uji interaktif browser `NOT TESTED`; server Admin SDK & revokasi token `BLOCKED` (`HTTP 403`); keputusan `O-13` belum dikunci. |
| **Phase 1 — Foundation** | Struktur app, Login Google, `accounts`, Manajemen Akun, RBAC 4 peran, audit server, komponen status/persetujuan, Pengaturan dasar, Backup & Uji Pemulihan | **IN PROGRESS (PARSIAL — BLOCKED DI BACKEND/AUTH)** | Shell UI & 16 komponen Design System sudah dibuat, namun **seluruh fondasi inti keamanan** (Login Google, `accounts`, RBAC, API server, Backup & Restore) belum dimulai dan terblokir oleh Phase 0 / `O-13`. |
| **Phase 2 — Master Data** | Sekolah, 1 jenjang tetap, tahun ajaran, semester, guru, kelas (`academicGroups`), mapel, `teacherAssignments`, kalender, jadwal, dashboard dasar | **IN PROGRESS (LOCAL UI ONLY — NOT VERIFIED)** | UI + `localStorage` untuk Lembaga, Guru, Rombel sudah dibuat **mendahului gerbang Phase 0/1**. Kalender, jadwal, `teacherAssignments` PAUD, backend API, Firestore, dan pengujian belum ada. |
| **Phase 3 — Student Management** | Input manual, template XLSX, impor, pratinjau, duplikasi, riwayat kelas, 5 status siklus, rollover & promosi | **IN PROGRESS (PARSIAL — NOT VERIFIED)** | CRUD manual siswa di `localStorage` ada; mesin XLSX ada terpisah di `server/xlsxService.ts` (PoC). Belum terintegrasi; rollover/promosi & Firestore belum ada. |
| **Phase 4 — Curriculum** | Regulasi, versi kurikulum, CP, perbandingan/dampak, TP manual/generator 0-AI, ATP, pemetaan, persetujuan TP | **IN PROGRESS (LOCAL UI ONLY — NOT VERIFIED)** | Implementasi UI + engine lokal paling matang (Kurikulum, Document Reader/OCR, CP, TP Generator + KB, ATP). Belum terhubung Firestore/API, konflik enum TP, tanpa impor XLSX CP, dan 0 unit test. |
| **Phase 5 — Drive & Document Engine** | Drive pribadi, Pengaturan Penyimpanan, `templateRegistry`, pembuat dokumen, `documentIndex` | **IN PROGRESS (POC ONLY)** | Hanya fungsi PoC di `server/driveProxy.ts` & `server/documentService.ts`; belum ada modul operasional. |
| **Phase 6 — RPM & Jurnal** | Generator RPM, jurnal pembelajaran | **NOT STARTED** | Hanya tabel mock statis di `AdministrationModule.tsx`. |
| **Phase 7 — Assessment** | Bank instrumen/rubrik, 3 kategori asesmen, bukti belajar, ketercapaian TP, nilai, penguncian & reopen | **NOT STARTED** | Hanya tabel mock statis di `AssessmentModule.tsx` & `GradeProcessingModule.tsx`; menunggu `O-05`. |
| **Phase 8 — Report Card** | Rekap, narasi individual berbasis bukti, validasi guru, snapshot final, dokumen | **NOT STARTED** | Hanya modal mock statis di `ReportCardsModule.tsx`; menunggu `O-05`. |
| **Phase 9 — Graduation** | Rekap, validasi, checklist, persetujuan Kepsek, snapshot & metadata | **NOT STARTED** | Tidak ada kode/modul. |
| **Phase 10 — Hardening & Pilot** | Uji beban kuota, keamanan, pemulihan, pelatihan, pilot terbatas | **NOT STARTED** | Menunggu seluruh fase sebelumnya. |

---

## 11. Testing & Verification Status

### 11.1 Inventaris Pengujian yang Tersedia
- **Unit & Integration Test Suite (`*.test.*`, `*.spec.*`):** **0 file.** Tidak ada framework testing (`vitest`, `jest`, `@testing-library/react`, `playwright`) di `package.json`.
- **Skrip Verifikasi Phase 0 (`scripts/`):**
  1. `scripts/run-phase0-checks.ts` (553 baris) — menguji unit logika server PoC: auth negative tests, normalisasi Gmail, RBAC evaluator, PAUD rule, XLSX round-trip, DOCX/PDF content inspection, quota simulator, O-13 in-memory suite.
  2. `scripts/run-phase0-v24-probes.ts` (227 baris) — menguji live HTTP `/api/poc/quota/simulate`, probe unauth Firestore rules, 50 koneksi cold HTTPS paralel ke Firestore, serta probe IAM service account container (`HTTP 403`).
  3. `scripts/run-o13-crypto-poc.ts` (182 baris) — menguji tanda tangan Ed25519 lintas proyek (`PASS_CRYPTO_LAYER_ONLY`, `0,505 ms/verifikasi`).
- **Pemeriksaan Statis yang Dijalankan pada Audit Ini:**
  - **Anti-AI Runtime Scan (`grep`):** **PASS** — `0` kecocokan SDK AI, endpoint inferensi, atau secret AI di `package.json`, `server.ts`, `server/`, `src/`.
  - **TypeScript (`tsc --noEmit`) & ESLint (`firestore.rules`):** **NOT VERIFIED PADA SESI AUDIT INI** karena direktori `node_modules/` belum terpasang di checkout lokal ini (dan mode `AUDIT ONLY` melarang instalasi paket/modifikasi workspace). Status `PASS` sebelumnya tercatat pada `docs/PHASE_0_POC_REPORT.md` tanggal 17 Desember 2026 (sebelum 5 commit terakhir `9468d09` s.d. `17fa23c`).

### 11.2 Temuan Pengujian

- **Temuan TEST-01 — 0% Cakupan Uji Otomatis pada Seluruh 8 Modul Frontend & Engine Baru**
  - **Evidence:** Hasil pencarian `find . -name '*.test.*' -o -name '*.spec.*'` = kosong. 5 commit terakhir (`9468d09`, `0aac216`, `62c9cfb`, `6734247`, `17fa23c`) menambahkan ribuan baris logika kompleks (`tpGeneratorEngine.ts`, `atpProgressionEngine.ts`, `documentReader.ts`, `documentMetadataDetector.ts`, `documentStructureAnalyzer.ts`, validasi Lembaga/Guru/Siswa/Rombel/Kurikulum/CP) tanpa satu pun file tes otomatis.
  - **File path:** `package.json`, `src/services/**`, `src/modules/**`
  - **Current status:** `NOT VERIFIED`.
  - **Expected condition:** Setiap modul dan fungsi inti memiliki pengujian relevan sebelum dinyatakan selesai (`§21`, `§25` poin 19, `§30.2` poin 5).
  - **Gap:** Regresi pada validator, parser dokumen, generator TP, maupun pengurutan ATP tidak dapat dideteksi secara otomatis.
  - **Risk:** `HIGH`
  - **Recommendation:** Tambahkan test runner (mis. Vitest) dan susun unit test untuk seluruh validator, engine deterministik (`tpGeneratorEngine`, `atpProgressionEngine`, `documentStructureAnalyzer`), serta endpoint server; jalankan di CI GitHub Actions.

- **Temuan TEST-02 — 5 Pengujian Interaktif Browser Phase 0 Masih `NOT TESTED`**
  - **Evidence:** `docs/PHASE_0_POC_REPORT.md` §3 mencatat `NOT TESTED` untuk: (1) Live `/api/poc/auth/me` HTTP 200; (2) Firestore Dummy CRUD ulang & 50-concurrent `getDocFromServer`; (3) Live Google Drive `drive.file` Create/Read/Delete/404 & Google Picker (`O-02`); (4) Preview PDF in-app & Metadata Snapshot/Anti-Binary terautentikasi; (5) Cek manual riwayat billing & slot 2 aplikasi Starter Tier.
  - **File path:** `docs/PHASE_0_POC_REPORT.md`, `src/components/PocWorkbench.tsx`
  - **Current status:** `NOT TESTED`.
  - **Expected condition:** Seluruh pengujian Phase 0 selesai dengan bukti empiris sebelum Phase 1 (`§19`).
  - **Gap:** Kelayakan praktis Google Drive `drive.file`, Google Picker, dan 50 concurrent browser reads belum terbukti secara live.
  - **Risk:** `HIGH`
  - **Recommendation:** Jalankan seluruh 5 uji interaktif tersebut pada browser dengan akun pribadi target dan dokumentasikan hasilnya dalam `PHASE_0_FINAL_AUDIT_REPORT.md`.

---

## 12. Security Assessment

| Area Keamanan | Status | Evidence & File Path | Risiko |
|---|---|---|---|
| **Autentikasi Aplikasi Utama** | **CRITICAL GAP** | `src/App.tsx`, `src/config/app.ts` memakai `MOCK_PROFILES` tanpa login Google. | `CRITICAL` |
| **Otorisasi & RBAC Server/Klien** | **CRITICAL GAP** | 0 endpoint produksi di `server.ts`; 0 guard peran di `src/modules/*`; `POC_ACCOUNTS` hardcoded di `server/auth.ts`. | `CRITICAL` |
| **Isolasi Tenant & Batas `SUPER_ADMIN` (`D-46`)** | **BLOCKED (O-13)** | Hanya terbukti pada prototipe in-memory `server/o13Prototype.ts` & crypto PoC; belum ada penegakan persisten lintas instalasi. | `CRITICAL` |
| **Revokasi Sesi / Token (`§5.6`)** | **BLOCKED (IAM)** | `Identity Toolkit Admin API` ditolak `HTTP 403` di Starter Tier (`docs/PHASE_0_POC_REPORT.md` §2.5); `server/auth.ts` tidak memeriksa `sessions_valid_after`. | `CRITICAL` |
| **Endpoint PoC Tanpa Auth & Tanpa Rate Limit** | **VULNERABLE IF EXPOSED** | `server.ts:144-230` (XLSX upload 5 MB, DOCX/PDF gen, simulator) tidak memakai `requireVerifiedAuth` maupun rate limiter. | `HIGH` |
| **Secrets & Kredensial di Repositori** | **CLEAN (INFO HYGIENE)** | Tidak ada private key, service account JSON, atau AI API key di repo. `firebase-applet-config.json` hanya memuat Firebase Web API key & OAuth Client ID publik (standar aplikasi web Firebase). | `LOW` |
| **Security Headers Express** | **PARTIAL** | `server.ts:46-54` menonaktifkan `x-powered-by` dan memasang `X-Content-Type-Options: nosniff` + `Referrer-Policy: no-referrer`, namun belum memasang `Content-Security-Policy`, `X-Frame-Options`, atau `Strict-Transport-Security`. | `MEDIUM` |
| **Keamanan Scope Google Drive (`D-30`, `D-37`)** | **GOOD (POC)** | `src/lib/firebase.ts` hanya meminta `drive.file` & token disimpan di memori JS; `server/driveProxy.ts` mengirim token via body `POST` ke `tokeninfo` dan menolak seluruh scope Drive luas lainnya. | `LOW` |
| **Anti-Binary & Default-Deny Firestore Rules** | **GOOD (POC ONLY)** | `firestore.rules` memiliki default-deny global `match /{document=**}` dan validasi ketat `hasOnly` + anti-binary pada `/pocDocumentSnapshots`. Namun belum ada rules produksi. | `LOW` |

---

## 13. Technical Debt

| ID | Kategori | Evidence & File Path | Dampak | Risiko | Rekomendasi |
|---|---|---|---|---|---|
| **TD-01** | Architecture Debt (`localStorage` Persistence) | 10 repository/service di `src/services/` menyimpan state domain di `window.localStorage` dan `InMemoryDocumentBinaryStore` | Seluruh modul Phase 2–4 harus di-refactor ke async API client saat backend/Firestore dibangun. | `CRITICAL` | Definisikan antarmuka async repository/API contract yang bersih agar transisi dari `localStorage` ke REST API tidak merusak komponen UI. |
| **TD-02** | Duplicate Data Sources (`D-20`) | `cpService.ts:20`, `tpService.ts:19`, `DashboardModule.tsx:18` masih memakai `foundationService` (mock statis) berdampingan dengan repository `localStorage` (`cpRepository`, `tpRepository`, `atpRepository`) | Data tidak sinkron (mis. Dashboard menampilkan angka hardcoded `'5 TP terdaftar'` meski TP di `localStorage` berubah). | `HIGH` | Hapus ketergantungan modul aktif terhadap `foundationService`; gunakan satu sumber state per domain. |
| **TD-03** | Duplicate & Divergent Domain Types | `src/types/domain.ts` vs `src/types/tp.ts`, `src/types/teacher.ts`, `src/types/student.ts` (`TpSource` vs `TpGenerationSource`, `TeacherAssignmentType` vs `PtkType`, typo `SUMMATIF`) | Konflik skema saat integrasi backend & potensi bug serialisasi enum. | `HIGH` | Konsolidasikan seluruh tipe domain mengacu pada `DATA_DICTIONARY.md` dan Governance v2.4 (`GENERATED/MANUAL/COMBINED`, `KELAS/MAPEL/WALI`, `SUMATIF`). |
| **TD-04** | Client-Side Heavy Document Processing & OCR | `package.json` (`tesseract.js`, `pdfjs-dist`, `mammoth`) & `src/services/documentProcessing/documentReader.ts` (790 baris) | Membebani memori/CPU browser (terutama ponsel guru, `§20`), mengunduh language data OCR dari CDN eksternal saat runtime, dan belum selaras dengan `D-38`. | `MEDIUM` | Evaluasi apakah OCR diperlukan di MVP; jika dipertahankan, catat dalam Decision Log & pastikan model `traineddata` tidak melanggar kebijakan jaringan/privasi. |
| **TD-05** | Cold-TLS Fan-Out Bottleneck (1 Container) | `docs/PHASE_0_POC_REPORT.md` §2.6 (`7/50` connect timeout pada 50 cold HTTPS burst dari 1 container) | Risiko timeout pada 50 pengguna bersamaan di Cloud Run Starter Tier (`max_instances = 1`). | `HIGH` | Terapkan HTTP/2 connection pooling persisten, antrean ringan/rate-limit untuk operasi berat (XLSX/PDF), dan uji beban nyata. |
| **TD-06** | Missing Automated Testing & CI | Tidak ada test runner di `package.json` & tidak ada `.github/workflows` | Tidak ada gerbang kualitas otomatis untuk lint, typecheck, anti-AI scan, dan unit test. | `HIGH` | Pasang Vitest + GitHub Actions CI yang menjalankan `tsc --noEmit`, `eslint firestore.rules`, anti-AI scan, dan unit test pada setiap PR/push. |

---

## 14. Risk Register

| Risk ID | Deskripsi Risiko | Tingkat Risiko | Evidence / Referensi | Mitigasi / Rekomendasi |
|---|---|---|---|---|
| **RSK-01** | **Konflik Arsitektur Tak Terpecahkan pada `O-13` (`D-32` Zero Billing vs `D-19/D-29` Server-Only Firestore + Revokasi Token)** — menghalangi seluruh Phase 1 dan autentikasi produksi. | **CRITICAL** | `docs/PHASE_0_POC_REPORT.md` §2.5, `docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md` | Pemilik proyek harus segera mengunci keputusan resmi: **Opsi C2** (Hybrid Central Registry + Local Scoped Admin SDK dengan revisi terbatas `D-32`) atau **Opsi C1** (Zero Billing dengan revisi eksplisit `D-19/D-29` & penerimaan risiko celah 60 menit). |
| **RSK-02** | **Ketiadaan Autentikasi, RBAC, dan Backend API Produksi** — aplikasi utama terbuka tanpa login (`MOCK_PROFILES`), seluruh data hanya di `localStorage`, nol proteksi `D-46` di UI. | **CRITICAL** | `src/App.tsx`, `server.ts`, `server/auth.ts`, `src/modules/*` | Hentikan penambahan fitur frontend baru; prioritaskan penyelesaian Phase 0 → Phase 1 (Auth, Accounts, RBAC server, Firestore, Backup/Restore). |
| **RSK-03** | **Pelanggaran Urutan Fase Governance (Build-Ahead Tanpa Validasi)** — 8 modul Phase 2–4 dibangun sebelum skema DB/API ditetapkan, berisiko *rework* besar. | **CRITICAL** | `src/modules/*`, `src/services/*` vs `TAMS_MASTER_FRAMEWORK_v2.4.md` §19 | Bekukan pengembangan fitur UI baru hingga `DATABASE_SCHEMA.md`, `API_DESIGN.md`, dan Phase 1 selesai. |
| **RSK-04** | **0% Pengujian Otomatis & Belum Terverifikasinya 5 Commit Terakhir** — logika kompleks (`tpGeneratorEngine`, `atpProgressionEngine`, `documentReader`, validator) belum teruji; `node_modules` tidak ada di checkout ini. | **HIGH** | `package.json`, `git log` (`9468d09`..`17fa23c`), 0 file `*.test.*` | Pasang test runner, verifikasi `tsc --noEmit` & `vite build`, dan tulis unit test untuk seluruh engine & validator sebelum integrasi backend. |
| **RSK-05** | **Ketiadaan 8 Dokumen Spesifikasi Teknis & Inkonsistensi Enum/Skema** — tidak ada `DATABASE_SCHEMA.md`, `API_DESIGN.md`, `DATA_DICTIONARY.md`, `RBAC_AND_MODULE_ACCESS.md`; enum `TpSource`, `PtkType`, `SUMMATIF` menyimpang. | **HIGH** | `docs/`, `src/types/tp.ts`, `src/types/teacher.ts`, `src/types/domain.ts` | Susun seluruh dokumen spesifikasi teknis yang hilang dan seragamkan tipe/enum terhadap Governance v2.4. |
| **RSK-06** | **Risiko Kuota & Performa 50 Pengguna Bersamaan di 1 Instance Cloud Run** — cold-TLS timeout `7/50` dan margin kuota stres D-49 tinggal `4,6%` (`45,40% RU`). | **HIGH** | `docs/PHASE_0_POC_REPORT.md` §2.1 & §2.6, `server/quotaSimulator.ts` | Pisahkan jadwal backup dari hari puncak raport, terapkan HTTP/2 pooling, caching server, dan selesaikan uji live 50 bersamaan di browser. |
| **RSK-07** | **Endpoint PoC Publik Tanpa Auth & Rate Limiting** — `/api/poc/xlsx/*` dan `/api/poc/documents/*` dapat dipanggil siapa saja bila di-deploy. | **HIGH** | `server.ts:144-230` | Tambahkan middleware auth & rate limiting atau nonaktifkan rute PoC pada mode produksi. |
| **RSK-08** | **Inkonsistensi Dokumentasi Proyek (`README.md` v2.3 & Laporan Phase 0 Usang)** — menyesatkan pengembang/agent mengenai baseline aktif. | **MEDIUM** | `README.md`, `docs/PHASE_0_POC_REPORT.md`, `docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md` | Sinkronkan seluruh referensi dokumen ke `v2.4` dan buat `IMPLEMENTATION_STATUS.md`. |
| **RSK-09** | **Ekstensi Teknologi Sisi Klien (`tesseract.js` OCR) di Luar D-38** — berpotensi memicu unduhan model eksternal dan beban memori perangkat guru. | **MEDIUM** | `package.json`, `src/services/documentProcessing/documentReader.ts` | Tinjau kepatuhan terhadap `D-38` dan `§20`; dokumentasikan keputusan resmi di Decision Log bila dipertahankan. |

---

## 15. Outstanding Issues

Daftar isu terbuka dari Governance v2.4 dan isu operasional baru hasil audit:

| ID | Isu Terbuka | Status Aktual | Ketergantungan / Dampak |
|---|---|---|---|
| **O-13** | Registri platform `SUPER_ADMIN`, isolasi tenant, provisioning Admin dinamis, pengganti `ADMIN_EMAILS`, enforcement kapasitas 100 akun | **OPEN — CRITICAL BLOCKER** | Memblokir Phase 1 (Auth, Accounts, RBAC, Firestore). Analisis A/B/C selesai; menunggu keputusan pemilik proyek. |
| **O-02** | Kelayakan Google Picker di Starter Tier vs fallback folder TAMS otomatis | **OPEN — NOT TESTED** | Memblokir finalisasi Phase 0 & Phase 5 (Drive). |
| **O-03** | Metode verifikasi ID token server & pembaruan token Drive | **PARTIAL** | Verifikasi JWKS lulus (tanpa revokasi); pembaruan token Drive & uji live `/api/poc/auth/me` belum diuji di browser. |
| **O-04** | Penetapan region permanen Firestore/Cloud Run | **OPEN** | Harus dicatat pada finalisasi Phase 0 sebelum produksi. |
| **O-05** | Formula raport, bobot, skala, rubrik, ambang ketercapaian TP | **OPEN** | Memblokir implementasi Phase 7 (`Assessment`/`GradeProcessing`) dan Phase 8 (`ReportCards`). |
| **O-06** | Hubungan/impor dari Dapodik/e-Rapor | **OPEN (PASCA-MVP)** | Ditunda ke fase lanjutan sesuai `A-55`. |
| **O-07** | Akun Google pribadi khusus TAMS (tanpa riwayat billing, 2SV, serah-terima) | **OPEN — MANUAL CHECK** | Akun uji `miewahyoedi@gmail.com` terverifikasi `@gmail.com`, tetapi riwayat billing & slot 2 aplikasi belum diverifikasi manual. |
| **O-09** | Format impor tetap XLSX untuk MVP | **CONFIRMED (XLSX)** | `server/xlsxService.ts` siap, namun belum terhubung ke `StudentsModule` maupun `CpModule` (`A-19`). |
| **O-10** | Lama retensi backup, dasar pemrosesan, privasi & penghapusan UU PDP | **OPEN** | Wajib ditetapkan instansi sebelum data siswa nyata dimasukkan (`§21.8`). |
| **O-11** | Mode simpan Drive default ("tanya setiap kali") | **CONFIRMED** | Belum diimplementasikan di `SettingsModule`. |
| **O-12** | Verifikasi kuota & syarat Starter Tier terkini | **PARTIAL** | Simulator lulus; cek slot 2 aplikasi & riwayat billing masih `NOT TESTED`. |
| **NEW-01** | 5 uji interaktif browser Phase 0 belum dijalankan | **OPEN** | Memblokir penutupan Phase 0 (`PHASE_0_FINAL_AUDIT_REPORT.md`). |
| **NEW-02** | Belum ada `node_modules` / re-verifikasi `tsc --noEmit` & `vite build` pasca 5 commit terakhir | **OPEN** | Perlu diverifikasi di lingkungan lokal/CI setelah izin modifikasi/instalasi diberikan. |

---

## 16. Recommended Next Actions

Urutan tindakan terstruktur (menunggu persetujuan pengguna sebelum eksekusi):

1. **[Keputusan Pemilik Proyek — Gerbang Utama] Kunci Keputusan Arsitektur `O-13`:**
   - Pilih secara resmi **Alternatif C2** (Hybrid Central Registry + Local Scoped Admin SDK dengan revisi terbatas `D-32`) atau **Alternatif C1** (Zero Billing dengan revisi eksplisit `D-19/D-29` & pengecualian terdokumentasi `Req 7`), lalu catat di Decision Log & Changelog.
2. **[Penutupan Phase 0] Selesaikan 5 Uji Interaktif Browser & Buat `PHASE_0_FINAL_AUDIT_REPORT.md`:**
   - Jalankan uji Card 02–03, 04 (CRUD + 50 concurrent), 05 (Drive `drive.file` + 404 verify + Picker `O-02`), 07 (PDF preview + Anti-Binary snapshot), dan cek manual billing/slot akun Starter Tier (`O-07`, `O-12`).
   - Verifikasi `tsc --noEmit`, `vite build`, dan `eslint firestore.rules` pada commit `17fa23c`.
3. **[Pembekuan Fitur UI & Kelengkapan Spesifikasi Teknis]:**
   - Hentikan penambahan modul UI `localStorage` baru sementara waktu.
   - Susun 6 dokumen spesifikasi yang hilang: `DATABASE_SCHEMA.md`, `DATA_DICTIONARY.md`, `API_DESIGN.md`, `AUTHENTICATION_AND_SECURITY.md`, `RBAC_AND_MODULE_ACCESS.md`, dan `IMPLEMENTATION_STATUS.md`, serta sinkronkan `README.md` ke `v2.4`.
4. **[Eksekusi Phase 1 — Foundation yang Sebenarnya]:**
   - Implementasikan Firebase Auth login wall di `App.tsx`, koleksi `accounts`, Manajemen Akun, RBAC server 4 peran (termasuk penegakan mutlak `D-46` & `D-39`), audit log server, Pengaturan dasar, serta fitur **Backup & Uji Pemulihan** (`§17`).
   - Pasang test runner (Vitest) + GitHub Actions CI (`tsc`, `eslint firestore.rules`, anti-AI scan, unit test).
5. **[Integrasi & Rekonsiliasi Modul Phase 2–4 yang Sudah Dibangun]:**
   - Migrasikan 8 modul frontend (`Institution`, `Teachers`, `Students`, `LearningGroups`, `Curriculum`, `CP`, `TP`, `ATP`) dari `localStorage` ke API server + Firestore.
   - Perbaiki inkonsistensi enum (`TpGenerationSource` tambah `COMBINED`, `SUMMATIF` → `SUMATIF`, tambah entitas `teacherAssignments` + kunci PAUD `D-39`), sambungkan `server/xlsxService.ts` ke `StudentsModule`, dan tambahkan unit test untuk seluruh engine.
6. **[Lanjutan Phase 5–9]:**
   - Setelah `O-05` ditetapkan sekolah, lanjutkan integrasi Google Drive & Document Engine (Phase 5), RPM & Jurnal (Phase 6), Assessment & Grade Processing (Phase 7), Report Card berbasis bukti (Phase 8), dan Kelulusan (Phase 9).

---

## 17. Final Project Status

- **Status Keseluruhan Proyek:** **`HOLD / BLOCKED ON PHASE 0 & O-13 (FRONT-END PROTOTYPE AHEAD OF GOVERNANCE GATE)`**
- **Kesiapan Produksi / Data Siswa Nyata:** **TIDAK SIAP (DILARANG MEMASUKKAN DATA NYATA)** — belum memenuhi gerbang `§21.8` (Phase 0 belum lulus, autentikasi & RBAC produksi belum ada, Firestore operasional belum ada, backup & uji pemulihan belum ada, pengujian otomatis 0%).
- **Kepatuhan Prinsip Inti:**
  - `NO AI RUNTIME`: **TERJAGA 100%**
  - `NO BILLING`: **TERJAGA SAAT INI** *(namun berkonflik teknis dengan `D-19`/`D-29` pada `O-13`)*
  - `Governance Phase Gate & Server-Side Firestore Architecture`: **BELUM TERPENUHI**
- **Konfirmasi Mode Audit:** Seluruh pemeriksaan dilakukan dalam mode baca-saja (`AUDIT ONLY`). **Tidak ada** source code, skema database, koleksi Firestore, API, RBAC, autentikasi, Governance v2.4, Decision Log, maupun Changelog yang diubah. Satu-satunya file baru yang dibuat adalah laporan audit ini (`docs/TAMS_PROJECT_AUDIT_AND_STATUS_REPORT.md`).
