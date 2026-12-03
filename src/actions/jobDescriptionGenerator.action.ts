
'use server';

import { defineAction, generate } from '@genkit-ai/core';
import { geminiPro } from '@genkit-ai/google-genai';
import { z } from 'zod';

// Match the input schema from the reference file exactly
const identitySchema = z.object({
  nama_id: z.string().describe('Nama jabatan dalam Bahasa Indonesia, cth: Manajer HR'),
  nama_en: z.string().optional().describe('Nama jabatan dalam Bahasa Inggris, cth: HR Manager'),
  industri: z.string().describe('Industri perusahaan, cth: Manufaktur'),
  fungsi: z.string().optional().describe('Fungsi atau departemen, cth: Human Capital'),
  lokasi: z.string().optional().describe('Unit Kerja / Lokasi, cth: Kantor Pusat, Jakarta'),
  grade: z.string().optional().describe('Band / Grade Saat Ini, cth: Band 5 / Manager'),
  rumpun: z.string().optional().describe('Rumpun Jabatan, cth: People & Culture'),
  atasan: z.string().optional().describe('Jabatan Atasan Langsung, cth: HR Director'),
  status: z.string().optional().describe('Status Jabatan, cth: Struktural, memimpin fungsi Human Capital'),
  tanggal: z.string().optional().describe('Tanggal Penyusunan, cth: 8 Juli 2024'),
  disusun: z.string().optional().describe('Penyusun, cth: Tim Compensation & Benefits'),
  ditinjau: z.string().optional().describe('Peninjau (HR), cth: HR Director'),
});

// Expanded output schema to match all 15 sections of the reference document
const jobDescriptionSchema = z.object({
  purpose: z.string().describe('Bagian II: Tujuan Jabatan (Job Purpose). Satu paragraf ringkas.'),
  org: z.object({
    reports_to: z.string().describe('Melapor kepada'),
    direct_reports: z.string().describe('Bawahan Langsung'),
    indirect_reports: z.string().describe('Bawahan Tidak Langsung'),
    total_team: z.string().describe('Total Tim'),
    peers: z.string().describe('Jabatan Setara'),
    note: z.string().optional().describe('Catatan tambahan untuk struktur organisasi'),
  }).describe('Bagian III: Struktur Organisasi'),
  dimensions: z.array(z.object({
    dimension: z.string().describe('Nama dimensi, cth: Anggaran Operasional, Volume Produksi'),
    direct: z.string().describe('Ukuran dampak langsung, cth: Rp 10 Miliar/tahun'),
    indirect: z.string().describe('Ukuran dampak tidak langsung, cth: Rp 50 Miliar/tahun'),
  })).describe('Bagian IV: Dimensi Jabatan'),
  responsibilities: z.array(z.object({
    area: z.string().describe('Area tanggung jawab utama'),
    activities: z.string().describe('Uraian aktivitas utama'),
    kpi: z.string().describe('Key Performance Indicators (KPI)'),
    time_pct: z.string().describe('Estimasi persentase waktu'),
  })).describe('Bagian V: Tanggung Jawab Utama'),
 knowhow: z.object({
    technical: z.string().describe('Keahlian Teknis / Spesialis'),
    managerial: z.string().describe('Keahlian Manajerial'),
    human_relations: z.string().describe('Keahlian Hubungan Antarmanusia'),
  }).describe('Bagian VI: Pengetahuan & Keahlian (Know-How)'),
  problem_solving: z.object({
    thinking_environment: z.string().describe('Lingkungan Berpikir'),
    thinking_challenge: z.string().describe('Tantangan Berpikir'),
    examples: z.array(z.string()).describe('Contoh Masalah Khas yang dihadapi'),
  }).describe('Bagian VII: Pemecahan Masalah'),
  accountability: z.object({
    freedom_to_act: z.string().describe('Kebebasan Bertindak'),
    nature_of_impact: z.string().describe('Sifat Dampak'),
    magnitude: z.string().describe('Besaran Dampak'),
  }).describe('Bagian VIII: Akuntabilitas'),
  impact_innovation_comm: z.object({
      impact: z.string().describe('Dampak (menurut Mercer/WTW)'),
      innovation: z.string().describe('Inovasi (menurut Mercer/WTW)'),
      communication: z.string().describe('Komunikasi & Pengaruh (menurut Mercer/WTW)'),
  }).describe('Bagian IX: Dampak, Inovasi & Komunikasi'),
  risk: z.array(z.object({
      type: z.string().describe('Jenis Risiko, cth: Finansial, Operasional'),
      description: z.string().describe('Uraian risiko'),
      control: z.string().describe('Tingkat Kendali terhadap risiko'),
  })).describe('Bagian X: Risiko'),
  relationships: z.object({
      internal: z.array(z.object({ party: z.string(), purpose: z.string(), frequency: z.string() })).describe('Hubungan kerja internal'),
      external: z.array(z.object({ party: z.string(), purpose: z.string(), frequency: z.string() })).describe('Hubungan kerja eksternal'),
  }).describe('Bagian XI: Hubungan Kerja'),
  qualifications: z.object({
      education: z.string().describe('Pendidikan Minimal'),
      experience: z.string().describe('Pengalaman Kerja Minimal'),
      certification: z.string().optional().describe('Sertifikasi / Lisensi'),
      language: z.string().optional().describe('Bahasa'),
      technical_competencies: z.array(z.string()).describe('List kompetensi teknis (hard skills)'),
      behavioral_competencies: z.array(z.string()).describe('List kompetensi perilaku (soft skills)'),
  }).describe('Bagian XII: Kualifikasi Jabatan'),
  working_conditions: z.object({
      mobility: z.string().describe('Mobilitas / Perjalanan Dinas'),
      work_pattern: z.string().describe('Pola Kerja, cth: 5 hari kerja, 2 hari libur'),
      special: z.string().describe('Kondisi Khusus, cth: Bekerja di ketinggian'),
  }).describe('Bagian XIII: Kondisi Kerja'),
});

export const generateFullJobDescriptionAction = defineAction({
  name: 'generateFullJobDescription',
  inputSchema: identitySchema,
  outputSchema: jobDescriptionSchema,
}, async (identity) => {
  
  const prompt = `
    ANDA ADALAH KONSULTAN HR EXPERT.
    Tugas Anda adalah membuat Job Description (Uraian Jabatan) yang SANGAT DETAIL, profesional, dan siap untuk proses Job Evaluation (kompatibel dengan metodologi Hay/Korn Ferry, Mercer IPE, WTW GGS).

    BERDASARKAN INFORMASI JABATAN INI:
    - Nama Jabatan: ${identity.nama_id}
    - Industri: ${identity.industri}
    - Melapor ke: ${identity.atasan || 'N/A'}
    - Grade/Level: ${identity.grade || 'N/A'}
    - Fungsi/Departemen: ${identity.fungsi || 'N/A'}

    HASILKAN OUTPUT JSON LENGKAP dengan struktur yang diminta. Buat konten yang realistis, mendalam, dan relevan dengan jabatan di industri tersebut. Berikan jawaban dalam Bahasa Indonesia.

    STRUKTUR JSON YANG HARUS DIHASILKAN:

    1.  **purpose**: Paragraf tujuan jabatan.
    2.  **org**: Struktur organisasi.
    3.  **dimensions**: 2-3 dimensi finansial/non-finansial (cth: Anggaran, Jumlah Pelanggan, Volume Produksi).
    4.  **responsibilities**: 5-7 tanggung jawab utama. Total % waktu harus mendekati 100%.
    5.  **knowhow**: Penjelasan untuk 3 sub-faktor (Teknis, Manajerial, Hubungan Antarmanusia).
    6.  **problem_solving**: Penjelasan untuk 2 sub-faktor (Lingkungan & Tantangan Berpikir) dan 2-3 contoh masalah konkret.
    7.  **accountability**: Penjelasan untuk 3 sub-faktor (Kebebasan Bertindak, Sifat & Besaran Dampak).
    8.  **impact_innovation_comm**: Penjelasan untuk 3 faktor Mercer/WTW (Dampak, Inovasi, Komunikasi).
    9.  **risk**: 1-2 contoh risiko utama yang dihadapi.
    10. **relationships**: Masing-masing 2-3 contoh hubungan Internal dan Eksternal.
    11. **qualifications**: Detail kualifikasi, termasuk 5-7 kompetensi teknis dan 5-7 kompetensi perilaku.
    12. **working_conditions**: Detail kondisi kerja.

    Pastikan hasil output HANYA berupa JSON yang valid tanpa teks atau markdown tambahan.
  `;

  const llmResponse = await generate({
    model: geminiPro,
    prompt: prompt,
    output: { schema: jobDescriptionSchema },
    config: {
      temperature: 0.4, // Lower temperature for more consistent, structured output
    },
  });

  return llmResponse.output();
});
