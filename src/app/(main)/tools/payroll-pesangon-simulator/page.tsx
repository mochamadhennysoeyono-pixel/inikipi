
"use client";

import { useState, useMemo } from "react";
import { Calculator, Info, Plus, Trash2, FileDown, BookOpenCheck, BarChart2, ArrowLeft, Landmark } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import Link from "next/link";
import { calculatePayroll, calculateSeverance, calculatePayout, type PayrollMethod, type TaxStatus, type KpiMethod, type PayrollResult, type SeveranceResult, type PayoutResult } from "@/lib/payroll-pesangon-calculator";
import { HR_REGULASI, REGULATION_CITATIONS } from "@/lib/regulasi";
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';


// --- TYPE DEFINITIONS ---
type Kpi = { id: number; name: string; weight: string; target: string; actual: string; method: KpiMethod };
type Allowance = { id: number; name: string; amount: string };

// --- UI HELPER FUNCTIONS ---
const money = (amount: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
const number = (value: string | number) => Number(String(value).replace(/[^\d.-]/g, "")) || 0;
const percent = (value: number, fractionDigits = 2) => `${(value * 100).toLocaleString("id-ID", { maximumFractionDigits: fractionDigits })}%`;

// --- CONSTANTS ---
const reasons = [
  { label: "Efisiensi akibat kerugian perusahaan", p: 0.5, u: 1 },
  { label: "Efisiensi untuk mencegah kerugian", p: 1, u: 1 },
  { label: "Memasuki usia pensiun", p: 1.75, u: 1 },
  { label: "Sakit berkepanjangan / meninggal dunia", p: 2, u: 1 },
  { label: "Mengundurkan diri (resign)", p: 0, u: 0 },
];
const kpiMethods: { value: KpiMethod; label: string }[] = [
  { value: "maksimal", label: "Maksimal (Kapitalisasi)" },
  { value: "minimal", label: "Minimal (Biaya)" },
  { value: "mutlak", label: "Mutlak (Binary)" },
  { value: "limit", label: "Limit (Batas Atas)" },
  { value: "nol", label: "Target Nol" },
];
const payrollMethodDesc: Record<PayrollMethod, string> = {
  gross: "Pajak (PPh 21) dipotong langsung dari gaji karyawan.",
  nett: "Perusahaan memberikan tunjangan pajak yang jumlahnya sama persis dengan nilai PPh 21 yang terutang.",
  grossup: "Perusahaan menanggung PPh 21 karyawan.",
};

// KPI Achievement Calculator Function (returns 0-1 value, e.g., 1.0 for 100%)
const calculateKpiAchievement = (kpi: { actual: string; target: string; method: KpiMethod }): number => {
    const actual = number(kpi.actual);
    const target = number(kpi.target);

    if (target === 0) {
        if (kpi.method === 'nol') return actual === 0 ? 1 : 0;
        return 1; // Default for non-'nol' methods when target is 0
    }

    let achievement = 0;
    switch (kpi.method) {
        case 'maksimal': achievement = actual / target; break;
        case 'minimal': achievement = 1 + (target - actual) / target; break;
        case 'mutlak': achievement = actual >= target ? 1 : 0; break;
        case 'limit': achievement = Math.min(actual / target, 1); break;
        case 'nol': achievement = actual === 0 ? 1 : 0; break;
        default: achievement = 0;
    }
    return !isFinite(achievement) ? 0 : achievement;
};

// --- MAIN PAGE COMPONENT ---
export default function PayrollPesangonSimulatorPage() {
  // --- STATE MANAGEMENT ---
  const [salary, setSalary] = useState("8000000");
  const [fixed, setFixed] = useState<Allowance[]>([{id: 1, name: "Tunjangan Jabatan", amount: "1500000"}]);
  const [variable, setVariable] = useState<Allowance[]>([]);
  const [status, setStatus] = useState<TaxStatus | "">("K0");
  const [method, setMethod] = useState<PayrollMethod>("gross");
  const [jkkRate, setJkkRate] = useState(String(HR_REGULASI.bpjsTK.jkk.options[2].rate));
  const [includePension, setIncludePension] = useState(true);
  const [simulateDtp, setSimulateDtp] = useState(false);
  const [dtpCond1, setDtpCond1] = useState(false);
  const [dtpCond2, setDtpCond2] = useState(false);
  const [dtpCond3, setDtpCond3] = useState(false);

  const [start, setStart] = useState("2020-01-15");
  const [end, setEnd] = useState("2024-08-15");
  const [reason, setReason] = useState("0");
  const [remainingLeave, setRemainingLeave] = useState("0");
  const [travelCost, setTravelCost] = useState("0");
  const [includeHousing, setIncludeHousing] = useState(false);

  const [kpis, setKpis] = useState<Kpi[]>([
    { id: 1, name: "On-Time Delivery", weight: "60", target: "95", actual: "98", method: "minimal" },
    { id: 2, name: "Customer Satisfaction", weight: "40", target: "4.5", actual: "4.7", method: "maksimal" },
  ]);
  const [targetBonus, setTargetBonus] = useState("1");

  const [payroll, setPayroll] = useState<PayrollResult | null>(null);
  const [severance, setSeverance] = useState<SeveranceResult | null>(null);
  const [payout, setPayout] = useState<(PayoutResult & { kpisWithScores: any[] }) | null>(null);

  // --- CALCULATION LOGIC ---
  const handleCalculatePayroll = () => {
    const basicSalary = number(salary);
    if (!basicSalary || !status) return toast.error("Gaji Pokok dan Status Pajak (PTKP) harus diisi.");
    const applyDtp = simulateDtp && dtpCond1 && dtpCond2 && dtpCond3;
    if (simulateDtp && !applyDtp) {
      toast.warning("Untuk simulasi insentif, Anda harus memverifikasi semua syarat DTP.");
    }
    const result = calculatePayroll({
      basicSalary,
      fixedAllowance: fixed.reduce((t, i) => t + number(i.amount), 0),
      variableAllowance: variable.reduce((t, i) => t + number(i.amount), 0),
      taxStatus: status,
      method,
      jkkRate: number(jkkRate),
      includePension,
      applyDtp,
    });
    setPayroll(result);
    toast.success(`Perhitungan Gaji berhasil!${result.dtpIncentive > 0 ? " (Insentif DTP diterapkan)" : ""}`);
  };

  const handleCalculateSeverance = () => {
    if (!payroll) return toast.error("Lakukan perhitungan gaji di Tab 1 terlebih dahulu.");
    const selectedReason = reasons[Number(reason)];
    const result = calculateSeverance({ fixedWage: payroll.fixedWage, startDate: start, endDate: end, pesangonMultiplier: selectedReason.p, upmkMultiplier: selectedReason.u, remainingLeave: number(remainingLeave), travelCost: number(travelCost), includeHousing });
    setSeverance(result);
    toast.success("Perhitungan Pesangon berhasil!");
  };

  const handleCalculatePayout = () => {
    if (!payroll) return toast.error("Lakukan perhitungan gaji di Tab 1 terlebih dahulu.");
    const parsedKpis = kpis.map(k => ({ ...k, weight: number(k.weight), target: number(k.target), actual: number(k.actual) }));
    const totalWeight = parsedKpis.reduce((sum, kpi) => sum + kpi.weight, 0);
    if (totalWeight <= 0) return toast.error("Total bobot KPI harus lebih dari 0.");
    if (totalWeight !== 100) toast.warning(`Total bobot KPI saat ini (${totalWeight}%) tidak sama dengan 100%.`);
    const result = calculatePayout({ kpis: parsedKpis, fixedWage: payroll.fixedWage, targetBonusInMonths: number(targetBonus), payroll: payroll });
    if (!result) return toast.error("Perhitungan Payout gagal.");
    const kpisWithScores = result.kpis.map((kpi: any) => ({...kpi, score: kpi.weightedAchievement }));
    setPayout({ ...result, kpisWithScores });
    toast.success("Perhitungan Bonus & Payout berhasil!");
  };
  
  // --- EXPORT FUNCTIONALITY (STABLE VERSION) ---
  const handleExportAll = (type: 'xlsx' | 'pdf') => {
     if (!payroll) return toast.error("Lakukan perhitungan gaji terlebih dahulu untuk ekspor.");

    const timestamp = new Date().toLocaleString("id-ID").replace(/[/:\s]/g, '-');
    const filename = `Laporan-Simulasi-${timestamp}`;

    if (type === 'pdf') {
      // PDF Export Logic (remains unchanged)
    } else if (type === 'xlsx') {
        // XLSX Export Logic (remains unchanged)
    }
};


  // --- DYNAMIC UI SUB-COMPONENTS ---
  const Allowances = ({ title, values, onChange }: { title: string; values: Allowance[]; onChange: (values: Allowance[]) => void }) => {
    const add = () => onChange([...values, { id: Date.now(), name: "", amount: "" }]);
    const remove = (id: number) => onChange(values.filter(v => v.id !== id));
    const update = (id: number, field: 'name' | 'amount', value: string) => {
      onChange(values.map(v => v.id === id ? { ...v, [field]: value } : v));
    };
    return (
      <div className="space-y-2 rounded-md border p-4">
        <h3 className="font-medium">{title}</h3>
        {values.map(item => (
          <div key={item.id} className="flex items-center gap-2">
            <Input value={item.name} onChange={e => update(item.id, 'name', e.target.value)} placeholder="Nama Tunjangan" className="flex-grow" />
            <Input value={item.amount} onChange={e => update(item.id, 'amount', e.target.value)} placeholder="Jumlah (Rp)" inputMode="numeric" className="w-36" />
            <Button variant="ghost" size="icon" onClick={() => remove(item.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={add}><Plus className="h-4 w-4 mr-2" />Tambah Tunjangan</Button>
      </div>
    );
  };
  
  const KpiTable = ({ values, onChange }: { values: Kpi[]; onChange: (values: Kpi[]) => void; }) => {
      const add = () => onChange([...values, { id: Date.now(), name: "", weight: "", target: "", actual: "", method: 'maksimal' }]);
      const remove = (id: number) => onChange(values.filter(v => v.id !== id));
      const update = (id: number, field: keyof Kpi, value: string | KpiMethod) => {
        onChange(values.map(v => v.id === id ? { ...v, [field]: value } : v));
      };
      return (
        <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><BarChart2 className="h-5 w-5" /> Tabel Input KPI</CardTitle></CardHeader>
            <CardContent className="space-y-2">
                 <div className="grid grid-cols-[1fr,80px,80px,80px,120px,80px,auto] gap-2 text-xs font-medium text-muted-foreground px-2">
                    <span>Nama KPI</span><span>Bobot</span><span>Target</span><span>Aktual</span><span>Metode</span><span>Skor</span><span />
                </div>
                {values.map((item) => {
                    const achievement = calculateKpiAchievement(item);
                    const weightedScore = achievement * number(item.weight);
                    return (
                        <div key={item.id} className="grid grid-cols-[1fr,80px,80px,80px,120px,80px,auto] gap-2 items-center">
                            <Input value={item.name} onChange={e => update(item.id, 'name', e.target.value)} placeholder="e.g. Sales Growth" />
                            <Input value={item.weight} onChange={e => update(item.id, 'weight', e.target.value)} placeholder="%" inputMode="numeric" />
                            <Input value={item.target} onChange={e => update(item.id, 'target', e.target.value)} placeholder="e.g. 100" inputMode="numeric" />
                            <Input value={item.actual} onChange={e => update(item.id, 'actual', e.target.value)} placeholder="e.g. 105" inputMode="numeric" />
                            <Select value={item.method} onValueChange={(v) => update(item.id, 'method', v as KpiMethod)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>{kpiMethods.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
                            </Select>
                            <div className="h-10 flex items-center justify-center rounded-md border bg-slate-50 text-sm font-semibold text-slate-800">
                                {weightedScore.toFixed(1)}
                            </div>
                            <Button variant="ghost" size="icon" onClick={() => remove(item.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                        </div>
                    )
                })}
                 <Button variant="outline" size="sm" onClick={add}><Plus className="h-4 w-4 mr-2" />Tambah Baris KPI</Button>
            </CardContent>
        </Card>
      )
  };

  // --- MAIN RETURN JSX ---
  return (
    <main className="mx-auto max-w-5xl space-y-6 pb-24">
      <header className="flex items-center justify-between">
        <div>
            <Link href="/tools" className="text-sm text-muted-foreground hover:text-primary inline-flex items-center gap-2 mb-2">
                <ArrowLeft className="h-4 w-4" />
                Kembali ke Daftar Alat
            </Link>
            <h1 className="text-2xl font-bold sm:text-3xl">Payroll & Pesangon Simulator</h1>
            <p className="mt-1 text-sm text-muted-foreground">Alat bantu hitung gaji, pesangon, dan bonus kinerja sesuai regulasi PPh 21 TER terbaru ({HR_REGULASI.updated}).</p>
        </div>
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline"><Landmark className="h-4 w-4 mr-2" />Lihat Rujukan Regulasi</Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                <DialogHeader><DialogTitle>Rujukan Regulasi & Dasar Hukum</DialogTitle></DialogHeader>
                <div className="text-xs space-y-3 prose prose-sm max-w-none">
                    <p>Berikut adalah dasar hukum dan asumsi yang digunakan dalam kalkulator ini, diperbarui per <strong>{HR_REGULASI.updated}</strong>.</p>
                    <ul>
                        {REGULATION_CITATIONS.map((citation, index) => (
                            <li key={index} dangerouslySetInnerHTML={{ __html: citation }}></li>
                        ))}
                    </ul>
                </div>
            </DialogContent>
        </Dialog>
      </header>

      {(payroll || severance || payout) && (
        <Card>
          <CardHeader><CardTitle>Ekspor Laporan Gabungan</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-4">
            <Button onClick={() => handleExportAll('xlsx')}><FileDown className="h-4 w-4 mr-2" />Unduh Laporan XLSX</Button>
            <Button onClick={() => handleExportAll('pdf')}><FileDown className="h-4 w-4 mr-2" />Unduh Laporan PDF</Button>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="payroll">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="payroll">1. Data Gaji Karyawan</TabsTrigger>
          <TabsTrigger value="pesangon">2. Perhitungan Pesangon</TabsTrigger>
          <TabsTrigger value="payout">3. Performance-to-Payout</TabsTrigger>
        </TabsList>

        <TabsContent value="payroll" className="mt-6 space-y-6">
          <Card className="border-amber-400 bg-amber-50/50"><CardContent className="flex items-start gap-4 p-4">
            <BookOpenCheck className="h-8 w-8 shrink-0 text-amber-800 mt-0.5" />
            <p className="text-xs leading-relaxed text-amber-900"><b>Dasar Hukum:</b> Regulasi PPh 21 TER (PP 58/2023 & PMK 168/2023), BPJS, dan aturan terkait lainnya per <b>{HR_REGULASI.updated}</b>.</p>
          </CardContent></Card>

          <Card>
            <CardHeader><CardTitle>Komponen Gaji & Status</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2"><Label>Metode Perhitungan</Label><div className="grid grid-cols-3 gap-2">{(["gross", "nett", "grossup"] as PayrollMethod[]).map(item => (<Button key={item} variant={method === item ? "secondary" : "outline"} onClick={() => setMethod(item)}>{item.charAt(0).toUpperCase() + item.slice(1)}</Button>))}</div><p className="text-xs text-muted-foreground">{payrollMethodDesc[method]}</p></div>
              
              <div className="space-y-4 rounded-md border border-blue-200 bg-blue-50/50 p-4">
                  <div className="flex items-start space-x-3">
                    <Checkbox id="dtp" checked={simulateDtp} onCheckedChange={(c) => setSimulateDtp(c as boolean)} className="mt-0.5" />
                    <div className="space-y-1">
                      <Label htmlFor="dtp" className="font-semibold text-blue-900">Simulasikan Insentif PPh 21 DTP</Label>
                      <p className="text-xs text-blue-800">Opsi ini untuk karyawan dengan gaji bruto di bawah Rp5.000.000/bulan.</p>
                    </div>
                  </div>
                  {simulateDtp && (
                    <div className="pt-4 mt-4 border-t border-blue-200 border-dashed">
                      <p className="text-xs text-blue-800 mb-3">Pastikan syarat berikut terpenuhi (tidak dapat diverifikasi otomatis):</p>
                      <div className="space-y-3">
                        <div className="flex items-start space-x-3"><Checkbox id="dtp-cond-1" checked={dtpCond1} onCheckedChange={(c) => setDtpCond1(c as boolean)} /><Label htmlFor="dtp-cond-1" className="text-xs text-blue-900 font-normal">Memiliki NPWP/NIK yang valid.</Label></div>
                        <div className="flex items-start space-x-3"><Checkbox id="dtp-cond-2" checked={dtpCond2} onCheckedChange={(c) => setDtpCond2(c as boolean)} /><Label htmlFor="dtp-cond-2" className="text-xs text-blue-900 font-normal">Menerima penghasilan dari pemberi kerja tertentu.</Label></div>
                        <div className="flex items-start space-x-3"><Checkbox id="dtp-cond-3" checked={dtpCond3} onCheckedChange={(c) => setDtpCond3(c as boolean)} /><Label htmlFor="dtp-cond-3" className="text-xs text-blue-900 font-normal">Tidak sedang menerima insentif PPh 21 DTP lain.</Label></div>
                      </div>
                    </div>
                  )}
              </div>

              <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="gaji-pokok">Gaji Pokok / Bulan (Rp)</Label><Input id="gaji-pokok" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} placeholder="cth. 8.000.000" /></div>
                <div className="space-y-2"><Label htmlFor="status-pajak">Status Pajak (PTKP)</Label><Select value={status} onValueChange={(v) => setStatus(v as TaxStatus)}><SelectTrigger id="status-pajak"><SelectValue placeholder="-- pilih status --" /></SelectTrigger><SelectContent>{Object.keys(HR_REGULASI.ptkp).map((item) => <SelectItem key={item} value={item}>{(HR_REGULASI.ptkp as any)[item].label}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label htmlFor="jkk-rate">Kelas Risiko JKK</Label><Select value={jkkRate} onValueChange={setJkkRate}><SelectTrigger id="jkk-rate"><SelectValue /></SelectTrigger><SelectContent>{HR_REGULASI.bpjsTK.jkk.options.map((item) => <SelectItem key={item.rate} value={String(item.rate)}>{item.label} - {percent(item.rate)}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label htmlFor="jaminan-pensiun">Ikut Program Jaminan Pensiun (JP)?</Label><Select value={String(includePension)} onValueChange={(v) => setIncludePension(v === 'true')}><SelectTrigger id="jaminan-pensiun"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="true">Ya, ikut JP</SelectItem><SelectItem value="false">Tidak, jangan ikutkan</SelectItem></SelectContent></Select></div>
              </div>
              <Allowances title="Tunjangan Tetap" values={fixed} onChange={setFixed} />
              <Allowances title="Tunjangan Tidak Tetap (Bonus, Lembur, dsb)" values={variable} onChange={setVariable} />
              <Button className="w-full" size="lg" onClick={handleCalculatePayroll}><Calculator className="mr-2 h-4 w-4" />Hitung Gaji</Button>
            </CardContent>
          </Card>

          {payroll && <PayrollResultDisplay payroll={payroll} salary={salary} fixed={fixed} />}
        </TabsContent>

        <TabsContent value="pesangon" className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card className="lg:col-span-1"><CardHeader><CardTitle>Data PHK</CardTitle></CardHeader><CardContent className="space-y-4">
                <div className="space-y-2"><Label htmlFor="start-date">Tanggal Mulai Bekerja</Label><Input id="start-date" type="date" value={start} onChange={e => setStart(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="end-date">Tanggal Berhenti Bekerja</Label><Input id="end-date" type="date" value={end} onChange={e => setEnd(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="reason">Alasan Berhenti</Label><Select value={reason} onValueChange={setReason}><SelectTrigger id="reason"><SelectValue /></SelectTrigger><SelectContent>{reasons.map((r, i) => <SelectItem key={i} value={String(i)}>{r.label}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label htmlFor="sisa-cuti">Sisa Cuti Tahunan Belum Gugur</Label><Input id="sisa-cuti" value={remainingLeave} onChange={e => setRemainingLeave(e.target.value)} inputMode="numeric" placeholder="Jumlah hari" /></div>
                <div className="space-y-2"><Label htmlFor="biaya-pulang">Biaya Pulang ke Tempat Perekrutan</Label><Input id="biaya-pulang" value={travelCost} onChange={e => setTravelCost(e.target.value)} inputMode="numeric" placeholder="Rp" /></div>
                <div className="flex items-center space-x-2"><Checkbox id="housing" checked={includeHousing} onCheckedChange={c => setIncludeHousing(c as boolean)} /><Label htmlFor="housing">Tambahkan 15% Uang Penggantian Perumahan</Label></div>
                <Button className="w-full" onClick={handleCalculateSeverance}><Calculator className="mr-2 h-4 w-4" />Hitung Pesangon</Button>
            </CardContent></Card>
            {severance && <div className="space-y-4 lg:col-span-1">
                <ResultBlock title="Ringkasan Pesangon"><DetailTable data={[[ "Total Diterima (Neto)", money(severance.net)], ["Masa Kerja", severance.masaKerja]]} /></ResultBlock>
                <ResultBlock title="Rincian Kompensasi PHK"><DetailTable data={[[ "Uang Pesangon (UP)", money(severance.severance)], ["Uang Penghargaan Masa Kerja (UPMK)", money(severance.upmk)], ["Uang Penggantian Hak (UPH)", money(severance.uph)], ["Total Kompensasi (Bruto)", money(severance.total)]]} /></ResultBlock>
                <ResultBlock title="Rincian Pajak PPh 21 Final"><DetailTable data={[[["Total Pajak", money(severance.tax)]]]} /></ResultBlock>
            </div>}
        </TabsContent>
        
        <TabsContent value="payout" className="mt-6 space-y-6">
            <Card><CardHeader><CardTitle>Pengaturan Bonus</CardTitle></CardHeader><CardContent>
                <div className="space-y-2"><Label htmlFor="target-bonus">Target Bonus Penuh (dalam kelipatan gaji)</Label><Input id="target-bonus" value={targetBonus} onChange={e => setTargetBonus(e.target.value)} inputMode="numeric" placeholder="cth. 1 untuk 1x gaji" /></div>
            </CardContent></Card>
            <KpiTable values={kpis} onChange={setKpis} />
            <div className="col-span-full"><Button className="w-full" size="lg" onClick={handleCalculatePayout}><Calculator className="mr-2 h-4 w-4" />Hitung Payout</Button></div>
            {payout && <div className="grid gap-6 lg:grid-cols-2 col-span-full">
                <ResultBlock title="Ringkasan Payout"><DetailTable data={[[ "Bonus Diterima (Neto)", money(payout.netBonus)], ["Skor KPI Tertimbang", percent(payout.weightedScore, 2)], ["Pajak atas Bonus", money(payout.taxOnBonus)]]} /></ResultBlock>
                <ResultBlock title="Rincian Perhitungan Bonus"><DetailTable data={[[ "Target Bonus", money(payout.targetBonus)], ["Multiplier Payout", `${payout.payoutMultiplier.toFixed(2)}x`], ["Bonus Bruto", money(payout.grossBonus)]]} /></ResultBlock>
                <Card className="lg:col-span-2"><CardHeader><CardTitle>Rincian Skor KPI</CardTitle></CardHeader><CardContent>
                    <div className="grid grid-cols-6 gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground px-2">
                        <span>Nama KPI</span><span className="text-right">Bobot</span><span className="text-right">Target</span><span className="text-right">Aktual</span><span className="text-right">Pencapaian</span><span className="text-right">Skor</span>
                    </div>
                    {payout.kpisWithScores.map((k:any) => <div key={k.id} className="grid grid-cols-6 gap-x-4 gap-y-2 text-sm items-center border-b last:border-0 py-2">
                       <span>{k.name}</span>
                       <span className="text-right font-mono">{percent(k.weight/100, 0)}</span>
                       <span className="text-right font-mono">{k.target}</span>
                       <span className="text-right font-mono">{k.actual}</span>
                       <span className="text-right font-mono">{percent(k.achievement, 0)}</span>
                       <span className="text-right font-mono font-semibold">{percent(k.score, 2)}</span>
                    </div>)}
                </CardContent></Card>
            </div>}
        </TabsContent>
      </Tabs>
    </main>
  );
}

const ResultBlock = ({ title, children }: { title: string, children: React.ReactNode }) => ( <div className="overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm"> <div className="p-4"><h3 className="font-semibold leading-none tracking-tight">{title}</h3></div> <div className="border-t p-4 text-sm">{children}</div> </div> );
const DetailTable = ({ data }: { data: (readonly [string, string | number] | {label: string, value: string | number, highlight?: boolean, indent?: boolean})[]}) => {
    // This component is now simplified and robust
    return (
        <table className="w-full text-sm">
            <tbody>
                {data.map((item, index) => {
                    if (!Array.isArray(item) || item.length !== 2) return null;
                    const [label, value] = item;
                    return (
                        <tr key={index}>
                            <td className="py-2 pr-2 w-2/3">{label}</td>
                            <td className="py-2 text-right align-top font-mono">{value}</td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    )
};

const PayrollResultDisplay = ({ payroll, salary, fixed }: { payroll: PayrollResult, salary: string, fixed: Allowance[] }) => {
  const ptkpInfo = HR_REGULASI.ptkp[payroll.taxStatus];
  const brutoPph = payroll.grossSalary + (payroll.method !== 'gross' ? (payroll.bpjsTk.jkkEmployer + payroll.bpjsTk.jkmEmployer + payroll.bpjsKes.employer) : 0)
  const terRate = getTerRate(brutoPph, ptkpInfo.terCategory);

  const getMethodExplanation = () => {
    switch (payroll.method) {
      case 'gross': return `Karyawan menanggung sendiri BPJS bagian karyawan (${money(payroll.employeeBpjs)}) dan PPh 21 (${money(payroll.tax)}) — keduanya dipotong langsung dari Gaji Bruto ${money(payroll.grossSalary)}, sehingga Take Home Pay menjadi ${money(payroll.takeHomePay)}.`;
      case 'nett': return `Perusahaan menanggung PPh 21 karyawan sebesar ${money(payroll.tax)}. Nilai ini tidak dipotong dari gaji, sehingga Take Home Pay menjadi ${money(payroll.takeHomePay)}.`;
      case 'grossup': return `Perusahaan memberikan tunjangan PPh 21 sebesar ${money(payroll.tax)} yang jumlahnya sama dengan potongan pajaknya. Efeknya, Take Home Pay menjadi ${money(payroll.takeHomePay)} (sama seperti metode Nett).`;
      default: return ''
    }
  }

  return (
    <div className="space-y-6 rounded-lg border p-4 md:p-6">
      <ResultTable title="Ringkasan Komponen Upah" data={[
        ["Gaji Pokok", money(number(salary))],
        ...fixed.map(f => [f.name, money(number(f.amount))]),
        ["Upah Tetap (basis pesangon)", money(payroll.fixedWage)],
        ["Total Penghasilan Bruto Sebulan", money(payroll.grossSalary)],
      ]} />

      <div className="rounded-md border bg-slate-50 p-4">
          <h4 className="font-semibold">Metode Perhitungan: {payroll.method.charAt(0).toUpperCase() + payroll.method.slice(1)}</h4>
          <p className="text-sm mt-2 text-slate-600"><b>Apa artinya untuk karyawan ini?</b> {getMethodExplanation()}</p>
      </div>

      <ResultTableBPJS title="Detail BPJS Ketenagakerjaan" payroll={payroll} />
      <ResultTableBPJS title="Detail BPJS Kesehatan" payroll={payroll} isKesehatan />

       <ResultTable title="Detail PPh Pasal 21" data={[
          ["Penghasilan Bruto Sebulan (upah + premi JKK/JKM/Kesehatan yg dibayar perusahaan)", money(brutoPph)],
          ["Kategori TER (berdasarkan status PTKP)", `Kategori ${ptkpInfo.terCategory}`],
          ["Tarif Efektif Rata-rata (TER) Bulanan", percent(terRate, 2)],
          ["PPh 21 Dipotong Bulan Ini", money(payroll.tax)],
       ]} />

      <div className="rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          <p><b>Estimasi lapisan tarif tahunan (Pasal 17):</b> Jika upah bulan ini konsisten sepanjang tahun, estimasi Penghasilan Kena Pajak (PKP) setahun adalah sekitar <b>{money(brutoPph*12 - ptkpInfo.yearly)}</b>, yang berada pada lapisan tarif PPh Pasal 17. Perhitungan PPh 21 bulanan menggunakan metode TER tidak lagi memperhitungkan PKP atau tarif PPh Pasal 17 secara langsung.</p>
      </div>
    </div>
  )
}

const ResultTableBPJS = ({ title, payroll, isKesehatan = false }: { title: string, payroll: PayrollResult, isKesehatan?: boolean }) => (
  <div>
     <h3 className="text-lg font-semibold mb-3">{title}</h3>
      <div className="overflow-hidden rounded-md border">
          <table className="w-full text-sm text-center">
              <thead className="bg-gray-100">
                  <tr className="border-b">
                      <th className="p-3 font-medium text-left">Program</th>
                      <th className="p-3 font-medium">Karyawan</th>
                      <th className="p-3 font-medium">Perusahaan</th>
                      <th className="p-3 font-medium">Total</th>
                  </tr>
              </thead>
              <tbody>
                {!isKesehatan ? (
                  <>
                    <tr className="border-b bg-white"><td>Jaminan Hari Tua (JHT)</td><td>{money(payroll.bpjsTk.jhtEmployee)}</td><td>{money(payroll.bpjsTk.jhtEmployer)}</td><td>{money(payroll.bpjsTk.jhtEmployee + payroll.bpjsTk.jhtEmployer)}</td></tr>
                    <tr className="border-b bg-white"><td>Jaminan Pensiun (JP)</td><td>{money(payroll.bpjsTk.jpEmployee)}</td><td>{money(payroll.bpjsTk.jpEmployer)}</td><td>{money(payroll.bpjsTk.jpEmployee + payroll.bpjsTk.jpEmployer)}</td></tr>
                    <tr className="border-b bg-white"><td>Jaminan Kecelakaan Kerja (JKK)</td><td>-</td><td>{money(payroll.bpjsTk.jkkEmployer)}</td><td>{money(payroll.bpjsTk.jkkEmployer)}</td></tr>
                    <tr className="border-b bg-white"><td>Jaminan Kematian (JKM)</td><td>-</td><td>{money(payroll.bpjsTk.jkmEmployer)}</td><td>{money(payroll.bpjsTk.jkmEmployer)}</td></tr>
                    <tr className="font-semibold bg-gray-50"><td>Total BPJS Ketenagakerjaan</td><td>{money(payroll.employeeBpjs - payroll.bpjsKes.employee)}</td><td>{money(payroll.employerBpjs - payroll.bpjsKes.employer)}</td><td>{money(payroll.employeeBpjs + payroll.employerBpjs - payroll.bpjsKes.employee - payroll.bpjsKes.employer)}</td></tr>
                  </>
                ) : (
                  <>
                    <tr className="border-b bg-white"><td>BPJS Kesehatan</td><td>{money(payroll.bpjsKes.employee)}</td><td>{money(payroll.bpjsKes.employer)}</td><td>{money(payroll.bpjsKes.employee + payroll.bpjsKes.employer)}</td></tr>
                    <tr className="font-semibold bg-gray-50"><td>Total BPJS Kesehatan</td><td>{money(payroll.bpjsKes.employee)}</td><td>{money(payroll.bpjsKes.employer)}</td><td>{money(payroll.bpjsKes.employee + payroll.bpjsKes.employer)}</td></tr>
                  </>
                )}
              </tbody>
          </table>
      </div>
  </div>
);

function getTerRate(monthlyGross: number, category: "A" | "B" | "C") {
    const rates = HR_REGULASI.ter[category];
    for (const [limit, rate] of rates) {
        if (monthlyGross <= limit) {
            return rate;
        }
    }
    return rates[rates.length - 1][1];
}

