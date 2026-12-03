REBUILD & FIX OKR CALCULATION ENGINE
Audit dan perbaiki seluruh logic perhitungan OKR / Key Result pada aplikasi.
Jangan langsung mengubah code. Audit terlebih dahulu logic yang saat ini digunakan, temukan function calculation, validation, dan seluruh tempat yang menggunakan score. Setelah memahami existing architecture, implementasikan logic baru di bawah ini tanpa merusak fitur OKR yang sudah berjalan.
________________________________________
1. CALCULATION ENGINE
Aplikasi harus memiliki tepat 6 calculation engine:
HIGHER_IS_BETTER
LOWER_IS_BETTER
ZERO_IS_BEST
EXACT_TARGET
MAXIMUM_LIMIT
MINIMUM_LIMIT
Jangan menyamakan keenam engine tersebut. Masing-masing memiliki logic perhitungan yang berbeda.
________________________________________
2. ATURAN UTAMA ACTUAL / ACHIEVEMENT
Actual adalah hasil nyata dari lapangan.
Actual TIDAK BOLEH dibatasi agar selalu berada di antara Baseline dan Target.
Hapus validation seperti:
Baseline <= Actual <= Target
atau:
Target <= Actual <= Baseline
Actual harus tetap valid walaupun:
•	lebih kecil dari Baseline
•	sama dengan Baseline
•	berada di antara Baseline dan Target
•	sama dengan Target
•	lebih baik dari Target
•	lebih buruk dari Baseline
Contoh:
Baseline = 20%
Target   = 10%

Actual = 8%   → VALID
Actual = 15%  → VALID
Actual = 20%  → VALID
Actual = 25%  → VALID
Jangan mengubah Actual untuk menyesuaikan Score.
Actual tetap merupakan nilai aktual sebenarnya.
________________________________________
3. HIGHER_IS_BETTER
Definisi
Semakin tinggi Actual, semakin baik.
Digunakan ketika KR ingin meningkatkan nilai.
Requirement
Baseline < Target
Formula
Raw Score =
(Actual - Baseline)
/
(Target - Baseline)
× 100
Contoh
Baseline = 60
Target   = 80
Actual	Raw Score
60	0%
70	50%
80	100%
90	150%
50	-50%
Actual 90 dan Actual 50 tetap VALID.
________________________________________
4. LOWER_IS_BETTER
Definisi
Semakin rendah Actual, semakin baik.
Engine ini mengukur improvement dari Baseline menuju Target.
Requirement
Baseline > Target
Formula
Raw Score =
(Baseline - Actual)
/
(Baseline - Target)
× 100
Contoh
Baseline = 20%
Target   = 10%
Actual	Raw Score
20%	0%
15%	50%
10%	100%
8%	120%
25%	-50%
Actual 8% harus VALID, karena lebih baik dari Target.
Actual 25% juga harus VALID, karena merupakan hasil aktual meskipun performanya buruk.
________________________________________
5. ZERO_IS_BEST
Definisi
Nilai ideal adalah 0.
Semakin dekat Actual ke 0, semakin baik.
Requirement
Baseline > 0
Target = 0
Formula
Raw Score =
(Baseline - Actual)
/
Baseline
× 100
Contoh
Baseline = 20
Target   = 0
Actual	Raw Score
20	0%
15	25%
10	50%
5	75%
0	100%
Jangan menggunakan:
Actual / Target
karena Target = 0 dan akan menyebabkan division by zero.
________________________________________
6. EXACT_TARGET
Definisi
Nilai ideal harus tepat sama dengan Target.
Semakin jauh dari Target, semakin buruk.
Baik lebih rendah maupun lebih tinggi dari Target sama-sama merupakan deviasi.
Formula
BaselineDeviation =
ABS(Baseline - Target)

ActualDeviation =
ABS(Actual - Target)

Raw Score =
(1 - ActualDeviation / BaselineDeviation)
× 100
Score minimum adalah 0%.
Contoh
Baseline = 80
Target   = 100
Actual	Raw Score
80	0%
90	50%
100	100%
110	50%
120	0%
Actual 110 tidak lebih baik dari 100.
________________________________________
7. MAXIMUM_LIMIT
Definisi
Target adalah batas maksimum yang diperbolehkan.
Ini BUKAN improvement dari Baseline menuju Target.
Rule:
Actual <= Target → ACHIEVED
Actual > Target  → NOT_ACHIEVED
Baseline tidak diperlukan untuk menentukan hasil.
Contoh: CASH ON BUDGET
KR     = Cash on Budget
Target = 100%
Artinya:
Pengeluaran tidak boleh melebihi 100% budget.
Actual	Status
80%	ACHIEVED
90%	ACHIEVED
95%	ACHIEVED
100%	ACHIEVED
101%	NOT_ACHIEVED
110%	NOT_ACHIEVED
120%	NOT_ACHIEVED
Default Score
IF Actual <= Target:
    Score = 100%
ELSE:
    Score = 0%
Jangan menggunakan Baseline dalam formula Maximum Limit.
________________________________________
8. MINIMUM_LIMIT
Definisi
Target adalah batas minimum yang harus dicapai.
Rule:
Actual >= Target → ACHIEVED
Actual < Target  → NOT_ACHIEVED
Baseline tidak diperlukan untuk menentukan hasil.
Contoh
KR     = Cash Reserve
Target = 100 juta
Actual	Status
80 juta	NOT_ACHIEVED
90 juta	NOT_ACHIEVED
100 juta	ACHIEVED
110 juta	ACHIEVED
150 juta	ACHIEVED
Default Score
IF Actual >= Target:
    Score = 100%
ELSE:
    Score = 0%
________________________________________
9. RINGKASAN 6 ENGINE
Engine	Logic
HIGHER_IS_BETTER	Semakin tinggi semakin baik
LOWER_IS_BETTER	Semakin rendah semakin baik + improvement
ZERO_IS_BEST	Semakin dekat ke 0 semakin baik
EXACT_TARGET	Semakin dekat ke Target semakin baik
MAXIMUM_LIMIT	Actual tidak boleh melewati Target
MINIMUM_LIMIT	Actual tidak boleh berada di bawah Target
________________________________________
10. BASELINE
Baseline wajib untuk:
HIGHER_IS_BETTER
LOWER_IS_BETTER
ZERO_IS_BEST
EXACT_TARGET
Baseline tidak diperlukan sebagai dasar scoring untuk:
MAXIMUM_LIMIT
MINIMUM_LIMIT
Untuk kedua engine tersebut, Target adalah threshold, bukan titik akhir improvement.
________________________________________
11. RAW SCORE VS FINAL SCORE
Pisahkan:
Raw Score
dan:
Final Score
Contoh:
Baseline = 20%
Target   = 10%
Actual   = 8%
LOWER_IS_BETTER:
Raw Score = 120%
Jika aplikasi menggunakan score maksimum 100%:
Final Score = 100%
Tetapi:
Actual tetap = 8%
Jangan mengubah Actual menjadi 10%.
Gunakan konsep:
Final Score = clamp(Raw Score, 0, 100)
kecuali aplikasi memang sudah memiliki konfigurasi overachievement.
________________________________________
12. EDGE CASE
Tangani dengan aman:
Actual kosong
Actual = null
Jangan otomatis menganggap:
Score = 0%
Bedakan antara:
Belum ada actual
dan:
Actual menghasilkan score 0%
Gunakan status yang sesuai dengan architecture existing.
Division by zero
Tidak boleh menghasilkan:
NaN
Infinity
atau menyebabkan aplikasi crash.
Negative score
Raw Score boleh negatif.
Final Score dapat di-clamp menjadi 0%.
Overachievement
Actual yang lebih baik dari Target tetap valid.
________________________________________
13. SINGLE SOURCE OF TRUTH
Audit seluruh codebase dan pastikan tidak ada calculation logic yang berbeda antara:
•	input achievement
•	detail KR
•	dashboard
•	summary
•	progress indicator
•	reporting
•	frontend
•	backend
•	Firestore
Jangan sampai satu halaman menggunakan formula berbeda dengan halaman lain.
Buat atau gunakan satu calculation engine sebagai single source of truth.
Contoh konsep:
calculateKRScore({
    method,
    baseline,
    target,
    actual,
    tolerance
})
Sesuaikan dengan architecture existing.
Function harus menghasilkan hasil calculation yang konsisten, minimal mencakup:
rawScore
finalScore
status
method
baseline
target
actual
Jangan membuat duplikasi formula di banyak component.
________________________________________
14. VALIDATION BERDASARKAN ENGINE
Jangan menggunakan universal validation:
Actual harus berada di antara Baseline dan Target
Gunakan validation sesuai engine.
HIGHER_IS_BETTER
Baseline < Target
LOWER_IS_BETTER
Baseline > Target
ZERO_IS_BEST
Baseline > 0
Target = 0
EXACT_TARGET
Baseline != Target
Jika Baseline = Target, jangan melakukan division by zero.
MAXIMUM_LIMIT
Target wajib ada.
Baseline optional.
Actual tidak dibatasi oleh Target.
MINIMUM_LIMIT
Target wajib ada.
Baseline optional.
Actual tidak dibatasi oleh Target.
________________________________________
15. TOLERANCE
Jangan otomatis memasukkan Tolerance ke dalam semua formula.
Tolerance hanya digunakan jika business rule memang mendefinisikan tolerance.
Contoh:
Cash on Budget
Target = 100%
Artinya:
Actual <= 100% → Achieved
Jangan mengubahnya menjadi:
Target = 100%
Tolerance = 10%
Actual <= 110% → Achieved
kecuali memang secara eksplisit business rule aplikasi menyatakan demikian.
________________________________________
16. TEST CASE WAJIB
Setelah implementasi, test seluruh engine.
HIGHER_IS_BETTER
Baseline = 60
Target = 80

60 → 0%
70 → 50%
80 → 100%
90 → 150%
50 → -50%
LOWER_IS_BETTER
Baseline = 20
Target = 10

20 → 0%
15 → 50%
10 → 100%
8  → 120%
25 → -50%
ZERO_IS_BEST
Baseline = 20
Target = 0

20 → 0%
15 → 25%
10 → 50%
5  → 75%
0  → 100%
EXACT_TARGET
Baseline = 80
Target = 100

80  → 0%
90  → 50%
100 → 100%
110 → 50%
120 → 0%
MAXIMUM_LIMIT
Target = 100

80  → ACHIEVED → 100%
90  → ACHIEVED → 100%
100 → ACHIEVED → 100%
101 → NOT_ACHIEVED → 0%
110 → NOT_ACHIEVED → 0%
MINIMUM_LIMIT
Target = 100

80  → NOT_ACHIEVED → 0%
90  → NOT_ACHIEVED → 0%
100 → ACHIEVED → 100%
110 → ACHIEVED → 100%
120 → ACHIEVED → 100%
________________________________________
17. CASH ON BUDGET — WAJIB BERHASIL
Test khusus:
Method = MAXIMUM_LIMIT
Target = 100%
Expected:
Actual 80%  → ACHIEVED
Actual 90%  → ACHIEVED
Actual 95%  → ACHIEVED
Actual 100% → ACHIEVED
Actual 105% → NOT_ACHIEVED
Actual 110% → NOT_ACHIEVED
Baseline tidak boleh mempengaruhi hasil.
________________________________________
18. EXISTING DATA & MIGRATION
Sebelum mengubah database:
1.	Audit struktur data existing.
2.	Audit nama field calculation method existing.
3.	Mapping method lama ke engine baru jika memungkinkan.
4.	Jangan menghapus historical data.
5.	Jangan melakukan destructive migration.
6.	Jangan mengubah existing records tanpa alasan yang jelas.
Mapping default jika memang sesuai dengan existing business logic:
Target Maksimal → HIGHER_IS_BETTER
Target Minimal  → LOWER_IS_BETTER
Target 0        → ZERO_IS_BEST
Target Mutlak   → EXACT_TARGET
Jangan otomatis memetakan existing logic menjadi MAXIMUM_LIMIT atau MINIMUM_LIMIT tanpa audit terlebih dahulu.
________________________________________
19. UI
Jangan redesign aplikasi.
Pertahankan:
•	existing layout
•	styling
•	component structure
•	navigation
•	existing UX
Fokus task ini adalah calculation engine dan validation.
Jika UI perlu menyesuaikan nama 6 engine, lakukan perubahan seminimal mungkin.
________________________________________
20. EXECUTION WORKFLOW
Sebelum coding:
STEP 1
Audit codebase.
STEP 2
Temukan semua calculation function.
STEP 3
Temukan semua validation Actual.
STEP 4
Temukan seluruh penggunaan Score.
STEP 5
Identifikasi bug dan konflik logic.
STEP 6
Tampilkan ringkasan:
Existing Logic
Problems Found
Affected Files
Affected Functions
Recommended Changes
STEP 7
Implementasikan 6 engine.
STEP 8
Pastikan single source of truth.
STEP 9
Run seluruh test case.
STEP 10
Pastikan tidak ada regression.
STEP 11
Berikan final report:
Files Changed
Functions Changed
Logic Implemented
Validation Changed
Test Results
Remaining Issues
________________________________________
FINAL BUSINESS LOGIC
Jangan menganggap semua Key Result sebagai:
Baseline → Target
Gunakan model berikut:
HIGHER_IS_BETTER
→ meningkatkan nilai menuju Target

LOWER_IS_BETTER
→ menurunkan nilai menuju Target

ZERO_IS_BEST
→ mendekati 0

EXACT_TARGET
→ mendekati Target dari kedua arah

MAXIMUM_LIMIT
→ tidak boleh melewati Target

MINIMUM_LIMIT
→ tidak boleh berada di bawah Target
Implementasikan keenam engine tersebut secara eksplisit. Jangan mencampurkan formula atau validation antar-engine.
Prioritas utama:
1.	Correctness of calculation
2.	Correctness of validation
3.	Single source of truth
4.	No data corruption
5.	No regression
6.	UI changes only when necessary
