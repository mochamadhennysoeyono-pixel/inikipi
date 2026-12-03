
export const REGULATION_CITATIONS = [
    "<b>JHT (Jaminan Hari Tua):</b> UU No. 40/2004 (SJSN) jo. PP No. 46/2015 — 5,7% total (karyawan 2%, perusahaan 3,7%).",
    "<b>JP (Jaminan Pensiun):</b> PP No. 45/2015 jo. perubahannya — 3% total (karyawan 1%, perusahaan 2%), dari upah dengan batas atas Rp10.547.400/bulan (2026).",
    "<b>JKK & JKM (Kecelakaan Kerja & Kematian):</b> Iuran ditanggung penuh oleh perusahaan. Rincian tarif didasarkan pada PP No. 44/2015, dengan penyesuaian dari PP No. 6/2025 dan Permenaker No. 1/2025.",
    "<b>JKP (Jaminan Kehilangan Pekerjaan):</b> Didanai APBN + rekomposisi sebagian iuran JKK — bukan potongan tambahan baru bagi perusahaan/karyawan (PP No. 6/2025).",
    "<b>BPJS Kesehatan:</b> Perpres No. 82/2018 jo. perubahannya — iuran 5% dari upah (karyawan 1%, perusahaan 4%), batas atas upah Rp12.000.000/bulan.",
    "<b>PTKP (Penghasilan Tidak Kena Pajak):</b> UU No. 7/2021 (UU HPP) — PTKP tahunan TK/0 Rp54.000.000, tambahan Rp4.500.000 per status kawin/tanggungan (maks. 3).",
    "<b>PPh 21 Bulanan (Pegawai Tetap):</b> PP No. 58/2023 jo. PMK No. 168/2023 — Menggunakan Tarif Efektif Rata-rata (TER) bulanan. Tarif ini diterapkan pada penghasilan bruto setiap bulan (selain bulan Desember).",
    "<b>PPh 21 Akhir Tahun (Desember):</b> Perhitungan PPh 21 untuk bulan Desember menggunakan tarif progresif Pasal 17 UU PPh atas total penghasilan kena pajak setahun, lalu dikurangi total PPh 21 yang sudah dipotong pada bulan Januari-November.",
    "<b>Biaya Jabatan:</b> PMK No. 168/2023 — 5% dari penghasilan bruto, maksimal Rp500.000/bulan atau Rp6.000.000/tahun. Digunakan sebagai pengurang dalam perhitungan PPh 21 Masa Pajak Terakhir (Desember).",
    "<b>PPh 21 atas Uang Pesangon:</b> PP No. 68/2009 — Bersifat final dan progresif berlapis (0% s.d. Rp50jt, 5% di atas Rp50-100jt, 15% di atas Rp100-500jt, 25% di atas Rp500jt).",
    "<b>PPh 21 atas Bonus/THR:</b> PMK No. 168/2023 — Bonus (penghasilan tidak teratur) digabungkan ke penghasilan bruto bulan berjalan dan dikenai tarif TER yang berlaku atas total bruto tersebut. Tidak ada lagi perhitungan terpisah.",
    "<b>Insentif PPh 21 DTP:</b> PMK No. 105/2025 — PPh 21 yang terutang dibayarkan tunai oleh pemberi kerja kepada pegawai, bukan disetor ke negara, untuk sektor dan kriteria tertentu.",
];

export const HR_REGULASI = {
    updated: "Juli 2026",
    ptkp: {
        "TK0": { label: "TK/0 - Tidak Kawin, 0 Tanggungan", yearly: 54000000, terCategory: "A" },
        "TK1": { label: "TK/1 - Tidak Kawin, 1 Tanggungan", yearly: 58500000, terCategory: "A" },
        "TK2": { label: "TK/2 - Tidak Kawin, 2 Tanggungan", yearly: 63000000, terCategory: "B" },
        "TK3": { label: "TK/3 - Tidak Kawin, 3 Tanggungan", yearly: 67500000, terCategory: "B" },
        "K0": { label: "K/0 - Kawin, 0 Tanggungan", yearly: 58500000, terCategory: "A" },
        "K1": { label: "K/1 - Kawin, 1 Tanggungan", yearly: 63000000, terCategory: "B" },
        "K2": { label: "K/2 - Kawin, 2 Tanggungan", yearly: 67500000, terCategory: "B" },
        "K3": { label: "K/3 - Kawin, 3 Tanggungan", yearly: 72000000, terCategory: "C" },
    },
    bpjsTK: {
        jht: { employee: 0.02, employer: 0.037 },
        jp: { employee: 0.01, employer: 0.02, cap: 10547400 },
        jkm: { employer: 0.003 },
        jkk: {
            options: [
                { label: "Sangat Rendah", rate: 0.0024 },
                { label: "Rendah", rate: 0.0054 },
                { label: "Sedang", rate: 0.0089 },
                { label: "Tinggi", rate: 0.0127 },
                { label: "Sangat Tinggi", rate: 0.0174 },
            ],
        },
    },
    bpjsKes: {
        rate: { employee: 0.01, employer: 0.04 },
        cap: 12000000,
    },
    ter: {
        A: [
            [5400000, 0.005], [5650000, 0.01], [6000000, 0.015], [6500000, 0.02],
            [7550000, 0.03], [9650000, 0.06], [10900000, 0.08], [13400000, 0.11],
            [17100000, 0.15], [28000000, 0.20], [44000000, 0.25], [Infinity, 0.30],
        ],
        B: [
            [6200000, 0.005], [6600000, 0.01], [7050000, 0.015], [7900000, 0.02],
            [8850000, 0.03], [10200000, 0.06], [11600000, 0.08], [14400000, 0.11],
            [18400000, 0.15], [30000000, 0.20], [47500000, 0.25], [Infinity, 0.30],
        ],
        C: [
            [6600000, 0.005], [7400000, 0.01], [8200000, 0.015], [9200000, 0.02],
            [10550000, 0.03], [11800000, 0.06], [12750000, 0.08], [15450000, 0.11],
            [19850000, 0.15], [32400000, 0.20], [51400000, 0.25], [Infinity, 0.30],
        ]
    }
};
