# TAMS --- Master Framework & System Architecture

**Versi:** 2.4\
**Tanggal:** 17 Desember 2026\
**Status:** Baseline keputusan disetujui; kelayakan teknis tetap menunggu Phase 0\
**Menggantikan:** TAMS Master Framework v1.0\
**Nama sistem:** Teacher Administration Management System (TAMS)\
**Target awal:** 1 lembaga, hingga 100 akun terdaftar; uji beban hingga 50 pengguna bersamaan\
**Lingkungan pengembangan:** Google AI Studio Build + Google Antigravity + GitHub\
**Runtime/deployment:** React + Node.js pada Cloud Run Starter Tier; tanpa Google Apps Script\
**Prinsip biaya:** Tidak berbayar dan tanpa token AI saat operasional.

------------------------------------------------------------------------

## 0. Catatan Versi dan Perubahan dari v1.0

| Area | v1.0 | v2.4 |
|---|---|---|
| Platform backend | Google Apps Script | Server Node.js yang dibangun dan dipublikasikan dari Google AI Studio (Cloud Run) |
| Database utama | Google Sheets | Cloud Firestore |
| Autentikasi | Belum diputuskan (Firebase atau Apps Script) | Masuk dengan Google (Firebase Authentication) + akun terdaftar yang diaktifkan Administrator |
| Pengelolaan peran | Belum didefinisikan | Administrator mengaktifkan akun dan memilih peran Guru atau Kepala Sekolah |
| Penyimpanan dokumen | Google Drive pusat milik pemilik skrip | Google Drive pribadi pengguna (scope `drive.file`); tanpa otomasi penyalinan ke arsip sekolah |
| Pengaturan akun | Tidak ada | Menu Pengaturan pada akun Guru dan Kepala Sekolah |
| Biaya | Kuota gratis Apps Script/Firebase | Starter Tier tanpa billing, tanpa AI saat operasional, desain hemat kuota |
| Wali kelas | Tidak ada di matriks akses | Penugasan WALI dengan hak baca lintas mapel pada kelasnya |
| Template impor | Kolom `kelas_awal` dan `status_siswa` bebas | Kelas ditentukan pilihan guru; status impor hanya AKTIF |
| Modul kelulusan | Penyusunan dokumen ijazah | Rekap, validasi, checklist, persetujuan, snapshot dan metadata; tanpa arsip Drive sekolah otomatis |
| Urutan fase | Backup di fase terakhir; Jurnal, Dashboard, Arsip tanpa fase | Backup dan uji pemulihan sebelum data nyata; semua modul punya fase |
| Istilah "versi" | Satu kata untuk empat hal | `rev`, `doc_version`, `curriculum_version`, `template_version`; versi regulasi/kurikulum dan snapshot hasil belajar ditelusuri terpisah |

Keputusan A-17 sampai A-56 serta D-44 sampai D-49 yang telah disetujui menjadi ketentuan framework. Hal yang harus dibuktikan di Phase 0 tetap ditandai *(uji Phase 0)*.

------------------------------------------------------------------------

## 1. Ringkasan Eksekutif

TAMS adalah aplikasi web administrasi guru dan pengelolaan pembelajaran. Sistem mengintegrasikan data sekolah, peserta didik, kurikulum, perencanaan pembelajaran, asesmen, raport, administrasi kelulusan, dan arsip dokumen.

Pendekatan: **AI Studio + Antigravity + GitHub untuk development; zero-billing target dan rule-based tanpa AI runtime**.

-   Google AI Studio Build digunakan untuk initial build, scaffold, prototyping, preview, serta workflow sinkronisasi proyek.
-   Google Antigravity digunakan sebagai lingkungan development lokal berbantuan agent untuk implementasi lanjutan, refactoring, debugging, dan pengujian.
-   GitHub menjadi repositori sumber kode kanonis dan pusat sinkronisasi antarlingkungan.
-   Deployment tetap mengikuti jalur yang disetujui: Google AI Studio/Cloud Run; Antigravity bukan runtime TAMS.
-   Cloud Firestore menjadi database utama; Firebase Authentication menyediakan Masuk dengan Google.
-   Seluruh akses data melalui API server; aturan Firestore menolak akses langsung dari browser.
-   Akun lembaga dikelola Administrator; Super Admin mengelola registri lembaga, batas akun, dan penetapan akun Administrator pada tingkat platform. Administrator mengaktifkan akun Guru dan Kepala Sekolah sesuai kapasitas lembaga.
-   Dokumen disimpan di Google Drive pribadi pengguna dengan scope sempit `drive.file`; pengguna dapat mengatur lokasi simpan di menu Pengaturan. TAMS tidak menyalin dokumen secara otomatis ke arsip sekolah.
-   Generate CP--TP--ATP--RPM, pengolahan nilai, dan dokumen memakai aturan, formula, dan template. Tidak ada pemanggilan model AI saat operasional.

**Penting:** "Tanpa biaya" berarti tetap dalam kuota gratis Starter Tier dan tidak pernah menautkan billing. Ini bukan jaminan layanan tanpa batas: kuota dan kebijakan Google dapat berubah, dan layanan berhenti sementara jika kuota harian habis. Lihat bagian 3.1, 16, dan 17.

------------------------------------------------------------------------

## 2. Tujuan dan Batasan

### 2.1 Tujuan

1.  Satu aplikasi terintegrasi untuk administrasi guru.
2.  Mengurangi penginputan data berulang.
3.  Menghubungkan CP, TP, ATP, materi, asesmen, dan RPM.
4.  Memudahkan guru mengelola data siswa pada kelasnya.
5.  Mengotomatisasi pengolahan nilai dan raport dengan aturan yang dapat diaudit.
6.  Mendukung administrasi kelulusan (rekap, validasi, checklist, persetujuan, dan snapshot/metadata historis) sesuai ketentuan resmi.
7.  Menyediakan monitoring bagi Kepala Sekolah.
8.  Menjaga operasi Firestore dalam kuota gratis.
9.  Tidak memakai token AI.
10. Memberi pengguna kendali atas lokasi penyimpanan dokumennya di Google Drive pribadi.

### 2.2 Batasan tahap awal

-   Satu sekolah; 5--10 pengguna.
-   Empat peran dalam dua lingkup: Super Admin pada tingkat platform; Administrator, Kepala Sekolah, dan Guru pada tingkat lembaga.
-   Satu instalasi operasional untuk satu lembaga dan satu jenjang pendidikan. Super Admin mengelola registri dan batas akun lintas instalasi melalui control plane platform yang terpisah; detail teknis dan isolasi tenant tetap harus dibuktikan pada Phase 0 (O-13).
-   Batas awal maksimal 100 akun terdaftar per lembaga; nilai batas dapat diubah oleh Super Admin melalui pengaturan platform. Kapasitas akun bukan jaminan jumlah pengguna bersamaan; target uji beban awal hingga 50 pengguna bersamaan.
-   Satu instalasi TAMS hanya mendukung satu jenjang pendidikan (PAUD, SD, SMP, atau SMA), ditetapkan saat instalasi dan tidak diubah sebagai preferensi pengguna.
-   Tanpa AI generatif sebagai komponen runtime.
-   Dokumen hasil generate bukan dokumen resmi sebelum diperiksa dan disahkan pihak berwenang.
-   TAMS tidak menggantikan sistem resmi pemerintah (mis. Dapodik, e-Rapor); lihat bagian 10.11.

------------------------------------------------------------------------

## 3. Prinsip Arsitektur

| Prinsip | Ketentuan |
|---|---|
| Single source of truth | Setiap jenis data punya satu penyimpanan utama |
| Multi-environment development | AI Studio untuk initial build/preview; Antigravity untuk local engineering; GitHub sebagai source of truth |
| Zero cost | Hanya layanan Starter Tier; tanpa billing |
| No AI runtime | Tidak memanggil layanan/model AI apa pun saat operasional |
| Server-side authorization | Semua otorisasi di server; klien tidak mengakses Firestore langsung |
| Least privilege | Akses sesuai peran dan penugasan; scope Drive minimum |
| Data minimization | Hanya data siswa yang diperlukan |
| Auditability | Perubahan penting tercatat |
| Import validation | Impor melalui validasi, pratinjau, dan konfirmasi |
| Human approval | Guru dan Kepala Sekolah menentukan keputusan akademik |
| Quota-aware | Desain menghemat baca/tulis Firestore |
| Recoverability | Cadangan manual berkala dan uji pemulihan |

### 3.1 Prinsip Biaya Nol dan Tanpa AI saat Operasional

Ketentuan ini berlaku untuk **aplikasi TAMS yang sudah dipublikasikan dan digunakan Guru, Kepala Sekolah, serta Administrator**.

-   TAMS tidak memanggil layanan inferensi/model AI apa pun saat aplikasi digunakan.
-   Kode aplikasi tidak boleh mengintegrasikan SDK/paket AI untuk inferensi, endpoint model, secret/API key AI, atau paket inferensi model AI.
-   Pembuatan TP, narasi raport, pengolahan nilai, dan dokumen dilakukan dengan aturan, formula, template, dan pustaka aplikasi biasa; bukan dengan model AI.
-   Komponen operasional yang diizinkan pada baseline ini adalah Cloud Run, Cloud Firestore, Firebase Authentication, dan Google Drive API dengan batas akses yang ditetapkan dalam framework.
-   Proyek tidak menautkan akun Cloud Billing dan tidak menggunakan tombol "Set up billing"/"Upgrade". Konsekuensi kuota Starter Tier dijelaskan pada bagian 4.2 dan 16.
-   Sebelum publikasi, audit kode harus memastikan tidak ada dependensi, secret, konfigurasi, atau jalur eksekusi yang memanggil layanan inferensi AI. Pemeriksaan tidak cukup hanya mencari kata `gemini` atau `AI`, karena kata tersebut dapat muncul pada dokumentasi atau komentar tanpa ada pemanggilan model.
-   Jika kuota layanan operasional habis, penanganannya mengikuti bagian 16.4. Kuota yang dimaksud di bagian tersebut adalah kuota layanan infrastruktur/data, bukan kuota token AI.

### 3.2 Pemisahan Penggunaan AI saat Pembangunan dan Operasional

Penggunaan AI pada **tahap pembangunan** harus dibedakan dari penggunaan AI oleh **aplikasi saat runtime**.

1. **Tahap pembangunan (development/build):** Google AI Studio Build dan Google Antigravity dapat menggunakan agen/model AI untuk membaca instruksi, menghasilkan kode, dan membantu revisi aplikasi. Aktivitas ini dapat dibatasi oleh kuota atau kebijakan penggunaan masing-masing layanan. Penggunaan tersebut terjadi ketika pemilik/pengembang meminta agent mengerjakan perubahan; bukan ketika pengguna TAMS mengisi data, membuat TP, memproses nilai, atau mencetak raport.
2. **Tahap operasional (runtime):** Setelah dipublikasikan, TAMS berjalan sebagai aplikasi React dan server Node.js di Cloud Run. Selama kode runtime tidak memanggil layanan model AI, aktivitas pengguna TAMS **tidak menggunakan kuota token/API model AI**.
3. **Kuota runtime yang tetap berlaku:** Aplikasi tetap menggunakan kuota/limit layanan infrastrukturnya, terutama Cloud Run (komputasi/permintaan), Firestore (baca, tulis, penyimpanan, dan egress), Firebase Authentication, serta Google Drive API. Ini bukan kuota token AI. Batas dan kelayakannya harus diverifikasi pada Phase 0 dan sebelum deployment.
4. **Pengecualian yang dilarang:** Jika pada masa depan ditambahkan fitur yang memanggil layanan model AI, kuota/pembatasan atau biaya layanan model dapat berlaku pada runtime. Perubahan seperti itu bertentangan dengan keputusan tanpa AI runtime dan memerlukan persetujuan perubahan framework terlebih dahulu.
5. **Efisiensi saat membangun:** Untuk mengurangi penggunaan kuota/kredit AI pada AI Studio maupun Antigravity, pecah pekerjaan menjadi tugas kecil, berikan spesifikasi dan kriteria penerimaan yang jelas, serta hindari meminta agen menulis ulang file yang tidak berubah. Ketentuan ini hanya mengatur proses development, bukan batas pemakaian aplikasi oleh pengguna.

------------------------------------------------------------------------

## 4. Arsitektur Teknologi

### 4.1 Komponen

| Lapisan | Teknologi | Tanggung jawab |
|---|---|---|
| Initial build dan preview | Google AI Studio (Build mode) | Scaffold, prototyping, preview, dan sinkronisasi proyek |
| Local engineering | Google Antigravity | Implementasi lanjutan, refactoring, debugging, dan pengujian lokal |
| Source code management | GitHub | Repositori kanonis, version control, dan sinkronisasi antarlingkungan |
| Deployment | Google AI Studio / Cloud Run | Publikasi aplikasi sesuai batas Starter Tier dan hasil Phase 0 |
| Frontend | React | Antarmuka pengguna |
| Backend | Server Node.js (runtime server AI Studio) | Validasi, otorisasi, operasi data, pembuatan dokumen |
| Database | Cloud Firestore | Data akademik, akun, pengaturan, indeks dokumen, audit |
| Identitas | Firebase Authentication (Masuk dengan Google) | Login pengguna |
| Penyimpanan dokumen | Google Drive pengguna (scope `drive.file`) | Dokumen kerja dan final milik pengguna |
| Generate dokumen | Pustaka npm di server (DOCX/PDF, di memori) | Membuat dokumen dari template dan data |
| Backup | Ekspor manual Administrator ke Drive | Salinan data di luar Firestore |

### 4.1.1 Batas Teknologi yang Digunakan

Komponen implementasi dan lingkungan kerja TAMS dibatasi pada stack runtime serta toolchain development yang tercantum di tabel 4.1 dan layanan pendukung yang secara eksplisit dinyatakan dalam framework. Tidak ada pilihan stack runtime alternatif dalam ruang lingkup build saat ini.

- **Initial build dan preview:** Google AI Studio Build Mode.
- **Local development:** Google Antigravity.
- **Source code management:** GitHub sebagai repositori kanonis.
- **Deployment:** Google AI Studio / Cloud Run sesuai hasil verifikasi Phase 0.
- **Frontend:** React.
- **Backend/runtime:** Node.js pada Cloud Run Starter Tier, dengan kelayakan dibuktikan pada Phase 0.
- **Database operasional tunggal:** Cloud Firestore.
- **Autentikasi:** Firebase Authentication.
- **Penyimpanan dokumen:** Google Drive API dengan scope `drive.file`.
- **Dokumen dan spreadsheet:** pustaka npm yang berjalan di server untuk DOCX/PDF; XLSX untuk impor/ekspor. Spreadsheet bukan database operasional.
- **AI development:** agen AI pada Google AI Studio dan Antigravity dapat digunakan selama development/build. Tidak ada model AI atau API AI dalam runtime TAMS.

Google Apps Script tidak digunakan. Produk, framework, database, platform hosting, layanan AI, dan layanan penyimpanan alternatif di luar daftar di atas tidak menjadi opsi implementasi dalam baseline ini. Penyebutan teknologi lama hanya dipertahankan bila diperlukan untuk menjelaskan riwayat keputusan atau larangan migrasi; bukan sebagai rekomendasi atau opsi build.

### 4.2 Syarat kelayakan dan batas Starter Tier (diperiksa 17 Desember 2026; dapat berubah)

**Syarat:**

-   Akun pemilik proyek AI Studio adalah akun Google pribadi. Akun Google Workspace, termasuk Workspace for Education, tidak memenuhi syarat Starter Tier.
-   Akun tidak memiliki riwayat Cloud Billing berbayar (aktif maupun lama). Jika ada, publikasi Cloud Run akan meminta billing.
-   Starter Tier tunduk pada Ketentuan Tambahan Starter Tier, bukan Ketentuan Google Cloud standar.

**Batas:**

| Batas | Nilai |
|---|---|
| Aplikasi aktif | 2 per akun Google (dibagi dengan proyek AI Studio lain di akun yang sama) |
| Instance Cloud Run | 1 (skala ke nol saat idle) |
| Region | Satu, terkunci sejak provisioning pertama |
| API Google Cloud lain | Tidak dapat diaktifkan (mis. Cloud Functions, Pub/Sub) |
| Sistem file | Sementara; hilang saat container berhenti atau di-deploy ulang |
| Firestore: data tersimpan | 1 GiB |
| Firestore: tulis | 40.000 per hari |
| Firestore: baca | 50.000 per hari |
| Firestore: pembaruan real-time | 50.000 per hari |
| Firestore: egress | 10 GiB per bulan |
| Kuota habis | Database berhenti hingga sekitar tengah malam waktu Pasifik (sekitar pukul 14.00--15.00 WIB) |
| Firebase Authentication | Dihitung terpisah dari kuota database |

Semua database Firestore buatan agen AI Studio berbagi satu kuota. Tidak ada pekerjaan terjadwal (tanpa Cloud Functions/Scheduler).

### 4.3 Akses data hanya melalui server

-   Aturan keamanan Firestore menolak seluruh baca/tulis dari klien.
-   Browser hanya memanggil API server dengan ID token Firebase pada setiap permintaan.
-   Agen AI Studio cenderung membuat kode Firestore sisi klien; kode itu harus diganti dengan pemanggilan API server.
-   Aturan keamanan buatan AI wajib ditinjau manual.
-   Tidak ada pembacaan Firestore sebelum token terverifikasi.

### 4.4 Konsekuensi sistem file sementara

-   File impor, dokumen, dan PDF dibuat dan diproses di memori; tidak disimpan permanen di server.
-   Setiap iterasi prompt men-deploy ulang container; jangan menyimpan status penting di memori server.

------------------------------------------------------------------------

## 5. Autentikasi dan Manajemen Akun

### 5.1 Prinsip

Hanya email terdaftar berstatus ACTIVE yang dapat memakai TAMS. Login memakai Masuk dengan Google; TAMS tidak menyimpan kata sandi. Terdapat pemisahan identitas dan kewenangan antara Super Admin tingkat platform dan tiga peran operasional lembaga.

### 5.2 Sumber identitas dan peran

| Peran | Lingkup | Penetapan |
|---|---|---|
| `SUPER_ADMIN` | Platform/pengembang, di luar lembaga | Identitas platform yang ditetapkan pengelola aplikasi melalui konfigurasi server yang terlindungi |
| `ADMINISTRATOR` | Satu lembaga/instalasi | Ditetapkan Super Admin melalui proses penetapan/promosi akun yang terverifikasi dan diaudit |
| `KEPALA_SEKOLAH`, `GURU` | Satu lembaga/instalasi | Dikelola Administrator lembaga sesuai penugasan |

Super Admin bukan akun lembaga dan tidak boleh digabungkan dengan peran Administrator, Kepala Sekolah, atau Guru. Setiap akun hanya memiliki satu peran. Akun Administrator institusional tetap menjadi identitas resmi lembaga; pergantian personel dilakukan melalui prosedur serah-terima dan penetapan pengganti, bukan dengan menjadikan satu akun memiliki beberapa peran.

Super Admin hanya memiliki kewenangan pengelolaan platform dan akun. Hak tersebut tidak memberikan akses terhadap data siswa, data akademik, nilai, raport, maupun dokumen akademik lembaga. Pembatasan berlaku pada UI, API server, query data, ekspor, dan jalur administratif lainnya; bukan sekadar menyembunyikan menu.

### 5.2.1 Penetapan Administrator oleh Super Admin

1. Super Admin memilih instalasi/lembaga sasaran dan akun yang telah diverifikasi identitas serta emailnya.
2. Super Admin menetapkan atau mempromosikan akun tersebut menjadi `ADMINISTRATOR` untuk satu lembaga yang dituju.
3. Server memvalidasi kewenangan Super Admin, status instalasi, email terverifikasi, dan keunikan Administrator aktif sesuai kebijakan instalasi.
4. Sistem mencatat aktor, akun sasaran, lembaga, peran sebelum/sesudah, waktu, alasan, dan hasil operasi pada audit log platform.
5. Setelah penetapan, Administrator mengelola akun Guru dan Kepala Sekolah dalam lembaganya.
6. Pergantian Administrator harus melalui serah-terima; Super Admin dapat menetapkan pengganti atau memulihkan akses sesuai prosedur dan alasan yang tercatat.

Mekanisme teknis registri platform, penautan Super Admin ke instalasi yang terpisah, dan pengganti dinamis untuk secret `ADMIN_EMAILS` belum diputuskan; lihat O-13. `ADMIN_EMAILS` tidak boleh tetap menjadi satu-satunya sumber otoritatif apabila akun Administrator ditetapkan secara dinamis oleh Super Admin.

### 5.3 Status akun

`PENDING` → `ACTIVE` → `SUSPENDED` | `REJECTED`

### 5.4 Alur

1. Super Admin menetapkan akun Administrator lembaga. Untuk Guru dan Kepala Sekolah, Administrator menambahkan email dan memilih peran atau pengguna masuk dengan Google dan mengajukan akses sehingga terbentuk akun `PENDING`.
2.  Akun `PENDING` tidak mendapat akses data apa pun.
3. Administrator membuka Manajemen Akun, memeriksa permintaan, menetapkan tepat satu peran (`GURU` atau `KEPALA_SEKOLAH`), menghubungkan akun Guru dengan satu record `teachers` melalui relasi akun-guru yang dikelola sistem, lalu mengaktifkan akun. Administrator tidak ditautkan sebagai Guru.
4.  Pengguna `ACTIVE` masuk dengan Google dan mendapat akses sesuai peran.
5.  Administrator dapat menangguhkan (`SUSPENDED`), menolak (`REJECTED`), atau mengganti peran.

### 5.5 Aturan

-   Satu email = satu akun = satu peran. Kunci email (`email_key`): huruf kecil; untuk gmail.com/googlemail.com abaikan titik pada bagian lokal dan bagian setelah `+`. Wajib `email_verified = true`.
- Setiap akun aktif hanya memiliki satu peran. Satu orang tidak menggunakan satu akun untuk menjalankan dua peran sekaligus.
- Menu permohonan akses lembaga hanya menawarkan peran Guru dan Kepala Sekolah; Administrator ditetapkan oleh Super Admin melalui mekanisme platform yang aman (detail teknis O-13).
- Kepala Sekolah `ACTIVE` maksimal satu pada satu waktu.
- Administrator tidak dapat mengubah peran atau status akun Administrator institusionalnya sendiri melalui aplikasi.
- Super Admin tidak dapat melakukan operasi akademik atau membaca/mengunduh data akademik lembaga; endpoint harus menolak akses tersebut di server.
- Akun Guru wajib memiliki relasi ke tepat satu record `teachers`; relasi ini bukan mekanisme untuk memberikan peran Guru kepada Administrator atau Kepala Sekolah.
-   Pesan gagal masuk seragam; tidak membocorkan apakah suatu email terdaftar.
-   Batas penyalahgunaan: maksimal 50 akun `PENDING` sekaligus; satu email satu permintaan; permintaan `PENDING` kedaluwarsa 30 hari (dievaluasi saat dibaca, tanpa pekerjaan terjadwal).
-   Server menyimpan hasil negatif (email tak terdaftar) di cache memori 5 menit agar akun asing tidak menghabiskan kuota baca.
-   Setiap perubahan status dan peran dicatat di `auditLog`.

### 5.6 Sesi dan verifikasi token

-   Klien mengirim ID token Firebase pada setiap permintaan; server memverifikasinya *(uji Phase 0: Firebase Admin atau verifikasi JWT dengan kunci publik Google)*.
-   Server membaca status dan peran dari sumber otoritatif akun pada setiap permintaan, dengan cache memori maksimal 60 detik dan invalidasi eksplisit saat Administrator mengubah akun Guru/Kepala Sekolah atau Super Admin mengubah penetapan Administrator, sehingga perubahan peran/status berlaku seketika.
-   Penangguhan atau "Keluar dari semua perangkat" memakai `sessions_valid_after`: token yang diterbitkan sebelum waktu itu ditolak.

### 5.7 Struktur `accounts`

| Field | Keterangan |
|---|---|
| `account_id` | ID acak dari server |
| `email`, `email_key` | Email asli dan kunci normalisasi |
| `uid` | UID Firebase, diisi saat login pertama |
| `display_name` | Nama tampilan |
| `role` | `SUPER_ADMIN`, `ADMINISTRATOR`, `GURU`, atau `KEPALA_SEKOLAH`; akun hanya boleh memiliki satu nilai. Identitas Super Admin dipisahkan dari akun lembaga |
| `status` | `PENDING`, `ACTIVE`, `SUSPENDED`, `REJECTED` |
| `teacher_id` | Relasi ke satu record `teachers`, wajib hanya jika `role = GURU`; kosong untuk Administrator dan Kepala Sekolah |
| `requested_at`, `activated_at`, `activated_by` | Jejak pengaktifan |
| `sessions_valid_after` | Batas penerbitan token yang masih sah |
| `last_login_date` | Diperbarui maksimal sekali per hari (hemat tulis) |
| `rev` | Nomor revisi record |

------------------------------------------------------------------------

## 6. Role-Based Access Control (RBAC)

Terdapat empat peran dalam dua lingkup: satu peran platform (`SUPER_ADMIN`) dan tiga peran operasional lembaga (`ADMINISTRATOR`, `KEPALA_SEKOLAH`, `GURU`). Otorisasi diperiksa di server pada setiap operasi; menyembunyikan menu bukan mekanisme keamanan.

### 6.0 Super Admin (tingkat platform)

#### Pengaturan kapasitas akun lembaga (D-49)
- Super Admin memiliki menu **Manajemen Kapasitas Lembaga** untuk melihat dan mengubah batas akun setiap instalasi/lembaga.
- Batas awal (`max_users`) ditetapkan **100 akun terdaftar per lembaga**. Nilai 100 adalah konfigurasi awal, bukan konstanta permanen dalam kode; Super Admin dapat menaikkan atau menurunkannya.
- Administrator hanya dapat mengaktifkan/menambahkan akun Guru dan Kepala Sekolah jika kapasitas masih tersedia. Validasi kapasitas wajib dilakukan di server secara atomik/transaksional agar pendaftaran bersamaan tidak melampaui batas.
- Jika kapasitas penuh, aktivasi/pendaftaran akun baru ditolak dengan pesan yang jelas.
- Penurunan batas tidak menghapus atau menonaktifkan akun yang sudah ada secara otomatis. Jika jumlah akun yang sudah terdaftar melebihi batas baru, sistem menolak penambahan/aktivasi akun baru sampai jumlahnya kembali di bawah batas atau Super Admin menaikkan batas.
- Perubahan batas harus mencatat nilai sebelum/sesudah, identitas Super Admin, waktu, lembaga sasaran, dan alasan pada audit log platform.
- Super Admin hanya mengelola konfigurasi kapasitas dan metadata akun; larangan akses terhadap data akademik, nilai, raport, dan dokumen siswa tetap mutlak.
- **Batas akun terdaftar berbeda dari kapasitas pengguna bersamaan.** Target awal adalah 100 akun per lembaga dan pengujian beban hingga 50 pengguna bersamaan. Kelulusan uji beban tidak boleh diasumsikan dari jumlah akun.


- Mendaftarkan/mengelola registrasi instalasi lembaga dan mengaktifkan instalasi.
- Menetapkan konfigurasi awal lembaga dan jenjang instalasi sesuai ruang lingkup yang telah ditetapkan.
- Membuat atau mengelola akun platform dan menetapkan/mempromosikan akun menjadi Administrator untuk lembaga tertentu.
- Memproses pergantian Administrator, pemulihan akses, dan penonaktifan akun sesuai prosedur serta audit.
- Memantau kesehatan teknis instalasi dan mengelola pembaruan aplikasi.
- Tidak memiliki akses baca, unduh, ekspor, pencarian, atau perubahan terhadap data siswa, data akademik, nilai, raport, maupun dokumen akademik lembaga.
- Tidak boleh menggunakan jalur dukungan/maintenance untuk melewati pembatasan akses data tersebut.

### 6.1 Administrator

- Mengelola akun Guru dan Kepala Sekolah (aktivasi, penetapan satu peran, penangguhan) serta relasi akun Guru dengan record `teachers`. Akun Administrator institusional ditetapkan oleh Super Admin melalui mekanisme platform yang aman; detail provisioning dan sumber otoritatif peran masih menunggu O-13.
-   Mengelola identitas sekolah, tahun ajaran, semester, guru, kelas, mapel, penugasan, master kurikulum, dan template.
-   Melihat dan memperbaiki data akademik sesuai prosedur; setiap perubahan tercatat.
-   Menjalankan ekspor cadangan dan pemulihan.
-   Melihat audit log seluruh sistem.

### 6.2 Kepala Sekolah

-   Dashboard dan laporan seluruh sekolah.
-   Memantau data guru dan siswa; meninjau CP, TP, ATP, RPM, jurnal, dan asesmen.
- Memberi persetujuan pada keputusan akademik yang ditetapkan, termasuk perubahan status siswa (promosi/perpindahan kelas, lulus, pindah keluar) dan kelulusan. Kepala Sekolah memantau raport; penyusunan, validasi, dan finalisasi raport dilakukan oleh Guru Kelas/Wali Kelas sesuai alur raport.
-   Dapat meminta revisi terhadap TP/ATP sesuai kebijakan sekolah; persetujuan Kepala Sekolah tidak diwajibkan untuk setiap TP secara individual.
-   Tidak mengelola akun, konfigurasi teknis, cadangan, atau operasi administratif sistem.

### 6.3 Guru dan Jenis Penugasan Berdasarkan Jenjang

Jenis penugasan pada `teacherAssignments` **ditentukan oleh jenjang institusi yang dikunci Administrator saat instalasi**. Administrator tidak memilih jenis penugasan secara bebas; sistem membatasi pilihan berdasarkan konfigurasi jenjang.

| Jenjang institusi | Jenis penugasan yang diizinkan | Ketentuan |
|---|---|---|
| PAUD | `KELAS` saja | Setiap guru ditugaskan sebagai Guru Kelas pada satu rombongan belajar/kelas. Pilihan `MAPEL` dan `WALI` tidak tersedia. |
| SD | Mengikuti kebutuhan penugasan sekolah dengan jenis yang tersedia pada baseline: `KELAS`, `MAPEL`, `WALI` | Rincian pembatasan per jenjang selain PAUD belum ditetapkan dalam keputusan ini. |
| SMP | Mengikuti kebutuhan penugasan sekolah dengan jenis yang tersedia pada baseline: `KELAS`, `MAPEL`, `WALI` | Rincian pembatasan per jenjang selain PAUD belum ditetapkan dalam keputusan ini. |
| SMA | Mengikuti kebutuhan penugasan sekolah dengan jenis yang tersedia pada baseline: `KELAS`, `MAPEL`, `WALI` | Rincian pembatasan per jenjang selain PAUD belum ditetapkan dalam keputusan ini. |

**Aturan khusus PAUD:**
1. Jika Administrator menetapkan jenjang institusi sebagai **PAUD**, formulir dan API `teacherAssignments` hanya menerima jenis `KELAS`.
2. Guru PAUD ditugaskan pada kelas/rombongan belajar; penugasan tersebut menjadi dasar akses guru terhadap siswa, kegiatan pembelajaran, RPM, jurnal, asesmen, dan data perkembangan pada kelasnya.
3. Sistem tidak menampilkan, tidak menerima, dan menolak melalui validasi server nilai jenis `MAPEL` maupun `WALI` untuk instalasi PAUD.
4. Fungsi pendampingan/wali kelompok pada PAUD tidak dibuat sebagai jenis penugasan terpisah `WALI`; cakupan tanggung jawab kelas berada pada penugasan `KELAS`.

**Aturan umum:**
- Jenjang institusi disimpan sebagai konfigurasi instalasi yang bersifat tetap setelah provisioning; perubahan jenjang memerlukan prosedur migrasi/instalasi terpisah, bukan pengaturan rutin.
- Validasi jenis penugasan wajib dilakukan di server, bukan hanya dengan menyembunyikan opsi pada frontend.
- Guru mengelola data siswa, RPM, jurnal, asesmen, dan nilai hanya dalam cakupan penugasan yang sah untuk jenjang instalasi.

### 6.4 Struktur kelas, rombongan belajar, dan kelompok belajar

TAMS menggunakan satu model data kelompok akademik yang konsisten, tetapi label dan tingkatannya mengikuti jenjang institusi. Entitas konseptual utama:

- `academicGroups`: unit kelompok belajar/rombongan belajar yang menjadi konteks kegiatan akademik.
- `academicGroupMembers`: relasi siswa dengan kelompok belajar untuk periode/tahun ajaran tertentu.
- `teacherAssignments`: relasi guru dengan kelompok belajar dan, bila relevan, mata pelajaran.
- `studentClassHistory`: riwayat penempatan siswa pada kelompok belajar; perpindahan membuat catatan baru dan tidak mengganti `student_id`.

Label tampilan mengikuti jenjang, misalnya Kelompok A/B pada PAUD, Kelas 1–6 pada SD, Kelas 7–9 pada SMP, dan Kelas 10–12 pada SMA. Nama label bukan nilai enum yang dikunci; Administrator mengelola kelompok belajar sesuai konfigurasi jenjang. Istilah `classes` pada koleksi lama harus dipetakan secara konsisten ke model `academicGroups` pada desain skema sebelum coding agar tidak ada dua sumber data yang sama.

### 6.5 Matriks akses

| Modul | Administrator | Kepala Sekolah | Guru |
|---|---|---|---|
| Dashboard | Seluruh | Seluruh sekolah | Data penugasan |
| Manajemen akun | Kelola | Tidak | Tidak |
| Data guru | Kelola | Lihat | Profil sendiri |
| Data siswa | Seluruh | Lihat | Kelas penugasan |
| Data kelas | Kelola | Lihat | Kelas penugasan |
| CP/TP/ATP | Kelola master | Review | Buat/kelola sesuai kebijakan |
| RPM | Seluruh | Review | Milik/penugasan |
| Jurnal | Seluruh | Monitoring | Milik sendiri |
| Asesmen/nilai | Koreksi terkontrol | Monitoring | Kelas/mapel penugasan; wali kelas membaca seluruh mapel kelasnya |
| Raport | Administrasi teknis/akses | Monitoring | Guru mata pelajaran mengirimkan data asesmen; Guru Kelas/Wali Kelas mengompilasi, memvalidasi, dan memfinalisasi |
| Kelulusan | Administrasi | Persetujuan | Tidak |
| Template | Kelola | Review | Gunakan |
| Drive pribadi dan Pengaturan akun | Pengaturan sendiri | Pengaturan sendiri | Pengaturan sendiri |
| Ekspor cadangan | Kelola | Tidak | Tidak |
| Audit log | Seluruh | Terbatas | Riwayat sendiri |

------------------------------------------------------------------------

## 7. Pengaturan Akun

Menu **Pengaturan** tersedia pada akun Guru, Kepala Sekolah, dan Administrator. Pengguna hanya mengubah pengaturan akunnya sendiri.

### 7.1 Pengaturan Guru

1.  **Profil:** nama tampilan. Email, peran, dan status hanya terbaca; hanya Administrator yang dapat mengubahnya.
2.  **Penyimpanan Dokumen (Google Drive pribadi):** hubungkan, lokasi simpan, subfolder otomatis, format keluaran, pola nama file, mode simpan, putuskan sambungan (bagian 9).
3.  **Preferensi:** tahun ajaran/semester default; kelas dan mapel default; format dokumen default.
4.  **Notifikasi dalam aplikasi:** status review dan persetujuan dokumen.
5.  **Keamanan:** riwayat aktivitas sendiri; "Keluar dari semua perangkat".

### 7.2 Pengaturan Kepala Sekolah

1.  **Profil**, **Penyimpanan Dokumen**, dan **Keamanan** seperti Guru.
2.  **Preferensi dashboard:** tahun ajaran/semester default, tampilan ringkasan default.
3.  **Notifikasi:** dokumen menunggu persetujuan.

### 7.3 Aturan

-   Disimpan di `userSettings/{account_id}`; hanya server yang menulis atas permintaan pemiliknya.
-   Tidak memuat peran, status, token, atau data siswa.
-   Pengaturan tidak boleh memperluas hak akses.

------------------------------------------------------------------------

## 8. Penyimpanan Data dan Sumber Kebenaran

| Jenis data | Sumber utama |
|---|---|
| Identitas dan login | Firebase Authentication |
| Identitas dan peran platform/lembaga | Firebase Authentication untuk identitas; Firestore/registri platform yang aman untuk pemetaan peran (rancangan final O-13) |
| Peran Guru/Kepala Sekolah dan status akun | Firestore `accounts` |
| Data akademik, penugasan, kurikulum, nilai | Firestore |
| Pengaturan pengguna | Firestore `userSettings` |
| File dokumen kerja dan final | Google Drive pengguna |
| Indeks dan status dokumen | Firestore `documentIndex` |
| Snapshot versi final (untuk membuat ulang file) | Firestore (versi dokumen) |
| Riwayat perubahan | Firestore `auditLog` |
| Cadangan | File ekspor di Drive Administrator |
| Template | Kode/konfigurasi aplikasi + `templateRegistry` |

Tidak boleh ada dua tempat yang sama-sama menjadi sumber utama untuk data yang sama. Google Sheets/XLSX hanya format impor dan ekspor.

------------------------------------------------------------------------

## 9. Penyimpanan Dokumen di Google Drive Pribadi

### 9.1 Prinsip

-   Dokumen yang dibuat TAMS disimpan di Google Drive milik pengguna yang membuatnya.
-   Scope OAuth hanya `drive.file` (akses per file/folder yang dibuat atau dipilih lewat aplikasi). Dilarang meminta scope Drive penuh atau read-only penuh.
-   Server tidak menyimpan file permanen; Firestore hanya menyimpan metadata.
-   Token akses Drive hanya hidup di memori sesi selama dipakai, tidak disimpan di Firestore dan tidak masuk log. Jika kedaluwarsa, pengguna diminta menyetujui ulang *(uji Phase 0: cara token diperbarui pada integrasi AI Studio)*.
-   Layar persetujuan Google harus diperiksa pada Phase 0 untuk memastikan hanya `drive.file` yang diminta.

### 9.2 Alur menghubungkan Drive

1.  Pengaturan > Penyimpanan Dokumen > **Hubungkan Google Drive**.
2.  Pengguna menyetujui akses `drive.file`.
3.  Pilih lokasi simpan:
    -   **Folder TAMS otomatis** (selalu didukung `drive.file`): aplikasi membuat folder `TAMS` di Drive pengguna.
    -   **Pilih folder lain** lewat Google Picker --- didukung bila Phase 0 membuktikan Picker dapat dipakai di Starter Tier *(uji Phase 0)*. Folder yang bukan dibuat atau dipilih lewat aplikasi tidak dapat diakses dengan `drive.file`; menempelkan ID folder tidak cukup.
4.  Uji tulis (membuat dan menghapus berkas uji).
5.  Status berubah menjadi **Terhubung**.

### 9.3 Opsi pengaturan

| Opsi | Pilihan |
|---|---|
| Lokasi simpan | Folder TAMS otomatis / folder pilihan |
| Subfolder otomatis | Aktif/nonaktif: tahun ajaran, kelas, jenis dokumen |
| Format keluaran | DOCX (dapat diedit), PDF (final), Google Docs (konversi, bila didukung) |
| Pola nama file | Mis. `{jenis}_{kelas}_{tahun_ajaran}_{semester}` |
| Mode simpan | Otomatis setiap dokumen dibuat / tanya setiap kali |
| Putuskan sambungan | Mencabut hubungan dan menghapus pengaturan lokasi |

Jika Drive belum terhubung, dokumen diunduh langsung ke perangkat; server tidak menyimpan salinan.

### 9.4 Metadata di Firestore (`documentIndex`)

`document_id`, `owner_account_id`, `jenis`, `kelas_id`, `tahun_ajaran_id`, `semester_id`, `status`, `doc_version`, `drive_file_id`, `drive_owner_email_key`, `created_at`, `storage_state` (`TERSIMPAN`, `DIUNDUH_LOKAL`, `FILE_TIDAK_DITEMUKAN`).

Jika pengguna menghapus atau memindahkan file di Drive, status menjadi `FILE_TIDAK_DITEMUKAN`; dokumen dapat dibuat ulang dari snapshot final yang masih tersedia dan sesuai hak akses.

### 9.5 Batasan arsip sekolah

-   TAMS **tidak** menyalin, memindahkan, atau mengarsipkan dokumen secara otomatis ke Google Drive sekolah, Drive Kepala Sekolah, atau Drive Administrator.
-   Dokumen yang dibuat TAMS disimpan pada Drive pribadi pengguna pembuat dokumen atau diunduh secara lokal.
-   Pengarsipan ke repositori sekolah, bila diwajibkan kebijakan sekolah, dilakukan manual oleh guru di luar TAMS. TAMS tidak memantau keberhasilan atau kelengkapan proses manual tersebut.
-   Snapshot versi final dan metadata yang diperlukan untuk audit tetap disimpan di Firestore sesuai kebijakan retensi; snapshot tidak berarti TAMS membuat salinan file pada Drive sekolah.

### 9.6 Tanggung jawab pengguna dan privasi

-   Dokumen berisi data siswa yang tersimpan di Drive pribadi menjadi tanggung jawab pemiliknya; tampilkan pengingat saat menghubungkan Drive.
-   Jika Drive penuh atau akses dicabut, penyimpanan gagal dengan pesan jelas dan opsi unduh lokal.

------------------------------------------------------------------------

## 10. Modul Fungsional TAMS

### 10.1 Dashboard

Ringkasan jumlah guru dan siswa; tahun ajaran dan semester aktif; status RPM; status input nilai dan raport; notifikasi; tampilan berbeda per peran. Data dihitung dari dokumen agregat dan cache server, bukan dengan membaca seluruh koleksi.

### 10.2 Master Data Sekolah

Identitas sekolah; tahun ajaran; semester; guru; kelompok/rombongan belajar (`academicGroups`); anggota kelompok (`academicGroupMembers`); mapel bila berlaku pada jenjang; fase dan jenjang; serta penugasan guru (`teacherAssignments`) yang divalidasi sesuai matriks jenjang. Antarmuka menggunakan label PAUD/kelas/rombongan belajar yang sesuai, tetapi tetap memakai model relasi kelompok belajar yang konsisten.

### 10.3 Student Management

Guru adalah pelaksana utama input dan pembaruan data siswa kelasnya.

Fitur: input manual; impor massal XLSX; unduh template; pratinjau; validasi struktur dan isi; deteksi duplikasi NISN dan kemungkinan duplikasi saat NISN kosong; laporan baris berhasil/gagal; edit sesuai kewenangan; riwayat penempatan kelas; ekspor sesuai hak akses; riwayat impor dan audit.

Aturan:

-   Setiap siswa memiliki `student_id` permanen; perpindahan kelas tidak membuat ID baru.
-   Tidak ada penghapusan fisik rutin. Status siklus siswa yang digunakan: `AKTIF`, `PINDAH MASUK`, `PINDAH KELUAR`, `LULUS`, `TIDAK AKTIF`; setiap perubahan status dan riwayat penempatan kelas dicatat.
-   NISN disimpan sebagai teks; NISN kosong tidak otomatis duplikat.
-   Data sensitif yang tidak diperlukan tidak dikumpulkan.
-   Guru hanya dapat menambah siswa ke kelas penugasannya.
-   Promosi, tinggal kelas, mutasi, kelulusan, dan perubahan status dilakukan melalui alur tahun ajaran/status khusus yang dikendalikan Administrator, bukan lewat impor siswa biasa.

### 10.4 Curriculum Management

Pengelolaan regulasi dan versi kurikulum; master CP per kurikulum, fase, mapel, dan elemen; input CP manual atau impor XLSX; analisis CP; perumusan TP secara manual, rule/template, atau kombinasi; pemetaan CP--TP; penyusunan dan pengurutan ATP; pemetaan TP--materi dan TP--asesmen; status draf/disetujui; riwayat revisi dan analisis dampak perubahan CP. Perubahan kurikulum tidak menimpa TP, ATP, RPM, atau hasil belajar historis. Hasil rule-based adalah rekomendasi awal yang wajib ditinjau guru.

### 10.5 RPM Generator

Pilih kelas, mapel, semester, alokasi waktu; pilih TP yang telah disetujui; materi, aktivitas, pendekatan, asesmen, rubrik; isi komponen berdasarkan template; simpan draf; review dan finalisasi; buat dokumen; simpan ke Drive pengguna (bagian 9).

### 10.6 Learning Journal

Tanggal dan jam; kelas dan mapel; TP yang diajarkan; ringkasan aktivitas; refleksi; tindak lanjut; status pelaksanaan.

### 10.7 Assessment Management

Kategori asesmen diagnostik, formatif, dan sumatif; instrumen dan rubrik; relasi satu asesmen dengan satu atau lebih TP; bukti belajar; input nilai manual dan impor template; validasi rentang; riwayat perubahan; rekap per siswa dan per TP; remedial/pengayaan atau tindak lanjut. Ketercapaian TP ditentukan dengan kombinasi skor, rubrik, dan bukti belajar sesuai aturan yang ditetapkan sekolah. Perhitungan memakai formula yang dapat ditelusuri dan dikonfigurasi sesuai kebijakan sekolah.

### 10.8 Report Card Generator

Alur raport ditetapkan sebagai berikut:

1. Guru mata pelajaran (pada jenjang yang memiliki penugasan `MAPEL`) menginput dan memvalidasi asesmen, nilai, rubrik, dan bukti belajar pada lingkup penugasannya.
2. Guru Kelas/Wali Kelas menjadi penanggung jawab penyusunan raport setiap siswa di kelompok/kelas yang ditugaskan.
3. Guru Kelas/Wali Kelas mengompilasi data dari beberapa guru dengan memasukkan atau menarik data asesmen yang telah disimpan oleh guru terkait. Data sumber tidak boleh ditimpa atau diubah tanpa jejak; koreksi dilakukan oleh guru pemilik data atau melalui prosedur koreksi berwenang.
4. Guru Kelas/Wali Kelas menyusun narasi individual berdasarkan TP, asesmen, rubrik, bukti belajar, dan catatan perkembangan yang tersedia.
5. Guru Kelas/Wali Kelas melakukan validasi akhir, memastikan kelengkapan, dan memfinalisasi raport.
6. Kepala Sekolah memiliki akses monitoring raport, bukan langkah persetujuan wajib sebelum finalisasi pada alur standar ini.

Untuk PAUD, Guru Kelas menyusun, memvalidasi, dan memfinalisasi laporan perkembangan berdasarkan bukti pembelajaran/perkembangan pada kelompoknya; tidak menggunakan alur agregasi nilai mata pelajaran. Untuk SD, SMP, dan SMA, agregasi mengikuti penugasan dan struktur kurikulum jenjang. Sistem menyimpan snapshot final dan versi dokumen. Narasi tidak boleh menyatakan capaian yang tidak didukung bukti yang memadai.

### 10.9 Kelulusan

-   Rekap data peserta didik tingkat akhir dan hasil belajar.
-   Validasi data identitas dan checklist kelengkapan.
-   Status kelulusan dan persetujuan Kepala Sekolah.
-   Snapshot rekap dan metadata disimpan di Firestore; tidak ada penyalinan otomatis ke arsip Drive sekolah.
-   TAMS **tidak** membuat nomor ijazah, tanda tangan, atau dokumen ijazah resmi. Penerbitan mengikuti ketentuan dan sistem resmi yang berlaku pada tahun penerbitan.

### 10.10 Document Management

Template repository; dokumen per siswa/guru/kelas/tahun ajaran; metadata; status draft/review/final; versi dokumen; hak unduh; penyimpanan pada Drive pribadi pembuat atau unduhan lokal. Tidak ada otomasi arsip sekolah.

### 10.11 Hubungan dengan sistem resmi

TAMS bukan pengganti Dapodik atau e-Rapor. Data siswa di TAMS adalah salinan kerja guru. Cara menjaga keselarasan (mis. impor dari ekspor sistem resmi) diputuskan di O-06.

------------------------------------------------------------------------

## 11. Student Import Framework

### 11.1 Alur

1.  Guru membuka Manajemen Peserta Didik dan memilih kelas penugasannya.
2.  Server membuat dan mengirim template XLSX (dibuat dinamis di memori; tidak bergantung pada Drive).
3.  Guru mengisi satu baris per siswa dan mengunggah file.
4.  Server memeriksa ekstensi, ukuran, versi template, dan header.
5.  Server membaca file di memori dan memvalidasi setiap baris.
6.  Server memeriksa duplikasi.
7.  Pratinjau dan ringkasan kesalahan ditampilkan.
8.  Guru memperbaiki file atau melanjutkan baris valid.
9.  Guru mengonfirmasi impor.
10. Server menulis data dalam batch ke Firestore.
11. Hasil dan audit ringkasan dicatat; file tidak disimpan di server.

Parsing XLSX memakai pustaka npm di server atau di browser; hasil akhir selalu divalidasi ulang di server *(uji Phase 0)*.

### 11.2 Template `TAMS_STUDENT_IMPORT_V1`

| Kolom | Wajib | Catatan |
|---|---|---|
| nisn | Jika tersedia | Teks |
| nis | Tidak | Nomor induk sekolah |
| nama_lengkap | Ya | Sesuai dokumen |
| jenis_kelamin | Ya | L/P |
| tempat_lahir | Tidak | Teks |
| tanggal_lahir | Sesuai kebijakan | YYYY-MM-DD |
| agama | Sesuai kebijakan | Pilihan terkontrol |
| alamat | Sesuai kebutuhan | Hindari data berlebihan |
| rt, rw, desa_kelurahan, kecamatan, kabupaten_kota, provinsi, kode_pos | Tidak | Teks |
| nama_ayah, nama_ibu, nama_wali | Tidak | Sesuai kebutuhan |
| nomor_hp_orang_tua | Tidak | Teks |
| email_orang_tua | Tidak | Validasi format |
| tahun_masuk | Ya | Empat digit |
| catatan | Tidak | Hindari informasi sensitif |

Perubahan dari v1.0:

-   Kolom `kelas_awal` dihapus: kelas tujuan ditentukan pilihan guru pada langkah 1.
-   Kolom `status_siswa` dihapus: seluruh baris impor berstatus `AKTIF`.
-   Kolom `kebutuhan_khusus` ditunda dari MVP karena tergolong data sensitif anak; diputuskan di O-10.

### 11.3 Duplikasi dan hak akses

-   Deteksi duplikasi dilakukan di seluruh sekolah, tetapi hasil untuk guru hanya "sudah terdaftar" tanpa menampilkan kelas atau data siswa di luar penugasannya. Penanganan lanjut (mis. pindah kelas) diarahkan ke Administrator.
-   Duplikasi tanpa NISN memakai kombinasi nama, tanggal lahir, dan nama ibu; hasilnya `NEEDS_REVIEW`, bukan otomatis ditolak.

### 11.4 Status baris dan ringkasan

Status baris: `VALID`, `DUPLICATE`, `INVALID`, `NEEDS_REVIEW`, `IMPORTED`. Ringkasan: total baris, valid, duplikat, gagal, tersimpan, waktu, pengunggah, kelas tujuan, versi template.

### 11.5 Pencegahan impor ganda

Setiap batch memiliki `import_id`; setiap baris memiliki kunci idempotensi dari `import_id` dan identitas siswa. Server memeriksa batch/baris yang sudah diproses sebelum menulis. Penulisan memakai transaksi/batch Firestore (batas operasi per batch dihormati).

------------------------------------------------------------------------

## 12. Curriculum Mapping Engine

### 12.1 Alur

`CP → Analisis CP → TP → ATP → Materi → Asesmen → RPM → Hasil Belajar`

### 12.2 Mekanisme tanpa token AI

Template rumusan TP; bank kata kerja operasional; pemetaan kompetensi dan konten; aturan keterukuran tujuan; aturan prasyarat dan urutan; matriks TP--materi dan TP--asesmen; validasi kelengkapan. Mesin ini tidak memahami konteks seperti model bahasa, sehingga hasilnya ditandai draf sampai ditinjau guru.

### 12.3 Pemeriksaan kualitas

Setiap TP terkait CP; TP memuat kompetensi teramati; konten jelas; ATP berurutan beralasan; materi terhubung TP; asesmen mengukur TP; perubahan CP/TP memiliki riwayat versi kurikulum.

### 12.4 Pengisian master CP

Pengisian master CP semua mapel dan fase adalah pekerjaan besar. Mulai dari pilot 1--2 mapel pada satu fase sebelum memperluas.

------------------------------------------------------------------------

## 13. Model Data Firestore

### 13.1 Aturan umum

-   ID dibuat server (acak), tidak berasal dari nomor urut.
-   Field standar: `id`, `created_at`, `created_by`, `updated_at`, `updated_by`, `status`, `rev`.
-   `rev` dipakai untuk kontrol konkurensi optimistik dalam transaksi.
-   Satu dokumen untuk data yang dibaca bersama (hemat baca), selama ukuran dokumen jauh di bawah 1 MiB.

### 13.2 Koleksi

| Domain | Koleksi | Catatan |
|---|---|---|
| Sistem | `accounts`, `userSettings`, `systemConfig` (satu dokumen), `auditLog`, `templateRegistry`, `documentIndex`, `stats` | `stats` berisi agregat dashboard |
| Master | `school`, `academicYears`, `semesters`, `teachers`, `academicGroups`, `academicGroupMembers`, `subjects`, `teacherAssignments`, `academicCalendar`, `timetables`, `instrumentBank`, `notificationInbox` | Kalender, jadwal, bank instrumen/rubrik, notifikasi sesuai prioritas MVP |
| Siswa | `students`, `studentClassHistory`, `studentImportLogs`, `studentYearRolloverLogs` | Siklus siswa dan proses rollover dapat ditelusuri dan diulang secara aman |
| Kurikulum | `regulations`, `curriculumVersions`, `curriculumStructures`, `curriculumAdoptions`, `cp`, `cpChangeLogs`, `cpComparisons`, `curriculumReviewTasks`, `tp`, `atp`, `materials`, `mappings` | Versi regulasi/kurikulum dan dampak perubahan CP ditelusuri; TP historis tidak ditimpa |
| Pembelajaran | `rpm`, `journals` | |
| Asesmen | `assessmentTypes`, `assessments`, `rubrics`, `scoreSheets`, `assessmentEvidence`, `tpAttainments`, `gradeReopenLogs` | Kategori diagnostik/formatif/sumatif; bukti dan ketercapaian TP; pembukaan kembali nilai final diaudit |
| Raport | `reportCards`, `reportApprovals`, `reportNarratives`, `graduationRecords` | Snapshot final menyimpan nilai, TP, bukti/rujukan, narasi, dan versi aturan/template |

### 13.3 Konkurensi dan integritas

-   Penulisan penting memakai transaksi Firestore dan pemeriksaan `rev`.
-   Kegagalan di tengah proses batch harus dapat dipulihkan (checkpoint pada `studentImportLogs`).
-   Tidak ada sinkronisasi dua arah dengan sistem lain.

------------------------------------------------------------------------

## 14. Document Generation Framework

### 14.1 Pola umum

1.  Ambil data terotorisasi.
2.  Validasi kelengkapan.
3.  Pilih template aktif berdasarkan `template_version`.
4.  Susun dokumen di memori server (pustaka npm untuk DOCX/PDF).
5.  Kirim ke Drive pengguna (bagian 9) atau unduh lokal.
6.  Catat metadata di `documentIndex`.
7.  Tampilkan akses hanya kepada pengguna berwenang.

### 14.2 Template

`TEMPLATE_RPM`, `TEMPLATE_ATP`, `TEMPLATE_REPORT_CARD`, `TEMPLATE_GRADUATION_RECAP`, `TEMPLATE_STUDENT_IMPORT`. Masing-masing memiliki `template_id`, `template_version`, `document_type`, `active_status`.

### 14.3 Status dan versi dokumen

Status: `DRAFT`, `SUBMITTED`, `IN_REVIEW`, `APPROVED`, `FINAL`, `REJECTED`, `ARCHIVED`.

Dokumen final tidak ditimpa diam-diam; revisi membuat `doc_version` baru dan menyisakan jejak versi sebelumnya. Komponen status, review, dan finalisasi dibangun sekali sebagai komponen umum (Phase 1) dan dipakai oleh kurikulum, RPM, raport, dan kelulusan. Persetujuan Kepala Sekolah hanya diterapkan pada alur yang secara eksplisit mensyaratkannya; finalisasi raport standar dilakukan Guru Kelas/Wali Kelas.

### 14.4 Batas operasional

Pembuatan dokumen massal (mis. raport satu kelas) diproses per batch dengan indikator progres, agar tidak melewati batas waktu permintaan dan kuota.

------------------------------------------------------------------------

## 15. Keamanan dan Privasi

### 15.1 Prinsip keamanan

-   Otorisasi server untuk semua operasi; aturan Firestore menolak akses klien.
-   Validasi dan sanitasi input, termasuk nama file dan isi impor.
-   Tidak ada secret atau kunci di frontend; secret disimpan di panel Secrets AI Studio.
-   Batasi ukuran dan jenis file unggahan.
-   Throttle sederhana per akun di server.
-   Scope Drive minimum; token tidak disimpan.
-   Peninjauan manual terhadap aturan keamanan dan kode akses data sebelum publikasi.

### 15.2 Tata Kelola dan Data Pribadi Siswa

**Kedudukan pengendali data:** secara kelembagaan, sekolah/instansi merupakan pihak yang harus ditetapkan sebagai pengendali data pribadi sesuai ketentuan yang berlaku. Administrator, Kepala Sekolah, dan Guru menjalankan tanggung jawab operasional sesuai kewenangan masing-masing; ketiganya tidak otomatis menjadi tiga pengendali hukum yang terpisah. Penetapan formal, dasar pemrosesan, pemberitahuan privasi, dan kewajiban UU Pelindungan Data Pribadi harus disahkan oleh instansi.

**Hak akses dan tanggung jawab operasional:**
- Administrator dapat melihat dan mengunduh data sekolah untuk administrasi, pengelolaan, backup, dan pemulihan.
- Kepala Sekolah dapat melihat dan mengunduh data sekolah untuk monitoring dan keputusan akademik.
- Guru dapat melihat dan mengunduh data siswa sesuai kelas/kelompok belajar dan penugasannya; tidak mendapat akses lintas kelas tanpa penugasan/kewenangan.
- Seluruh ekspor dan unduhan data siswa dicatat dalam `auditLog` dengan identitas, waktu, lingkup, dan alasan bila relevan.

**Perubahan dan penghapusan:**
- Permintaan penghapusan data siswa harus mendapat persetujuan Kepala Sekolah.
- Administrator melaksanakan penghapusan atau anonimisasi setelah persetujuan, sesuai kewajiban retensi dan ketentuan hukum; tindakan, alasan, persetujuan, serta cakupan data dicatat dalam audit log.
- Guru tidak dapat menghapus data siswa secara permanen. Guru dapat mengajukan koreksi/perubahan melalui alur yang disediakan.
- Perubahan status siswa seperti promosi/perpindahan kelas, lulus, atau pindah keluar memerlukan persetujuan Kepala Sekolah sebelum Administrator atau proses berwenang menerapkannya sebagai data resmi terbaru.

**Siklus penyimpanan dan tahun ajaran:**
- Data operasional aktif dikelola dalam konteks satu tahun ajaran.
- Pada penutupan tahun ajaran, Administrator menjalankan backup dan memverifikasi hasilnya sebelum proses rollover/arsip dinyatakan selesai.
- Backup memuat snapshot data tahun ajaran dan perubahan status/penempatan siswa yang telah disetujui Kepala Sekolah, termasuk perpindahan kelas, kelulusan, dan pindah keluar.
- Data historis tidak boleh dihapus otomatis hanya karena tahun ajaran berganti. Penghapusan dari database aktif/arsip hanya dilakukan setelah backup tervalidasi, persetujuan yang diperlukan, dan kebijakan retensi instansi dipenuhi.
- Lama penyimpanan backup setelah akhir tahun ajaran masih harus ditetapkan instansi sebelum penggunaan data nyata (O-10); satu tahun ajaran adalah siklus data operasional, bukan otomatis batas penghapusan seluruh arsip.

**Pergantian personel:**
- Jika Guru tidak lagi bekerja di sekolah, Kepala Sekolah mengajukan penonaktifan dan Administrator menonaktifkan akun Guru. Data siswa, dokumen administrasi, dan riwayat pembelajaran tetap menjadi data sekolah; Administrator memastikan data dan backup tetap dikelola institusi, bukan dihapus bersama akun Guru.
- Akun email Administrator institusional tetap digunakan ketika personel Administrator berganti. Pergantian dilakukan melalui serah-terima resmi penguasaan akun, pembaruan metode pemulihan/2SV, dan pencatatan pergantian penanggung jawab. Kredensial tidak boleh dibagikan tanpa kontrol. Karena akun tetap, log aplikasi akan mengidentifikasi akun Administrator institusional; catatan serah-terima perlu menyimpan identitas personel yang menjadi penanggung jawab pada periode terkait.

Data sensitif yang tidak diperlukan tidak dikumpulkan; data siswa tidak dikirim ke layanan AI. Sesi pengembangan AI Studio hanya memakai data dummy.

### 15.3 Audit log

Minimal: `event_id`, `actor_account_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `timestamp`, `before_summary`, `after_summary`, `source_module`, `result`. Tidak menyimpan kata sandi, token, atau data sensitif berlebihan. Untuk batch dicatat satu ringkasan, bukan per baris.

Catatan: audit log di Firestore dapat diubah oleh pihak dengan akses konsol proyek; akses konsol dibatasi pada pemilik akun, dan ekspor cadangan berkala menjadi salinan pembanding.

------------------------------------------------------------------------

## 16. Kuota dan Hemat Operasi

### 16.1 Anggaran harian (target desain)

Target pemakaian maksimal 50% kuota: **25.000 baca, 20.000 tulis, 25.000 pembaruan real-time per hari**. Angka berikut adalah target desain yang diukur ulang pada Phase 0 dan Phase 10.

| Operasi | Baca | Tulis |
|---|---|---|
| Login (akun + pengaturan, dengan cache) | ≤ 2 | ≤ 1 per hari |
| Dashboard | ≤ 10 | 0 |
| Daftar siswa satu kelas (±36) | ≤ 40 | 0 |
| Input nilai satu asesmen per kelas | 1--2 | 1--2 + 1 audit |
| Impor 30 siswa | ≤ 40 | ≈ 65 |
| Raport satu kelas (±36 siswa) | ≤ 120 | ≤ 80 |

### 16.2 Aturan penghematan

1.  Tanpa listener real-time pada koleksi besar.
2.  Paginasi dan cache memori server (instance tunggal); cache hilang saat container berhenti.
3.  Dashboard memakai agregat dan cache.
4.  Baca hanya field dan dokumen yang diperlukan.
5.  Batch untuk impor dan nilai; satu audit ringkasan per batch.
6.  `last_login_date` diperbarui sekali per hari.
7.  Tidak ada pekerjaan terjadwal.
8.  Permintaan tanpa token valid tidak menyentuh Firestore.
9.  Hasil negatif akun asing di-cache.
10. Pantau pemakaian di konsol Firebase; Administrator memeriksa saat awal pemakaian dan setiap bulan.

### 16.3 Berbagi kuota

Dua slot aplikasi dan kuota Firestore dibagi dengan seluruh proyek AI Studio lain pada akun Google yang sama. Gunakan akun khusus TAMS agar kuota tidak terpakai proyek lain (O-07).

### 16.4 Perilaku saat kuota habis

-   Aplikasi menampilkan pesan "kuota harian habis" dan perkiraan waktu pulih.
-   Isian yang belum tersimpan dipertahankan di browser dan dapat diunduh.
-   Dokumen yang sudah ada di Drive tetap dapat diakses; pembuatan dokumen baru menunggu pemulihan.

------------------------------------------------------------------------

## 17. Backup dan Pemulihan

Tanpa pekerjaan terjadwal, cadangan dijalankan manual.

-   **Ekspor cadangan:** Administrator menekan tombol Ekspor; server membaca seluruh koleksi, membuat berkas JSON (dan XLSX per domain bila diperlukan), lalu menyimpannya ke Drive Administrator dan menyediakan unduhan.
-   **Frekuensi minimum:** akhir bulan, sebelum perubahan besar, dan akhir semester.
- **Retensi backup:** backup akhir tahun ajaran wajib dibuat dan diverifikasi; simpan minimal tiga cadangan terakhir serta satu backup per akhir semester. Lama penyimpanan arsip setelah itu mengikuti kebijakan retensi sekolah yang harus ditetapkan sebelum data nyata. Satu salinan tambahan disimpan pada media/perangkat yang dikelola sekolah dengan akses terbatas.
-   **Biaya kuota:** ekspor membaca semua dokumen (ribuan baca); jalankan di luar jam sibuk dan perhitungkan dalam anggaran harian.
-   **Pemulihan:** Administrator mengimpor berkas cadangan; penulisan dipecah per batch dan dapat dilanjutkan keesokan harinya bila menyentuh kuota tulis.
-   **Gerbang:** ekspor dan uji pemulihan dengan data dummy harus lulus (Phase 1) sebelum data siswa nyata dimasukkan.
-   Cadangan berisi data pribadi siswa; lindungi akses Drive Administrator.

------------------------------------------------------------------------

## 18. Alur Kerja Utama

### 18.1 Penyiapan awal

Super Admin melakukan provisioning instalasi dan menetapkan akun Administrator melalui mekanisme platform yang aman (detail teknis O-13). Administrator kemudian mengisi identitas sekolah, tahun ajaran, semester, kelas, mapel, guru, dan penugasan.

### 18.2 Akun baru

Pengguna masuk dengan Google → mengajukan akses (`PENDING`) atau sudah didaftarkan → Administrator memilih peran Guru/Kepala Sekolah, menautkan data guru, dan mengaktifkan → pengguna dapat memakai TAMS.

### 18.3 Penyimpanan dokumen

Pengguna menghubungkan Drive di Pengaturan → memilih lokasi simpan → dokumen tersimpan di Drive pribadi pengguna. Pengarsipan sekolah dilakukan manual oleh guru di luar TAMS.

### 18.4 Tahun ajaran baru dan siklus siswa

Administrator menyiapkan tahun ajaran, semester, kelas, mapel, dan penugasan (`MAPEL`, `KELAS`, `WALI`), menjalankan proses kenaikan kelas berdasarkan hasil validasi, serta menangani pengecualian seperti tinggal kelas, mutasi, dan siswa yang belum dapat dipromosikan. Sistem membuat riwayat penempatan kelas; `student_id` tetap permanen. Kepala Sekolah memantau hasil dan memberi persetujuan akademik sesuai kebijakan sekolah. Guru memeriksa daftar siswa pada kelas penugasannya.

### 18.5 Data siswa

Guru memilih kelas → mengunduh template → mengisi → mengunggah → validasi → pratinjau → konfirmasi → simpan → audit.

### 18.6 Kurikulum dan RPM

Administrator mengelola sumber regulasi, versi kurikulum, dan master CP → guru memilih versi kurikulum yang diadopsi sekolah → guru meninjau CP dan membuat TP secara manual, menggunakan generator rule/template, atau menggabungkan keduanya → guru menyunting dan menyetujui TP → guru menyusun ATP dan RPM → Kepala Sekolah memantau serta dapat meminta revisi sesuai kebijakan → dokumen disimpan pada Drive pribadi pembuat atau diunduh. Perubahan CP tidak menimpa dokumen historis.

### 18.7 Penilaian dan raport

Guru membuat asesmen diagnostik, formatif, atau sumatif yang dipetakan ke TP → mengumpulkan skor, rubrik, dan bukti belajar → memvalidasi ketercapaian TP → menghitung nilai dengan formula sekolah → sistem menyusun draf narasi individual berbasis bukti → guru/wali kelas menyunting dan memvalidasi → proses persetujuan sesuai kebijakan → snapshot dan nilai final dikunci → dokumen final disimpan di Drive pribadi pembuat atau diunduh. Pengarsipan sekolah, bila diperlukan, dilakukan manual di luar TAMS.

### 18.8 Kelulusan

Rekap data dan hasil belajar → validasi identitas dan checklist → Kepala Sekolah meninjau dan menyetujui status kelulusan → snapshot dan metadata disimpan; guru mengarsipkan dokumen sekolah secara manual di luar TAMS bila diwajibkan. Penerbitan ijazah mengikuti sistem resmi di luar TAMS.

------------------------------------------------------------------------

## 19. Tahapan Implementasi

| Fase | Ruang lingkup | Bergantung pada | Kriteria selesai |
|---|---|---|---|
| Phase 0 --- Feasibility & PoC | Verifikasi token, aturan Firestore + API server, alur akun, rancangan O-13 (registri Super Admin lintas instalasi, isolasi tenant, provisioning Administrator), PoC batas akun per lembaga (100 akun; ubah batas; penolakan saat penuh; penurunan batas tanpa penghapusan; pencegahan race condition), uji beban hingga 50 pengguna bersamaan, Drive `drive.file` (folder, unggah, layar persetujuan, Picker), impor XLSX di memori, simulasi kuota, kelayakan akun Starter Tier, sinkronisasi GitHub–AI Studio–Antigravity, pemindaian anti-AI | --- | Keputusan teknologi tervalidasi; O-02, O-03, O-04 dan rancangan teknis O-13 terbukti; kontrol kapasitas 100 akun dan uji beban 50 pengguna bersamaan memiliki hasil; workflow GitHub dan build lokal terbukti |
| Phase 1 --- Foundation | Struktur aplikasi, Masuk dengan Google, `accounts`, Manajemen Akun, RBAC, audit, komponen status/persetujuan, Pengaturan dasar, **ekspor cadangan dan uji pemulihan** | Phase 0 | Empat peran aman; cadangan dan pemulihan lulus |
| Phase 2 --- Master Data | Sekolah, satu jenjang tetap, tahun ajaran, semester, guru, kelas, mapel, penugasan, kalender akademik, jadwal; dashboard dasar | Phase 1 | Data master tervalidasi |
| Phase 3 --- Student Management | Input manual, template, impor, pratinjau, duplikasi, riwayat kelas, status siklus siswa, rollover dan promosi | Phase 2 | Impor dapat diuji dan diaudit |
| Phase 4 --- Curriculum | Regulasi, versi kurikulum, CP, perbandingan/dampak perubahan, TP manual/generator, ATP, pemetaan, persetujuan TP | Phase 2 | Relasi dan versi berfungsi |
| Phase 5 --- Drive & Document Engine | Penyimpanan Drive pribadi, Pengaturan Penyimpanan, template, pembuat dokumen, `documentIndex` | Phase 1 | Dokumen dibuat, disimpan ke Drive pribadi atau diunduh, dan dapat dibuat ulang |
| Phase 6 --- RPM & Jurnal | Generator RPM, jurnal pembelajaran | Phase 4, 5 | RPM dan jurnal tersimpan; dokumen disimpan di Drive pribadi atau diunduh |
| Phase 7 --- Assessment | Bank instrumen/rubrik, kategori asesmen, bukti belajar, ketercapaian TP, nilai, riwayat, impor, penguncian dan reopen nilai | Phase 3, 4 | Perhitungan dapat diuji |
| Phase 8 --- Report Card | Rekap, narasi individual berbasis bukti, validasi guru, persetujuan, snapshot final, dokumen | Phase 5, 7 | Raport dapat difinalisasi dan disimpan pada Drive pribadi/diunduh |
| Phase 9 --- Graduation | Rekap, validasi, checklist, persetujuan, snapshot dan metadata | Phase 8 | Proses sesuai ketentuan resmi; tidak membuat dokumen ijazah resmi |
| Phase 10 --- Hardening & Pilot | Uji beban kuota, keamanan, pemulihan, pelatihan pengguna, pilot terbatas | Semua | Siap pakai terbatas |

Dashboard dikembangkan bertahap pada setiap fase. Jangan membangun seluruh modul sekaligus; selesaikan dan uji tiap fase sebelum melanjutkan.

------------------------------------------------------------------------

## 20. Non-Functional Requirements

| Area | Persyaratan |
|---|---|
| Usability | Antarmuka responsif untuk laptop dan ponsel |
| Performance | Paginasi, cache server, pemrosesan batch |
| Security | Otorisasi dan validasi di server; aturan Firestore menolak klien |
| Reliability | Penanganan kesalahan, percobaan ulang terbatas, perilaku saat kuota habis |
| Audit | Perubahan penting tercatat |
| Backup | Ekspor manual berkala dan uji pemulihan |
| Maintainability | Modul dan fungsi terpisah; dokumen arsitektur dan changelog diperbarui |
| Data integrity | ID permanen, validasi, kontrol duplikasi, `rev` |
| Privacy | Akses minimum, minimisasi data, scope Drive minimum |
| Cost | Tanpa billing dan tanpa token AI; anggaran kuota harian |

------------------------------------------------------------------------

## 21. Pengujian Wajib Sebelum Produksi

### 21.1 Autentikasi dan akun

-   Email tidak terdaftar ditolak dengan pesan seragam.
-   Akun `PENDING`, `SUSPENDED`, dan `REJECTED` tidak dapat mengakses data.
-   Perubahan peran/status berlaku pada permintaan berikutnya.
-   Administrator tidak dapat mengubah peran atau status akunnya sendiri; Kepala Sekolah ACTIVE tidak lebih dari satu.
-   Alias Gmail (titik, `+`) tidak membuat akun ganda.
-   Token kedaluwarsa atau dipalsukan ditolak; peran yang dikirim dari browser diabaikan.
-   "Keluar dari semua perangkat" membatalkan token lama.
-   Batas 50 akun `PENDING` dan kedaluwarsa 30 hari berfungsi.

### 21.2 Akses data

-   Akses langsung ke Firestore dari browser ditolak.
-   Guru tidak dapat membuka data kelas lain dengan mengubah URL atau parameter.
-   Wali kelas dapat membaca seluruh mapel kelasnya, tetapi tidak kelas lain.
-   Deteksi duplikasi tidak membocorkan data kelas lain.

### 21.3 Drive dan Pengaturan

-   Layar persetujuan hanya meminta `drive.file`.
-   Folder TAMS otomatis dibuat; unggah dan baca berkas tulis berhasil.
-   Pemutusan sambungan mencabut penyimpanan; file yang dihapus pengguna menjadi `FILE_TIDAK_DITEMUKAN`.
-   Drive penuh atau akses dicabut menghasilkan pesan jelas dan opsi unduh lokal.
-   Token Drive tidak muncul di Firestore maupun log.
-   Pengaturan pengguna tidak mengubah peran atau hak akses.

### 21.4 Impor siswa

-   Template versi salah, header hilang/berubah ditolak.
-   NISN duplikat ditandai; NISN dengan nol di depan tetap utuh.
-   Tanggal tidak valid ditolak; baris kosong diabaikan.
-   File besar ditangani aman; impor ulang tidak menggandakan data.
-   Kegagalan di tengah proses dapat dilanjutkan.
-   Seluruh baris tersimpan sebagai `AKTIF` pada kelas yang dipilih.

### 21.5 Data akademik

-   Nilai di luar rentang ditolak; guru tidak dapat mengubah nilai kelas lain.
-   Perubahan nilai tercatat; rumus raport dapat direproduksi.
-   Dokumen final tidak ditimpa tanpa versi baru; file final dapat dibuat ulang dari snapshot.

### 21.6 Biaya dan kuota

-   Pemindaian kode tidak menemukan SDK, endpoint, secret, atau jalur pemanggilan model AI runtime.
-   Tidak ada billing yang tertaut ke proyek.
-   Simulasi satu hari kerja (10 pengguna) tetap di bawah anggaran harian.
-   Perilaku saat kuota habis sesuai bagian 16.4.

### 21.7 Operasional

-   Uji hingga 100 akun terdaftar per lembaga dan simulasi beban hingga 50 pengguna bersamaan; uji dua impor bersamaan. Kapasitas aktual harus dilaporkan berdasarkan hasil pengukuran, bukan diasumsikan.
-   Uji kehilangan koneksi saat penyimpanan.
-   Uji ekspor dan pemulihan cadangan.

### 21.8 Gerbang sebelum data siswa nyata

Autentikasi dan otorisasi lulus; ekspor dan pemulihan lulus; aturan Firestore menolak klien dan telah ditinjau manual; pemindaian anti-AI bersih; akun pemilik memenuhi O-07.

------------------------------------------------------------------------

## 22. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kuota Firestore harian habis | Layanan berhenti hingga sekitar 14.00--15.00 WIB | Anggaran 50%, cache, tanpa listener, perilaku kuota habis |
| Kuota Build agent AI Studio habis | Pengembangan tertunda | Satu modul kecil per prompt; spesifikasi presisi; edit manual perubahan kecil; tidak menautkan API key berbayar |
| Kebijakan Starter Tier berubah | Gangguan atau biaya bila upgrade | Cadangan berkala; jangan upgrade tanpa keputusan sadar |
| Akun email Administrator institusional terkunci/hilang | Operasi administratif terganggu | Akun tetap milik institusi, 2SV dan pemulihan dikelola resmi, prosedur serah-terima personel, backup di luar akun |
| Akun tidak memenuhi syarat Starter Tier | Publikasi minta billing | Cek kelayakan di Phase 0; pakai akun lain bila perlu |
| Berbagi slot/kuota dengan proyek lain | Jatah berkurang | Akun email Administrator institusional khusus TAMS |
| Aturan Firestore buatan AI longgar | Kebocoran data | Aturan menolak klien; tinjau manual; uji akses langsung |
| Scope Drive terlalu luas | Risiko privasi, verifikasi | Hanya `drive.file`; periksa layar persetujuan |
| Dokumen final hanya di Drive pribadi pengguna | Arsip sekolah tidak otomatis tersedia | Guru melakukan pengarsipan manual di luar TAMS sesuai kebijakan sekolah; snapshot final tetap di Firestore |
| Token Drive bocor | Akses tidak sah | Tidak disimpan; tidak masuk log |
| Akun asing menghabiskan kuota | Layanan terganggu | Tanpa token tidak ada baca; cache negatif; batas `PENDING` |
| Agen AI menambahkan fitur AI | Penggunaan token/biaya | Larangan eksplisit; pemindaian kode |
| Duplikasi data | Data berbeda | Satu sumber utama per jenis data |
| Impor file berbahaya | Gangguan | Validasi format, ukuran, dan isi |
| Rumus nilai salah | Raport salah | Uji formula dan persetujuan |
| Perubahan format resmi | Dokumen tidak sesuai | `template_version` dan tinjauan tahunan |
| Data sensitif anak | Risiko privasi/hukum | Minimisasi; tunda `kebutuhan_khusus`; konsultasi UU PDP |

------------------------------------------------------------------------

## 23. Keputusan yang Sudah Disepakati

| ID | Keputusan | Status dari v1.0 |
|---|---|---|
| D-01 | Nama sistem TAMS | Tetap |
| D-02 | Target awal satu sekolah | Tetap |
| D-03 | Target awal 5--10 pengguna | Diperluas oleh D-49: batas awal 100 akun terdaftar/lembaga dan uji beban hingga 50 pengguna bersamaan |
| D-04 | Hanya tiga peran: Administrator, Kepala Sekolah, Guru | Digantikan oleh D-44–D-47 |
| D-05 | Google AI Studio adalah satu-satunya platform pengembangan dan publikasi; tanpa Apps Script | Diubah |
| D-06 | Tidak ada model AI (berbayar maupun gratis) saat operasional | Diubah |
| D-07 | Firestore menjadi database utama; Sheets hanya format impor/ekspor | Diubah |
| D-08 | Dokumen disimpan di Google Drive pribadi pengguna | Diubah |
| D-09 | Server Node.js AI Studio menjadi backend | Diubah |
| D-10 | Firestore adalah penyimpanan data inti; hemat operasi menjadi syarat | Diubah |
| D-11 | Guru bertanggung jawab menginput data siswa pada kelas penugasannya | Tetap |
| D-12 | Impor siswa memakai template XLSX dari aplikasi | Tetap |
| D-13 | Impor wajib validasi, pratinjau, dan konfirmasi | Tetap |
| D-14 | Setiap siswa memiliki ID permanen | Tetap |
| D-15 | Data siswa tidak dihapus fisik dalam operasi rutin | Tetap |
| D-16 | CP--TP--ATP--RPM memakai rule/template engine tanpa AI | Tetap |
| D-17 | Nilai dihitung dengan formula yang dapat diaudit | Tetap |
| D-18 | Dokumen final memiliki status persetujuan dan versi | Tetap |
| D-19 | Hak akses diperiksa di server; aturan Firestore menolak klien | Dipertegas |
| D-20 | Tidak ada dua sumber utama untuk jenis data yang sama | Diubah |
| D-21 | Tidak ada peran Operator | Tetap |
| D-22 | Guru hanya mengelola data kelas yang ditugaskan | Tetap |
| D-23 | Kepala Sekolah memiliki akses monitoring seluruh sekolah | Tetap |
| D-24 | Administrator mengelola akun, konfigurasi, cadangan, dan master | Tetap |
| D-25 | Login memakai Masuk dengan Google; hanya akun terdaftar `ACTIVE` | Baru |
| D-26 | Administrator mengaktifkan akun dan memilih peran Guru atau Kepala Sekolah | Baru |
| D-27 | Administrator ditetapkan lewat secret `ADMIN_EMAILS` (satu email institusional tetap) | Digantikan oleh D-44–D-47; mekanisme baru menunggu O-13 |
| D-28 | Kepala Sekolah `ACTIVE` maksimal satu | Baru |
| D-29 | Seluruh akses data melalui API server | Baru |
| D-30 | Drive pribadi hanya dengan scope `drive.file` | Baru |
| D-31 | Menu Pengaturan pada akun Guru, Kepala Sekolah, dan Administrator | Baru |
| D-32 | Starter Tier tanpa billing | Baru |
| D-33 | Tanpa token AI saat operasional | Baru |
| D-34 | Cadangan manual Administrator; uji pemulihan sebelum data nyata | Baru |
| D-35 | Penugasan `WALI` memberi hak baca lintas mapel pada kelasnya | Baru |
| D-36 | Kelas impor dari pilihan guru; status impor `AKTIF` | Baru |
| D-37 | Token Drive tidak disimpan dan tidak dicatat | Baru |
| D-38 | Ruang lingkup teknologi implementasi dikunci pada Google AI Studio Build Mode, React, Node.js/Cloud Run Starter Tier, Firestore, Firebase Authentication, Google Drive API `drive.file`, pustaka npm dokumen, dan XLSX impor/ekspor; tanpa alternatif stack di luar daftar. | Baru |
| D-39 | Jenis penugasan `teacherAssignments` dibatasi oleh jenjang instalasi; khusus PAUD hanya `KELAS`, tanpa `MAPEL` dan `WALI`. | Baru |
| D-40 | Setiap akun hanya memiliki satu peran; tidak ada Administrator yang sekaligus menjadi Guru. Akun email Administrator adalah akun institusional tetap dan pergantian personel dilakukan melalui serah-terima. | Baru |
| D-41 | Model kelas menggunakan `academicGroups`, `academicGroupMembers`, `teacherAssignments`, dan `studentClassHistory`; label kelompok mengikuti jenjang. | Baru |
| D-42 | Raport disusun, divalidasi, dan difinalisasi Guru Kelas/Wali Kelas; guru lain menyetor data asesmen, dan Kepala Sekolah melakukan monitoring tanpa persetujuan final wajib pada alur standar. | Baru |
| D-43 | Tata kelola data siswa mengatur akses unduh sesuai peran/penugasan, persetujuan Kepala Sekolah untuk penghapusan/perubahan status penting, backup akhir tahun ajaran, dan serah-terima akun Administrator institusional. | Baru |

------------------------------------------------------------------------

## 24. Keputusan Terbuka Sebelum Coding

| ID | Keputusan | Usulan awal |
|---|---|---|
| O-02 | Memilih folder lain lewat Picker; fallback folder TAMS otomatis | Buktikan di Phase 0 |
| O-03 | Metode verifikasi ID token di server dan pembaruan token Drive | Buktikan di Phase 0 |
| O-04 | Region Firestore/Cloud Run (terkunci permanen) | Region terdekat yang tersedia |
| O-05 | Formula raport dan kebijakan nilai sekolah | Ditetapkan sebelum Phase 7 |
| O-06 | Hubungan dengan Dapodik/e-Rapor (mis. impor dari ekspor resmi) | Ditetapkan sebelum Phase 3 |
| O-07 | Akun pemilik proyek: akun Google pribadi khusus TAMS tanpa riwayat billing, 2SV, kode pemulihan dikelola institusi dan prosedur serah-terima Administrator | Akun email Administrator institusional khusus TAMS |
| O-09 | Format impor: XLSX saja atau XLSX dan CSV | XLSX saja |
| O-10 | Detail retensi arsip backup setelah akhir tahun ajaran, dasar pemrosesan, pemberitahuan privasi, dan prosedur penghapusan sesuai UU PDP | Ditetapkan instansi sebelum data nyata/Phase 3 |
| O-11 | Mode simpan Drive bawaan (otomatis atau tanya) | Tanya setiap kali |
| O-12 | Kuota dan syarat Starter Tier terkini saat deployment | Periksa ulang saat Phase 0 dan Phase 10 |
| O-13 | Detail teknis registri platform Super Admin lintas instalasi, isolasi tenant, provisioning Administrator dinamis, pengganti `ADMIN_EMAILS`, dan enforcement kuota akun lintas instalasi | Rancang dan buktikan pada Phase 0 sebelum implementasi autentikasi/RBAC; tidak boleh memberi Super Admin akses data akademik |

------------------------------------------------------------------------

## 25. Instruksi Kerja untuk Google AI Studio dan Google Antigravity

Gunakan dokumen ini sebagai konteks utama pada Google AI Studio maupun Google Antigravity. Jangan membuat seluruh aplikasi dalam satu prompt. GitHub adalah repositori sumber kode kanonis; semua perubahan harus dapat ditelusuri melalui commit.

Instruksi wajib:

1. Baca seluruh Master Framework sebelum membuat perubahan.
2. Jangan mengubah keputusan D-xx tanpa mencatat usulan perubahan.
3. Gunakan Google AI Studio untuk initial build/scaffold/preview dan Antigravity untuk pengembangan lokal lanjutan; Antigravity bukan runtime atau pengganti Cloud Run.
4. GitHub adalah source of truth. Gunakan commit yang jelas dan sinkronkan sebelum berpindah lingkungan. Jangan mengedit file yang sama secara bersamaan di AI Studio dan Antigravity.
5. Tinjau diff, jalankan test/lint/build yang relevan, dan lakukan review manusia sebelum merge atau deployment. Jangan deploy perubahan yang belum diuji.
6. Jangan menyimpan secrets, token, private keys, atau kredensial di repository, prompt, maupun log.
7. Pertahankan empat peran: SUPER_ADMIN (platform), ADMINISTRATOR, KEPALA_SEKOLAH, dan GURU (lembaga).
8. Jangan menambahkan model AI runtime, SDK inferensi, endpoint model, atau secret/API key AI.
9. Jangan menautkan billing atau meminta upgrade.
10. Jangan memakai Apps Script, Cloud SQL, atau layanan di luar Starter Tier.
11. Jangan membuat kode Firestore sisi klien; seluruh akses data melalui API server dan aturan Firestore menolak klien.
12. Jangan menaruh secret atau kunci di frontend.
13. Minta scope Drive hanya `drive.file`.
14. Jangan menyimpan token di Firestore atau log.
15. Gunakan ID permanen buatan server.
16. Hemat kuota: tanpa listener real-time pada koleksi besar, gunakan paginasi dan cache server, serta batasi audit per batch.
17. Kerjakan satu modul kecil per prompt dan berhenti; jangan menulis ulang file yang tidak berubah.
18. Gunakan data dummy.
19. Sertakan validasi, penanganan kesalahan, audit, dan pengujian; jangan mengklaim selesai sebelum diuji.
20. Perbarui dokumentasi arsitektur, skema data, dan changelog pada setiap keputusan baru.

### Prompt awal untuk AI Studio (Phase 0)

> Anda bertindak sebagai senior software architect dan full-stack engineer untuk proyek TAMS. Gunakan `TAMS_MASTER_FRAMEWORK_v2.3.md` sebagai sumber keputusan utama. Jangan membuat seluruh aplikasi. Kerjakan audit kelayakan Phase 0 dengan proof of concept minimal: (1) Masuk dengan Google dan verifikasi ID token di server; (2) aturan Firestore menolak klien dan API server mengakses data; (3) alur akun PENDING/ACTIVE untuk Guru/Kepala Sekolah, serta mekanisme penetapan Administrator oleh Super Admin; (4) Google Drive dengan scope `drive.file` saja: buat folder TAMS, unggah dan baca berkas uji, laporkan layar persetujuan dan kelayakan Google Picker; (5) impor XLSX di memori server; (6) simulasi kuota Firestore; (7) pemindaian kode agar tidak ada penggunaan model AI. Jangan menambahkan fitur AI, jangan menautkan billing, jangan memakai data nyata. Hasilkan laporan audit singkat dan PoC, lalu berhenti dan tunggu persetujuan sebelum Phase 1.

------------------------------------------------------------------------

## 26. Referensi Dokumentasi Resmi

Periksa dokumentasi terbaru sebelum deployment (kuota dan kebijakan dapat berubah tanpa pemberitahuan):

-   Full-stack di Google AI Studio: https://ai.google.dev/gemini-api/docs/aistudio-fullstack
-   Starter Tier: https://docs.cloud.google.com/docs/starter-tier
-   Starter Tier untuk AI Studio: https://cloud.google.com/blog/topics/developers-practitioners/the-starter-tier-for-google-ai-studio-explained
-   Scope Google Drive API: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
-   Firebase Authentication: https://firebase.google.com/docs/auth
-   Cloud Firestore: https://firebase.google.com/docs/firestore

------------------------------------------------------------------------

## 27. Status Dokumen

**TAMS Master Framework v2.4 --- Baseline keputusan A-17 sampai A-56 dan D-44 sampai D-49 disetujui; detail teknis O-13 masih terbuka**

Dokumen ini mengonsolidasikan baseline v2.1, keputusan A-17 sampai A-56, D-38 sampai D-49, pembaruan peran Super Admin pada v2.2, toolchain development pada v2.3, serta manajemen kapasitas akun pada v2.4. Persetujuan framework bukan bukti bahwa integrasi dan kuota telah berhasil. Tahap berikutnya tetap Phase 0: audit kelayakan dan proof of concept (autentikasi, aturan Firestore dan API server, Drive `drive.file`, impor XLSX, kuota, dan kelayakan akun). Implementasi Phase 1 belum dimulai dan tidak boleh dimulai sebelum gerbang Phase 0 diselesaikan serta hasilnya ditinjau.

Setiap perubahan setelah persetujuan dicatat di `DECISION_LOG.md` dan `CHANGELOG.md`.


------------------------------------------------------------------------

## 28. Spesifikasi Keputusan yang Disetujui (A-17 sampai A-56)

Bagian ini merupakan ketentuan normatif v2.2 yang tetap berlaku pada v2.3. Jika ada perbedaan dengan deskripsi ringkas pada bagian sebelumnya, ketentuan rinci di bagian ini yang menjadi acuan. Ketentuan A-17 sampai A-56 tidak mengubah pembagian empat peran, stack, atau gerbang Phase 0 yang ditetapkan; pembagian peran diperbarui melalui D-44 sampai D-47.

### 28.1 Pengelolaan regulasi dan versi kurikulum (A-17–A-28)

1. TAMS menyediakan modul **Pengelolaan Kurikulum dan Regulasi**.
2. Administrator bertanggung jawab mengelola metadata regulasi, versi kurikulum, dan master CP. Administrator tidak menetapkan keputusan pedagogis untuk guru.
3. CP dapat dimasukkan manual atau diimpor melalui XLSX dengan template dan validasi versi.
4. Setiap versi kurikulum menyimpan sekurang-kurangnya: `curriculum_version_id`, nama kurikulum, dasar regulasi, nomor/tahun regulasi, tanggal berlaku, jenjang, fase, status versi, tanggal pencatatan, dan sumber dokumen.
5. CP ditautkan ke versi kurikulum, fase, mapel, elemen, serta sumber regulasi. CP yang diubah menghasilkan revisi/versi baru; CP historis tidak dihapus.
6. TAMS menyediakan perbandingan versi CP dan klasifikasi perubahan: `UNCHANGED`, `MODIFIED`, `ADDED`, `REMOVED`, `MERGED`, `SPLIT`.
7. Sistem menampilkan CP, TP, dan ATP yang berpotensi terdampak oleh perubahan CP. Penandaan dampak merupakan bantuan penelusuran, bukan penilaian otomatis atas kesetaraan makna atau kualitas pedagogis.
8. TAMS tidak menyimpulkan sendiri bahwa dua CP setara secara pedagogis. Perubahan semantik memerlukan tinjauan manusia.
9. Guru bertanggung jawab meninjau dan menyesuaikan TP/ATP yang terdampak. Perubahan CP tidak otomatis menimpa TP, ATP, RPM, asesmen, nilai, atau raport yang sudah dibuat.
10. Kepala Sekolah memantau adopsi versi kurikulum dan dapat meminta peninjauan/revisi sesuai kebijakan sekolah. Persetujuan Kepala Sekolah tidak diwajibkan untuk setiap TP individual.
11. Sekolah menetapkan satu versi kurikulum yang diadopsi untuk konteks penggunaan pada periode tertentu; riwayat adopsi tetap tersimpan.
12. Setiap perubahan master kurikulum, adopsi versi, perbandingan, dan penugasan review tercatat dalam audit trail.
13. Koleksi minimum yang disiapkan: `regulations`, `curriculumVersions`, `curriculumStructures`, `cp`, `cpChangeLogs`, `cpComparisons`, `curriculumAdoptions`, dan `curriculumReviewTasks`. Koleksi lain dapat digunakan jika diperlukan, tanpa menciptakan sumber kebenaran ganda.

### 28.2 Penyusunan TP berbasis aturan dan template (A-29–A-37)

1. TAMS menyediakan penyusunan TP melalui rule/template engine tanpa pemanggilan model AI saat runtime.
2. Tidak boleh ada integrasi layanan/model AI sebagai ketergantungan runtime TAMS.
3. Penyusunan TP mendukung bank kata kerja operasional dan pola rumusan yang dapat dibedakan menurut jenjang/tingkat pendidikan yang dipilih pada instalasi.
4. Guru dapat meminta beberapa alternatif draf TP dari CP yang dipilih.
5. Guru dapat mengubah, menghapus TP yang belum digunakan, menambah TP manual, dan mengatur urutannya.
6. Setiap TP wajib ditautkan ke CP dan versi kurikulum yang menjadi acuannya.
7. TP hasil generator berstatus `DRAFT`; TP manual juga berstatus `DRAFT` sampai disetujui guru.
8. Guru adalah pemilik keputusan akhir atas rumusan TP. Sistem tidak boleh mengaktifkan TP generator secara otomatis.
9. Perubahan CP menghasilkan penanda kebutuhan tinjauan, bukan perubahan otomatis pada TP lama.
10. Engine rule-based tidak dianggap memahami makna pedagogis CP. Jika ekstraksi teks tidak cukup andal, sistem meminta guru/admin mengisi anotasi terstruktur seperti kompetensi, konten, keterampilan, kondisi, dan kedalaman yang diharapkan.
11. Hasil generator wajib melewati validasi kelengkapan dan tinjauan guru. Sistem harus menampilkan bahwa hasil merupakan alternatif draf, bukan rumusan yang dijamin benar.
12. Implementasi mencakup jenjang PAUD, SD, SMP, dan SMA sebagai dukungan pola/konfigurasi; setiap instalasi TAMS hanya mengaktifkan satu jenjang yang ditetapkan saat instalasi.

### 28.3 Input TP manual dan narasi rapor berbasis bukti (A-38–A-48)

1. Guru dapat membuat TP sepenuhnya secara manual tanpa menggunakan generator.
2. Sumber TP dicatat sebagai `GENERATED`, `MANUAL`, atau `COMBINED`.
3. Guru dapat menyunting, menambah, mengurutkan, dan menghapus TP yang belum dipakai pada dokumen/asesmen historis. TP yang sudah direferensikan tidak dihapus secara fisik; gunakan status arsip/nonaktif atau revisi.
4. Setiap TP manual tetap wajib memiliki relasi ke CP dan versi kurikulum.
5. Status TP minimal `DRAFT` dan `APPROVED`; hanya TP `APPROVED` yang dapat dipakai dalam ATP/RPM/asesmen operasional, kecuali alur draf yang secara eksplisit diizinkan.
6. Narasi rapor dihasilkan berdasarkan TP yang diajarkan, hasil asesmen, rubrik, dan bukti belajar siswa. Pemilihan TP saja tidak cukup menjadi dasar klaim capaian.
7. Hasil asesmen dipetakan ke satu atau lebih TP. TAMS menampilkan tingkat ketercapaian TP berdasarkan aturan sekolah yang menggabungkan skor, rubrik, dan bukti belajar.
8. Jika bukti belum cukup, bertentangan, atau tidak tersedia, sistem tidak boleh mengarang narasi capaian. Sistem menandai `EVIDENCE_INSUFFICIENT` dan meminta guru melengkapi bukti atau menulis deskripsi secara manual.
9. Narasi dibuat dengan aturan deterministik dan template/bank kalimat; tidak memakai API/model AI.
10. Narasi dibuat per siswa, bukan satu narasi yang disalin untuk seluruh kelas.
11. Struktur narasi minimum: (a) capaian pembelajaran/TP; (b) kekuatan atau hal yang sudah berkembang; (c) area yang perlu ditingkatkan; (d) tindak lanjut yang disarankan.
12. Guru wajib menyunting atau memvalidasi narasi sebelum raport dipublikasikan. Sistem menampilkan tautan bukti/asesmen yang mendasari narasi untuk mendukung audit.
13. Ketika raport difinalisasi, TAMS menyimpan snapshot nilai, TP, hasil asesmen, bukti/rujukan bukti, narasi, aturan/template yang dipakai, dan versi dokumen. Snapshot final tidak berubah otomatis ketika CP atau TP diperbarui.
14. Ambang ketercapaian, bobot asesmen, dan formula nilai tidak ditentukan secara universal di framework ini; sekolah harus menetapkannya sebelum Phase 7/8 melalui O-05.

### 28.4 Tahun ajaran dan siklus hidup siswa (A-49–A-50)

1. Administrator menyiapkan tahun ajaran baru, semester, kelas, mapel, dan penugasan guru.
2. Administrator menjalankan proses kenaikan kelas berdasarkan hasil akhir dan aturan sekolah yang sudah ditetapkan.
3. Proses mendukung promosi, tinggal kelas, mutasi, kelulusan, dan status tidak aktif; kasus yang tidak memenuhi aturan otomatis harus masuk daftar pengecualian untuk ditinjau manusia.
4. Kepala Sekolah memantau rekap dan memberikan persetujuan akademik sesuai kebijakan sekolah; Kepala Sekolah tidak mengambil alih pekerjaan konfigurasi atau administrasi teknis.
5. `student_id` bersifat permanen lintas tahun ajaran. Perubahan kelas membuat catatan baru di `studentClassHistory`, bukan identitas siswa baru.
6. Status siklus siswa: `AKTIF`, `PINDAH MASUK`, `PINDAH KELUAR`, `LULUS`, `TIDAK AKTIF`. Perubahan status harus menyimpan waktu, alasan, pelaksana, dan referensi tahun ajaran.
7. Proses rollover harus idempotent, memiliki pratinjau, validasi, konfirmasi, checkpoint, dan laporan hasil. Pengulangan proses tidak boleh menggandakan penempatan kelas atau riwayat.
8. Impor siswa reguler tetap membuat siswa baru berstatus `AKTIF`; mutasi, promosi, dan perubahan status tidak dilakukan melalui impor biasa.

### 28.5 Asesmen, ketercapaian TP, nilai final (A-51–A-53)

1. Kategori asesmen: `DIAGNOSTIK`, `FORMATIF`, `SUMATIF`.
2. Satu asesmen dapat mengukur satu atau beberapa TP; pemetaan harus eksplisit.
3. Bukti belajar dapat berupa skor, catatan observasi, hasil karya, performa, atau referensi dokumen sesuai jenis asesmen dan kebijakan sekolah.
4. Ketercapaian TP menggunakan kombinasi skor, rubrik, dan bukti belajar. Rumus/aturan rinci dapat berbeda menurut jenjang, mapel, dan kebijakan sekolah; tidak boleh di-hard-code sebagai satu ambang universal.
5. Sistem menyediakan input manual dan impor nilai, validasi rentang, pratinjau, konfirmasi, riwayat revisi, dan audit.
6. Nilai final dikunci. Perubahan setelah final hanya dapat dilakukan melalui prosedur pembukaan kembali (`REOPEN`) dengan alasan wajib, identitas pelaksana, waktu, nilai sebelum/sesudah, dan audit.
7. Perubahan nilai final harus memperbarui status dokumen turunan secara terkendali; tidak boleh mengubah snapshot raport yang sudah dipublikasikan tanpa proses revisi/finalisasi versi baru.
8. Formula, bobot, skala, rubrik, dan batas ketercapaian menjadi konfigurasi kebijakan sekolah yang harus disahkan sebelum modul penilaian/rapor dipakai.

### 28.6 Narasi raport (A-54)

Struktur narasi rapor per siswa dan per mapel minimal mencakup capaian, kekuatan, area yang perlu ditingkatkan, dan tindak lanjut. Narasi harus dapat ditelusuri ke TP dan bukti asesmen; guru melakukan validasi sebelum publikasi.

### 28.7 Modul tambahan dan prioritas MVP (A-55)

**Masuk MVP / prioritas setelah alur inti stabil:**
- Kalender akademik.
- Jadwal pembelajaran.
- Bank instrumen dan rubrik.
- Notifikasi dalam aplikasi.

**Ditunda dari MVP:**
- Kehadiran siswa.
- Kehadiran guru.
- Bank konten/bahan ajar yang lebih luas.

**Di luar cakupan awal dan hanya dipertimbangkan sebagai integrasi fase lanjutan:**
- Integrasi Dapodik.
- Integrasi e-Rapor.

Penambahan fitur tidak boleh mengganggu prioritas siklus inti: data siswa → kurikulum → TP/ATP → RPM → asesmen → raport → kelulusan.

### 28.8 Penyimpanan dan pengarsipan dokumen (A-56)

1. Dokumen TAMS disimpan pada Google Drive pribadi pengguna pembuat dokumen melalui scope `drive.file`, atau diunduh lokal.
2. TAMS tidak melakukan sinkronisasi, salin otomatis, atau pengarsipan otomatis ke Drive sekolah/Kepala Sekolah/Administrator.
3. Guru bertanggung jawab melakukan pengarsipan manual ke lokasi sekolah di luar TAMS sesuai prosedur institusi.
4. TAMS tidak mengklaim bahwa arsip sekolah telah dibuat atau lengkap.
5. Metadata dan snapshot final yang diperlukan untuk audit tetap disimpan di Firestore dengan kontrol akses, retensi, dan backup.

### 28.9 Aturan lintas modul

- Satu jenjang pendidikan ditetapkan Administrator saat instalasi; konfigurasi ini mengunci struktur modul, pola kurikulum, serta pilihan jenis penugasan guru.
- Matriks jenis penugasan per jenjang wajib diterapkan di frontend dan divalidasi ulang di server; untuk PAUD hanya `KELAS`.
- Terdapat empat peran dalam dua lingkup: SUPER_ADMIN pada tingkat platform; ADMINISTRATOR, KEPALA_SEKOLAH, dan GURU pada tingkat lembaga.
- Administrator menangani operasi teknis, akun, master data, konfigurasi, backup, rollover, dan administrasi sistem.
- Kepala Sekolah berfokus pada monitoring dan persetujuan akademik; tidak menjadi operator teknis.
- Guru bertanggung jawab atas keputusan pedagogis dan validasi hasil generator/narasi.
- Semua perubahan penting menggunakan audit trail, kontrol versi, dan pemeriksaan konkurensi.
- Data historis dan dokumen final tidak ditimpa oleh perubahan kurikulum atau tahun ajaran baru.

------------------------------------------------------------------------


------------------------------------------------------------------------

## 28. Catatan Rilis v2.2 dan Konsolidasi v2.3

Rilis v2.3 mengonsolidasikan keputusan D-44 sampai D-48 ke dalam struktur peran, autentikasi, RBAC, sumber peran, dan instruksi implementasi. Ketentuan lama tiga peran dan penggunaan `ADMIN_EMAILS` sebagai satu-satunya sumber Administrator hanya dipertahankan sebagai riwayat keputusan dan tidak lagi menjadi ketentuan operasional.

**Empat peran normatif:**
- `SUPER_ADMIN`: tingkat platform, di luar lembaga.
- `ADMINISTRATOR`: tingkat lembaga.
- `KEPALA_SEKOLAH`: tingkat lembaga.
- `GURU`: tingkat lembaga.

Super Admin tidak memiliki akses baca, pencarian, unduh, ekspor, atau perubahan terhadap data siswa dan data akademik. Pembatasan wajib diterapkan pada server/API, query, ekspor, dan jalur administratif.

O-13 tetap terbuka secara teknis: registri Super Admin lintas instalasi, isolasi tenant, provisioning Administrator dinamis, pengganti `ADMIN_EMAILS`, dan enforcement batas akun harus dirancang serta dibuktikan sebelum implementasi autentikasi/RBAC. Karena itu, rancangan peran telah disetujui tetapi mekanisme teknisnya belum dianggap selesai.

------------------------------------------------------------------------

## 29. Keputusan Tambahan: Super Admin Tingkat Platform (D-44–D-47; dipertahankan pada v2.3)

Keputusan ini memperbarui ketentuan tiga peran pada bagian 2, 5, 6, 8, 23, dan instruksi implementasi.

- TAMS memiliki empat peran: `SUPER_ADMIN`, `ADMINISTRATOR`, `KEPALA_SEKOLAH`, dan `GURU`. `SUPER_ADMIN` berada di luar lembaga pada tingkat platform; tiga peran lainnya berada di tingkat lembaga.
- Super Admin dapat mengelola instalasi/lembaga, konfigurasi awal, akun, penetapan/promosi Administrator, pergantian/pemulihan akses Administrator, kesehatan teknis, dan pembaruan aplikasi.
- Super Admin tidak boleh melihat, mencari, mengunduh, mengekspor, atau mengubah data siswa, data akademik, nilai, raport, maupun dokumen akademik lembaga. Pembatasan ditegakkan pada server/API dan seluruh jalur data.
- Penetapan Administrator harus diverifikasi, dibatasi pada lembaga sasaran, dan dicatat dalam audit log. Administrator lembaga tetap satu per akun dan tidak merangkap peran lain.
- Mekanisme registri platform dan pengelolaan Super Admin lintas instalasi yang terpisah belum diputuskan. Penggantian `ADMIN_EMAILS` sebagai sumber peran Administrator juga belum diputuskan; seluruhnya menjadi O-13 dan harus diselesaikan sebelum implementasi autentikasi/RBAC.
- Keputusan ini tidak mengubah stack teknologi yang telah disetujui dan tidak membuktikan kelayakan teknis. Phase 0 tetap wajib.


------------------------------------------------------------------------

## 30. Keputusan Tambahan: Toolchain Development AI Studio, Antigravity, dan GitHub (D-48)

### 30.1 Pembagian tanggung jawab
- **Google AI Studio Build:** initial build, scaffold, prototyping, preview, dan workflow sinkronisasi proyek.
- **Google Antigravity:** lingkungan development lokal berbantuan agent untuk implementasi lanjutan, refactoring, debugging, dan pengujian. Antigravity bukan runtime aplikasi TAMS.
- **GitHub:** repositori sumber kode kanonis (*single source of truth*) untuk seluruh kode aplikasi dan dokumentasi teknis yang dikelola bersama.
- **Deployment:** tetap menggunakan jalur Google AI Studio/Cloud Run yang telah disetujui, tunduk pada hasil Phase 0 dan batas Starter Tier.

### 30.2 Aturan kolaborasi dan kontrol perubahan
1. Perubahan dikerjakan dalam unit kecil dan dapat ditinjau.
2. Sebelum berpindah lingkungan kerja, perubahan harus disimpan dan disinkronkan melalui GitHub.
3. Jangan mengedit file yang sama secara bersamaan dari AI Studio dan Antigravity.
4. Setiap perubahan penting harus memiliki commit yang dapat ditelusuri; gunakan branch terpisah untuk pekerjaan fitur/perbaikan bila sesuai.
5. Tinjau diff dan jalankan pengujian relevan (lint, build, unit/integration test sesuai ketersediaan) sebelum merge/deployment.
6. Perubahan tidak boleh di-deploy hanya karena agent menyatakan selesai; hasil harus diverifikasi.
7. Secrets, token, private keys, dan kredensial tidak boleh disimpan dalam repository atau ditempelkan ke prompt/log.
8. Semua agent wajib mematuhi Master Framework, khususnya larangan AI runtime, larangan billing, pembatasan akses Super Admin, dan Phase 0.

### 30.3 Batas persetujuan
D-48 menyetujui toolchain development, bukan perubahan stack runtime. React, Node.js, Cloud Run Starter Tier, Firestore, Firebase Authentication, dan Google Drive API tetap mengikuti baseline. D-48 juga tidak menyatakan bahwa sinkronisasi, deployment, atau seluruh integrasi telah berhasil; kemampuan aktual harus diverifikasi saat Phase 0 dan workflow development pertama.


------------------------------------------------------------------------

## 31. Keputusan Tambahan: Pengaturan Kapasitas Akun Lembaga (D-49)

1. Super Admin mengelola batas akun setiap lembaga melalui menu Manajemen Kapasitas Lembaga pada tingkat platform.
2. Batas awal adalah 100 akun terdaftar per lembaga. Nilai ini dapat dinaikkan atau diturunkan oleh Super Admin; angka batas tidak ditanam permanen dalam kode.
3. Administrator hanya dapat mengaktifkan/menambahkan akun Guru dan Kepala Sekolah selama kapasitas tersedia. Validasi dilakukan di server dan harus atomik/transaksional untuk mencegah kelebihan akun akibat permintaan bersamaan.
4. Saat kapasitas penuh, aktivasi/pendaftaran akun baru ditolak. Penurunan batas tidak menghapus atau menonaktifkan akun yang sudah ada; penambahan akun ditahan sampai jumlah akun berada di bawah batas atau batas dinaikkan.
5. Perubahan batas dicatat dalam audit log platform dengan nilai sebelum/sesudah, aktor, waktu, lembaga sasaran, dan alasan.
6. Super Admin hanya mengelola batas dan metadata akun; larangan akses ke data akademik dan data siswa tetap mutlak.
7. Batas akun terdaftar tidak sama dengan kapasitas pengguna bersamaan. Target pengujian adalah 100 akun terdaftar dan uji beban hingga 50 pengguna bersamaan. Kinerja aktual harus dibuktikan pada Phase 0 dan dievaluasi kembali sebelum produksi.
8. Implementasi teknis memerlukan registri platform/control plane yang aman dan isolasi tenant lintas instalasi. Detail tersebut tetap menjadi bagian O-13 dan wajib dibuktikan sebelum implementasi autentikasi/RBAC.
