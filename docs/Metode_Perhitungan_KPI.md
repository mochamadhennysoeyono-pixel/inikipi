# Panduan Setting Metode Perhitungan Apps KIPIAI.ID

Panduan ini digunakan untuk membantu pengguna memahami metode perhitungan KPI pada aplikasi KIPIAI.ID.

Setiap metode memiliki fungsi yang berbeda tergantung jenis indikator dan tujuan pengukuran performa.

Dokumen ini juga dilengkapi dengan contoh real case agar lebih mudah dipahami saat implementasi.

## 1. Target Maksimal

Metode ini digunakan ketika semakin tinggi nilai aktual maka skor akan semakin tinggi. Skor maksimal akan terkunci di 100% sesuai bobot indikator.

**Penggunaan:** Cocok digunakan untuk indikator Sales, Produksi, Achievement, Productivity, dan Output kerja.

### Contoh Real Case - Sales Retail Furniture

**Indikator:** Penjualan Bulanan  
**Target:** Rp100.000.000  
**Bobot:** 30%

| Aktual | Skor |
|---|---:|
| Rp50.000.000 | 15% |
| Rp80.000.000 | 24% |
| Rp100.000.000 | 30% |
| Rp120.000.000 | Tetap 30% |

## 2. Target 0

Metode ini digunakan untuk indikator yang tidak boleh memiliki kesalahan. Jika aktual = 0 maka skor penuh, jika ada kesalahan maka skor menjadi 0.

**Penggunaan:** Cocok digunakan untuk Error, Fraud, Selisih Stock, Kecelakaan Kerja, dan Produk Reject.

### Contoh Real Case - Gudang

**Indikator:** Selisih Stock Gudang  
**Target:** 0  
**Bobot:** 15%

| Aktual | Skor |
|---|---:|
| 0 Selisih | 15% |
| 1 Selisih | 0% |

## 3. Target Minimal

Metode ini digunakan untuk indikator negatif yang masih memiliki batas toleransi. Semakin kecil nilai aktual maka skor semakin tinggi. Jika aktual mendekati target maka skor akan semakin kecil.

**Penggunaan:** Cocok digunakan untuk indikator Komplain, Keterlambatan, dan Error operasional.

### Contoh Real Case - Customer Service

**Indikator:** Jumlah Komplain Customer  
**Target:** 10 Komplain  
**Bobot:** 25%

| Aktual | Skor |
|---|---:|
| 0 Komplain | 25% |
| 2 Komplain | ±21% |
| 5 Komplain | ±12% |
| 10 Komplain | 0% |

## 4. Target Mutlak

Metode ini digunakan ketika aktual harus sama persis dengan target. Jika aktual tidak sama dengan target maka skor menjadi 0.

**Penggunaan:** Cocok digunakan untuk Jadwal, Budget, Planning, dan Compliance tertentu.

### Contoh Real Case - HR Training

**Indikator:** Jumlah Training Bulanan  
**Target:** 4 Sesi  
**Bobot:** 20%

| Aktual | Skor |
|---|---:|
| 4 Sesi | 20% |
| 3 Sesi | 0% |
| 5 Sesi | 0% |

## 5. Target Limit

Metode ini digunakan ketika aktual masih dianggap aman selama berada di dalam batas target. Jika aktual melewati batas maka skor menjadi 0.

**Penggunaan:** Cocok digunakan untuk SLA, Response Time, Safety Limit, dan Toleransi operasional.

### Contoh Real Case - Admin Sales

**Indikator:** Response Chat Customer  
**Target Maksimal:** 10 Menit  
**Bobot:** 20%

| Aktual | Skor |
|---|---:|
| 3 Menit | 20% |
| 8 Menit | 20% |
| 10 Menit | 20% |
| 15 Menit | 0% |

---

Dengan memahami metode perhitungan ini, perusahaan dapat menentukan indikator KPI yang lebih tepat, adil, dan sesuai dengan kebutuhan operasional masing-masing divisi.
