import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface DummyDocumentInput {
  schoolName: string;
  academicYear: string;
  semester: string;
  className: string;
  teacherName: string;
  subject: string;
  studentName: string;
  templateVersion: string;
}

export const DEFAULT_DUMMY_DOC_INPUT: DummyDocumentInput = {
  schoolName: 'SDN Dummy Percontohan 01 (Data Uji Phase 0)',
  academicYear: '2026/2027',
  semester: 'Ganjil',
  className: 'Kelas 4A (Dummy)',
  teacherName: 'Guru Uji Phase 0',
  subject: 'Matematika (Dummy)',
  studentName: 'Siswa Dummy Satu',
  templateVersion: 'TEMPLATE_POC_V1',
};

function sanitizeText(value: unknown, fallback: string, maxLen = 120): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned.slice(0, maxLen) : fallback;
}

export function parseDocumentInput(body: Record<string, unknown> | undefined): DummyDocumentInput {
  return {
    schoolName: sanitizeText(body?.schoolName, DEFAULT_DUMMY_DOC_INPUT.schoolName),
    academicYear: sanitizeText(body?.academicYear, DEFAULT_DUMMY_DOC_INPUT.academicYear, 32),
    semester: sanitizeText(body?.semester, DEFAULT_DUMMY_DOC_INPUT.semester, 24),
    className: sanitizeText(body?.className, DEFAULT_DUMMY_DOC_INPUT.className, 48),
    teacherName: sanitizeText(body?.teacherName, DEFAULT_DUMMY_DOC_INPUT.teacherName, 80),
    subject: sanitizeText(body?.subject, DEFAULT_DUMMY_DOC_INPUT.subject, 80),
    studentName: sanitizeText(body?.studentName, DEFAULT_DUMMY_DOC_INPUT.studentName, 80),
    templateVersion: DEFAULT_DUMMY_DOC_INPUT.templateVersion,
  };
}

/**
 * Deterministic rule-based narrative generator (TAMS A-45 / D-06 — NO AI API)
 */
function buildDeterministicNarrative(input: DummyDocumentInput): {
  capaian: string;
  kekuatan: string;
  areaPeningkatan: string;
  tindakLanjut: string;
} {
  return {
    capaian: `${input.studentName} telah menunjukkan ketercapaian pada Tujuan Pembelajaran dasar ${input.subject} berdasarkan skor asesmen formatif (86) dan rubrik observasi praktik (Baik).`,
    kekuatan: `Menunjukkan ketelitian dalam menyelesaikan soal pemecahan masalah terstruktur pada ${input.className}.`,
    areaPeningkatan: `Perlu latihan tambahan pada soal cerita multi-langkah untuk konsistensi ketepatan penalaran.`,
    tindakLanjut: `Guru memberikan pengayaan bertahap serta pendampingan singkat pada sesi refleksi minggu berikutnya.`,
  };
}

export async function generateDummyDocxBuffer(input: DummyDocumentInput): Promise<Buffer> {
  const narrative = buildDeterministicNarrative(input);
  const generatedAt = new Date().toISOString();

  const makeRow = (label: string, value: string) =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 32, type: WidthType.PERCENTAGE },
          children: [
            new Paragraph({
              children: [new TextRun({ text: label, bold: true, size: 20 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 68, type: WidthType.PERCENTAGE },
          children: [
            new Paragraph({
              children: [new TextRun({ text: value, size: 20 })],
            }),
          ],
        }),
      ],
    });

  const doc = new Document({
    creator: 'TAMS Phase 0 Rule-Based Document Engine (No AI)',
    title: `TAMS Phase 0 PoC DOCX — ${input.studentName}`,
    description: 'Dokumen uji deterministik tanpa pemanggilan AI API.',
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'TAMS — DOKUMEN UJI PHASE 0 (DOCX TANPA AI)',
                bold: true,
                size: 28,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 280 },
            children: [
              new TextRun({
                text: `Template: ${input.templateVersion} | Engine: Rule/Template Deterministik (Zero AI API)`,
                italics: true,
                size: 18,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
              insideVertical: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
            },
            rows: [
              makeRow('Satuan Pendidikan', input.schoolName),
              makeRow('Tahun Ajaran / Semester', `${input.academicYear} — ${input.semester}`),
              makeRow('Kelompok / Kelas', input.className),
              makeRow('Mata Pelajaran', input.subject),
              makeRow('Guru Pengampu', input.teacherName),
              makeRow('Peserta Didik (Dummy)', input.studentName),
              makeRow('Waktu Pembuatan (UTC)', generatedAt),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 320, after: 120 },
            children: [new TextRun({ text: 'Struktur Narasi Raport Berbasis Bukti (A-54)', bold: true, size: 24 })],
          }),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({ text: '1. Capaian Pembelajaran: ', bold: true }),
              new TextRun({ text: narrative.capaian }),
            ],
          }),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({ text: '2. Kekuatan: ', bold: true }),
              new TextRun({ text: narrative.kekuatan }),
            ],
          }),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({ text: '3. Area yang Perlu Ditingkatkan: ', bold: true }),
              new TextRun({ text: narrative.areaPeningkatan }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({ text: '4. Tindak Lanjut: ', bold: true }),
              new TextRun({ text: narrative.tindakLanjut }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Catatan: Dokumen ini adalah artefak uji Phase 0 menggunakan data dummy dan tidak memiliki kekuatan hukum sebelum divalidasi dan disahkan pihak sekolah.',
                italics: true,
                size: 18,
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateDummyPdfBuffer(input: DummyDocumentInput): Promise<Buffer> {
  const narrative = buildDeterministicNarrative(input);
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`TAMS Phase 0 PoC PDF — ${input.studentName}`);
  pdfDoc.setAuthor(input.teacherName);
  pdfDoc.setSubject('Dokumen Uji Deterministik Phase 0 — Zero AI API');
  pdfDoc.setCreator('TAMS Phase 0 Rule-Based Engine (No AI)');

  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  let y = 790;
  const left = 50;

  page.drawText('TAMS — DOKUMEN UJI PHASE 0 (PDF TANPA AI)', {
    x: left,
    y,
    size: 15,
    font: fontBold,
    color: rgb(0.11, 0.23, 0.54),
  });

  y -= 20;
  page.drawText(`Template: ${input.templateVersion} | Generated in-memory via pdf-lib (Zero AI API)`, {
    x: left,
    y,
    size: 9,
    font: fontRegular,
    color: rgb(0.35, 0.35, 0.35),
  });

  y -= 16;
  page.drawLine({
    start: { x: left, y },
    end: { x: 545, y },
    thickness: 1,
    color: rgb(0.82, 0.82, 0.82),
  });

  const metaPairs: Array<[string, string]> = [
    ['Satuan Pendidikan', input.schoolName],
    ['Tahun Ajaran / Semester', `${input.academicYear} — ${input.semester}`],
    ['Kelompok / Kelas', input.className],
    ['Mata Pelajaran', input.subject],
    ['Guru Pengampu', input.teacherName],
    ['Peserta Didik (Dummy)', input.studentName],
    ['Timestamp (UTC)', new Date().toISOString()],
  ];

  y -= 24;
  for (const [label, value] of metaPairs) {
    page.drawText(`${label}:`, { x: left, y, size: 10, font: fontBold, color: rgb(0.12, 0.12, 0.12) });
    page.drawText(value, { x: left + 150, y, size: 10, font: fontRegular, color: rgb(0.15, 0.15, 0.15) });
    y -= 18;
  }

  y -= 14;
  page.drawText('Narasi Raport Deterministik Berbasis Bukti (A-54)', {
    x: left,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.11, 0.23, 0.54),
  });
  y -= 20;

  const sections: Array<[string, string]> = [
    ['1. Capaian Pembelajaran', narrative.capaian],
    ['2. Kekuatan', narrative.kekuatan],
    ['3. Area Peningkatan', narrative.areaPeningkatan],
    ['4. Tindak Lanjut', narrative.tindakLanjut],
  ];

  for (const [heading, body] of sections) {
    page.drawText(heading, { x: left, y, size: 10, font: fontBold, color: rgb(0.12, 0.12, 0.12) });
    y -= 15;
    for (const line of wrapText(body, 82)) {
      page.drawText(line, { x: left + 12, y, size: 10, font: fontRegular, color: rgb(0.2, 0.2, 0.2) });
      y -= 14;
    }
    y -= 8;
  }

  y -= 16;
  page.drawText(
    'Artefak uji Phase 0 (data dummy). Tidak memerlukan token AI atau penyimpanan disk permanen.',
    {
      x: left,
      y,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.45, 0.45, 0.45),
    }
  );

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
