# TAMS — Changelog

## v2.4 — 17 Desember 2026

**Status:** D-49 disetujui; Phase 0 masih berjalan dan wajib membuktikan desain teknis serta kapasitas.

### Ditambahkan dan diubah
- Menambahkan Manajemen Kapasitas Lembaga pada kewenangan Super Admin.
- Menetapkan batas awal 100 akun terdaftar per lembaga; Super Admin dapat menaikkan atau menurunkan batas melalui konfigurasi, bukan perubahan kode.
- Menetapkan perilaku ketika kapasitas penuh dan ketika batas diturunkan: akun yang sudah ada tidak dihapus otomatis; penambahan/aktivasi baru ditolak sampai kapasitas tersedia.
- Mewajibkan validasi kapasitas di server secara atomik/transaksional untuk mencegah pendaftaran bersamaan melampaui batas.
- Mewajibkan audit perubahan batas akun.
- Membedakan jumlah akun terdaftar dari kapasitas pengguna bersamaan. Target PoC: 100 akun terdaftar dan uji beban hingga 50 pengguna bersamaan.
- Memperluas Phase 0 untuk membuktikan registri/control plane Super Admin, isolasi tenant, provisioning Administrator, kontrol kapasitas, dan uji beban.

### Tidak berubah
- Stack React, Node.js, Cloud Run Starter Tier, Firestore, Firebase Authentication, dan Google Drive API `drive.file`.
- Empat peran dan larangan mutlak Super Admin mengakses data akademik/siswa.
- Prinsip tanpa AI runtime, tanpa billing, serta Phase 0 sebagai gerbang wajib sebelum Phase 1.

### Keputusan
- D-49 disetujui: Super Admin mengelola batas akun per lembaga; batas awal 100 akun terdaftar.
- O-13 tetap terbuka untuk rancangan dan pembuktian teknis control plane lintas instalasi, isolasi tenant, provisioning Administrator, pengganti `ADMIN_EMAILS`, dan enforcement batas akun.

---

# TAMS — Changelog

## v2.3 — 17 Desember 2026

**Status:** Toolchain development disetujui; Phase 0 belum dijalankan/dituntaskan. Google Antigravity telah dipasang oleh pengguna; workflow proyek belum diverifikasi.

### Ditambahkan dan diubah
- Menetapkan Google AI Studio Build untuk initial build, scaffold, prototyping, preview, dan sinkronisasi proyek.
- Menetapkan Google Antigravity sebagai lingkungan development lokal untuk implementasi lanjutan, refactoring, debugging, dan pengujian.
- Menetapkan GitHub sebagai repositori sumber kode kanonis (*single source of truth*) dan pusat version control.
- Mempertahankan deployment pada jalur Google AI Studio/Cloud Run; Antigravity bukan runtime TAMS.
- Menambahkan aturan sinkronisasi antarlingkungan, larangan mengedit file yang sama secara bersamaan, review diff, pengujian sebelum merge/deploy, serta larangan menyimpan secrets di repository.
- Memperbarui instruksi kerja bagi agent AI Studio dan Antigravity agar wajib mematuhi Master Framework.

### Tidak berubah
- Stack runtime React, Node.js, Cloud Run Starter Tier, Firestore, Firebase Authentication, dan Google Drive API `drive.file`.
- Empat peran, batas akses Super Admin, tanpa AI runtime, tanpa billing, serta Phase 0 sebagai gerbang wajib.

### Keputusan
- D-48 disetujui: Google AI Studio + Antigravity + GitHub sebagai toolchain development TAMS.
- D-48 tidak membuktikan koneksi GitHub, sinkronisasi proyek, atau deployment sudah berhasil; semuanya harus diuji.

---

## v2.2 — 17 Desember 2026

**Status:** Rilis dokumentasi keputusan; Phase 0 belum dijalankan/dituntaskan. Implementasi teknis Super Admin belum dimulai.

### Ditambahkan dan dikonsolidasikan
- Menetapkan empat peran dalam dua lingkup: `SUPER_ADMIN` pada tingkat platform; `ADMINISTRATOR`, `KEPALA_SEKOLAH`, dan `GURU` pada tingkat lembaga.
- Menetapkan kewenangan Super Admin untuk mengelola instalasi/lembaga, konfigurasi awal, akun, penetapan/promosi dan pergantian Administrator, pemulihan akses, pemantauan kesehatan teknis, serta pembaruan aplikasi.
- Menetapkan larangan Super Admin mengakses data siswa dan data akademik lembaga melalui baca, pencarian, unduh, ekspor, perubahan, atau jalur maintenance. Penegakan wajib berada di server/API dan seluruh jalur data.
- Menetapkan penetapan Administrator harus terverifikasi, terbatas pada lembaga sasaran, dan tercatat dalam audit log; satu akun tetap hanya memiliki satu peran.
- Memperbarui bagian autentikasi, sumber identitas/peran, RBAC, sumber kebenaran data, tabel keputusan, dan instruksi Google AI Studio agar konsisten dengan empat peran.
- Menandai D-04 (tiga peran) dan D-27 (`ADMIN_EMAILS` sebagai satu-satunya sumber Administrator) sebagai keputusan lama yang digantikan sejauh bertentangan.

### Isu teknis terbuka
- O-13: registri platform Super Admin lintas instalasi, isolasi tenant, provisioning Administrator dinamis, dan pengganti `ADMIN_EMAILS` harus dirancang serta dibuktikan sebelum implementasi autentikasi/RBAC.
- Persetujuan desain Super Admin tidak membuktikan arsitektur lintas instalasi atau isolasi data telah berjalan. Phase 0 tetap menjadi gerbang wajib sebelum Phase 1.

### Tidak berubah
- Stack teknologi, prinsip tanpa AI runtime, tanpa billing, Firestore sebagai database utama, akses data melalui server, dan kewajiban backup/uji pemulihan tetap mengikuti baseline yang disetujui.

---

## v2.1 — 17 Desember 2026

**Status:** Baseline keputusan disetujui; Phase 0 belum dijalankan/dituntaskan.

### Ditambahkan
- Pengelolaan regulasi, versi kurikulum, CP historis, perbandingan versi, dan pelacakan dampak CP terhadap TP/ATP.
- Generator TP berbasis aturan/template, pilihan TP manual, metadata sumber TP, status DRAFT/APPROVED, dan validasi guru.
- Narasi raport individual berbasis TP, asesmen, rubrik, dan bukti belajar; struktur narasi dan snapshot historis.
- Kategori asesmen diagnostik, formatif, sumatif; ketercapaian TP berbasis kombinasi skor, rubrik, dan bukti.
- Penguncian nilai final dan prosedur pembukaan kembali dengan alasan serta audit.
- Proses rollover tahun ajaran, promosi/tinggal kelas, mutasi, dan status siklus siswa.
- Prioritas kalender akademik, jadwal, bank instrumen/rubrik, dan notifikasi dalam aplikasi.
- Penegasan satu instalasi untuk satu jenjang pendidikan yang ditetapkan saat instalasi.

### Diubah
- Arsip sekolah otomatis dihapus dari ruang lingkup. Dokumen berada di Drive pribadi pengguna atau diunduh lokal; guru mengarsipkan manual di luar TAMS bila diperlukan.
- Peran Kepala Sekolah dipertegas sebagai monitoring dan persetujuan akademik, bukan operator teknis/administratif.
- O-01 (arsip sekolah otomatis) dan O-08 (jenjang instalasi) ditutup berdasarkan keputusan pengguna; O-01 ditetapkan tidak, O-08 ditetapkan satu jenjang per instalasi.
- Siklus status siswa diseragamkan menjadi AKTIF, PINDAH MASUK, PINDAH KELUAR, LULUS, TIDAK AKTIF.
- Tahapan implementasi diperbarui untuk mencerminkan modul kurikulum, siklus siswa, asesmen berbasis bukti, dan narasi raport.

### Dipertahankan
- Google AI Studio Build mode, React, Node.js, Cloud Run Starter Tier (kelayakan harus diuji), Firestore, Firebase Authentication, Google Drive `drive.file`.
- Tanpa Apps Script, tanpa AI runtime, tanpa billing, tanpa akses Firestore langsung dari browser.
- Tiga peran operasional lembaga: Administrator, Kepala Sekolah, Guru (ditambah Super Admin tingkat platform berdasarkan rilis v2.2).
- Backup manual dan uji pemulihan sebelum data siswa nyata.
- Phase 0 sebagai gerbang wajib sebelum Phase 1.


### Perubahan teknologi dan jenjang tambahan pada v2.1
- Ruang lingkup build dipersempit dan dikunci pada Google AI Studio Build Mode, React, Node.js/Cloud Run Starter Tier, Firestore, Firebase Authentication, Google Drive API `drive.file`, pustaka npm untuk dokumen, dan XLSX impor/ekspor.
- Teknologi alternatif di luar stack tersebut dihapus sebagai opsi implementasi; penyebutan historis/larangan hanya dipertahankan bila diperlukan untuk menjelaskan keputusan.
- Jenis penugasan guru kini mengikuti jenjang instalasi. Untuk PAUD, `teacherAssignments` hanya mengizinkan `KELAS`; `MAPEL` dan `WALI` tidak ditampilkan dan wajib ditolak oleh validasi server.
- Untuk SD, SMP, dan SMA, jenis penugasan tetap mengikuti baseline; pembatasan khusus selain PAUD belum diputuskan.
- Keputusan tambahan D-38 dan D-39 dicatat sebagai keputusan yang disetujui.

### Klarifikasi teknis tambahan pada v2.1
- Memisahkan penggunaan kuota/kapasitas AI Studio Build saat development dari kuota runtime aplikasi.
- Menegaskan bahwa TAMS runtime tidak memakai kuota token Gemini/API AI selama tidak ada pemanggilan model AI.
- Menegaskan bahwa Cloud Run, Firestore, Firebase Authentication, dan Google Drive API tetap memiliki kuota/limit operasional tersendiri.

## v2.0 — 17 Desember 2026
Baseline arsitektur menggantikan v1.0. Rincian baseline dipertahankan sebagai sumber perubahan.


### Klarifikasi peran, kelompok belajar, raport, dan tata kelola data (D-40–D-43)
- Menegaskan satu akun hanya memiliki satu peran; Administrator tidak dapat sekaligus menjadi Guru. Akun email Administrator institusional tetap ketika personel berganti, dengan prosedur serah-terima dan pengamanan akun.
- Ketentuan penugasan PAUD tetap `KELAS` saja; rincian matriks penugasan SD, SMP, dan SMA belum ditetapkan dan tidak diubah dalam pembaruan ini.
- Menyetujui model kelompok belajar konsisten melalui `academicGroups`, `academicGroupMembers`, `teacherAssignments`, dan `studentClassHistory`, dengan label tampilan sesuai jenjang.
- Menetapkan Guru Kelas/Wali Kelas sebagai penyusun, pengompilasi data dari guru lain, validator, dan finalis raport; Kepala Sekolah melakukan monitoring.
- Memperjelas tata kelola data siswa: unduhan berdasarkan peran/penugasan; penghapusan memerlukan persetujuan Kepala Sekolah dan dilaksanakan Administrator; data operasional per tahun ajaran dibackup pada akhir tahun; akun Guru dinonaktifkan oleh Administrator atas usulan Kepala Sekolah; data sekolah tetap dikelola institusi.
- Menegaskan sekolah/instansi sebagai pihak yang perlu ditetapkan sebagai pengendali data secara kelembagaan. Lama retensi arsip backup setelah akhir tahun ajaran tetap terbuka pada O-10.


### Penambahan tata kelola Super Admin (D-44–D-47)
- Menambahkan `SUPER_ADMIN` sebagai peran tingkat platform di luar lembaga; tiga peran operasional lembaga tetap Administrator, Kepala Sekolah, dan Guru.
- Super Admin dapat mengelola instalasi/lembaga, konfigurasi awal, akun, penetapan/promosi dan pergantian Administrator, pemulihan akses, kesehatan teknis, serta pembaruan aplikasi.
- Menetapkan larangan mutlak akses Super Admin terhadap data siswa, data akademik, nilai, raport, dan dokumen akademik, termasuk baca, pencarian, unduh, ekspor, dan perubahan. Penegakan wajib dilakukan di server/API.
- Penetapan Administrator harus terverifikasi, dibatasi pada lembaga sasaran, dan dicatat dalam audit log; pergantian mengikuti serah-terima.
- Ketentuan lama tiga peran dan Administrator yang semata-mata ditentukan `ADMIN_EMAILS` diperbarui sejauh bertentangan. Arsitektur registri platform lintas instalasi, isolasi tenant, provisioning dinamis, dan pengganti `ADMIN_EMAILS` dicatat sebagai O-13; belum dianggap selesai secara teknis.
