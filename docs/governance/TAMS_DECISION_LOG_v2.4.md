# TAMS — Decision Log

**Dokumen terkait:** TAMS Master Framework v2.4  
**Tanggal pencatatan:** 17 Desember 2026  
**Status:** A-17 sampai A-56 dan D-38 sampai D-49 disetujui pengguna; D-01 sampai D-37 dipertahankan kecuali bagian yang secara eksplisit digantikan oleh keputusan berikutnya.

## Prinsip pencatatan
- Keputusan yang disetujui menjadi ketentuan normatif Master Framework v2.4.
- Persetujuan desain tidak berarti kelayakan teknis telah terbukti. Phase 0 tetap wajib.
- Keputusan teknis yang belum diputuskan tetap berada di bagian 24 Master Framework.

## Keputusan kurikulum dan regulasi
| ID | Keputusan | Status |
|---|---|---|
| A-17 | Modul Pengelolaan Kurikulum dan Regulasi tersedia. | DISETUJUI |
| A-18 | Administrator mengelola metadata regulasi, versi kurikulum, dan master CP; bukan keputusan pedagogis. | DISETUJUI |
| A-19 | CP dapat diinput manual dan diimpor melalui XLSX tervalidasi. | DISETUJUI |
| A-20 | Setiap CP/kurikulum menyimpan sumber regulasi dan identitas versi. | DISETUJUI |
| A-21 | Versi lama CP dipertahankan; tidak dihapus saat ada pembaruan. | DISETUJUI |
| A-22 | TAMS menyediakan perbandingan antarversi CP. | DISETUJUI |
| A-23 | Perubahan CP ditelusuri dampaknya terhadap TP/ATP; tidak menimpa data historis. | DISETUJUI |
| A-24 | Guru meninjau dan menyesuaikan TP/ATP yang terdampak. | DISETUJUI |
| A-25 | Guru menyetujui TP; Kepala Sekolah memantau dan dapat meminta revisi, bukan menyetujui setiap TP satu per satu. | DISETUJUI |
| A-26 | Perubahan CP tidak otomatis menimpa TP/ATP/RPM lama. | DISETUJUI |
| A-27 | Perubahan master dan review kurikulum memiliki audit trail. | DISETUJUI |
| A-28 | Sekolah menetapkan/adopsi versi kurikulum yang digunakan; riwayat adopsi disimpan. | DISETUJUI |

## Keputusan penyusunan TP
| ID | Keputusan | Status |
|---|---|---|
| A-29 | Penyusunan TP menggunakan rule/template engine tanpa AI runtime. | DISETUJUI |
| A-30 | Tidak ada Gemini/OpenAI/model AI/API AI sebagai ketergantungan runtime. | DISETUJUI |
| A-31 | Bank kata kerja operasional dan pola TP dibedakan menurut jenjang. | DISETUJUI |
| A-32 | Generator dapat memberikan beberapa alternatif draf TP. | DISETUJUI |
| A-33 | Guru dapat mengedit, menambah, mengurutkan, dan menghapus TP yang belum dipakai. | DISETUJUI |
| A-34 | Setiap TP tertaut ke CP dan versi kurikulum. | DISETUJUI |
| A-35 | TP hasil generator tetap DRAFT sampai disetujui guru. | DISETUJUI |
| A-36 | Perubahan CP tidak menimpa TP historis. | DISETUJUI |
| A-37 | Pola penyusunan mendukung PAUD, SD, SMP, SMA; satu instalasi hanya satu jenjang. | DISETUJUI |

## Keputusan TP manual dan narasi raport
| ID | Keputusan | Status |
|---|---|---|
| A-38 | Guru dapat menyusun TP manual tanpa generator. | DISETUJUI |
| A-39 | Sumber TP dicatat: GENERATED, MANUAL, atau COMBINED. | DISETUJUI |
| A-40 | Guru dapat menyunting, menambah, mengurutkan, dan menghapus TP yang belum digunakan; TP historis direferensikan tidak dihapus fisik. | DISETUJUI |
| A-41 | TP manual wajib tertaut ke CP dan versi kurikulum. | DISETUJUI |
| A-42 | Status TP minimal DRAFT dan APPROVED; penggunaan operasional mengikuti status. | DISETUJUI |
| A-43 | Narasi raport didasarkan pada TP yang diajarkan dan bukti hasil asesmen. | DISETUJUI |
| A-44 | Hasil asesmen dipetakan ke TP untuk menentukan ketercapaian. | DISETUJUI |
| A-45 | Narasi dihasilkan dengan aturan/template deterministik, tanpa AI API. | DISETUJUI |
| A-46 | Narasi bersifat individual per siswa. | DISETUJUI |
| A-47 | Guru menyunting/memvalidasi narasi sebelum publikasi. | DISETUJUI |
| A-48 | Narasi dan data raport final disimpan sebagai snapshot historis; tidak berubah otomatis ketika CP/TP diperbarui. | DISETUJUI |

## Keputusan tahun ajaran, siswa, asesmen, dan fitur
| ID | Keputusan | Status |
|---|---|---|
| A-49 | Administrator menyiapkan tahun ajaran baru dan menjalankan promosi/tinggal kelas/mutasi dengan validasi dan penanganan pengecualian; Kepala Sekolah memantau dan memberi persetujuan akademik sesuai kebijakan. | DISETUJUI |
| A-50 | Status siswa: AKTIF, PINDAH MASUK, PINDAH KELUAR, LULUS, TIDAK AKTIF. | DISETUJUI |
| A-51 | Kategori asesmen: diagnostik, formatif, sumatif. | DISETUJUI |
| A-52 | Ketercapaian TP berdasarkan kombinasi skor, rubrik, dan bukti belajar. | DISETUJUI |
| A-53 | Nilai dapat diinput manual/diimpor, diaudit, dikunci saat final; perubahan final perlu reopen dengan alasan dan audit. | DISETUJUI |
| A-54 | Struktur narasi: capaian, kekuatan, area yang perlu ditingkatkan, tindak lanjut. | DISETUJUI |
| A-55 | MVP mencakup kalender, jadwal, bank instrumen/rubrik, notifikasi; kehadiran dan bank konten luas ditunda; integrasi Dapodik/e-Rapor fase lanjutan. | DISETUJUI |
| A-56 | Dokumen disimpan pada Drive pribadi pengguna; tidak ada otomasi salin ke arsip sekolah; guru mengarsipkan manual di luar TAMS bila perlu. | DISETUJUI |

## Keputusan teknologi dan konfigurasi jenjang tambahan
| ID | Keputusan | Status |
|---|---|---|
| D-38 | Ruang lingkup teknologi implementasi dikunci pada Google AI Studio Build Mode, React, Node.js/Cloud Run Starter Tier, Firestore, Firebase Authentication, Google Drive API `drive.file`, pustaka npm dokumen, dan XLSX impor/ekspor. Teknologi alternatif di luar daftar bukan opsi build. | DISETUJUI |
| D-39 | Jenis penugasan `teacherAssignments` dibatasi oleh jenjang instalasi. Khusus PAUD hanya `KELAS`; `MAPEL` dan `WALI` tidak tersedia dan ditolak validasi server. | DISETUJUI |
| D-40 | Setiap akun hanya memiliki satu peran; tidak ada Administrator yang sekaligus menjadi Guru. Akun email Administrator adalah akun institusional tetap; pergantian personel melalui serah-terima resmi. | DISETUJUI |
| D-41 | Model kelompok belajar memakai `academicGroups`, `academicGroupMembers`, `teacherAssignments`, dan `studentClassHistory`; label tampilan mengikuti jenjang. | DISETUJUI |
| D-42 | Guru Kelas/Wali Kelas menyusun, mengompilasi, memvalidasi, dan memfinalisasi raport. Guru lain memasukkan data asesmen; Kepala Sekolah memonitor tanpa persetujuan final wajib pada alur standar. | DISETUJUI |
| D-43 | Data siswa dapat diunduh oleh Administrator, Kepala Sekolah, dan Guru sesuai lingkup akses. Penghapusan/perubahan status penting memerlukan persetujuan Kepala Sekolah; Administrator melaksanakan. Data operasional dikelola per tahun ajaran dan dibackup pada akhir tahun. | DISETUJUI |

## Keputusan baseline yang tetap berlaku
D-01 sampai D-37 pada baseline terdahulu tetap berlaku kecuali bagian yang secara eksplisit diperbarui oleh A-17 sampai A-56 dan D-44 sampai D-47 dalam Master Framework v2.2. D-04 dan D-27 berstatus digantikan sejauh bertentangan. Termasuk: satu peran per akun, tanpa Administrator yang sekaligus Guru, tanpa Apps Script, Firestore sebagai sumber data utama, XLSX hanya impor/ekspor, Drive `drive.file`, tanpa AI runtime, tanpa billing, serta gerbang Phase 0.

## Isu yang tetap terbuka
- O-02, O-03, O-04: dibuktikan pada Phase 0.
- O-05: formula raport, bobot, skala, rubrik, ambang ketercapaian ditetapkan sekolah sebelum Phase 7/8.
- O-06: hubungan/import dari Dapodik/e-Rapor ditentukan sebelum fase integrasi; integrasi langsung tidak masuk MVP.
- O-07: akun pemilik proyek dan tata kelola akses.
- O-09: format impor tetap XLSX untuk MVP.
- O-10: lama retensi backup setelah akhir tahun ajaran, dasar pemrosesan, pemberitahuan privasi, dan prosedur penghapusan sesuai UU PDP harus ditetapkan instansi sebelum data nyata.
- O-11: mode simpan Drive default tetap “tanya setiap kali”.
- O-12: kuota dan kelayakan Starter Tier diverifikasi ulang pada Phase 0 dan sebelum deployment.

## Batas persetujuan
Persetujuan A-17 sampai A-56 menyetujui rancangan fungsional/aturan produk. Persetujuan ini tidak mengesahkan klaim kuota Starter Tier, tidak membuktikan Google Picker/Drive token flow berjalan, tidak mengesahkan formula nilai yang belum diputuskan sekolah, dan tidak memberi izin melompati Phase 0.


## Penegasan tata kelola dan batas keputusan D-40–D-43
- Akun email Administrator institusional dipertahankan saat personel berganti. Serah-terima, 2SV, pemulihan akun, dan identitas penanggung jawab harus didokumentasikan. Penggunaan satu akun bersama memiliki keterbatasan atribusi individu pada audit log; catatan serah-terima menjadi kontrol tambahan, bukan pengganti identitas personal.
- Secara kelembagaan, sekolah/instansi perlu ditetapkan sebagai pengendali data pribadi. Tiga peran aplikasi memiliki tanggung jawab operasional sesuai akses, bukan otomatis menjadi pengendali hukum masing-masing.
- Siklus satu tahun ajaran adalah periode data operasional. Penghapusan arsip tidak otomatis terjadi saat tahun ajaran berganti; retensi backup setelah tahun ajaran masih terbuka pada O-10.


## Keputusan tambahan: Super Admin tingkat platform
| ID | Keputusan | Status |
|---|---|---|
| D-44 | Menambahkan `SUPER_ADMIN` sebagai peran tingkat platform di luar lembaga. TAMS memiliki empat peran: SUPER_ADMIN, ADMINISTRATOR, KEPALA_SEKOLAH, dan GURU; tiga peran terakhir adalah peran operasional lembaga. | DISETUJUI |
| D-45 | Super Admin berwenang mengelola instalasi/lembaga, konfigurasi awal, akun, penetapan/promosi Administrator, pergantian/pemulihan akses Administrator, kesehatan teknis, dan pembaruan aplikasi. Penetapan Administrator harus terverifikasi, terbatas pada lembaga sasaran, dan diaudit. | DISETUJUI |
| D-46 | Super Admin dilarang mengakses dengan cara apa pun data siswa, data akademik, nilai, raport, dan dokumen akademik lembaga, termasuk melihat, mencari, mengunduh, mengekspor, atau mengubahnya. Pembatasan wajib ditegakkan di server/API dan seluruh jalur data. | DISETUJUI |
| D-47 | Super Admin terpisah dari akun lembaga; satu akun hanya memiliki satu peran. Administrator lembaga tidak merangkap Guru/Kepala Sekolah dan pergantian Administrator mengikuti serah-terima serta audit. | DISETUJUI |
| D-48 | Toolchain development menggunakan Google AI Studio untuk initial build/preview, Google Antigravity untuk local engineering, dan GitHub sebagai repositori sumber kode kanonis. Runtime/deployment tetap menggunakan stack TAMS yang disetujui. | DISETUJUI |

## Isu teknis terbuka akibat D-44–D-47
- O-13: registri platform Super Admin lintas instalasi, isolasi tenant, provisioning Administrator dinamis, dan pengganti `ADMIN_EMAILS` harus dirancang serta diuji sebelum implementasi autentikasi/RBAC. Keputusan ini tidak boleh ditafsirkan sebagai izin membuat Super Admin dapat mengakses data akademik.
- D-44–D-47 memperbarui ketentuan baseline tiga peran dan Administrator melalui `ADMIN_EMAILS` sejauh bertentangan. Detail implementasi `ADMIN_EMAILS` belum diputuskan sampai O-13 selesai.

## Status keputusan lama yang diperbarui pada v2.2
- **D-04 (tiga peran)**: DIGANTIKAN. Struktur normatif menjadi empat peran: SUPER_ADMIN pada tingkat platform; ADMINISTRATOR, KEPALA_SEKOLAH, dan GURU pada tingkat lembaga (D-44).
- **D-27 (`ADMIN_EMAILS` sebagai satu-satunya sumber Administrator)**: DIGANTIKAN sejauh bertentangan dengan penetapan Administrator oleh Super Admin. `ADMIN_EMAILS` tidak boleh menjadi satu-satunya sumber otoritatif untuk provisioning dinamis; desain penggantinya masih terbuka pada O-13.
- **D-40** tetap berlaku untuk pemisahan satu akun/satu peran dan larangan Administrator merangkap Guru. Ketentuan akun Administrator institusional tetap dan serah-terima tetap berlaku; penetapan/penggantian Administrator kini berada dalam kewenangan platform Super Admin sesuai D-45 dan D-47.

## Catatan rilis v2.2
Rilis ini mengonsolidasikan D-44 sampai D-47 ke dalam Master Framework. Batas akses Super Admin merupakan keputusan normatif, sedangkan registri platform lintas instalasi, isolasi tenant, provisioning dinamis, dan pengganti `ADMIN_EMAILS` belum terbukti secara teknis (O-13). Phase 0 tetap wajib.


## Keputusan toolchain development (D-48)
- Google AI Studio Build digunakan untuk initial build, scaffold, prototyping, preview, dan sinkronisasi proyek.
- Google Antigravity digunakan sebagai lingkungan development lokal untuk implementasi lanjutan, refactoring, debugging, dan pengujian.
- GitHub menjadi repositori sumber kode kanonis (*single source of truth*) dan pusat version control antarlingkungan.
- Deployment tetap melalui jalur Google AI Studio/Cloud Run sesuai baseline dan hasil Phase 0; Antigravity bukan runtime TAMS.
- Perubahan harus kecil, dapat ditinjau, disinkronkan sebelum berpindah lingkungan, diuji, dan tidak boleh mengandung secrets di repository. Jangan mengedit file yang sama secara bersamaan dari dua lingkungan.
- D-48 mengubah toolchain development, bukan stack runtime, prinsip tanpa AI runtime, batas Starter Tier, atau gerbang Phase 0.

## Catatan rilis v2.3
Rilis v2.3 menambahkan toolchain Google AI Studio + Google Antigravity + GitHub. Pengguna telah mengonfirmasi bahwa Antigravity sudah terpasang. Status instalasi lokal tersebut merupakan konteks operasional; kelayakan sinkronisasi proyek, workflow GitHub, build, dan deployment tetap perlu diverifikasi pada tahap awal.


## Keputusan kapasitas akun lembaga (D-49)
| ID | Keputusan | Status |
|---|---|---|
| D-49 | Super Admin memiliki kewenangan mengatur batas akun per lembaga melalui Manajemen Kapasitas Lembaga. Batas awal 100 akun terdaftar per lembaga dan dapat dinaikkan/diturunkan tanpa mengubah kode. Administrator hanya dapat mengaktifkan/menambahkan akun Guru dan Kepala Sekolah jika kapasitas tersedia. Penolakan saat penuh, penurunan batas tanpa penghapusan akun lama, validasi atomik untuk mencegah race condition, serta audit perubahan wajib diterapkan. Batas akun bukan kapasitas pengguna bersamaan; Phase 0 menguji hingga 100 akun dan beban hingga 50 pengguna bersamaan. Larangan Super Admin mengakses data akademik tetap mutlak. | DISETUJUI |

## Pembaruan isu terbuka O-13
O-13 tetap terbuka untuk rancangan dan pembuktian teknis: registri/control plane Super Admin lintas instalasi, isolasi tenant, provisioning Administrator dinamis, pengganti `ADMIN_EMAILS`, serta enforcement batas akun per lembaga. Persetujuan D-49 menetapkan kebijakan produk dan kewenangan, tetapi tidak menganggap desain teknis lintas instalasi sudah selesai. Seluruhnya wajib dibuktikan pada Phase 0 sebelum implementasi autentikasi/RBAC.

## Catatan rilis v2.4
Rilis v2.4 menambahkan D-49: Super Admin mengatur batas akun per lembaga, dengan konfigurasi awal 100 akun. Target pengujian kapasitas dibedakan antara 100 akun terdaftar dan hingga 50 pengguna bersamaan. D-49 tidak mengubah stack teknologi, prinsip tanpa AI runtime, tanpa billing, atau larangan akses Super Admin terhadap data akademik.
