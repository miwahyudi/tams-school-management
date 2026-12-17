# TAMS — Architecture Decision Validation: O-13 (Baseline v2.4)

**ID Isu Arsitektur:** `O-13` (Registri Platform `SUPER_ADMIN` Lintas Instalasi/Firebase Project, Isolasi Tenant, Provisioning & Handover `ADMINISTRATOR` Dinamis, Kapasitas Akun Terkonfigurasi Default 100, dan Pengganti `ADMIN_EMAILS`)  
**Baseline Acuan:** TAMS Master Framework v2.4 *(mempertahankan seluruh keputusan v2.3: D-19, D-27 [digantikan], D-29, D-32, D-38, D-40, D-44–D-48, serta D-49)*  
**Catatan Sinkronisasi Governance:** Berkas governance di workspace saat ini adalah `v2.3` (tidak diubah); analisis ini memvalidasi persyaratan `v2.4` sesuai instruksi pemilik proyek.  
**Status Cloud Billing Selama Evaluasi:** **TIDAK AKTIF (Rp 0 / $0)**  
**Status Phase 0:** **HOLD (Belum Lulus — Menunggu Keputusan Arsitektur Pemilik Proyek & Bukti Uji Live)**  
**Tanggal Analisis:** 17 Desember 2026

---

## 1. Ringkasan Eksekutif & Temuan Batas Fisik Cloud

Validasi teknis ini mengevaluasi tiga alternatif arsitektur O-13 — **Alternatif A (Zero Billing Firestore Rules)**, **Alternatif B (Central Control Plane Admin SDK & IAM)**, dan **Alternatif C (Hybrid Central Registry + Local Enforcement)** — terhadap **10 persyaratan wajib** serta **bukti empiris Phase 0** pada proyek Starter Tier aktual (`vaulted-gear-9flln`).

### Fakta Empiris yang Wajib Menjadi Dasar Keputusan (Bukan Simulasi)
1. **Blocker IAM Starter Tier Terbukti Empiris (`scripts/run-phase0-v24-probes.ts`):**
   - Service account runtime container AI Studio berasal dari proyek host internal **`912520415470`**, bukan proyek Firebase Starter Tier **`vaulted-gear-9flln`**.
   - Panggilan server ke Cloud Firestore REST pada `vaulted-gear-9flln` -> **`HTTP 403 PERMISSION_DENIED`**.
   - Panggilan server ke Identity Toolkit Admin API (`accounts:lookup` / revokasi token) -> **`HTTP 403`** (`Identity Toolkit API has not been used in project 912520415470 before or it is disabled`).
   - Penambahan peran IAM (`roles/datastore.user`, `roles/firebaseauth.admin`) tidak dapat dilakukan pada proyek Google-hosted Starter Tier tanpa keluar dari Starter Tier (aktivasi Cloud Billing).
2. **Batas Fisik Cross-Project Firestore Rules & Firebase Auth:**
   - **Firestore Security Rules tidak dapat membaca lintas Firebase Project** (`get()`/`exists()` hanya berlaku dalam `/databases/$(database)/documents` pada proyek yang sama).
   - **Firestore Security Rules tidak memiliki fungsi verifikasi tanda tangan kriptografi asimetris** (tidak ada `Ed25519`/`RSA` verify di CEL Rules).
   - **Token Firebase Auth bersifat project-scoped:** ID token yang diterbitkan Firebase Auth Proyek A (`aud: proj-a`) **ditolak otomatis** oleh Firestore Rules Proyek B (`proj-b`), dan `uid` pengguna yang sama berbeda di tiap proyek Firebase.
3. **PoC Kriptografi Lintas Proyek Terbukti (`scripts/run-o13-crypto-poc.ts` — `PASS_CRYPTO_LAYER_ONLY`):**
   - Tanda tangan asimetris **Ed25519** (`jose`, token `623 byte`, rata-rata verifikasi `0,505 ms`) terbukti dapat mendistribusikan kebijakan lintas proyek Firebase (`activeAdminEmailKey`, `maxAccounts`, `revokedEmailKeys`, `policyVersion` anti-replay, `aud == installationId`) dengan **0 IAM lintas proyek** dan **0 data akademik di pusat**.
   - Namun PoC ini **hanya membuktikan lapisan distribusi kebijakan & verifikasi di server Express**, belum menyelesaikan persistensi Firestore lokal di Starter Tier tanpa billing.

### Kesimpulan Utama (Anti-Overclaim)
> **Tidak ada satu pun alternatif (A, B, maupun C) yang secara bersamaan dapat memenuhi 100% dari 10 persyaratan wajib DAN mempertahankan seluruh keputusan v2.4 (`D-19`, `D-29`, `D-32`) tanpa revisi di Starter Tier tanpa billing.**  
> Pemilik proyek harus memilih secara sadar trade-off antara mempertahankan **D-32 (tanpa billing mutlak)** versus mempertahankan **D-19/D-29 (server-only Firestore) + Req 7 penuh (penolakan instan akun nonaktif di seluruh jalur akses) + transaksi kapasitas atomik di server**.

**Rekomendasi Terbaik:** **Alternatif C — Hybrid Central Registry + Local Enforcement**, dengan jalur target **Sub-varian C2 (Local Scoped Admin SDK)** bila seluruh persyaratan wajib (terutama Req 3, Req 4/D-46, Req 5, Req 7, D-19, D-29) ingin dipenuhi 100% dengan *blast radius* terkecil — disertai revisi terbatas atas D-32 untuk proyek instalasi produksi (bukan selama evaluasi Phase 0). Bila D-32 (tanpa billing mutlak) tidak boleh direvisi sama sekali, maka **Sub-varian C1 (Hybrid + Local Zero-Billing)** lebih unggul dari Alternatif A untuk kontrol lintas proyek, namun memiliki celah terukur pada D-19/D-29, atomisitas counter, dan penolakan akun `GURU` nonaktif pada jalur stateless Express.

---

## 2. Evaluasi Alternatif A — Zero Billing Menggunakan Firestore Security Rules

### 2.1 Diagram Arsitektur (Alternatif A)
```text
                    [SUPER_ADMIN Browser]
                     /                 \
        (Login terpisah              (Login terpisah
         ke Auth Proj A)              ke Auth Proj B)
                   /                     \
                  v                       v
  +-------------------------------+   +-------------------------------+
  | INSTALASI LEMBAGA A (Starter) |   | INSTALASI LEMBAGA B (Starter) |
  | Firebase Project: proj-a      |   | Firebase Project: proj-b      |
  | - Firebase Auth (proj-a)      |   | - Firebase Auth (proj-b)      |
  | - Firestore Enterprise Free   |   | - Firestore Enterprise Free   |
  |   * /governance/config        |   |   * /governance/config        |
  |   * /governance/superAdmins   |   |   * /governance/superAdmins   |
  |   * /accounts/{uid}           |   |   * /accounts/{uid}           |
  |   * /students/* (!superAdmin) |   |   * /students/* (!superAdmin) |
  | - Node.js Express (Stateless) |   | - Node.js Express (Stateless) |
  |   * JWKS verify ONLY (0 IAM)  |   |   * JWKS verify ONLY (0 IAM)  |
  |   * XLSX/DOCX/PDF/Drive Proxy |   |   * XLSX/DOCX/PDF/Drive Proxy |
  |   X NO Firestore access (403) |   |   X NO Firestore access (403) |
  +-------------------------------+   +-------------------------------+
          ^                                     ^
    [User Browser A]                      [User Browser B]
  (Direct Client SDK -> Rules)          (Direct Client SDK -> Rules)
```

### 2.2 Alur Autentikasi dan Otorisasi
1. Pengguna login dengan Google melalui **Firebase Auth lokal** milik proyek instalasi lembaga terkait.
2. Untuk data Firestore: Browser menggunakan **Firebase Client SDK langsung ke Firestore**. Setiap operasi `get`/`list`/`create`/`update`/`delete` dievaluasi oleh **Firestore Security Rules** yang memanggil `get(/databases/$(database)/documents/accounts/$(request.auth.uid))` untuk memeriksa `role` dan `status == 'ACTIVE'`, serta memanggil `exists(/databases/$(database)/documents/governance/superAdmins/$(emailKey))` untuk memblokir `SUPER_ADMIN` dari seluruh koleksi akademik (`D-46`).
3. Untuk endpoint server Node.js (XLSX, DOCX/PDF, Drive proxy): Browser mengirim Firebase ID Token (`Bearer`). Server memverifikasi tanda tangan RS256 menggunakan Google Public JWKS (`jose`, tanpa IAM), tetapi **tidak dapat membaca status `ACTIVE`/`SUSPENDED` dari Firestore** karena Starter Tier memblokir `firebase-admin` (`HTTP 403`).

### 2.3 Mekanisme Registry Lintas Firebase Project
- **Keterbatasan Struktural Utama:** Karena Firestore Security Rules tidak dapat melakukan kueri lintas Firebase Project dan token Auth bersifat *project-scoped*, Alternatif A **tidak dapat memiliki registri pusat otoritatif lintas proyek tanpa layanan backend terotorisasi**.
- Satu-satunya cara zero-billing adalah portal konsol klien murni yang menyimpan daftar konfigurasi web (`apiKey`, `projectId`, `databaseId`) seluruh instalasi dan memaksa `SUPER_ADMIN` melakukan login Google (atau pertukaran sesi Firebase Auth) secara terpisah terhadap masing-masing Firebase Project saat ingin mengubah Administrator atau kuota.
- **Tidak teruji live lintas proyek** dan memiliki friksi operasional tinggi serta risiko ketidaksinkronan (*configuration drift*) antarinstalasi.

### 2.4 Mekanisme Validasi Kapasitas Atomik (Default 100, Dapat Dikonfigurasi)
- **Konfigurasi:** Disimpan di `/governance/config` (`maxAccounts: 100`), hanya dapat diubah oleh `SUPER_ADMIN` lokal via Rules.
- **Validasi Atomik:** Harus menggunakan **Client-Side Firestore `writeBatch` / `runTransaction`** yang secara bersamaan:
  1. Membuat dokumen `/accounts/{newUid}`, DAN
  2. Menaikkan `/governance/counters.activeAccountCount` sebesar `+1`.
- **Rules Check:** Rule pada `/governance/counters` memeriksa `incoming().activeAccountCount == existing().activeAccountCount + 1 && incoming().activeAccountCount <= get(/databases/$(database)/documents/governance/config).data.maxAccounts` dan memverifikasi keberadaan dokumen akun baru via `existsAfter(...)`.
- **Kelemahan:** Membuka izin tulis klien (oleh `ADMINISTRATOR`) pada dokumen counter sensitif; validasi `existsAfter` pada Firestore Rules terbatas jumlah pemanggilannya dan rapuh untuk operasi massal atau sinkronisasi decrement saat akun dinonaktifkan/dihapus.

### 2.5 Mekanisme Handover Administrator
- `SUPER_ADMIN` login ke instalasi sasaran -> menjalankan `writeBatch` klien di Firestore yang mengubah `/accounts/{oldAdminUid}.status = 'SUSPENDED'`, menulis `/accounts/{newAdminUid}` (atau bind email baru) dengan `role = 'ADMINISTRATOR', status = 'ACTIVE'`, memperbarui `/governance/config.currentAdminEmailKey`, dan menambahkan entri immutable ke `/governance/auditLogs`.
- Tidak dapat mengotomatisasi handover terpusat dari satu titik tanpa login ke Firebase Auth proyek sasaran.

### 2.6 Penanganan Token yang Sudah Diterbitkan
- **Jalur Firestore (Client SDK):** **Efektif instan (0 detik).** Begitu `status` diubah menjadi `SUSPENDED`, setiap read/write Firestore berikutnya langsung ditolak `PERMISSION_DENIED` oleh Security Rules meskipun JWT belum kedaluwarsa.
- **Jalur Express Stateless (`/api/xlsx/*`, `/api/documents/*`, `/api/drive/*`):** **CELAH KEAMANAN (GAGAL REQ 7).** Karena server tidak dapat memanggil `verifyIdToken(t, true)` (`HTTP 403`) maupun membaca Firestore (`HTTP 403`), Administrator/Guru yang dinonaktifkan **masih dapat memakai ID token lama pada endpoint Express hingga 60 menit** sampai JWT kedaluwarsa.

### 2.7 Biaya dan Ketergantungan Layanan
- **Biaya:** **$0 / Rp 0** (memenuhi D-32 & Req 10 secara ketat pada Starter Tier).
- **Ketergantungan:** Firebase Auth + Firestore Enterprise Edition Free Tier + Cloud Run Starter Tier per instalasi.
- **Batas Kuota Akun Pemilik:** Cloud Run Starter Tier membatasi **maksimal 2 aplikasi aktif per akun Google pribadi** — untuk >2 lembaga, setiap 2 lembaga wajib memakai akun Google pemilik proyek berbeda.
- **Overhead Kuota Read Rules:** Setiap panggilan `get()` di dalam Firestore Security Rules dihitung sebagai **1 read unit tambahan** pada Enterprise Free Tier (mengurangi margin kuota untuk 100 akun / 50 bersamaan, meski masih dapat dikendalikan bila dioptimalkan).

### 2.8 Risiko Keamanan
1. **Celah 60 menit pada API Express (Req 7):** Akun nonaktif tetap lolos di endpoint server stateless.
2. **Permukaan Serang Client-Side Rules Luas:** Seluruh aturan RBAC, isolasi, counter kapasitas, dan validasi skema harus ditegakkan di file `firestore.rules` yang kompleks dan diakses langsung oleh browser (berlawanan dengan pertahanan berlapis §4.3).
3. **Risiko Project Owner Bypass:** Jika `SUPER_ADMIN` adalah pemilik proyek Firebase di Console, ia secara teknis dapat membuka data akademik lewat Firebase Console (kontrol tata kelola & pemisahan akun pemilik proyek wajib ditegakkan).
4. **Tanpa Audit Pusat Real-Time:** Log audit tersebar di masing-masing proyek sekolah; sulit mendeteksi anomali lintas instalasi.

### 2.9 Kesesuaian dengan Keputusan v2.4
- **D-32 (Zero Billing):** SESUAI.
- **D-19 & D-29 (Server-Only Firestore):** **BERTENTANGAN** (wajib revisi D-19/D-29).
- **D-44–D-47 (`SUPER_ADMIN` & D-46):** PARSIAL (D-46 bisa ditegakkan di Rules, namun pengelolaan lintas instalasi terfragmentasi).
- **D-49 (100 akun, 50 bersamaan):** PARSIAL (counter kapasitas klien rapuh; tambahan `get()` di Rules menambah konsumsi read units).
- **O-13:** **TIDAK MENYELESAIKAN** kebutuhan registri pusat lintas proyek & penolakan penuh di seluruh jalur akses.

---

## 3. Evaluasi Alternatif B — Central Control Plane Menggunakan Firebase Admin SDK dan IAM

### 3.1 Diagram Arsitektur (Alternatif B)
```text
                     [SUPER_ADMIN Browser]
                               |
                               v
            +-------------------------------------+
            |     CENTRAL CONTROL PLANE (GCP)     |
            | Firebase Project: proj-central      |
            | - Central Auth & Platform Registry  |
            | - Platform Audit Logs & Policies    |
            | - Firebase Admin SDK + Cross-IAM    |
            +-------------------------------------+
               | (B1: Scoped S2S API /          | (B2: Cross-Project IAM
               |  OIDC Mutual Auth)             |  -> RISIKO TINGGI D-46
               v                                |  bila roles/datastore.user
  +-------------------------------+             |  diberikan penuh!)
  | INSTALASI LEMBAGA A (Blaze)   |             v
  | Firebase Project: proj-a      |   +-------------------------------+
  | - Firestore Rules: DENY ALL   |   | INSTALASI LEMBAGA B (Blaze)   |
  |   (allow read,write: if false)|   | Firebase Project: proj-b      |
  | - Node.js Backend + Admin SDK |   | - Firestore Rules: DENY ALL   |
  |   (roles/datastore.user +     |   | - Node.js Backend + Admin SDK |
  |    roles/firebaseauth.admin)  |   |   (Scoped hanya ke proj-b)    |
  +-------------------------------+   +-------------------------------+
          ^                                     ^
    [User Browser A]                      [User Browser B]
    (100% via API Server)                 (100% via API Server)
```

### 3.2 Alur Autentikasi dan Otorisasi
1. **Pengguna Lembaga:** Login via Firebase Auth lokal (`proj-a`), mengirim ID Token ke Backend Node.js `proj-a`. Backend menjalankan `admin.auth().verifyIdToken(token, true)` (cek revokasi aktif!) dan memverifikasi record `/accounts/{uid}` di Firestore lewat `firebase-admin`. Browser **diblokir total** dari Firestore (`allow read, write: if false`).
2. **`SUPER_ADMIN`:** Login ke Central Control Plane (`proj-central`). Seluruh aksi pengelolaan instalasi, penetapan/handover Administrator, dan ubah kuota kapasitas divalidasi di server Control Plane dan dicatat di `platformAuditLogs`.

### 3.3 Mekanisme Registry Lintas Firebase Project
- Central Control Plane menyimpan daftar seluruh instalasi (`installationId`, `firebaseProjectId`, `firestoreDatabaseId`, `maxAccounts`, `status`, `currentAdminEmailKey`).
- **Peringatan Kritis D-46 pada Desain IAM Lintas Proyek:**
  - **Pola B-Naif (DILARANG):** Memberikan `roles/datastore.user` pada `proj-a` kepada service account Central Control Plane **melanggar prinsip pertahanan mendalam D-46**, karena Central Control Plane secara teknis dapat membaca koleksi `/students` dan `/reportCards` milik semua sekolah!
  - **Pola B-Aman (B1 — Scoped S2S API / B2 — Database Terpisah):** Central Control Plane hanya berkomunikasi dengan endpoint governance internal pada backend sekolah (via OIDC IAM Cloud Run Invoker, tanpa akses database akademik) ATAU hanya diberi IAM Condition terbatas pada database `(governance)` terpisah di tiap proyek sekolah (bukan database akademik).

### 3.4 Mekanisme Validasi Kapasitas Atomik
- **Sangat Kuat (Gold Standard):** Dijalankan melalui `db.runTransaction()` di backend Node.js `proj-a` menggunakan `firebase-admin`.
- Dalam 1 transaksi ACID: baca `/governance/config.maxAccounts` (default `100`, bisa diubah oleh Control Plane), hitung/baca `activeAccountCount`, tolak jika `>= maxAccounts`, buat dokumen akun baru + naikkan `activeAccountCount` + tulis audit log secara atomik. Klien tidak memiliki jalur tulis langsung ke counter.

### 3.5 Mekanisme Handover Administrator
- `SUPER_ADMIN` memicu handover dari Central Control Plane -> sistem menjalankan transaksi atomik di instalasi sasaran:
  1. Ubah status Administrator lama menjadi `SUSPENDED`.
  2. Panggil `admin.auth().revokeRefreshTokens(oldAdminUid)` + hapus/ubah `customClaims`.
  3. Aktifkan Administrator baru (cek invarian satu peran D-40/D-47 + normalisasi Gmail).
  4. Tulis log audit immutable baik di Central Control Plane maupun di instalasi sasaran.

### 3.6 Penanganan Token yang Sudah Diterbitkan
- **100% Tertutup di Seluruh Jalur (Memenuhi Req 7 Penuh):**
  - Karena `revokeRefreshTokens(uid)` + `verifyIdToken(token, true)` + pengecekan status `ACTIVE` di Firestore dijalankan di server untuk **setiap** endpoint (data akademik, XLSX, DOCX/PDF, Drive proxy), akun yang dinonaktifkan langsung ditolak (`HTTP 401/403`) dalam hitungan detik di seluruh jalur akses.

### 3.7 Biaya dan Ketergantungan Layanan
- **Biaya & Billing:** **MEMERLUKAN CLOUD BILLING (BLAZE PLAN).**
  - Empirically **BLOCKED** pada Google-hosted Starter Tier (terbukti `HTTP 403` pada Firestore & Identity Toolkit Admin API).
  - Memerlukan proyek GCP milik sendiri dengan Cloud Billing tertaut (meskipun dalam kuota gratis bulanan Blaze untuk 1 sekolah kecil biayanya bisa mendekati `$0/bulan`, secara kebijakan akun billing **wajib aktif** — ditambah biaya potensial *multi-database* atau egress/invoker bila skala membesar).
- **Ketergantungan Layanan:** Cloud Billing, GCP IAM lintas proyek, Cloud Run non-Starter Tier, Identity Toolkit Admin API, Secret Manager / Workload Identity.

### 3.8 Risiko Keamanan
1. **High Blast Radius pada Central Control Plane:** Jika Central Control Plane diretas dan memiliki IAM lintas proyek (`firebase-admin` langsung ke banyak sekolah), penyerang memperoleh kendali atas seluruh lembaga sekaligus.
2. **Risiko Salah Konfigurasi IAM Melanggar D-46:** Kesalahan pemberian peran `roles/datastore.user` di tingkat proyek akan membuka akses data siswa ke lapis platform.
3. **Kompleksitas Operasional IAM:** Setiap onboarding sekolah baru membutuhkan provisioning IAM lintas proyek, rotasi/federasi kredensial, dan audit kebijakan GCP.

### 3.9 Kesesuaian dengan Keputusan v2.4
- **D-19 & D-29 (Server-Only Firestore):** SESUAI 100%.
- **D-44–D-49 & O-13:** SESUAI 100% secara arsitektur (asalkan memakai pola B1/B2 agar tidak melanggar D-46).
- **D-32 (Starter Tier Tanpa Billing) & Req 10:** **BERTENTANGAN / BLOCKED** (tidak dapat diuji atau dijalankan tanpa aktivasi billing).

---

## 4. Evaluasi Alternatif C — Hybrid Central Registry + Local Enforcement pada Setiap Instalasi

Alternatif C memisahkan secara tegas **Bidang Kendali Platform (Central Registry)** dari **Bidang Eksekusi & Data Lembaga (Local Enforcement)** tanpa menggunakan IAM lintas proyek, memakai **tanda tangan kriptografi asimetris (`Ed25519`/`RS256`)**.

Karena penegakan lokal sangat bergantung pada keputusan billing proyek instalasi, Alternatif C dievaluasi jujur dalam dua sub-varian:
- **Sub-varian C1:** Hybrid Central Registry + Local Enforcement **Zero-Billing (Starter Tier)**
- **Sub-varian C2:** Hybrid Central Registry + Local Enforcement **Local Scoped Backend (`firebase-admin` lokal saja, tanpa IAM lintas proyek)**

### 4.1 Diagram Arsitektur (Alternatif C)
```text
                       [SUPER_ADMIN Browser]
                                 |
                                 v
          +----------------------------------------------+
          |      CENTRAL REGISTRY (Platform Only)        |
          | Firebase Project: proj-tams-registry         |
          | - ZERO academic/student data (Struktural D46)|
          | - ZERO IAM ke proyek Firebase sekolah mana pun|
          | - Registry instalasi, maxAccounts (def 100), |
          |   activeAdminEmailKey, revokedEmailKeys      |
          | - Kunci Privat Ed25519 -> Sign Governance    |
          |   Policy Bundle (aud=installationId, ver=N)  |
          +----------------------------------------------+
                 | (HTTPS Signed Policy Bundle        |
                 |  Ed25519 JWT — Public Key Pinned)  |
                 v                                    v
  +-------------------------------+    +-------------------------------+
  | INSTALASI LEMBAGA A           |    | INSTALASI LEMBAGA B           |
  | Firebase Project: proj-a      |    | Firebase Project: proj-b      |
  | Config: INSTALLATION_ID=instA |    | Config: INSTALLATION_ID=instB |
  |         REGISTRY_PUBLIC_JWK   |    |         REGISTRY_PUBLIC_JWK   |
  |                               |    |                               |
  | [Local Enforcement Engine]    |    | [Local Enforcement Engine]    |
  | 1. Verify Ed25519 sig + aud   |    | 1. Verify Ed25519 sig + aud   |
  | 2. Anti-replay policyVersion  |    | 2. Anti-replay policyVersion  |
  | 3. Terapkan lokal:            |    | 3. Terapkan lokal:            |
  |    - C2: Local Admin SDK      |    |    - C2: Local Admin SDK      |
  |      (ACID tx + revokeToken + |    |      (ACID tx + revokeToken + |
  |       Rules DENY ALL)         |    |       Rules DENY ALL)         |
  |    - C1 (Starter Tier):       |    |    - C1 (Starter Tier):       |
  |      Express memory enforce + |    |      Express memory enforce + |
  |      Client Firestore Rules*  |    |      Client Firestore Rules*  |
  +-------------------------------+    +-------------------------------+
       (*C1 tetap terbentur blocker IAM lokal untuk tulis Firestore
        dari server & cek status GURU di endpoint Express stateless)
```

### 4.2 Alur Autentikasi dan Otorisasi
1. **`SUPER_ADMIN`** hanya login ke **Central Registry** (`proj-tams-registry`). Tidak ada akun `SUPER_ADMIN` yang memiliki akses ke data akademik instalasi mana pun.
2. **Pengguna Lembaga** (`ADMINISTRATOR`, `KEPALA_SEKOLAH`, `GURU`) login ke **Firebase Auth proyek lokal** masing-masing (`proj-a`).
3. **Verifikasi Kebijakan Platform di Lokal (Terbukti via PoC `scripts/run-o13-crypto-poc.ts`):**
   - Server lokal menarik/menerima *Signed Governance Policy Bundle* (Ed25519 JWT `~623 byte`) dan memverifikasi tanda tangan dengan **Public JWK Central Registry yang disematkan** (`~0,505 ms/verifikasi`), memeriksa `iss`, `aud == INSTALLATION_ID`, `exp`, dan `policyVersion` monotonik.
   - Paket kebijakan untuk `inst_sdn_01` otomatis ditolak pada `inst_smp_02`, dan modifikasi 1 byte saja pada `maxAccounts` atau `activeAdminEmailKey` langsung gagal verifikasi kriptografi.
4. **Penegakan Otorisasi Lokal:**
   - **Pada C2:** Backend lokal memeriksa ID Token (`verifyIdToken(t, true)`), mencocokkan peran/status di Firestore lokal via `firebase-admin` (hanya berizin ke `proj-a`), serta memverifikasi bahwa `activeAdminEmailKey` dan `maxAccounts` sesuai `policyVersion` terbaru dari Central Registry. Browser 100% diblokir dari Firestore (`D-19/D-29`).
   - **Pada C1 (Starter Tier):** Express lokal memverifikasi JWT (`jose`) + menerapkan daftar `activeAdminEmailKey` & `revokedEmailKeys` dari kebijakan bertanda tangan di memori server (langsung memblokir Administrator lama pada seluruh jalur Express!). Namun untuk data Firestore & status akun `GURU`/`KEPALA_SEKOLAH`, C1 masih bergantung pada Client Firestore Rules (karena server Starter Tier ditolak `HTTP 403` oleh Firestore lokal).

### 4.3 Mekanisme Registry Lintas Firebase Project
- **Desain Paling Bersih untuk Lintas Proyek:**
  - Setiap instalasi memiliki `installationId` unik dan menyimpan **hanya Public Key (JWKS/JWK)** milik Central Registry — **nol IAM lintas proyek, nol service account key sekolah di pusat, nol ketergantungan proyek Google Cloud yang sama**.
  - Sekolah A bisa berada di proyek Firebase milik Sekolah A (`proj-a`), Sekolah B di proyek Firebase milik Sekolah B (`proj-b`), dan Central Registry di proyek terpisah (`proj-registry`) — ketiganya tetap terkelola dari 1 konsol `SUPER_ADMIN` tanpa berbagi akses database!
  - Central Registry bertindak murni sebagai **Control Plane Metadata & Policy Signer** (pengganti permanen `ADMIN_EMAILS` statis).

### 4.4 Mekanisme Validasi Kapasitas Atomik (Default 100, Dapat Dikonfigurasi)
- Central Registry menyimpan & menandatangani nilai `maxAccounts` per instalasi (default `100`, mis. diubah ke `125` pada PoC `v2Token` dan langsung diverifikasi lokal).
- **Penegakan atomik di instalasi lokal:**
  - **Pada C2:** Backend lokal menyimpan `maxAccounts` terverifikasi ke `/governance/config` dan menegakkan penambahan akun dalam `db.runTransaction()` ACID di server (100% atomik & anti-race condition).
  - **Pada C1 (Starter Tier):** Server lokal belum dapat menulis `maxAccounts` ke Firestore lokal (`HTTP 403`), sehingga sinkronisasi `maxAccounts` ke Firestore Rules lokal tetap memerlukan tindakan terautentikasi klien (keterbatasan nyata C1).

### 4.5 Mekanisme Handover Administrator
1. `SUPER_ADMIN` memilih instalasi sasaran di Central Registry, memasukkan `newAdminEmail` + alasan resmi serah-terima.
2. Central Registry memverifikasi tidak ada konflik peran platform, menaikkan `policyVersion` (`N -> N+1`), memasukkan `oldAdminEmailKey` ke `revokedEmailKeys`, menetapkan `activeAdminEmailKey = newAdminEmailKey`, menulis `platformAuditLogs`, dan menerbitkan *Signed Governance Policy* baru.
3. Instalasi lokal menerima push webhook HTTPS (atau pull sinkronisasi berkala ≤30 detik) dan memverifikasi tanda tangan Ed25519 + `policyVersion > localVersion`:
   - **Pada C2:** Backend lokal langsung menonaktifkan akun Admin lama di Firestore lokal dalam transaksi atomik, memanggil `admin.auth().revokeRefreshTokens(oldAdminUid)`, dan mengaktifkan Admin baru.
   - **Pada C1:** Backend Express lokal langsung menolak token Admin lama di seluruh endpoint Express; namun perubahan status dokumen Firestore lokal masih harus disinkronkan lewat sesi klien/Rules.

### 4.6 Penanganan Token yang Sudah Diterbitkan
- **Pada C2:** **Penolakan instan di 100% jalur akses** — baik Administrator (via `revokedEmailKeys` bertanda tangan + `revokeRefreshTokens` + DB status) maupun Guru/Kepala Sekolah (via `revokeRefreshTokens` + `verifyIdToken(t, true)` + DB status `ACTIVE`).
- **Pada C1 (Starter Tier):**
  - **Administrator yang di-handover/dinonaktifkan:** Ditolak pada jalur Express dalam ≤30 detik (saat policy sync) tanpa butuh `firebase-admin` — **lebih baik daripada Alternatif A** — tetapi pada jalur Firestore tetap memerlukan update dokumen `/accounts/{oldUid}.status = 'SUSPENDED'`.
  - **Guru/Kepala Sekolah yang dinonaktifkan oleh Administrator lokal:** Ditolak instan (0 detik) di Firestore Rules, tetapi **masih memiliki celah hingga 60 menit pada endpoint Express stateless** karena server Starter Tier tidak bisa membaca Firestore lokal (`HTTP 403`).

### 4.7 Biaya dan Ketergantungan Layanan
- **Central Registry:** Beban sangat ringan (hanya metadata instalasi + penandatanganan JWT Ed25519 saat ada perubahan governance) — dapat berjalan pada kuota gratis tanpa AI API.
- **Instalasi Lokal:**
  - **Sub-varian C1:** `$0` (Starter Tier tanpa billing), tetapi meninggalkan celah pada Req 5 (atomisitas), Req 7 (Guru di Express), dan D-19/D-29.
  - **Sub-varian C2:** Memerlukan proyek Firebase/GCP ber-billing (**Blaze**) di instalasi lokal agar `firebase-admin` memiliki IAM lokal (`roles/datastore.user` + `roles/firebaseauth.admin`), **namun tidak membutuhkan IAM lintas proyek**. Dengan profil beban 1 sekolah (10–100 akun, ≤28,59% kuota harian Enterprise Free Tier / dalam batas gratis bulanan Cloud Run & Firestore), biaya riil berpotensi sangat rendah/mendekati `$0` dengan *budget alert*, tetapi akun billing harus tertaut (bertentangan dengan D-32 literal bila D-32 tidak direvisi).

### 4.8 Risiko Keamanan
1. **Kompromi Kunci Privat Penandatangan Central Registry:** Jika kunci privat Ed25519 bocor, penyerang dapat menerbitkan kebijakan palsu untuk mengambil alih peran `ADMINISTRATOR` (bukan langsung membaca data akademik, tetapi dapat menunjuk Admin jahat). **Mitigasi wajib:** Simpan kunci privat di KMS/Secret Manager dengan rotasi berkala (`kid`), wajibkan 2SV/hardware key pada `SUPER_ADMIN`, terapkan batas TTL pendek + `policyVersion` monotonik + notifikasi email/audit ke Kepala Sekolah setiap kali `activeAdminEmailKey` berubah!
2. **Isolasi Blast Radius Jauh Lebih Baik dari B:** Kompromi database Central Registry **tidak membocorkan satu byte pun data siswa atau nilai**, dan tidak memberikan kredensial IAM ke proyek sekolah mana pun.
3. **Ketersediaan Central Registry (Resiliensi):** Instalasi sekolah tetap beroperasi normal 100% walaupun Central Registry sedang *offline*, karena kebijakan bertanda tangan terakhir dicache secara lokal (*graceful degradation*).
4. **Celah Khusus C1 (jika tanpa billing):** Tetap memiliki celah penolakan akun Guru nonaktif pada endpoint Express stateless dan ketidakmampuan server menulis hasil verifikasi policy ke Firestore lokal.

### 4.9 Kesesuaian dengan Keputusan v2.4
- **Sub-varian C2:** Sesuai 100% dengan **D-19, D-29, D-38, D-40, D-44–D-49, O-13**, dan **Req 1–9**; hanya membutuhkan revisi terkendali atas **D-32** (membolehkan proyek Blaze lokal dengan kontrol biaya/budget alert saat masuk fase implementasi/produksi, sambil tetap 0 billing selama Phase 0).
- **Sub-varian C1:** Sesuai dengan **D-32** (zero billing), namun **bertentangan dengan D-19 & D-29** dan hanya **parsial** pada Req 5 & Req 7.

---

## 5. Matriks Perbandingan Langsung Terhadap 10 Persyaratan Wajib & v2.4

| No | Persyaratan Wajib / Keputusan v2.4 | Alternatif A (Zero Billing Rules) | Alternatif B (Central Admin SDK + IAM) | Alternatif C1 (Hybrid + Local Starter Tier) | Alternatif C2 (Hybrid + Local Scoped Admin SDK) |
|---|---|---|---|---|---|
| 1 | Satu instalasi = satu lembaga | **TERPENUHI** *(terbukti di desain)* | **TERPENUHI** *(teoretis)* | **TERPENUHI** *(terbukti di desain)* | **TERPENUHI** *(teoretis)* |
| 2 | Tiap instalasi bisa beda Firebase Project/DB | **PARSIAL** *(terpisah, tapi tak terkelola terpusat)* | **TERPENUHI** *(teoretis, perlu IAM lintas proyek)* | **TERPENUHI** *(lapisan policy terbukti via PoC Ed25519)* | **TERPENUHI** *(lapisan policy terbukti via PoC Ed25519; lokal belum diuji live)* |
| 3 | `SUPER_ADMIN` kelola seluruh instalasi | **TIDAK TERPENUHI** *(harus login terpisah per proyek)* | **TERPENUHI** *(teoretis)* | **PARSIAL** *(policy pusat terbukti; apply ke Firestore lokal BLOCKED)* | **TERPENUHI** *(teoretis end-to-end; lapisan crypto PASS)* |
| 4 | `SUPER_ADMIN` dilarang akses data akademik (`D-46`) | **TERPENUHI (Rules)** *(perlu kontrol owner Console)* | **BERISIKO TINGGI** jika B-naif; **TERPENUHI** hanya pada pola B1/B2 | **TERPENUHI KUAT** *(0 data akademik & 0 IAM di pusat)* | **TERPENUHI PALING KUAT** *(0 data akademik & 0 IAM lintas proyek di pusat)* |
| 5 | Kapasitas akun terkonfigurasi, default 100 (`D-49`) | **PARSIAL** *(counter batch klien rapuh)* | **TERPENUHI** *(transaksi ACID server — BLOCKED di Starter Tier)* | **PARSIAL** *(policy `maxAccounts` terbukti; counter lokal masih klien)* | **TERPENUHI** *(policy pusat + transaksi ACID lokal — belum diuji live)* |
| 6 | Administrator dapat diganti / dinonaktifkan | **PARSIAL** *(manual per instalasi)* | **TERPENUHI** *(BLOCKED di Starter Tier)* | **PARSIAL** *(Express langsung; Firestore perlu sinkronisasi klien)* | **TERPENUHI** *(otomatis + audit pusat & lokal — belum diuji live)* |
| 7 | Akun nonaktif ditolak di **seluruh jalur akses** | **GAGAL** *(celah 60 mnt di Express stateless)* | **TERPENUHI** *(BLOCKED di Starter Tier)* | **PARSIAL / GAGAL UNTUK GURU** *(Admin di Express tertolak; Guru di Express masih celah 60 mnt)* | **TERPENUHI 100%** *(Firestore + Express + revokasi token — belum diuji live)* |
| 8 | Isolasi data antarlembaga tidak dikompromikan | **TERPENUHI** *(proyek terpisah)* | **TERGANTUNG IAM** *(blast radius lintas proyek jika pusat diretas)* | **TERPENUHI KUAT** *(proyek terpisah + 0 IAM lintas proyek)* | **TERPENUHI PALING KUAT** *(proyek terpisah + 0 IAM lintas proyek + Rules deny-all)* |
| 9 | Tanpa AI API berbayar (`A-30`) | **TERPENUHI (TERBUKTI)** | **TERPENUHI (TERBUKTI)** | **TERPENUHI (TERBUKTI)** | **TERPENUHI (TERBUKTI)** |
| 10 | Billing tetap tidak aktif selama evaluasi (`D-32`) | **TERPENUHI (TERBUKTI)** | **BLOCKED** *(butuh billing untuk uji live IAM)* | **TERPENUHI (TERBUKTI)** | **BLOCKED UNTUK UJI LIVE LOKAL** *(crypto layer PASS tanpa billing; Admin SDK lokal butuh billing)* |
| — | Kesesuaian `D-19` & `D-29` (Server-Only Firestore) | **TIDAK SESUAI** | **SESUAI** | **TIDAK SESUAI** | **SESUAI** |
| — | Kesesuaian `D-32` (Zero Billing Produksi) | **SESUAI** | **TIDAK SESUAI** | **SESUAI** | **BUTUH REVISI TERKENDALI D-32** |

---

## 6. Bukti Aktual yang Mendukung Analisis Ini

1. **Investigasi IAM & Revokasi Starter Tier (`scripts/run-phase0-v24-probes.ts`):**
   - `metadataReachable = true`, `metadataServiceAccountPresent = true` (proyek host `912520415470`).
   - Probe Firestore REST dengan token container -> **`HTTP 403 PERMISSION_DENIED`**.
   - Probe Identity Toolkit Admin API (`accounts:lookup`) -> **`HTTP 403`** (`Identity Toolkit API has not been used in project 912520415470 before or it is disabled`).
2. **PoC Kriptografi Lintas Proyek Alternatif C (`scripts/run-o13-crypto-poc.ts` — Exit `0`, `PASS_CRYPTO_LAYER_ONLY`):**
   - `initialPolicyVerifiedAndApplied = true` (`maxAccounts: 100`, `policyVersion: 1`)
   - `crossProjectAudienceRejected = true` (kebijakan `inst_sdn_01` ditolak pada `inst_smp_02`)
   - `tamperedPayloadSignatureRejected = true` (modifikasi `maxAccounts: 9999` ditolak)
   - `handoverAndConfigurableCapacityApplied = true` (`maxAccounts: 125`, `admin.lama` masuk `revokedEmailKeys`, `admin.baru` aktif)
   - `stalePolicyVersionReplayRejected = true` (replay `v1` setelah `v2` ditolak)
   - Performa: `verify100SignaturesMs = 50,53 ms` (`0,505 ms/verifikasi`), ukuran token `623 byte`, `0` IAM lintas proyek.
3. **Suite Logika O-13 & Kapasitas 100 Akun (`scripts/run-phase0-checks.ts`):**
   - Pengisian 2 tenant × 100 akun (200 akun total) = `1,15 ms`; penolakan akun ke-101 (`INSTITUTION_ACCOUNT_LIMIT_REACHED`); penolakan D-46 pada `VIEW/SEARCH/EXPORT/MUTATE`; 1.000 lookup = `1,60 ms`.
4. **Probe Jaringan Nyata 50 Koneksi Cold HTTPS ke Firestore (`scripts/run-phase0-v24-probes.ts`):**
   - `43/50 HTTP 403`, `0` error 5xx, `7` connect timeout (`p95 10,4 dtk`) — membuktikan risiko bila 50 klien ditumpuk sebagai cold REST ke 1 container tunggal tanpa HTTP/2 pooling/SDK per klien.

---

## 7. Rekomendasi Alternatif Terbaik, Keterbatasan & Keputusan Pemilik Proyek

### Rekomendasi Arsitektur Terbaik: **Alternatif C (Hybrid Central Registry + Local Enforcement)**
- **Mengapa Alternatif C paling tepat secara keamanan & tata kelola:**
  1. **Satu-satunya alternatif yang secara struktural menjamin D-46 dan Req 8 pada skala multi-proyek:** Central Registry tidak menyimpan data akademik dan **tidak memegang kredensial IAM apa pun** ke proyek Firebase sekolah mana pun.
  2. **Memenuhi Req 1, 2, 3 secara alami:** Setiap sekolah bebas memakai Firebase Project/database terpisah (bahkan dimiliki oleh akun institusi masing-masing, mengatasi batas 2 aplikasi/akun pada Starter Tier), sambil tetap dikelola dari satu Central Registry melalui paket kebijakan bertanda tangan **Ed25519**.
  3. **Resilien:** Instalasi sekolah tetap berjalan meskipun Central Registry mengalami gangguan sementara.

### Keterbatasan Jujur yang Wajib Diakui (Belum Layak Dinyatakan PASS Penuh)
1. **Alternatif C2 belum teruji live terhadap Firestore & Identity Toolkit Admin SDK nyata**, karena selama evaluasi Phase 0 ini Cloud Billing sengaja tetap nonaktif (Req 10). Oleh karena itu, **C2 TIDAK boleh dinyatakan layak penuh hanya dari simulasi/PoC kriptografi** — C2 masih berstatus **`REKOMENDASI ARSITEKTUR (BELUM TERUJI LIVE PADA LAPIS ADMIN SDK)`**.
2. **Alternatif C1 (Zero Billing) terbukti memiliki keterbatasan struktural** pada Starter Tier: tidak dapat memenuhi `D-19/D-29`, tidak dapat menerapkan policy ke Firestore lokal dari server, dan menyisakan celah 60 menit bagi akun `GURU` nonaktif di endpoint Express stateless.

### Keputusan yang Memerlukan Persetujuan Eksplisit Pemilik Proyek (Decision Gate O-13)
Sebelum governance v2.4 diperbarui atau Phase 0 dapat dinyatakan lulus, pemilik proyek perlu menyetujui secara resmi **salah satu** jalur berikut dalam Decision Log:

1. **Keputusan 1 — Pemilihan Jalur Eksekusi Lokal Alternatif C:**
   - **Jalur C2 (Direkomendasikan untuk Kepatuhan Penuh Keamanan & v2.4):** Mengadopsi **Alternatif C (Hybrid Central Registry + Local Enforcement)** dengan backend lokal memakai `firebase-admin` scoped hanya ke proyek sekolah masing-masing. Konsekuensi governance: **revisi terkendali atas D-32** (membolehkan proyek GCP/Firebase Blaze pada instalasi lokal dengan batas *budget alert* ketat dan pemanfaatan kuota gratis bulanan), sambil **mempertahankan 100% D-19, D-29, D-40, D-44–D-49, dan seluruh Req 1–9**. Wajib diikuti **Phase 0B (Live Admin SDK & Revocation Verification)** pada 1 proyek uji sebelum Phase 1 dimulai.
   - **Jalur C1 (Hanya Jika D-32 "Zero Billing Mutlak" Tidak Dapat Dinegosiasikan):** Mengadopsi **Alternatif C1** (Central Registry bertanda tangan + Client Firestore Rules lokal tanpa billing). Konsekuensi governance: **wajib merevisi secara eksplisit D-19 & D-29** (mengizinkan akses Firestore langsung dari browser lewat hardened Rules), **menerima pengecualian terdokumentasi atas Req 7** (jendela maksimal 60 menit pada endpoint Express stateless untuk akun Guru nonaktif), dan **menerima mekanisme sinkronisasi counter/policy berbasis klien** dengan risiko operasional lebih tinggi.
2. **Keputusan 2 — Kebijakan Manajemen Kunci Central Registry:** Menetapkan tempat penyimpanan kunci privat penandatangan `Ed25519` (KMS/Secret Manager), prosedur rotasi `kid`, kewajiban 2SV bagi `SUPER_ADMIN`, serta notifikasi wajib ke Kepala Sekolah setiap kali terjadi handover `ADMINISTRATOR`.
3. **Keputusan 3 — Sinkronisasi Dokumen Governance v2.4:** Mengunggah/menyinkronkan berkas resmi `TAMS_MASTER_FRAMEWORK_v2.4.md`, `TAMS_DECISION_LOG_v2.4.md`, dan `TAMS_CHANGELOG_v2.4.md` dari GitHub kanonis sebelum penguncian keputusan O-13.

---

**STATUS GERBANG PHASE 0: `HOLD` — TIDAK BOLEH MEMULAI PHASE 1.**
