import type { PedagogicalKnowledgeBaseState } from '../../types/pedagogicalKb';

export function createDefaultKnowledgeBase(): PedagogicalKnowledgeBaseState {
  return {
    version: 'KB-ID-2026.1',
    updatedAt: '17 Jul 2026 · 08:00',
    pedagogicalDisclaimer:
      'Taksonomi Bloom Revisi dan SOLO pada Basis Pengetahuan ini merupakan referensi analisis pedagogis lokal, bukan penentu tunggal kualitas Tujuan Pembelajaran dan tidak menggantikan pertimbangan profesional guru.',
    verbDictionary: [
      // C1 - Mengingat (Unistructural / Dasar)
      {
        id: 'verb-mengidentifikasi',
        verb: 'mengidentifikasi',
        aliases: ['mengenali', 'menyebutkan', 'menunjukkan'],
        bloomLevel: 'C1',
        soloLevel: 'UNISTRUCTURAL',
        domain: 'KOGNITIF',
        complexity: 'DASAR',
        prerequisiteHint: 'Pengenalan kosakata dasar dan konsep awal materi',
      },
      {
        id: 'verb-membaca',
        verb: 'membaca',
        aliases: ['melafalkan', 'menyimak'],
        bloomLevel: 'C1',
        soloLevel: 'UNISTRUCTURAL',
        domain: 'KETERAMPILAN',
        complexity: 'DASAR',
        prerequisiteHint: 'Keterampilan literasi atau numerasi permulaan',
      },
      {
        id: 'verb-menulis',
        verb: 'menulis',
        aliases: ['mencatat', 'menuliskan'],
        bloomLevel: 'C2',
        soloLevel: 'UNISTRUCTURAL',
        domain: 'KETERAMPILAN',
        complexity: 'DASAR',
        prerequisiteHint: 'Kemampuan mengenali simbol dan struktur dasar',
      },
      // C2 - Memahami (Multistructural / Dasar-Menengah)
      {
        id: 'verb-memahami',
        verb: 'memahami',
        aliases: ['menjelaskan', 'menguraikan', 'mendeskripsikan'],
        bloomLevel: 'C2',
        soloLevel: 'MULTISTRUCTURAL',
        domain: 'KOGNITIF',
        complexity: 'DASAR',
        prerequisiteHint: 'Identifikasi unsur atau ciri utama dari topik yang dipelajari',
      },
      {
        id: 'verb-membandingkan',
        verb: 'membandingkan',
        aliases: ['membedakan', 'mengelompokkan', 'mengklasifikasikan'],
        bloomLevel: 'C2',
        soloLevel: 'RELATIONAL',
        domain: 'KOGNITIF',
        complexity: 'MENENGAH',
        prerequisiteHint: 'Pemahaman karakteristik masing-masing objek yang dibandingkan',
      },
      {
        id: 'verb-mengurutkan',
        verb: 'mengurutkan',
        aliases: ['menyusun urutan', 'menata'],
        bloomLevel: 'C2',
        soloLevel: 'MULTISTRUCTURAL',
        domain: 'KOGNITIF',
        complexity: 'DASAR',
        prerequisiteHint: 'Pemahaman nilai atau posisi relatif antarunsur',
      },
      // C3 - Menerapkan (Multistructural-Relational / Menengah)
      {
        id: 'verb-menentukan',
        verb: 'menentukan',
        aliases: ['menghitung', 'mengoperasikan', 'menyelesaikan'],
        bloomLevel: 'C3',
        soloLevel: 'MULTISTRUCTURAL',
        domain: 'KOGNITIF',
        complexity: 'MENENGAH',
        prerequisiteHint: 'Pemahaman konsep dasar dan prosedur operasi terkait',
      },
      {
        id: 'verb-melakukan',
        verb: 'melakukan',
        aliases: ['mempraktikkan', 'menerapkan', 'menggunakan'],
        bloomLevel: 'C3',
        soloLevel: 'MULTISTRUCTURAL',
        domain: 'KETERAMPILAN',
        complexity: 'MENENGAH',
        prerequisiteHint: 'Pemahaman langkah prosedural dan alat/media yang digunakan',
      },
      {
        id: 'verb-mengukur',
        verb: 'mengukur',
        aliases: ['mengestimasi', 'menaksir'],
        bloomLevel: 'C3',
        soloLevel: 'MULTISTRUCTURAL',
        domain: 'KETERAMPILAN',
        complexity: 'MENENGAH',
        prerequisiteHint: 'Pengenalan satuan ukur dan cara membaca alat ukur',
      },
      // C4 - Menganalisis (Relational / Lanjut)
      {
        id: 'verb-menganalisis',
        verb: 'menganalisis',
        aliases: ['menelaah', 'mengaitkan', 'menyelidiki', 'menafsirkan'],
        bloomLevel: 'C4',
        soloLevel: 'RELATIONAL',
        domain: 'KOGNITIF',
        complexity: 'LANJUT',
        prerequisiteHint: 'Penguasaan konsep komponen materi dan penerapannya',
      },
      {
        id: 'verb-komposisi',
        verb: 'melakukan komposisi dan dekomposisi',
        aliases: ['mengurai', 'menyusun kembali'],
        bloomLevel: 'C4',
        soloLevel: 'RELATIONAL',
        domain: 'KOGNITIF',
        complexity: 'MENENGAH',
        prerequisiteHint: 'Pemahaman nilai tempat dan hubungan antarbagian',
      },
      // C5 - Mengevaluasi (Relational-Extended Abstract / Lanjut)
      {
        id: 'verb-mengevaluasi',
        verb: 'mengevaluasi',
        aliases: ['menilai', 'menyimpulkan', 'membuktikan'],
        bloomLevel: 'C5',
        soloLevel: 'EXTENDED_ABSTRACT',
        domain: 'KOGNITIF',
        complexity: 'LANJUT',
        prerequisiteHint: 'Kemampuan menganalisis bukti atau hubungan antarkonsep',
      },
      // C6 - Mencipta (Extended Abstract / Lanjut)
      {
        id: 'verb-merancang',
        verb: 'merancang',
        aliases: ['membuat', 'menciptakan', 'menyusun karya', 'menyajikan'],
        bloomLevel: 'C6',
        soloLevel: 'EXTENDED_ABSTRACT',
        domain: 'KETERAMPILAN',
        complexity: 'LANJUT',
        prerequisiteHint: 'Penguasaan konsep, prosedur, dan hasil analisis permasalahan',
      },
      // Sikap / Karakter
      {
        id: 'verb-meneladani',
        verb: 'meneladani',
        aliases: ['bersikap', 'menunjukkan sikap', 'menghargai', 'melestarikan'],
        bloomLevel: 'C3',
        soloLevel: 'RELATIONAL',
        domain: 'SIKAP',
        complexity: 'MENENGAH',
        prerequisiteHint: 'Pemahaman nilai moral, norma sosial, atau konteks budaya setempat',
      },
    ],
    competencyPatterns: [
      {
        id: 'pat-std-operasional',
        name: 'Pola Baku Kompetensi + Materi + Konteks',
        complexity: 'DASAR',
        domain: 'KOGNITIF',
        template:
          'Peserta didik mampu {verb} {material}{contextSuffix} secara tepat.',
        description:
          'Rumusan langsung dan terukur untuk penguasaan konsep atau keterampilan dasar.',
      },
      {
        id: 'pat-penerapan-kontekstual',
        name: 'Pola Penerapan Kontekstual',
        complexity: 'MENENGAH',
        domain: 'KETERAMPILAN',
        template:
          'Melalui kegiatan eksplorasi terbimbing, peserta didik mampu {verb} {material}{contextSuffix} dengan benar.',
        description:
          'Menekankan aktivitas praktik dan konteks nyata di lingkungan belajar.',
      },
      {
        id: 'pat-analisis-relasional',
        name: 'Pola Analisis & Pemecahan Masalah',
        complexity: 'LANJUT',
        domain: 'KOGNITIF',
        template:
          'Peserta didik mampu {verb} {material}{contextSuffix} serta menjelaskan alasan atau keterkaitannya secara runtut.',
        description:
          'Mendorong penalaran relasional dan argumentasi berbasis bukti.',
      },
      {
        id: 'pat-sikap-karakter',
        name: 'Pola Internalisasi Sikap & Nilai',
        complexity: 'MENENGAH',
        domain: 'SIKAP',
        template:
          'Peserta didik mampu {verb} {material}{contextSuffix} secara konsisten dalam interaksi belajar sehari-hari.',
        description:
          'Digunakan untuk elemen CP yang memuat pembiasaan sikap atau karakter.',
      },
    ],
    materialPatterns: [
      {
        id: 'mat-konteks-kehidupan',
        label: 'Konteks Kehidupan & Lingkungan',
        markerKeywords: [
          'dalam kehidupan sehari-hari',
          'di lingkungan keluarga',
          'di lingkungan sekitar',
          'sesuai kearifan lokal',
          'dalam bentuk cetak atau elektronik',
          'dari media audio',
        ],
        scopeHint: 'Konteks penerapan autentik di sekitar peserta didik',
      },
      {
        id: 'mat-batasan-numerik',
        label: 'Batasan Rentang & Satuan',
        markerKeywords: [
          'sampai 100',
          'sampai 1.000',
          'sampai 10.000',
          'menggunakan satuan baku',
          'menggunakan satuan tidak baku',
          'cm, m',
        ],
        scopeHint: 'Batasan cakupan numerik atau satuan pengukuran resmi CP',
      },
      {
        id: 'mat-operasi-prosedur',
        label: 'Objek Operasi & Prosedur',
        markerKeywords: [
          'penjumlahan',
          'pengurangan',
          'perkalian',
          'pembagian',
          'nilai tempat',
          'siklus hidup',
          'bagian tubuh',
          'sumber dan bentuk energi',
          'pesan lisan',
          'aksara daerah',
        ],
        scopeHint: 'Unit materi spesifik yang dapat dipecah menjadi TP terpisah',
      },
    ],
    indicatorPatterns: [
      {
        id: 'ind-c1',
        bloomLevel: 'C1',
        domain: 'KOGNITIF',
        template:
          'Dapat menyebutkan atau mengenali unsur utama dari {material} dengan benar.',
      },
      {
        id: 'ind-c2',
        bloomLevel: 'C2',
        domain: 'KOGNITIF',
        template:
          'Dapat menjelaskan kembali konsep {material} menggunakan bahasa sendiri atau contoh konkret.',
      },
      {
        id: 'ind-c3',
        bloomLevel: 'C3',
        domain: 'KOGNITIF',
        template:
          'Dapat menyelesaikan latihan atau persoalan kontekstual terkait {material} secara mandiri.',
      },
      {
        id: 'ind-c3-ket',
        bloomLevel: 'C3',
        domain: 'KETERAMPILAN',
        template:
          'Dapat mendemonstrasikan langkah kerja terkait {material} sesuai prosedur yang diamati guru.',
      },
      {
        id: 'ind-c4',
        bloomLevel: 'C4',
        domain: 'KOGNITIF',
        template:
          'Dapat menguraikan hubungan sebab-akibat atau membandingkan unsur pada {material} secara logis.',
      },
      {
        id: 'ind-c5',
        bloomLevel: 'C5',
        domain: 'KOGNITIF',
        template:
          'Dapat menilai ketepatan solusi atau menarik simpulan terkait {material} berdasarkan bukti.',
      },
      {
        id: 'ind-c6',
        bloomLevel: 'C6',
        domain: 'KETERAMPILAN',
        template:
          'Dapat menghasilkan rancangan atau produk sederhana terkait {material} sesuai kriteria tugas.',
      },
      {
        id: 'ind-sikap',
        bloomLevel: 'C3',
        domain: 'SIKAP',
        template:
          'Menunjukkan perilaku sesuai nilai {material} dalam observasi kegiatan kelas.',
      },
    ],
    complexityRules: [
      {
        level: 'DASAR',
        label: 'Dasar (Fondasi Konsep)',
        bloomLevels: ['C1', 'C2'],
        soloLevels: ['UNISTRUCTURAL', 'MULTISTRUCTURAL'],
        sequencingWeight: 1,
        guidance:
          'Ditempatkan pada awal alur belajar untuk membangun pemahaman konsep dan kosakata kunci.',
      },
      {
        level: 'MENENGAH',
        label: 'Menengah (Penerapan & Keterampilan)',
        bloomLevels: ['C2', 'C3'],
        soloLevels: ['MULTISTRUCTURAL', 'RELATIONAL'],
        sequencingWeight: 2,
        guidance:
          'Ditempatkan setelah konsep dasar dikuasai untuk melatih penerapan prosedural dan perbandingan.',
      },
      {
        level: 'LANJUT',
        label: 'Lanjut (Analisis, Evaluasi, & Kreasi)',
        bloomLevels: ['C4', 'C5', 'C6'],
        soloLevels: ['RELATIONAL', 'EXTENDED_ABSTRACT'],
        sequencingWeight: 3,
        guidance:
          'Ditempatkan pada tahap akhir untuk penalaran mendalam, pemecahan masalah, atau karya kontekstual.',
      },
    ],
    learningProgressionRules: [
      {
        id: 'prog-1',
        fromComplexity: 'DASAR',
        toComplexity: 'MENENGAH',
        ruleLabel: 'Pengenalan Konsep → Penerapan Terbimbing',
        prerequisiteTemplate:
          'Peserta didik telah mengenal dan memahami konsep dasar {material}.',
      },
      {
        id: 'prog-2',
        fromComplexity: 'MENENGAH',
        toComplexity: 'LANJUT',
        ruleLabel: 'Penerapan Prosedural → Analisis & Keterkaitan',
        prerequisiteTemplate:
          'Peserta didik mampu menerapkan prosedur dasar terkait {material} pada contoh sederhana.',
      },
      {
        id: 'prog-3',
        fromComplexity: 'DASAR',
        toComplexity: 'LANJUT',
        ruleLabel: 'Pemahaman Fakta → Penarikan Simpulan Kontekstual',
        prerequisiteTemplate:
          'Peserta didik mampu mengidentifikasi unsur utama {material} sebelum menganalisis hubungannya.',
      },
    ],
    validatedExamples: [
      {
        id: 'ex-mtk-b-01',
        subjectCode: 'MTK',
        phase: 'Fase B',
        element: 'Bilangan',
        complexity: 'DASAR',
        bloomLevel: 'C2',
        soloLevel: 'MULTISTRUCTURAL',
        formulation:
          'Peserta didik mampu membaca, menulis, dan menentukan nilai tempat bilangan cacah sampai 10.000 dengan benar.',
        indicator:
          'Dapat menuliskan lambang dan nama bilangan serta menguraikan ribuan, ratusan, puluhan, dan satuan.',
        validationNote: 'Tervalidasi KKG SD — sesuai BSKAP 2024 Fase B.',
      },
      {
        id: 'ex-ipas-b-01',
        subjectCode: 'IPAS',
        phase: 'Fase B',
        element: 'Pemahaman IPAS',
        complexity: 'LANJUT',
        bloomLevel: 'C4',
        soloLevel: 'RELATIONAL',
        formulation:
          'Peserta didik mampu menganalisis hubungan antara bentuk serta fungsi bagian tubuh manusia dan menyajikannya melalui bagan sederhana.',
        indicator:
          'Dapat mengaitkan struktur organ pancaindra/gerak dengan fungsinya dalam aktivitas sehari-hari.',
        validationNote: 'Tervalidasi tim kurikulum — siap diturunkan ke ATP.',
      },
      {
        id: 'ex-bind-a-01',
        subjectCode: 'BIND',
        phase: 'Fase A',
        element: 'Menyimak',
        complexity: 'DASAR',
        bloomLevel: 'C2',
        soloLevel: 'UNISTRUCTURAL',
        formulation:
          'Peserta didik mampu menyimak teks aural sederhana dan menceritakan kembali pesan utamanya secara lisan.',
        indicator:
          'Dapat menjawab 3 pertanyaan isi teks yang dibacakan guru dengan tepat.',
        validationNote: 'Tervalidasi guru kelas I–II — ramah literasi awal.',
      },
    ],
  };
}
