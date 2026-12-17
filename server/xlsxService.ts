import ExcelJS from 'exceljs';

export const TEMPLATE_VERSION = 'TAMS_STUDENT_IMPORT_V1';

export const TEMPLATE_COLUMNS = [
  'nisn',
  'nis',
  'nama_lengkap',
  'jenis_kelamin',
  'tempat_lahir',
  'tanggal_lahir',
  'agama',
  'alamat',
  'rt',
  'rw',
  'desa_kelurahan',
  'kecamatan',
  'kabupaten_kota',
  'provinsi',
  'kode_pos',
  'nama_ayah',
  'nama_ibu',
  'nama_wali',
  'nomor_hp_orang_tua',
  'email_orang_tua',
  'tahun_masuk',
  'catatan',
] as const;

export const FORBIDDEN_V1_COLUMNS = ['kelas_awal', 'status_siswa', 'kebutuhan_khusus'] as const;

export type ImportRowStatus = 'VALID' | 'DUPLICATE' | 'INVALID' | 'NEEDS_REVIEW';

export interface ValidatedStudentRow {
  rowNumber: number;
  status: ImportRowStatus;
  assignedStatus: 'AKTIF';
  nisn: string;
  nama_lengkap: string;
  jenis_kelamin: string;
  tanggal_lahir: string;
  tahun_masuk: string;
  errors: string[];
}

export interface XlsxImportReport {
  templateVersion: string;
  headerValid: boolean;
  headerErrors: string[];
  totalDataRows: number;
  skippedEmptyRows: number;
  counts: {
    VALID: number;
    DUPLICATE: number;
    INVALID: number;
    NEEDS_REVIEW: number;
  };
  rows: ValidatedStudentRow[];
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

function normalizeCellString(cellValue: ExcelJS.CellValue): string {
  if (cellValue === null || cellValue === undefined) return '';
  if (cellValue instanceof Date) {
    return cellValue.toISOString().slice(0, 10);
  }
  if (typeof cellValue === 'object') {
    if ('text' in cellValue && typeof cellValue.text === 'string') {
      return cellValue.text.trim();
    }
    if ('result' in cellValue && cellValue.result !== undefined) {
      return String(cellValue.result).trim();
    }
    return '';
  }
  return String(cellValue).trim();
}

export async function generateStudentTemplateXlsx(includeDummyRows = true): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TAMS Phase 0 PoC';
  workbook.created = new Date();

  const metaSheet = workbook.addWorksheet('_META');
  metaSheet.addRow(['key', 'value']);
  metaSheet.addRow(['template_version', TEMPLATE_VERSION]);
  metaSheet.addRow(['generated_mode', 'IN_MEMORY_NO_AI']);

  const sheet = workbook.addWorksheet('DATA_SISWA');
  sheet.addRow([...TEMPLATE_COLUMNS]);

  // Force text format on NISN column to preserve leading zeros (TAMS §10.3 & §21.4)
  sheet.getColumn(1).numFmt = '@';

  if (includeDummyRows) {
    const dummyRows: Array<Record<string, string>> = [
      {
        nisn: '0012345678',
        nis: '2026001',
        nama_lengkap: 'Siswa Dummy Satu',
        jenis_kelamin: 'L',
        tempat_lahir: 'Kota Dummy',
        tanggal_lahir: '2014-05-12',
        agama: 'Islam',
        nama_ibu: 'Ibu Dummy Satu',
        email_orang_tua: 'wali.dummy1@example.test',
        tahun_masuk: '2026',
        catatan: 'Baris dummy valid dengan NISN nol di depan',
      },
      {
        nisn: '0012345679',
        nis: '2026002',
        nama_lengkap: 'Siswa Dummy Dua',
        jenis_kelamin: 'P',
        tempat_lahir: 'Kota Dummy',
        tanggal_lahir: '2014-08-21',
        agama: 'Kristen',
        nama_ibu: 'Ibu Dummy Dua',
        email_orang_tua: 'wali.dummy2@example.test',
        tahun_masuk: '2026',
        catatan: 'Baris dummy valid kedua',
      },
      {
        nisn: '0012345678',
        nis: '2026003',
        nama_lengkap: 'Siswa Dummy Duplikat NISN',
        jenis_kelamin: 'L',
        tanggal_lahir: '2014-03-10',
        nama_ibu: 'Ibu Dummy Tiga',
        tahun_masuk: '2026',
        catatan: 'Uji deteksi duplikasi NISN',
      },
      {
        nisn: '',
        nis: '2026004',
        nama_lengkap: 'Siswa Dummy Tanpa NISN',
        jenis_kelamin: 'P',
        tanggal_lahir: '2014-11-02',
        nama_ibu: 'Ibu Dummy Empat',
        tahun_masuk: '2026',
        catatan: 'Uji NISN kosong pertama',
      },
      {
        nisn: '',
        nis: '2026005',
        nama_lengkap: 'Siswa Dummy Tanpa NISN',
        jenis_kelamin: 'P',
        tanggal_lahir: '2014-11-02',
        nama_ibu: 'Ibu Dummy Empat',
        tahun_masuk: '2026',
        catatan: 'Uji NEEDS_REVIEW tanpa NISN (nama+tgl_lahir+nama_ibu sama)',
      },
      {
        nisn: '0099999999',
        nis: '2026006',
        nama_lengkap: '',
        jenis_kelamin: 'X',
        tanggal_lahir: '2014-02-30',
        email_orang_tua: 'bukan-email',
        tahun_masuk: '26',
        catatan: 'Uji baris tidak valid (nama kosong, gender salah, tanggal salah, tahun salah)',
      },
    ];

    dummyRows.forEach((rowObj, idx) => {
      if (idx === 3) {
        // Insert an intermediate blank row to verify blank rows are safely skipped on import
        sheet.addRow([]);
      }
      sheet.addRow(TEMPLATE_COLUMNS.map((col) => rowObj[col] ?? ''));
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function validateUploadedXlsxBuffer(buffer: Buffer): Promise<XlsxImportReport> {
  // Verify ZIP/XLSX magic signature (PK)
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    return {
      templateVersion: 'UNKNOWN',
      headerValid: false,
      headerErrors: ['File bukan arsip XLSX yang valid (signature ZIP tidak cocok).'],
      totalDataRows: 0,
      skippedEmptyRows: 0,
      counts: { VALID: 0, DUPLICATE: 0, INVALID: 0, NEEDS_REVIEW: 0 },
      rows: [],
    };
  }

  const workbook = new ExcelJS.Workbook();
  // exceljs accepts Node Buffer directly at runtime; cast avoids TS Buffer<ArrayBufferLike> variance in Node 22
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const headerErrors: string[] = [];

  // 1. Validate _META template version
  const metaSheet = workbook.getWorksheet('_META');
  let detectedVersion = 'MISSING';
  if (metaSheet) {
    metaSheet.eachRow((row) => {
      const k = normalizeCellString(row.getCell(1).value);
      const v = normalizeCellString(row.getCell(2).value);
      if (k === 'template_version') {
        detectedVersion = v;
      }
    });
  }
  if (detectedVersion !== TEMPLATE_VERSION) {
    headerErrors.push(
      `Versi template tidak sesuai. Diharapkan '${TEMPLATE_VERSION}', ditemukan '${detectedVersion}'.`
    );
  }

  // 2. Validate DATA_SISWA sheet and headers
  const dataSheet = workbook.getWorksheet('DATA_SISWA') ?? workbook.worksheets[0];
  if (!dataSheet) {
    headerErrors.push('Worksheet DATA_SISWA tidak ditemukan.');
    return {
      templateVersion: detectedVersion,
      headerValid: false,
      headerErrors,
      totalDataRows: 0,
      skippedEmptyRows: 0,
      counts: { VALID: 0, DUPLICATE: 0, INVALID: 0, NEEDS_REVIEW: 0 },
      rows: [],
    };
  }

  const headerRow = dataSheet.getRow(1);
  const headers: string[] = [];
  for (let i = 1; i <= headerRow.cellCount; i++) {
    headers.push(normalizeCellString(headerRow.getCell(i).value).toLowerCase());
  }

  for (const forbidden of FORBIDDEN_V1_COLUMNS) {
    if (headers.includes(forbidden)) {
      headerErrors.push(
        `Kolom terlarang '${forbidden}' terdeteksi (TAMS §11.2 melarang kelas_awal, status_siswa, dan kebutuhan_khusus pada MVP).`
      );
    }
  }

  const requiredHeaders = ['nisn', 'nama_lengkap', 'jenis_kelamin', 'tahun_masuk'];
  for (const reqHeader of requiredHeaders) {
    if (!headers.includes(reqHeader)) {
      headerErrors.push(`Header wajib '${reqHeader}' hilang.`);
    }
  }

  if (headerErrors.length > 0) {
    return {
      templateVersion: detectedVersion,
      headerValid: false,
      headerErrors,
      totalDataRows: 0,
      skippedEmptyRows: 0,
      counts: { VALID: 0, DUPLICATE: 0, INVALID: 0, NEEDS_REVIEW: 0 },
      rows: [],
    };
  }

  const colIndex = new Map<string, number>();
  headers.forEach((h, idx) => colIndex.set(h, idx + 1));

  const getField = (row: ExcelJS.Row, key: string): string => {
    const idx = colIndex.get(key);
    if (!idx) return '';
    return normalizeCellString(row.getCell(idx).value);
  };

  const seenNisn = new Set<string>();
  const seenNoNisnKeys = new Set<string>();
  const rows: ValidatedStudentRow[] = [];
  const counts = { VALID: 0, DUPLICATE: 0, INVALID: 0, NEEDS_REVIEW: 0 };
  let skippedEmptyRows = 0;

  for (let r = 2; r <= dataSheet.rowCount; r++) {
    const row = dataSheet.getRow(r);
    const values = headers.map((_, idx) => normalizeCellString(row.getCell(idx + 1).value));
    if (values.every((v) => v === '')) {
      skippedEmptyRows++;
      continue;
    }

    const nisn = getField(row, 'nisn');
    const namaLengkap = getField(row, 'nama_lengkap');
    const jenisKelamin = getField(row, 'jenis_kelamin').toUpperCase();
    const tanggalLahir = getField(row, 'tanggal_lahir');
    const namaIbu = getField(row, 'nama_ibu');
    const emailOrtu = getField(row, 'email_orang_tua');
    const tahunMasuk = getField(row, 'tahun_masuk');

    const errors: string[] = [];

    if (!namaLengkap) {
      errors.push('nama_lengkap wajib diisi.');
    }
    if (jenisKelamin !== 'L' && jenisKelamin !== 'P') {
      errors.push("jenis_kelamin harus bernilai 'L' atau 'P'.");
    }
    if (!/^\d{4}$/.test(tahunMasuk) || Number(tahunMasuk) < 1990 || Number(tahunMasuk) > 2099) {
      errors.push('tahun_masuk harus berupa angka 4 digit valid.');
    }
    if (nisn && !/^\d{6,15}$/.test(nisn)) {
      errors.push('nisn harus berupa teks angka 6–15 digit.');
    }
    if (tanggalLahir && !isValidIsoDate(tanggalLahir)) {
      errors.push('tanggal_lahir tidak valid (format wajib YYYY-MM-DD).');
    }
    if (emailOrtu && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailOrtu)) {
      errors.push('Format email_orang_tua tidak valid.');
    }

    let status: ImportRowStatus = 'VALID';

    if (errors.length > 0) {
      status = 'INVALID';
    } else if (nisn) {
      if (seenNisn.has(nisn)) {
        status = 'DUPLICATE';
        errors.push(`Duplikasi NISN terdeteksi dalam batch (${nisn}).`);
      } else {
        seenNisn.add(nisn);
      }
    } else {
      const compositeKey = `${namaLengkap.toLowerCase()}|${tanggalLahir}|${namaIbu.toLowerCase()}`;
      if (seenNoNisnKeys.has(compositeKey)) {
        status = 'NEEDS_REVIEW';
        errors.push('Kemungkinan duplikasi tanpa NISN (nama + tanggal_lahir + nama_ibu sama).');
      } else {
        seenNoNisnKeys.add(compositeKey);
      }
    }

    counts[status]++;
    rows.push({
      rowNumber: r,
      status,
      assignedStatus: 'AKTIF',
      nisn,
      nama_lengkap: namaLengkap,
      jenis_kelamin: jenisKelamin,
      tanggal_lahir: tanggalLahir,
      tahun_masuk: tahunMasuk,
      errors,
    });
  }

  return {
    templateVersion: detectedVersion,
    headerValid: true,
    headerErrors: [],
    totalDataRows: rows.length,
    skippedEmptyRows,
    counts,
    rows,
  };
}
