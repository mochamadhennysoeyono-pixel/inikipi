"use client";

import { useEffect, useRef, useState } from "react";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { ArrowLeft, Bot, Check, Download, FileSpreadsheet, Plus, Printer, Save, Sparkles, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAiStore } from "@/store/ai";

type CanvasItem = { id: string; text: string; validated: boolean };
type CanvasBlock = { id: string; title: string; prompt: string };
type ExperimentStatus = "Belum diuji" | "Sedang diuji" | "Tervalidasi" | "Tidak terbukti";
type Experiment = { id: string; blockId: string; hypothesis: string; method: string; result: string; status: ExperimentStatus };
type CoherenceResult = { score: number; summary: string; strengths: string[]; issues: { blocks: string; issue: string; suggestion: string }[]; nextSteps: string[] };
type CrossCanvasResult = { score: number; summary: string; alignedPoints: string[]; misalignments: { across: string; issue: string; suggestion: string }[]; nextSteps: string[] };
type CanvasId = "business" | "value" | "lean";

const canvasDefinitions: Record<string, { label: string; blocks: CanvasBlock[] }> = {
  business: {
    label: "Business Model Canvas",
    blocks: [
      { id: "partners", title: "Key Partners", prompt: "Mitra, vendor, atau pihak strategis yang membantu bisnis." },
      { id: "activities", title: "Key Activities", prompt: "Aktivitas paling penting agar model bisnis berjalan." },
      { id: "resources", title: "Key Resources", prompt: "Aset, kompetensi, atau sumber daya utama." },
      { id: "value", title: "Value Propositions", prompt: "Masalah pelanggan yang Anda selesaikan dan nilai pembeda." },
      { id: "relationships", title: "Customer Relationships", prompt: "Cara membangun dan menjaga hubungan pelanggan." },
      { id: "channels", title: "Channels", prompt: "Cara produk atau layanan menjangkau pelanggan." },
      { id: "segments", title: "Customer Segments", prompt: "Kelompok pelanggan utama yang dilayani." },
      { id: "costs", title: "Cost Structure", prompt: "Biaya utama untuk menjalankan bisnis." },
      { id: "revenue", title: "Revenue Streams", prompt: "Sumber dan mekanisme pendapatan." },
    ],
  },
  value: {
    label: "Value Proposition Canvas",
    blocks: [
      { id: "jobs", title: "Customer Jobs", prompt: "Hal yang ingin pelanggan selesaikan." },
      { id: "pains", title: "Pains", prompt: "Hambatan, risiko, atau frustrasi pelanggan." },
      { id: "gains", title: "Gains", prompt: "Hasil dan manfaat yang pelanggan harapkan." },
      { id: "products", title: "Products & Services", prompt: "Produk atau layanan yang ditawarkan." },
      { id: "relievers", title: "Pain Relievers", prompt: "Cara penawaran mengurangi masalah pelanggan." },
      { id: "creators", title: "Gain Creators", prompt: "Cara penawaran menciptakan manfaat pelanggan." },
    ],
  },
  lean: {
    label: "Lean Canvas",
    blocks: [
      { id: "problem", title: "Problem", prompt: "Tiga masalah utama yang dialami calon pelanggan." },
      { id: "solution", title: "Solution", prompt: "Solusi ringkas untuk tiap masalah utama." },
      { id: "uvp", title: "Unique Value Proposition", prompt: "Janji nilai yang jelas dan berbeda." },
      { id: "advantage", title: "Unfair Advantage", prompt: "Keunggulan yang sulit ditiru." },
      { id: "segments", title: "Customer Segments", prompt: "Segmen pelanggan dan early adopters." },
      { id: "channels", title: "Channels", prompt: "Jalur untuk mendapatkan pelanggan." },
      { id: "revenue", title: "Revenue Streams", prompt: "Cara bisnis menghasilkan uang." },
      { id: "costs", title: "Cost Structure", prompt: "Biaya tetap dan variabel utama." },
      { id: "metrics", title: "Key Metrics", prompt: "Ukuran keberhasilan yang perlu dipantau." },
    ],
  },
};

const bmcWizardSteps = [
  { blockId: "segments", title: "Siapa yang ingin Anda bantu?", label: "Segmen Pelanggan", explanation: "Mulailah dari orang atau organisasi yang punya kebutuhan nyata. Tidak perlu semua orang; pilih kelompok yang paling mungkin memakai atau membeli solusi Anda.", example: "Profesional muda usia 25-40 tahun yang sibuk, ingin makan lebih sehat, tetapi tidak punya banyak waktu memasak.", questions: ["Siapa yang paling terbantu oleh bisnis ini?", "Masalah apa yang paling sering mereka alami?", "Siapa yang paling mungkin mencoba lebih dulu?"] },
  { blockId: "value", title: "Nilai apa yang Anda tawarkan?", label: "Proposisi Nilai", explanation: "Tuliskan alasan praktis mengapa pelanggan memilih Anda. Fokus pada masalah yang Anda bantu selesaikan atau hasil yang Anda bantu capai.", example: "Meal-kit sehat dengan bahan terukur dan resep cepat, sehingga pelanggan bisa makan sehat tanpa belanja serta merencanakan menu.", questions: ["Masalah apa yang Anda bantu selesaikan?", "Hasil baik apa yang pelanggan dapatkan?", "Mengapa mereka memilih Anda dibanding pilihan lain?"] },
  { blockId: "channels", title: "Bagaimana pelanggan menemukan Anda?", label: "Saluran", explanation: "Saluran adalah cara pelanggan mengenal, mencoba, membeli, dan menerima layanan Anda.", example: "Instagram dan TikTok untuk mengenalkan layanan, website untuk pemesanan, serta pengiriman mingguan ke rumah pelanggan.", questions: ["Di mana pelanggan biasa mencari solusi?", "Bagaimana mereka membeli?", "Saluran mana yang paling hemat untuk dicoba dulu?"] },
  { blockId: "relationships", title: "Hubungan seperti apa yang pelanggan harapkan?", label: "Hubungan Pelanggan", explanation: "Pilih cara berinteraksi yang membuat pelanggan nyaman: mandiri, dibantu tim, komunitas, atau kombinasi semuanya.", example: "Pelanggan memilih menu sendiri lewat aplikasi, mendapat bantuan chat saat perlu, dan bergabung dalam komunitas resep sehat.", questions: ["Apakah pelanggan ingin dilayani langsung atau mandiri?", "Apa yang membuat mereka mau kembali?", "Bagaimana cara menangani pertanyaan atau keluhan?"] },
  { blockId: "revenue", title: "Dari mana bisnis menghasilkan uang?", label: "Arus Pendapatan", explanation: "Tuliskan hal yang benar-benar rela dibayar pelanggan dan cara pembayarannya.", example: "Langganan meal-kit mingguan atau bulanan, ditambah penjualan camilan sehat sebagai add-on.", questions: ["Apa yang bersedia dibayar pelanggan?", "Sekali beli atau berlangganan?", "Bagaimana harga yang masuk akal untuk mereka?"] },
  { blockId: "resources", title: "Apa yang wajib Anda miliki?", label: "Sumber Daya Utama", explanation: "Ini adalah aset, kemampuan, orang, sistem, atau dana yang dibutuhkan agar layanan bisa diberikan.", example: "Dapur produksi, bahan segar, chef, aplikasi pemesanan, dan jaringan kurir.", questions: ["Apa yang tidak boleh hilang agar layanan tetap jalan?", "Keahlian siapa yang paling penting?", "Aset atau teknologi apa yang diperlukan?"] },
  { blockId: "activities", title: "Apa yang harus dilakukan setiap hari?", label: "Aktivitas Kunci", explanation: "Tuliskan pekerjaan paling penting untuk menciptakan nilai, menjangkau pelanggan, dan menjalankan layanan.", example: "Merencanakan menu, membeli bahan, menyiapkan meal-kit, mengirim pesanan, dan mengelola pemasaran digital.", questions: ["Pekerjaan rutin apa yang paling menentukan?", "Apa yang harus dikerjakan dengan sangat baik?", "Aktivitas apa yang menghasilkan nilai bagi pelanggan?"] },
  { blockId: "partners", title: "Siapa yang membantu bisnis berjalan?", label: "Mitra Utama", explanation: "Mitra dapat membantu menyediakan kemampuan, sumber daya, atau jangkauan yang sulit Anda bangun sendiri.", example: "Pemasok bahan organik, mitra logistik cold-chain, gym, dan ahli gizi.", questions: ["Siapa yang membantu menyediakan kebutuhan penting?", "Apa yang lebih efisien dikerjakan mitra?", "Risiko apa yang bisa dikurangi melalui kerja sama?"] },
  { blockId: "costs", title: "Biaya utama apa yang perlu disiapkan?", label: "Struktur Biaya", explanation: "Hitung komponen biaya terbesar setelah Anda tahu apa yang dilakukan, dimiliki, dan dibantu oleh mitra.", example: "Bahan baku, gaji tim, pengiriman, pemasaran, sewa fasilitas, dan biaya teknologi.", questions: ["Biaya mana yang paling besar?", "Mana biaya tetap dan mana yang bertambah saat penjualan naik?", "Bagian mana yang perlu dibuat lebih efisien?"] },
];

const vpcWizardSteps = [
  { blockId: "jobs", title: "Apa yang ingin dilakukan pelanggan?", label: "Pekerjaan Pelanggan", explanation: "Fokus pada tujuan atau pekerjaan pelanggan, bukan produk Anda. Pikirkan apa yang ingin mereka selesaikan dalam hidup atau pekerjaan sehari-hari.", example: "Profesional muda ingin makan bergizi setiap hari, menghemat waktu, dan tetap menjaga gaya hidup sehat.", questions: ["Apa yang ingin pelanggan selesaikan?", "Apa yang paling penting bagi mereka?", "Apa kebutuhan praktis atau emosional mereka?"] },
  { blockId: "pains", title: "Apa yang membuat pelanggan kesulitan?", label: "Masalah Pelanggan", explanation: "Cari hambatan, risiko, biaya, atau rasa frustrasi yang dialami pelanggan ketika mencoba mencapai tujuan mereka.", example: "Mereka kehabisan waktu untuk belanja dan memasak, sering membuang bahan makanan, serta bingung memilih menu sehat.", questions: ["Apa yang terasa sulit atau merepotkan?", "Apa risiko yang mereka khawatirkan?", "Masalah mana yang paling sering terjadi?"] },
  { blockId: "gains", title: "Hasil baik apa yang pelanggan harapkan?", label: "Manfaat yang Diharapkan", explanation: "Tuliskan hasil yang membuat pelanggan merasa terbantu, puas, atau bahkan ingin merekomendasikan solusi Anda.", example: "Makan sehat tanpa repot, punya variasi menu, dan tidak perlu memikirkan belanja mingguan.", questions: ["Hasil apa yang paling mereka inginkan?", "Apa yang akan membuat mereka senang?", "Manfaat apa yang paling berharga bagi mereka?"] },
  { blockId: "products", title: "Apa yang Anda tawarkan?", label: "Produk & Layanan", explanation: "Sekarang baru tuliskan produk atau layanan konkret yang Anda tawarkan untuk pelanggan tersebut.", example: "Paket meal-kit mingguan, aplikasi untuk memilih menu, dan layanan pengiriman terjadwal.", questions: ["Produk atau layanan apa yang tersedia?", "Mana yang paling penting bagi pelanggan?"] },
  { blockId: "relievers", title: "Bagaimana Anda mengurangi masalah mereka?", label: "Pereda Masalah", explanation: "Hubungkan penawaran Anda dengan masalah pelanggan yang sudah dicatat. Jelaskan masalah spesifik mana yang terbantu.", example: "Bahan berporsi dan resep siap pakai mengurangi waktu belanja, memasak, serta bahan yang terbuang.", questions: ["Masalah mana yang diselesaikan penawaran Anda?", "Bagaimana solusi itu membuat hidup pelanggan lebih mudah?"] },
  { blockId: "creators", title: "Bagaimana Anda menciptakan manfaat?", label: "Pencipta Manfaat", explanation: "Jelaskan bagaimana layanan Anda membantu pelanggan mendapat hasil ideal yang mereka inginkan.", example: "Menu mingguan yang bervariasi membantu pelanggan makan sehat tanpa harus merencanakan semuanya sendiri.", questions: ["Manfaat mana yang diciptakan produk Anda?", "Apa yang bisa membuat pelanggan memilih Anda dibanding alternatif lain?"] },
];

const leanWizardSteps = [
  { blockId: "problem", title: "Tiga masalah apa yang paling penting?", label: "Masalah", explanation: "Fokus pada masalah paling menyakitkan yang benar-benar dialami target pelanggan, bukan daftar masalah yang terlalu panjang.", example: "Profesional sibuk tidak punya waktu memasak sehat, bahan makanan sering terbuang, dan menu sehat terasa sulit disusun.", questions: ["Apa tiga masalah utamanya?", "Bagaimana mereka menyelesaikan masalah itu sekarang?"] },
  { blockId: "segments", title: "Siapa yang paling butuh solusi ini?", label: "Segmen Pelanggan", explanation: "Tentukan target utama dan kelompok kecil yang paling mungkin mencoba lebih awal.", example: "Profesional muda perkotaan yang aktif dan sibuk adalah early adopter karena paling sering menghadapi masalah waktu.", questions: ["Siapa target utamanya?", "Siapa yang paling mungkin mencoba lebih dulu?"] },
  { blockId: "uvp", title: "Apa alasan sederhana untuk memilih Anda?", label: "Proposisi Nilai Unik", explanation: "Buat satu kalimat yang mudah dipahami dan membedakan Anda dari pilihan yang sudah ada.", example: "Makan sehat tanpa repot, siap dalam 30 menit.", questions: ["Mengapa pelanggan perlu memperhatikan Anda?", "Apa yang membuat tawaran ini berbeda?"] },
  { blockId: "solution", title: "Solusi sederhana apa yang Anda berikan?", label: "Solusi", explanation: "Pilih solusi minimum yang secara langsung menjawab masalah utama. Tidak perlu membangun semua fitur sekaligus.", example: "Meal-kit berporsi, resep cepat, dan pengiriman mingguan.", questions: ["Solusi apa yang menjawab masalah tadi?", "Apa versi paling sederhana yang bisa diuji?"] },
  { blockId: "channels", title: "Bagaimana menemukan pelanggan pertama?", label: "Saluran", explanation: "Pilih jalur paling realistis dan hemat untuk menjangkau early adopter terlebih dahulu.", example: "Konten Instagram, iklan TikTok terbatas, dan kemitraan dengan gym lokal.", questions: ["Di mana calon pelanggan berada?", "Saluran mana yang paling murah untuk diuji?"] },
  { blockId: "revenue", title: "Bagaimana bisnis menghasilkan uang?", label: "Arus Pendapatan", explanation: "Tentukan apa yang dibayar pelanggan dan pola pembayarannya.", example: "Langganan meal-kit mingguan atau bulanan, plus add-on camilan sehat.", questions: ["Apa yang rela dibayar pelanggan?", "Sekali beli atau langganan?"] },
  { blockId: "costs", title: "Biaya besar apa yang perlu dipikirkan?", label: "Struktur Biaya", explanation: "Buat estimasi komponen biaya utama; belum perlu serinci laporan keuangan.", example: "Bahan baku, tim dapur, kurir, pemasaran, dan teknologi.", questions: ["Biaya apa yang terbesar?", "Mana biaya tetap dan biaya yang naik bersama penjualan?"] },
  { blockId: "metrics", title: "Angka apa yang menunjukkan kemajuan?", label: "Metrik Kunci", explanation: "Pilih ukuran sederhana untuk melihat apakah ide Anda benar-benar berkembang.", example: "Jumlah pendaftar trial, pesanan pertama, pelanggan yang kembali di minggu keempat, dan pendapatan bulanan.", questions: ["Angka apa yang paling penting dipantau?", "Tanda awal apa yang menunjukkan ada masalah?"] },
  { blockId: "advantage", title: "Apa yang sulit ditiru?", label: "Keunggulan Tak Tertandingi", explanation: "Ini bukan sekadar fitur. Cari aset, komunitas, data, atau kerja sama yang tidak mudah disalin pesaing.", example: "Jaringan pemasok organik eksklusif dan data preferensi menu yang makin kuat seiring waktu.", questions: ["Apa yang sulit ditiru pesaing?", "Apakah ini benar keunggulan jangka panjang?"] },
];

const storageKey = "business-model-canvas-draft";

const bmcExample: Record<string, string[]> = {
  segments: ["Profesional muda perkotaan usia 25-40 tahun yang sibuk tetapi ingin makan lebih sehat.", "Keluarga kecil yang ingin menyediakan makanan bergizi tanpa repot merencanakan menu."],
  value: ["Meal-kit bahan segar dengan porsi terukur dan resep yang siap dimasak kurang dari 30 menit.", "Menu sehat bervariasi setiap minggu sehingga pelanggan tidak perlu belanja dan merencanakan makan sendiri."],
  channels: ["Instagram dan TikTok untuk mengenalkan layanan dan membagikan inspirasi menu sehat.", "Website dan aplikasi untuk memilih menu serta menjadwalkan pengiriman."],
  relationships: ["Self-service lewat aplikasi untuk memilih menu dan mengatur preferensi.", "Tim bantuan pelanggan lewat chat untuk pertanyaan, komplain, atau perubahan pesanan."],
  revenue: ["Langganan meal-kit mingguan atau bulanan.", "Penjualan add-on seperti camilan sehat dan suplemen."],
  resources: ["Dapur produksi, bahan makanan segar, chef, dan tim ahli gizi.", "Aplikasi pemesanan, sistem data preferensi pelanggan, dan jaringan kurir."],
  activities: ["Merencanakan menu, membeli bahan, menyiapkan dan mengemas meal-kit.", "Mengirim pesanan serta menjalankan pemasaran digital."],
  partners: ["Petani dan pemasok bahan segar lokal.", "Mitra logistik cold-chain dan gym atau klinik kebugaran untuk rujukan pelanggan."],
  costs: ["Bahan baku, gaji tim dapur dan kurir, serta biaya pengiriman.", "Pemasaran digital, sewa fasilitas, dan biaya pengembangan teknologi."],
};

const vpcExample: Record<string, string[]> = {
  jobs: ["Makan bergizi seimbang setiap hari di tengah jadwal kerja yang padat.", "Menghemat waktu tanpa mengorbankan gaya hidup sehat."],
  pains: ["Tidak punya cukup waktu untuk belanja dan memasak pada hari kerja.", "Bahan makanan sering terbuang karena membeli terlalu banyak.", "Bingung menyusun menu sehat yang bervariasi."],
  gains: ["Makan sehat tanpa perlu merencanakan belanja dan menu sendiri.", "Punya variasi menu baru setiap minggu dan pengiriman yang dapat diandalkan."],
  products: ["Paket meal-kit mingguan dengan bahan segar berporsi dan resep cepat.", "Aplikasi untuk memilih serta mempersonalisasi menu.", "Layanan pengiriman terjadwal."],
  relievers: ["Porsi bahan yang sudah diukur mengurangi waktu belanja dan bahan yang terbuang.", "Resep siap pakai membantu pelanggan memasak tanpa bingung menyusun menu."],
  creators: ["Variasi menu mingguan membuat pelanggan tetap mudah makan sehat.", "Pengiriman terjadwal menciptakan kenyamanan dan menghemat waktu."],
};

const leanExample: Record<string, string[]> = {
  problem: ["Profesional sibuk tidak punya waktu memasak sehat.", "Bahan makanan sering terbuang dan menu sehat sulit direncanakan.", "Alternatif saat ini adalah makanan siap saji atau memasak dari nol."],
  segments: ["Profesional muda perkotaan usia 25-40 tahun yang sibuk dan peduli kesehatan.", "Early adopter: profesional lajang yang aktif mengikuti konten kesehatan dan fitness."],
  uvp: ["Makan sehat tanpa repot, siap dalam 30 menit."],
  solution: ["Meal-kit berporsi dengan resep cepat.", "Aplikasi personalisasi menu dan pengiriman mingguan."],
  channels: ["Konten Instagram dan TikTok, iklan digital terbatas, serta kemitraan dengan gym lokal."],
  revenue: ["Langganan meal-kit mingguan atau bulanan.", "Add-on camilan sehat dan suplemen."],
  costs: ["Bahan baku, tim dapur, kurir, pemasaran digital, dan teknologi."],
  metrics: ["Jumlah pendaftar trial, pesanan pertama, pelanggan yang kembali di minggu keempat, serta pendapatan bulanan."],
  advantage: ["Jaringan pemasok organik eksklusif dan data preferensi menu yang terus bertambah."],
};

const riskWeights: Record<string, number> = {
  value: 10,
  segments: 9,
  revenue: 8,
  channels: 6,
  relationships: 5,
  costs: 5,
  resources: 4,
  activities: 4,
  partners: 3,
};

function emptyCanvases(): Record<string, Record<string, CanvasItem[]>> {
  return Object.fromEntries(
    Object.entries(canvasDefinitions).map(([canvasId, canvas]) => [
      canvasId,
      Object.fromEntries(canvas.blocks.map((block) => [block.id, []])),
    ])
  );
}

export default function BusinessModelCanvasPage() {
  const [companyName, setCompanyName] = useState("");
  const [canvases, setCanvases] = useState<Record<string, Record<string, CanvasItem[]>>>(emptyCanvases);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [wizardStep, setWizardStep] = useState<number | null>(null);
  const [wizardCanvasId, setWizardCanvasId] = useState<CanvasId>("business");
  const [wizardText, setWizardText] = useState("");
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [isExperimentFormOpen, setIsExperimentFormOpen] = useState(false);
  const [experimentDraft, setExperimentDraft] = useState<Omit<Experiment, "id">>({ blockId: "segments", hypothesis: "", method: "", result: "", status: "Belum diuji" });
  const [coherenceResult, setCoherenceResult] = useState<CoherenceResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [crossCanvasResult, setCrossCanvasResult] = useState<CrossCanvasResult | null>(null);
  const [isCrossAnalyzing, setIsCrossAnalyzing] = useState(false);
  const [editingItem, setEditingItem] = useState<{ canvasId: string; blockId: string; item: CanvasItem } | null>(null);
  const [editingText, setEditingText] = useState("");
  const backupInputRef = useRef<HTMLInputElement>(null);
  const { apiKey, model, status } = useAiStore();
  const aiReady = status === "valid";

  useEffect(() => {
    const savedDraft = localStorage.getItem(storageKey);
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        setCompanyName(parsed.companyName ?? "");
        setCanvases(parsed.canvases ?? emptyCanvases());
        setExperiments(parsed.experiments ?? []);
        setCoherenceResult(parsed.coherenceResult ?? null);
        setCrossCanvasResult(parsed.crossCanvasResult ?? null);
      } catch {
        localStorage.removeItem(storageKey);
      }
    }
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem(storageKey, JSON.stringify({ version: 1, companyName, canvases, experiments, coherenceResult, crossCanvasResult }));
    }
  }, [companyName, canvases, experiments, coherenceResult, crossCanvasResult, isHydrated]);

  const invalidateAnalyses = () => {
    setCoherenceResult(null);
    setCrossCanvasResult(null);
  };

  const addItem = (canvasId: string, blockId: string) => {
    const text = drafts[`${canvasId}-${blockId}`]?.trim();
    if (!text) return;
    invalidateAnalyses();
    setCanvases((current) => ({
      ...current,
      [canvasId]: {
        ...current[canvasId],
        [blockId]: [...current[canvasId][blockId], { id: crypto.randomUUID(), text, validated: false }],
      },
    }));
    setDrafts((current) => ({ ...current, [`${canvasId}-${blockId}`]: "" }));
  };

  const updateItem = (canvasId: string, blockId: string, itemId: string, change: Partial<CanvasItem>) => {
    invalidateAnalyses();
    setCanvases((current) => ({
      ...current,
      [canvasId]: {
        ...current[canvasId],
        [blockId]: current[canvasId][blockId].map((item) => item.id === itemId ? { ...item, ...change } : item),
      },
    }));
  };

  const toggleBlockValidation = (canvasId: string, blockId: string) => {
    invalidateAnalyses();
    setCanvases((current) => {
      const blockItems = current[canvasId][blockId];
      const shouldValidate = !blockItems.every((item) => item.validated);
      return {
        ...current,
        [canvasId]: {
          ...current[canvasId],
          [blockId]: blockItems.map((item) => ({ ...item, validated: shouldValidate })),
        },
      };
    });
  };

  const removeItem = (canvasId: string, blockId: string, itemId: string) => {
    invalidateAnalyses();
    setCanvases((current) => ({
      ...current,
      [canvasId]: {
        ...current[canvasId],
        [blockId]: current[canvasId][blockId].filter((item) => item.id !== itemId),
      },
    }));
  };

  const openItemEditor = (canvasId: string, blockId: string, item: CanvasItem) => {
    setEditingText(item.text);
    setEditingItem({ canvasId, blockId, item });
  };

  const saveEditedItem = () => {
    if (!editingItem) return;
    const text = editingText.trim();
    if (!text) {
      toast.error("Poin tidak boleh kosong.");
      return;
    }
    updateItem(editingItem.canvasId, editingItem.blockId, editingItem.item.id, { text });
    setEditingItem(null);
    toast.success("Poin diperbarui.");
  };

  const openWizard = (stepIndex: number, canvasId: CanvasId = "business") => {
    setWizardText("");
    setWizardCanvasId(canvasId);
    setWizardStep(stepIndex);
  };

  const saveWizardStep = () => {
    if (wizardStep === null) return;
    const steps = wizardCanvasId === "business" ? bmcWizardSteps : wizardCanvasId === "value" ? vpcWizardSteps : leanWizardSteps;
    const step = steps[wizardStep];
    const text = wizardText.trim();
    if (!text) {
      toast.error("Tulis minimal satu jawaban sebelum melanjutkan.");
      return;
    }
    invalidateAnalyses();
    setCanvases((current) => ({
      ...current,
      [wizardCanvasId]: {
        ...current[wizardCanvasId],
        [step.blockId]: [...current[wizardCanvasId][step.blockId], { id: crypto.randomUUID(), text, validated: false }],
      },
    }));
    setWizardText("");
    if (wizardStep === steps.length - 1) {
      setWizardStep(null);
      toast.success("Jawaban Anda sudah tersimpan di canvas.");
    } else {
      setWizardStep(wizardStep + 1);
    }
  };

  const loadExample = () => {
    invalidateAnalyses();
    setCompanyName("Dapur Sehat");
    setCanvases((current) => ({
      ...current,
      business: Object.fromEntries(
        Object.entries(bmcExample).map(([blockId, items]) => [
          blockId,
          items.map((text) => ({ id: crypto.randomUUID(), text, validated: false })),
        ])
      ),
    }));
    toast.success("Contoh Dapur Sehat dimuat. Tinjau setiap blok untuk memahami alurnya.");
  };

  const clearBusinessCanvas = () => {
    if (!window.confirm("Hapus semua jawaban Business Model Canvas? Tindakan ini tidak dapat dibatalkan.")) return;
    invalidateAnalyses();
    setCanvases((current) => ({
      ...current,
      business: Object.fromEntries(canvasDefinitions.business.blocks.map((block) => [block.id, []])),
    }));
    setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith("business-"))));
    setWizardStep(null);
    toast.success("Business Model Canvas sudah dibersihkan.");
  };

  const loadCanvasExample = (canvasId: "value" | "lean", example: Record<string, string[]>, label: string) => {
    invalidateAnalyses();
    setCompanyName("Dapur Sehat");
    setCanvases((current) => ({
      ...current,
      [canvasId]: Object.fromEntries(
        Object.entries(example).map(([blockId, items]) => [
          blockId,
          items.map((text) => ({ id: crypto.randomUUID(), text, validated: false })),
        ])
      ),
    }));
    toast.success(`Contoh Dapur Sehat dimuat ke ${label}.`);
  };

  const clearCanvas = (canvasId: "value" | "lean", label: string) => {
    if (!window.confirm(`Hapus semua jawaban ${label}? Tindakan ini tidak dapat dibatalkan.`)) return;
    invalidateAnalyses();
    setCanvases((current) => ({
      ...current,
      [canvasId]: Object.fromEntries(canvasDefinitions[canvasId].blocks.map((block) => [block.id, []])),
    }));
    setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${canvasId}-`))));
    setWizardStep(null);
    toast.success(`${label} sudah dibersihkan.`);
  };

  const downloadBackup = () => {
    const backup = { version: 1, exportedAt: new Date().toISOString(), companyName, canvases, experiments, coherenceResult, crossCanvasResult };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `business-model-canvas-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Backup berhasil diunduh. API key tidak disertakan.");
  };

  const hasValidCanvasStructure = (candidate: unknown) => {
    if (!candidate || typeof candidate !== "object") return false;
    const canvasData = candidate as Record<string, unknown>;
    return Object.entries(canvasDefinitions).every(([canvasId, canvas]) => {
      const blocks = canvasData[canvasId];
      if (!blocks || typeof blocks !== "object") return false;
      const blockData = blocks as Record<string, unknown>;
      return canvas.blocks.every((block) => Array.isArray(blockData[block.id]) && blockData[block.id].every((item) => item && typeof item === "object" && typeof item.id === "string" && typeof item.text === "string" && typeof item.validated === "boolean"));
    });
  };

  const restoreBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const backup = JSON.parse(String(reader.result));
        if (!backup || typeof backup !== "object" || !hasValidCanvasStructure(backup.canvases)) throw new Error("Invalid backup");
        if (!window.confirm("Pulihkan backup ini? Data canvas yang ada di browser akan diganti.")) return;
        setCompanyName(typeof backup.companyName === "string" ? backup.companyName : "");
        setCanvases(backup.canvases);
        setExperiments(Array.isArray(backup.experiments) ? backup.experiments : []);
        setCoherenceResult(backup.coherenceResult ?? null);
        setCrossCanvasResult(backup.crossCanvasResult ?? null);
        setDrafts({});
        setWizardStep(null);
        toast.success("Backup berhasil dipulihkan.");
      } catch {
        toast.error("File backup tidak valid atau tidak dapat dibaca.");
      }
    };
    reader.readAsText(file);
  };

  const printWorkspace = () => {
    const escapeHtml = (value: string) => value.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character] ?? character);
    const canvasSections = Object.entries(canvasDefinitions).map(([canvasId, canvas]) => `<section><h2>${canvas.label}</h2><div class="canvas">${canvas.blocks.map((block) => `<article><h3>${block.title}</h3>${canvases[canvasId][block.id].length ? `<ul>${canvases[canvasId][block.id].map((item) => `<li>${escapeHtml(item.text)} <span class="status ${item.validated ? "validated" : "assumption"}">${item.validated ? "Tervalidasi" : "Asumsi"}</span></li>`).join("")}</ul>` : "<p class=empty>Belum diisi</p>"}</article>`).join("")}</div></section>`).join("");
    const experimentRows = experiments.length ? experiments.map((experiment) => `<tr><td>${escapeHtml(canvasDefinitions.business.blocks.find((block) => block.id === experiment.blockId)?.title ?? experiment.blockId)}</td><td>${escapeHtml(experiment.hypothesis)}</td><td>${escapeHtml(experiment.method)}</td><td>${escapeHtml(experiment.result || "-")}</td><td>${escapeHtml(experiment.status)}</td></tr>`).join("") : "<tr><td colspan=5>Belum ada eksperimen.</td></tr>";
    const analysis = coherenceResult ? `<section><h2>Analisis BMC dengan AI</h2><p><strong>Indikator keterhubungan: ${coherenceResult.score}/100</strong></p><p>${escapeHtml(coherenceResult.summary)}</p><h3>Yang perlu diperiksa</h3><ul>${coherenceResult.issues.map((item) => `<li><strong>${escapeHtml(item.blocks)}:</strong> ${escapeHtml(item.issue)} Saran: ${escapeHtml(item.suggestion)}</li>`).join("")}</ul></section>` : "";
    const crossAnalysis = crossCanvasResult ? `<section><h2>Analisis Lintas-Canvas dengan AI</h2><p><strong>Indikator keterhubungan: ${crossCanvasResult.score}/100</strong></p><p>${escapeHtml(crossCanvasResult.summary)}</p><h3>Yang belum sinkron</h3><ul>${crossCanvasResult.misalignments.map((item) => `<li><strong>${escapeHtml(item.across)}:</strong> ${escapeHtml(item.issue)} Saran: ${escapeHtml(item.suggestion)}</li>`).join("")}</ul></section>` : "";
    const report = `<!doctype html><html><head><title>Business Model Canvas - ${escapeHtml(companyName || "Workspace")}</title><style>body{font-family:Arial,sans-serif;color:#172033;margin:32px;line-height:1.45}h1{margin-bottom:4px}h2{border-bottom:2px solid #2563eb;padding-bottom:6px;margin-top:30px}h3{font-size:13px;margin:0 0 8px}.meta,.empty{color:#64748b}.canvas{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.canvas article{border:1px solid #cbd5e1;padding:12px;break-inside:avoid}ul{padding-left:20px;margin:0}li{margin:6px 0}.status{font-size:10px;border-radius:10px;padding:2px 6px;white-space:nowrap}.validated{background:#dcfce7;color:#166534}.assumption{background:#fef3c7;color:#92400e}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;vertical-align:top}th{background:#eff6ff}@media print{body{margin:16mm}.canvas{grid-template-columns:repeat(3,1fr)}}@media(max-width:700px){.canvas{grid-template-columns:1fr}}</style></head><body><h1>Business Model Canvas Studio</h1><p class=meta>${escapeHtml(companyName || "Tanpa nama bisnis")} | Diekspor ${new Date().toLocaleDateString("id-ID")}</p>${canvasSections}${analysis}${crossAnalysis}<section><h2>Log Eksperimen Validasi</h2><table><thead><tr><th>Blok</th><th>Hipotesis</th><th>Cara Uji</th><th>Hasil</th><th>Status</th></tr></thead><tbody>${experimentRows}</tbody></table></section></body></html>`;
    const reportUrl = URL.createObjectURL(new Blob([report], { type: "text/html" }));
    const printFrame = document.createElement("iframe");
    printFrame.setAttribute("aria-hidden", "true");
    printFrame.style.cssText = "position:fixed;width:1px;height:1px;right:0;bottom:0;border:0;opacity:0;pointer-events:none";
    printFrame.onload = () => {
      const frameWindow = printFrame.contentWindow;
      if (!frameWindow) {
        printFrame.remove();
        URL.revokeObjectURL(reportUrl);
        toast.error("Dokumen PDF tidak dapat dibuat.");
        return;
      }
      frameWindow.addEventListener("afterprint", () => {
        printFrame.remove();
        URL.revokeObjectURL(reportUrl);
      }, { once: true });
      frameWindow.focus();
      frameWindow.print();
    };
    printFrame.src = reportUrl;
    document.body.appendChild(printFrame);
  };

  const exportExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();
      Object.entries(canvasDefinitions).forEach(([canvasId, canvas]) => {
        const rows = canvas.blocks.flatMap((block) => canvases[canvasId][block.id].length
          ? canvases[canvasId][block.id].map((item) => ({ Blok: block.title, Poin: item.text, Status: item.validated ? "Tervalidasi" : "Asumsi" }))
          : [{ Blok: block.title, Poin: "", Status: "Belum diisi" }]
        );
        const sheet = XLSX.utils.json_to_sheet(rows);
        sheet["!cols"] = [{ wch: 28 }, { wch: 80 }, { wch: 16 }];
        XLSX.utils.book_append_sheet(workbook, sheet, canvas.label.slice(0, 31));
      });
      const experimentSheet = XLSX.utils.json_to_sheet(experiments.map((experiment) => ({
        Blok: canvasDefinitions.business.blocks.find((block) => block.id === experiment.blockId)?.title ?? experiment.blockId,
        Hipotesis: experiment.hypothesis,
        "Cara Uji": experiment.method,
        Hasil: experiment.result,
        Status: experiment.status,
      })));
      experimentSheet["!cols"] = [{ wch: 28 }, { wch: 60 }, { wch: 60 }, { wch: 60 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(workbook, experimentSheet, "Eksperimen");
      const analysisRows = [
        ...(coherenceResult ? [{ Analisis: "Koherensi BMC", Skor: `${coherenceResult.score}/100`, Ringkasan: coherenceResult.summary }] : []),
        ...(crossCanvasResult ? [{ Analisis: "Lintas Canvas", Skor: `${crossCanvasResult.score}/100`, Ringkasan: crossCanvasResult.summary }] : []),
      ];
      if (analysisRows.length) {
        const analysisSheet = XLSX.utils.json_to_sheet(analysisRows);
        analysisSheet["!cols"] = [{ wch: 24 }, { wch: 14 }, { wch: 100 }];
        XLSX.utils.book_append_sheet(workbook, analysisSheet, "Analisis");
      }
      XLSX.writeFile(workbook, `business-model-canvas-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success("Excel berhasil diunduh.");
    } catch {
      toast.error("Excel belum dapat dibuat. Coba ulangi beberapa saat lagi.");
    }
  };

  const saveExperiment = () => {
    if (!experimentDraft.hypothesis.trim() || !experimentDraft.method.trim()) {
      toast.error("Isi hipotesis dan cara menguji terlebih dahulu.");
      return;
    }
    setExperiments((current) => [...current, { ...experimentDraft, id: crypto.randomUUID() }]);
    setExperimentDraft({ blockId: "segments", hypothesis: "", method: "", result: "", status: "Belum diuji" });
    setIsExperimentFormOpen(false);
    toast.success("Eksperimen validasi disimpan.");
  };

  const analyzeCoherence = async () => {
    if (!aiReady || !apiKey || bmcBlocksCompleted !== 9) return;
    setIsAnalyzing(true);
    try {
      const canvasSummary = canvasDefinitions.business.blocks.map((block) => `${block.title}: ${canvases.business[block.id].map((item) => item.text).join(" | ")}`).join("\n");
      const client = new GoogleGenerativeAI(apiKey);
      const generativeModel = client.getGenerativeModel({ model });
      const response = await generativeModel.generateContent(`Anda adalah fasilitator strategi bisnis. Analisis koherensi Business Model Canvas berikut untuk bisnis bernama ${companyName || "tanpa nama"}. Berikan respons Bahasa Indonesia yang praktis untuk orang awam. Jangan membuat fakta baru. Nilai hanya konsistensi dari data yang tersedia. Balas HANYA JSON valid dengan struktur: {"score":number 0-100,"summary":"string singkat","strengths":["string"],"issues":[{"blocks":"nama blok","issue":"masalah sederhana","suggestion":"langkah praktis"}],"nextSteps":["string"]}. Maksimal 3 strengths, 3 issues, dan 3 nextSteps.\n\n${canvasSummary}`);
      const raw = response.response.text().replace(/^```json\s*|\s*```$/g, "").trim();
      const parsed = JSON.parse(raw) as CoherenceResult;
      setCoherenceResult(parsed);
    } catch {
      toast.error("Analisis belum dapat dilakukan. Periksa API key dan model yang dipilih.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analyzeCrossCanvas = async () => {
    if (!aiReady || !apiKey) return;
    setIsCrossAnalyzing(true);
    try {
      const canvasSummary = Object.entries(canvasDefinitions).map(([canvasId, canvas]) => `${canvas.label}:\n${canvas.blocks.map((block) => `${block.title}: ${canvases[canvasId][block.id].map((item) => item.text).join(" | ") || "Belum diisi"}`).join("\n")}`).join("\n\n");
      const client = new GoogleGenerativeAI(apiKey);
      const generativeModel = client.getGenerativeModel({ model });
      const response = await generativeModel.generateContent(`Anda adalah fasilitator strategi bisnis. Bandingkan Business Model Canvas, Value Proposition Canvas, dan Lean Canvas berikut. Fokus pada apakah masalah pelanggan, target pelanggan, solusi/nilai, saluran, dan pendapatan mengarah ke cerita bisnis yang sama. Berikan respons Bahasa Indonesia sederhana, praktis, dan jangan menciptakan fakta baru. Balas HANYA JSON valid: {"score":number 0-100,"summary":"string singkat","alignedPoints":["string"],"misalignments":[{"across":"canvas atau blok terkait","issue":"masalah sederhana","suggestion":"langkah praktis"}],"nextSteps":["string"]}. Maksimal 3 poin tiap daftar.\n\n${canvasSummary}`);
      const raw = response.response.text().replace(/^```json\s*|\s*```$/g, "").trim();
      setCrossCanvasResult(JSON.parse(raw) as CrossCanvasResult);
    } catch {
      toast.error("Analisis lintas-canvas belum dapat dilakukan. Periksa API key dan model Anda.");
    } finally {
      setIsCrossAnalyzing(false);
    }
  };

  const suggestValueProposition = async () => {
    if (!aiReady || !apiKey) {
      toast.error("Tes API key BYOK terlebih dahulu dari halaman Galeri Tools.");
      return;
    }

    setIsSuggesting(true);
    try {
      const context = Object.values(canvases.business).flat().map((item) => item.text).join("; ");
      const client = new GoogleGenerativeAI(apiKey);
      const generativeModel = client.getGenerativeModel({ model });
      const result = await generativeModel.generateContent(
        `Anda adalah fasilitator strategi bisnis. Berikan maksimal 3 poin singkat Value Proposition dalam Bahasa Indonesia untuk ${companyName || "bisnis ini"}. Konteks canvas saat ini: ${context || "belum ada"}. Jawab sebagai daftar poin tanpa judul.`
      );
      const suggestions = result.response.text().split("\n").map((text) => text.replace(/^[-*\d.\s]+/, "").trim()).filter(Boolean);
      if (!suggestions.length) throw new Error("Empty suggestion");
      setCanvases((current) => ({
        ...current,
        business: {
          ...current.business,
          value: [...current.business.value, ...suggestions.map((text) => ({ id: crypto.randomUUID(), text, validated: false }))],
        },
      }));
      toast.success("Saran AI ditambahkan ke Value Propositions.");
    } catch {
      toast.error("AI belum dapat memberi saran. Periksa model dan API key Anda.");
    } finally {
      setIsSuggesting(false);
    }
  };

  const completedItems = Object.values(canvases).flatMap((canvas) => Object.values(canvas).flat()).length;
  const validatedItems = Object.values(canvases).flatMap((canvas) => Object.values(canvas).flat()).filter((item) => item.validated).length;
  const bmcBlocksCompleted = canvasDefinitions.business.blocks.filter((block) => canvases.business[block.id].length > 0).length;
  const riskyAssumptions = canvasDefinitions.business.blocks.flatMap((block) =>
    canvases.business[block.id]
      .filter((item) => !item.validated)
      .map((item) => ({ ...item, blockTitle: block.title, weight: riskWeights[block.id] }))
  ).sort((first, second) => second.weight - first.weight).slice(0, 5);
  const firstIncompleteStep = bmcWizardSteps.findIndex((step) => canvases.business[step.blockId].length === 0);
  const nextWizardStep = firstIncompleteStep === -1 ? bmcWizardSteps.length - 1 : firstIncompleteStep;
  const activeWizardSteps = wizardCanvasId === "business" ? bmcWizardSteps : wizardCanvasId === "value" ? vpcWizardSteps : leanWizardSteps;
  const activeWizardStep = wizardStep === null ? null : activeWizardSteps[wizardStep];
  const canAnalyze = aiReady && bmcBlocksCompleted === 9;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Button variant="ghost" size="sm" asChild className="w-fit px-0 text-muted-foreground">
            <Link href="/tools"><ArrowLeft className="h-4 w-4" /> Kembali ke Galeri Tools</Link>
          </Button>
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge className="bg-blue-600 text-white hover:bg-blue-600">Strategi & Perencanaan</Badge>
              <Badge variant="outline">Draft tersimpan di browser</Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-normal sm:text-3xl">Business Model Canvas Studio</h1>
            <p className="mt-1 text-sm text-muted-foreground">Rancang model bisnis, uji asumsi, dan rapikan nilai yang Anda tawarkan.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center sm:min-w-52">
          <Card><CardContent className="p-3"><p className="text-xl font-bold">{completedItems}</p><p className="text-xs text-muted-foreground">Poin dicatat</p></CardContent></Card>
          <Card><CardContent className="p-3"><p className="text-xl font-bold">{validatedItems}</p><p className="text-xs text-muted-foreground">Tervalidasi</p></CardContent></Card>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Simpan salinan workspace sebelum menghapus data browser atau pindah perangkat.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" size="sm" onClick={printWorkspace} className="w-full sm:w-auto"><Printer className="h-4 w-4" /> Ekspor PDF</Button>
          <Button variant="outline" size="sm" onClick={exportExcel} className="w-full sm:w-auto"><FileSpreadsheet className="h-4 w-4" /> Ekspor Excel</Button>
          <Button variant="outline" size="sm" onClick={downloadBackup} className="w-full sm:w-auto"><Download className="h-4 w-4" /> Unduh Backup</Button>
          <Button variant="outline" size="sm" onClick={() => backupInputRef.current?.click()} className="w-full sm:w-auto"><Upload className="h-4 w-4" /> Pulihkan Backup</Button>
          <input ref={backupInputRef} type="file" accept="application/json,.json" onChange={restoreBackup} className="hidden" />
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-2">
            <label htmlFor="company-name" className="text-sm font-medium">Nama bisnis atau inisiatif</label>
            <Input id="company-name" value={companyName} onChange={(event) => setCompanyName(event.target.value)} placeholder="Contoh: HRDKU Talent Platform" />
          </div>
          <Badge className={aiReady ? "h-10 justify-center bg-green-600 px-3 text-white hover:bg-green-600" : "h-10 justify-center px-3"} variant={aiReady ? "secondary" : "outline"}>
            {aiReady ? <><Check className="mr-1 h-4 w-4" /> AI siap</> : <><Bot className="mr-1 h-4 w-4" /> API key belum siap</>}
          </Badge>
        </CardContent>
      </Card>

      <Tabs defaultValue="business" className="space-y-4">
        <TabsList className="h-auto w-full justify-start overflow-x-auto bg-muted p-1 text-muted-foreground">
          {Object.entries(canvasDefinitions).map(([canvasId, canvas]) => <TabsTrigger key={canvasId} value={canvasId} className="shrink-0">{canvas.label}</TabsTrigger>)}
        </TabsList>
        {Object.entries(canvasDefinitions).map(([canvasId, canvas]) => (
          <TabsContent key={canvasId} value={canvasId} className="space-y-4">
            {canvasId === "business" && (
              <details open className="rounded-lg border border-amber-700/60 bg-amber-50/40 px-4 py-3 text-slate-800 [&_summary::-webkit-details-marker]:hidden dark:bg-amber-950/20 dark:text-slate-100">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-semibold text-amber-900 dark:text-amber-200">
                  <span>
                    Apa Itu Business Model Canvas? Baca dulu sebelum mulai mengisi
                    <span className="mt-1 block text-sm font-normal text-muted-foreground">Sejarah singkat, logika sembilan blok, dan alat terkait yang perlu Anda tahu.</span>
                  </span>
                  <span className="pt-0.5 text-lg">+</span>
                </summary>
                <div className="space-y-5 pt-5 text-sm leading-6">
                  <section>
                    <h2 className="font-semibold text-foreground">Apa Itu Business Model Canvas?</h2>
                    <p className="mt-1 text-muted-foreground">Business Model Canvas atau BMC adalah alat visual strategis satu halaman yang dikembangkan oleh Alexander Osterwalder dan Yves Pigneur. Sembilan elemen utama bisnis dipetakan dalam satu pandangan agar tim dapat melihat gambaran besar, mendiskusikan keterkaitan antarelemen, dan memperbaiki model bisnis tanpa menulis ulang dokumen rencana bisnis yang panjang.</p>
                  </section>
                  <section>
                    <h2 className="font-semibold text-foreground">Kenapa BMC Berguna, dan Kapan Sebaiknya Dipakai?</h2>
                    <p className="mt-1 text-muted-foreground">Nilai BMC ada pada percakapan dan pengujian logikanya. Kontradiksi antarblok akan lebih mudah terlihat, misalnya janji harga murah dengan struktur biaya yang tinggi. Gunakan saat merancang bisnis baru, mengevaluasi model yang berjalan, atau menyamakan pemahaman tim dan investor. Setiap isi kanvas adalah hipotesis yang perlu diuji ke pasar nyata, bukan dokumen final.</p>
                  </section>
                  <section>
                    <h2 className="font-semibold text-foreground">Cara Membaca Kanvas: Sisi Kiri vs Sisi Kanan</h2>
                    <p className="mt-1 text-muted-foreground">Blok di sisi kiri dan kanan bertemu pada Value Propositions di tengah. Keduanya harus saling mendukung agar model bisnis dapat berjalan dan menghasilkan nilai.</p>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <div className="rounded-md border bg-background/80 p-3">
                        <h3 className="text-xs font-bold uppercase text-slate-700 dark:text-slate-200">Sisi Kiri: Efisiensi (Logika)</h3>
                        <p className="mt-1 text-muted-foreground">Key Partners, Key Activities, dan Key Resources menjawab apa yang dibutuhkan agar bisnis berjalan. Ini sisi supply: bagaimana nilai diproduksi seefisien mungkin dan bermuara pada Cost Structure.</p>
                      </div>
                      <div className="rounded-md border border-amber-600/60 bg-amber-100/50 p-3 dark:bg-amber-950/30">
                        <h3 className="text-xs font-bold uppercase text-amber-900 dark:text-amber-200">Sisi Kanan: Nilai (Emosi)</h3>
                        <p className="mt-1 text-muted-foreground">Customer Segments, Customer Relationships, dan Channels menjawab untuk siapa serta bagaimana nilai disampaikan. Ini sisi demand: bagaimana nilai dirasakan dan dibayar pelanggan melalui Revenue Streams.</p>
                      </div>
                    </div>
                    <p className="mt-3 text-muted-foreground">Cost Structure dan Revenue Streams adalah rumus profitabilitas paling sederhana: total pendapatan dikurangi total biaya. Jika gambaran kasarnya belum masuk akal, rancang ulang blok yang mendukungnya sebelum melangkah lebih jauh.</p>
                  </section>
                  <section>
                    <h2 className="font-semibold text-foreground">Prinsip Penting Sebelum Mulai</h2>
                    <p className="mt-1 text-muted-foreground">Gunakan fakta dari pelanggan nyata, bukan asumsi internal. Tinjau ulang kanvas secara berkala, dan mulai dari Customer Segments serta Value Propositions agar blok operasional dan biaya memiliki landasan yang lebih kuat.</p>
                  </section>
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-md border bg-background/80 p-3"><h3 className="font-semibold">Value Proposition Canvas</h3><p className="mt-1 text-muted-foreground">Alat pelengkap untuk memperdalam hubungan antara nilai yang Anda tawarkan dan kebutuhan pelanggan.</p></div>
                    <div className="rounded-md border bg-background/80 p-3"><h3 className="font-semibold">Lean Canvas</h3><p className="mt-1 text-muted-foreground">Alternatif untuk startup tahap awal yang fokus pada masalah, solusi, metrik, dan risiko.</p></div>
                    <div className="rounded-md border bg-background/80 p-3"><h3 className="font-semibold">Pola Model Bisnis</h3><p className="mt-1 text-muted-foreground">Gunakan freemium, subscription, platform, atau pola lain sebagai bahan inspirasi.</p></div>
                  </div>
                </div>
              </details>
            )}
            {canvasId === "business" && (
              <Card className="border-blue-200 bg-blue-50/40">
                <CardContent className="space-y-4 p-4">
                  <div>
                    <h2 className="font-semibold text-foreground">Isi Business Model Canvas secara bertahap</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Jawab satu pertanyaan sederhana dalam satu waktu. Anda selalu bisa kembali untuk memperbaiki jawaban.</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
                    {bmcWizardSteps.map((step, index) => {
                      const isComplete = canvases.business[step.blockId].length > 0;
                      const isCurrent = index === nextWizardStep;
                      return <button key={step.blockId} type="button" onClick={() => openWizard(index)} className={`min-h-16 rounded-md border px-2 py-1 text-center text-xs transition-colors ${isComplete ? "border-green-600 bg-green-50 text-green-800" : isCurrent ? "border-blue-600 bg-blue-600 text-white" : "border-muted bg-background text-muted-foreground hover:border-blue-400"}`}><span className="block text-sm font-bold">{isComplete ? <Check className="mx-auto h-4 w-4" /> : index + 1}</span><span className="mt-1 block leading-4">{step.label}</span></button>;
                    })}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button onClick={() => openWizard(nextWizardStep)} className="w-full sm:w-auto"><Sparkles className="h-4 w-4" /> {firstIncompleteStep === -1 ? "Tinjau Canvas" : completedItems ? "Lanjutkan Mengisi" : "Mulai Mengisi"}</Button>
                    <Button variant="outline" onClick={loadExample} className="w-full sm:w-auto">Muat Contoh</Button>
                    <Button variant="outline" onClick={clearBusinessCanvas} className="w-full sm:w-auto">Bersihkan Semua</Button>
                  </div>
                </CardContent>
              </Card>
            )}
            {canvasId === "value" && (
              <details open className="rounded-lg border border-amber-700/60 bg-amber-50/40 px-4 py-3 text-slate-800 [&_summary::-webkit-details-marker]:hidden dark:bg-amber-950/20 dark:text-slate-100">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-semibold text-amber-900 dark:text-amber-200">
                  <span>
                    Apa Itu Value Proposition Canvas? Baca dulu sebelum mulai mengisi
                    <span className="mt-1 block text-sm font-normal text-muted-foreground">Cara pakai, struktur dua sisi, dan cara mengecek kecocokan dengan pelanggan.</span>
                  </span>
                  <span className="pt-0.5 text-lg">+</span>
                </summary>
                <div className="space-y-5 pt-5 text-sm leading-6">
                  <section><h2 className="font-semibold text-foreground">Apa Itu Value Proposition Canvas?</h2><p className="mt-1 text-muted-foreground">Value Proposition Canvas atau VPC adalah alat pelengkap Business Model Canvas dari Strategyzer. VPC memperdalam hubungan antara Value Propositions dan Customer Segments agar produk dirancang untuk masalah serta kebutuhan pelanggan yang nyata, bukan asumsi internal.</p></section>
                  <section><h2 className="font-semibold text-foreground">Struktur: Profil Pelanggan vs Peta Nilai</h2><p className="mt-1 text-muted-foreground">Dua sisi kanvas harus saling terhubung: pahami dunia pelanggan terlebih dahulu, lalu rancang penawaran yang menjawabnya.</p><div className="mt-3 grid gap-3 md:grid-cols-2"><div className="rounded-md border bg-background/80 p-3"><h3 className="text-xs font-bold uppercase text-slate-700 dark:text-slate-200">Peta Nilai: Sisi Anda</h3><p className="mt-1 text-muted-foreground"><strong>Products & Services</strong> adalah penawaran konkret. <strong>Pain Relievers</strong> menjelaskan masalah spesifik yang diredakan. <strong>Gain Creators</strong> menjelaskan manfaat yang diciptakan.</p></div><div className="rounded-md border border-amber-600/60 bg-amber-100/50 p-3 dark:bg-amber-950/30"><h3 className="text-xs font-bold uppercase text-amber-900 dark:text-amber-200">Profil Pelanggan: Sisi Mereka</h3><p className="mt-1 text-muted-foreground"><strong>Customer Jobs</strong> adalah hal yang ingin diselesaikan pelanggan. <strong>Pains</strong> adalah hambatan atau risiko. <strong>Gains</strong> adalah hasil yang mereka harapkan.</p></div></div></section>
                  <section><h2 className="font-semibold text-foreground">Cara Menggunakan dan Mengecek Fit</h2><p className="mt-1 text-muted-foreground">Isi Customer Jobs, Pains, dan Gains lebih dahulu. Sesudah itu isi Products & Services, Pain Relievers, dan Gain Creators. Pastikan setiap masalah atau manfaat yang penting memiliki jawaban eksplisit di sisi penawaran. Kecocokan kuat ini adalah Problem-Solution Fit, fondasi sebelum Product-Market Fit.</p></section>
                </div>
              </details>
            )}
            {canvasId === "value" && (
              <Card className="border-blue-200 bg-blue-50/40"><CardContent className="space-y-4 p-4"><div><h2 className="font-semibold text-foreground">Pahami pelanggan sebelum merancang produk</h2><p className="mt-1 text-sm text-muted-foreground">Isi Profil Pelanggan terlebih dahulu, baru lanjutkan ke Peta Nilai yang menjawab kebutuhan mereka.</p></div><div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{vpcWizardSteps.map((step, index) => { const complete = canvases.value[step.blockId].length > 0; return <button key={step.blockId} type="button" onClick={() => openWizard(index, "value")} className={`min-h-16 rounded-md border px-2 py-1 text-center text-xs transition-colors ${complete ? "border-green-600 bg-green-50 text-green-800" : "border-muted bg-background text-muted-foreground hover:border-blue-400"}`}><span className="block text-sm font-bold">{complete ? <Check className="mx-auto h-4 w-4" /> : index + 1}</span><span className="mt-1 block leading-4">{step.label}</span></button>; })}</div><div className="flex flex-col gap-2 sm:flex-row"><Button onClick={() => openWizard(vpcWizardSteps.findIndex((step) => canvases.value[step.blockId].length === 0) === -1 ? vpcWizardSteps.length - 1 : vpcWizardSteps.findIndex((step) => canvases.value[step.blockId].length === 0), "value")} className="w-full sm:w-auto"><Sparkles className="h-4 w-4" /> Mulai / Lanjutkan Mengisi</Button><Button variant="outline" onClick={() => loadCanvasExample("value", vpcExample, "Value Proposition Canvas")} className="w-full sm:w-auto">Muat Contoh</Button><Button variant="outline" onClick={() => clearCanvas("value", "Value Proposition Canvas")} className="w-full sm:w-auto">Bersihkan Semua</Button></div></CardContent></Card>
            )}
            {canvasId === "lean" && (
              <details open className="rounded-lg border border-amber-700/60 bg-amber-50/40 px-4 py-3 text-slate-800 [&_summary::-webkit-details-marker]:hidden dark:bg-amber-950/20 dark:text-slate-100">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-semibold text-amber-900 dark:text-amber-200">
                  <span>
                    Apa Itu Lean Canvas? Baca dulu sebelum mulai mengisi
                    <span className="mt-1 block text-sm font-normal text-muted-foreground">Cara pakai, sembilan blok, dan bedanya dengan Business Model Canvas.</span>
                  </span>
                  <span className="pt-0.5 text-lg">+</span>
                </summary>
                <div className="space-y-5 pt-5 text-sm leading-6">
                  <section><h2 className="font-semibold text-foreground">Apa Itu Lean Canvas?</h2><p className="mt-1 text-muted-foreground">Lean Canvas adalah adaptasi Business Model Canvas oleh Ash Maurya untuk startup tahap awal. Blok operasional BMC diganti agar fokus langsung pada risiko terbesar: apakah masalahnya nyata, apakah solusinya tepat, dan apakah bisnis punya keunggulan yang sulit ditiru.</p></section>
                  <section><h2 className="font-semibold text-foreground">Sembilan Blok Lean Canvas</h2><p className="mt-1 text-muted-foreground"><strong>Problem</strong> dan <strong>Customer Segments</strong> menentukan fokus awal. <strong>Unique Value Proposition</strong> merangkum alasan pelanggan memilih Anda. Lanjutkan dengan <strong>Solution</strong>, <strong>Channels</strong>, <strong>Revenue Streams</strong>, dan <strong>Cost Structure</strong>. Gunakan <strong>Key Metrics</strong> untuk mengukur kesehatan bisnis. Isi <strong>Unfair Advantage</strong> terakhir karena keunggulan itu harus sulit ditiru, bukan sekadar fitur.</p></section>
                  <section><h2 className="font-semibold text-foreground">Cara Menggunakan dan Bedanya dengan BMC</h2><p className="mt-1 text-muted-foreground">Lean Canvas dibuat cepat sebagai titik awal yang terus direvisi melalui validasi pasar. Urutan yang disarankan: Problem, Customer Segments, Unique Value Proposition, Solution, Channels, Revenue Streams, Cost Structure, Key Metrics, lalu Unfair Advantage. Pakai Lean Canvas untuk menguji ide startup baru; gunakan BMC saat model bisnis lebih matang dan perlu dilihat secara menyeluruh.</p></section>
                </div>
              </details>
            )}
            {canvasId === "lean" && (
              <Card className="border-blue-200 bg-blue-50/40"><CardContent className="space-y-4 p-4"><div><h2 className="font-semibold text-foreground">Uji ide startup Anda satu per satu</h2><p className="mt-1 text-sm text-muted-foreground">Mulailah dari masalah nyata dan pelanggan awal, lalu lanjutkan ke solusi serta cara bisnis menghasilkan uang.</p></div><div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">{leanWizardSteps.map((step, index) => { const complete = canvases.lean[step.blockId].length > 0; return <button key={step.blockId} type="button" onClick={() => openWizard(index, "lean")} className={`min-h-16 rounded-md border px-2 py-1 text-center text-xs transition-colors ${complete ? "border-green-600 bg-green-50 text-green-800" : "border-muted bg-background text-muted-foreground hover:border-blue-400"}`}><span className="block text-sm font-bold">{complete ? <Check className="mx-auto h-4 w-4" /> : index + 1}</span><span className="mt-1 block leading-4">{step.label}</span></button>; })}</div><div className="flex flex-col gap-2 sm:flex-row"><Button onClick={() => openWizard(leanWizardSteps.findIndex((step) => canvases.lean[step.blockId].length === 0) === -1 ? leanWizardSteps.length - 1 : leanWizardSteps.findIndex((step) => canvases.lean[step.blockId].length === 0), "lean")} className="w-full sm:w-auto"><Sparkles className="h-4 w-4" /> Mulai / Lanjutkan Mengisi</Button><Button variant="outline" onClick={() => loadCanvasExample("lean", leanExample, "Lean Canvas")} className="w-full sm:w-auto">Muat Contoh</Button><Button variant="outline" onClick={() => clearCanvas("lean", "Lean Canvas")} className="w-full sm:w-auto">Bersihkan Semua</Button></div></CardContent></Card>
            )}
            <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="font-semibold">{canvas.label}</h2><p className="text-sm text-muted-foreground">Tambahkan poin, lalu tandai hanya asumsi yang sudah diuji.</p></div>
              {canvasId === "business" && <Button onClick={suggestValueProposition} disabled={!aiReady || isSuggesting} className="w-full sm:w-auto"><Sparkles className="h-4 w-4" />{isSuggesting ? "Menyusun saran..." : "Saran Value Proposition"}</Button>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {canvas.blocks.map((block) => {
                const key = `${canvasId}-${block.id}`;
                return <Card key={block.id} className="flex min-h-72 flex-col"><CardHeader className="space-y-1 pb-3"><CardTitle className="text-base">{block.title}</CardTitle><p className="text-xs leading-5 text-muted-foreground">{block.prompt}</p></CardHeader><CardContent className="flex flex-1 flex-col gap-3"><div className="flex flex-1 flex-col gap-2">{canvases[canvasId][block.id].map((item) => <div key={item.id} className="group flex gap-2 rounded-md border bg-background p-2"><button type="button" aria-label={`Tandai ${item.text} tervalidasi`} onClick={() => updateItem(canvasId, block.id, item.id, { validated: !item.validated })} className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${item.validated ? "border-green-600 bg-green-600 text-white" : "border-muted-foreground"}`}>{item.validated && <Check className="h-3 w-3" />}</button><p className="min-w-0 flex-1 text-sm">{item.text}</p><button type="button" aria-label={`Hapus ${item.text}`} onClick={() => removeItem(canvasId, block.id, item.id)} className="hidden h-6 w-6 shrink-0 items-center justify-center text-muted-foreground hover:text-destructive group-hover:flex"><Trash2 className="h-4 w-4" /></button></div>)}</div><div className="space-y-2"><Textarea value={drafts[key] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [key]: event.target.value }))} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key === "Enter") addItem(canvasId, block.id); }} placeholder="Tulis satu poin..." className="min-h-20 resize-none" /><Button variant="outline" size="sm" onClick={() => addItem(canvasId, block.id)} className="w-full"><Plus className="h-4 w-4" /> Tambah poin</Button></div></CardContent></Card>;
              })}
            </div>
            <section className="rounded-lg border bg-muted/20 p-4">
              <div><h2 className="font-semibold">Status Validasi per Blok</h2><p className="mt-1 text-sm text-muted-foreground">Semua poin baru adalah asumsi. Klik status pada blok setelah Anda punya bukti dari pelanggan, data, atau eksperimen.</p></div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {canvas.blocks.map((block) => {
                  const blockItems = canvases[canvasId][block.id];
                  const isValidated = blockItems.length > 0 && blockItems.every((item) => item.validated);
                  return <button key={block.id} type="button" disabled={blockItems.length === 0} onClick={() => toggleBlockValidation(canvasId, block.id)} className={`flex min-h-12 items-center justify-between gap-3 rounded-md border px-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isValidated ? "border-green-600 bg-green-50 text-green-900 dark:bg-green-950/30 dark:text-green-100" : "border-amber-300 bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"}`}><span>{block.title}</span><Badge className={isValidated ? "shrink-0 bg-green-600 text-white hover:bg-green-600" : "shrink-0 bg-amber-600 text-white hover:bg-amber-600"}>{blockItems.length === 0 ? "Belum diisi" : isValidated ? "Tervalidasi" : "Asumsi"}</Badge></button>;
                })}
              </div>
            </section>
            <details className="rounded-lg border bg-background p-4">
              <summary className="cursor-pointer font-semibold">Edit poin yang sudah tersimpan</summary>
              <p className="mt-2 text-sm text-muted-foreground">Pilih poin yang ingin diperbaiki. Status asumsi atau tervalidasi tidak akan berubah.</p>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {canvas.blocks.flatMap((block) => canvases[canvasId][block.id].map((item) => <button key={item.id} type="button" onClick={() => openItemEditor(canvasId, block.id, item)} className="rounded-md border p-3 text-left text-sm hover:border-primary"><span className="block text-xs font-semibold text-muted-foreground">{block.title}</span><span className="mt-1 block">{item.text}</span></button>))}
              </div>
            </details>
          </TabsContent>
        ))}
      </Tabs>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Validasi Model Bisnis</h2>
          <p className="mt-1 text-sm text-muted-foreground">Gunakan bagian ini untuk menemukan bagian yang belum lengkap, lalu uji asumsi penting dengan pelanggan nyata.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-1"><CardHeader className="pb-3"><CardTitle className="text-base">Kelengkapan BMC</CardTitle></CardHeader><CardContent><div className="flex items-end justify-between"><p className="text-3xl font-bold">{bmcBlocksCompleted}<span className="text-base font-normal text-muted-foreground">/9</span></p><Badge variant={bmcBlocksCompleted === 9 ? "secondary" : "outline"} className={bmcBlocksCompleted === 9 ? "bg-green-600 text-white hover:bg-green-600" : ""}>{bmcBlocksCompleted === 9 ? "Siap ditinjau" : "Masih dilengkapi"}</Badge></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-blue-600 transition-all" style={{ width: `${(bmcBlocksCompleted / 9) * 100}%` }} /></div><p className="mt-3 text-sm text-muted-foreground">{bmcBlocksCompleted === 9 ? "Semua blok sudah memiliki jawaban. Berikutnya, uji asumsi yang paling penting." : `Masih ada ${9 - bmcBlocksCompleted} blok yang belum diisi. Gunakan wizard untuk melanjutkan.`}</p></CardContent></Card>
          <Card className="lg:col-span-2"><CardHeader className="pb-3"><CardTitle className="text-base">Asumsi Paling Penting untuk Diuji</CardTitle><p className="text-sm font-normal text-muted-foreground">Diurutkan dari blok yang paling memengaruhi kelayakan model bisnis. Ini dihitung dari isi canvas, tanpa AI.</p></CardHeader><CardContent className="space-y-2">{riskyAssumptions.length ? riskyAssumptions.map((item) => <div key={item.id} className="flex gap-3 rounded-md border border-amber-200 bg-amber-50/50 p-3 dark:bg-amber-950/20"><Badge className={item.weight >= 8 ? "h-fit bg-red-600 text-white hover:bg-red-600" : item.weight >= 5 ? "h-fit bg-amber-600 text-white hover:bg-amber-600" : "h-fit"}>{item.weight >= 8 ? "Tinggi" : item.weight >= 5 ? "Sedang" : "Rendah"}</Badge><div><p className="text-sm font-semibold">{item.blockTitle}</p><p className="mt-1 text-sm text-muted-foreground">{item.text}</p></div></div>) : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Belum ada asumsi yang perlu diprioritaskan. Isi BMC terlebih dahulu, atau tandai poin yang sudah diuji sebagai tervalidasi.</p>}</CardContent></Card>
        </div>
        <Card><CardHeader className="flex-row items-start justify-between gap-4 space-y-0"><div><CardTitle className="text-base">Cek Keterhubungan Canvas dengan AI</CardTitle><p className="mt-1 text-sm font-normal text-muted-foreground">AI memeriksa apakah target pelanggan, nilai, saluran, pendapatan, dan kebutuhan operasional Anda saling mendukung.</p></div><Badge className={aiReady ? "bg-green-600 text-white hover:bg-green-600" : ""} variant={aiReady ? "secondary" : "outline"}>{aiReady ? "BYOK siap" : "API key belum siap"}</Badge></CardHeader><CardContent><Button onClick={analyzeCoherence} disabled={!canAnalyze || isAnalyzing} className="w-full sm:w-auto"><Sparkles className="h-4 w-4" /> {isAnalyzing ? "Menganalisis canvas..." : "Jalankan Analisis Canvas"}</Button>{!canAnalyze && <p className="mt-3 text-sm text-muted-foreground">{!aiReady ? "Tes API key BYOK dari Galeri Tools terlebih dahulu." : `Lengkapi ${9 - bmcBlocksCompleted} blok BMC lagi untuk menjalankan analisis.`}</p>}{coherenceResult && <div className="mt-5 space-y-4 border-t pt-5"><div className="flex flex-col gap-3 rounded-md bg-blue-50 p-4 sm:flex-row sm:items-center dark:bg-blue-950/30"><div className="text-3xl font-bold text-blue-700 dark:text-blue-300">{coherenceResult.score}<span className="text-base">/100</span></div><div><h3 className="font-semibold">Indikator Keterhubungan</h3><p className="text-sm text-muted-foreground">{coherenceResult.summary}</p></div></div><div className="grid gap-4 lg:grid-cols-2"><div><h3 className="mb-2 text-sm font-semibold">Yang sudah selaras</h3><div className="space-y-2">{coherenceResult.strengths.map((strength) => <div key={strength} className="rounded-md border-l-4 border-green-600 bg-green-50 p-3 text-sm text-green-950 dark:bg-green-950/30 dark:text-green-100">{strength}</div>)}</div></div><div><h3 className="mb-2 text-sm font-semibold">Yang perlu diperiksa</h3><div className="space-y-2">{coherenceResult.issues.map((issue) => <div key={`${issue.blocks}-${issue.issue}`} className="rounded-md border-l-4 border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-950/30"><p className="font-semibold">{issue.blocks}</p><p className="mt-1">{issue.issue}</p><p className="mt-2 text-muted-foreground">Saran: {issue.suggestion}</p></div>)}</div></div></div><div><h3 className="mb-2 text-sm font-semibold">Langkah berikutnya</h3><ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">{coherenceResult.nextSteps.map((step) => <li key={step}>{step}</li>)}</ol></div></div>}</CardContent></Card>
        <Card><CardHeader className="flex-row items-start justify-between gap-4 space-y-0"><div><CardTitle className="text-base">Cek Keterhubungan Ketiga Canvas dengan AI</CardTitle><p className="mt-1 text-sm font-normal text-muted-foreground">Bandingkan BMC, Value Proposition Canvas, dan Lean Canvas agar semua keputusan bercerita tentang bisnis yang sama.</p></div><Badge className={aiReady ? "bg-green-600 text-white hover:bg-green-600" : ""} variant={aiReady ? "secondary" : "outline"}>{aiReady ? "BYOK siap" : "API key belum siap"}</Badge></CardHeader><CardContent><Button onClick={analyzeCrossCanvas} disabled={!aiReady || completedItems === 0 || isCrossAnalyzing} className="w-full sm:w-auto"><Sparkles className="h-4 w-4" /> {isCrossAnalyzing ? "Membandingkan canvas..." : "Cek Keterhubungan Lintas-Canvas"}</Button>{(!aiReady || completedItems === 0) && <p className="mt-3 text-sm text-muted-foreground">{!aiReady ? "Tes API key BYOK dari Galeri Tools terlebih dahulu." : "Isi minimal satu poin pada salah satu canvas terlebih dahulu."}</p>}{crossCanvasResult && <div className="mt-5 space-y-4 border-t pt-5"><div className="flex flex-col gap-3 rounded-md bg-violet-50 p-4 sm:flex-row sm:items-center dark:bg-violet-950/30"><div className="text-3xl font-bold text-violet-700 dark:text-violet-300">{crossCanvasResult.score}<span className="text-base">/100</span></div><div><h3 className="font-semibold">Keterhubungan Lintas-Canvas</h3><p className="text-sm text-muted-foreground">{crossCanvasResult.summary}</p></div></div><div className="grid gap-4 lg:grid-cols-2"><div><h3 className="mb-2 text-sm font-semibold">Yang sudah searah</h3><div className="space-y-2">{crossCanvasResult.alignedPoints.map((point) => <div key={point} className="rounded-md border-l-4 border-green-600 bg-green-50 p-3 text-sm text-green-950 dark:bg-green-950/30 dark:text-green-100">{point}</div>)}</div></div><div><h3 className="mb-2 text-sm font-semibold">Yang belum sinkron</h3><div className="space-y-2">{crossCanvasResult.misalignments.map((item) => <div key={`${item.across}-${item.issue}`} className="rounded-md border-l-4 border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-950/30"><p className="font-semibold">{item.across}</p><p className="mt-1">{item.issue}</p><p className="mt-2 text-muted-foreground">Saran: {item.suggestion}</p></div>)}</div></div></div><div><h3 className="mb-2 text-sm font-semibold">Langkah berikutnya</h3><ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">{crossCanvasResult.nextSteps.map((step) => <li key={step}>{step}</li>)}</ol></div></div>}</CardContent></Card>
        <Card><CardHeader className="flex-row items-start justify-between gap-4 space-y-0"><div><CardTitle className="text-base">Log Eksperimen Validasi</CardTitle><p className="mt-1 text-sm font-normal text-muted-foreground">Catat cara Anda membuktikan atau membantah asumsi di lapangan.</p></div><Button size="sm" onClick={() => setIsExperimentFormOpen((open) => !open)}>{isExperimentFormOpen ? "Tutup Form" : <><Plus className="h-4 w-4" /> Tambah Eksperimen</>}</Button></CardHeader><CardContent className="space-y-4">
          {isExperimentFormOpen && <div className="grid gap-3 rounded-md border bg-muted/30 p-4 md:grid-cols-2"><div className="space-y-2"><label htmlFor="experiment-block" className="text-sm font-medium">Blok yang diuji</label><select id="experiment-block" value={experimentDraft.blockId} onChange={(event) => setExperimentDraft((draft) => ({ ...draft, blockId: event.target.value }))} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{canvasDefinitions.business.blocks.map((block) => <option key={block.id} value={block.id}>{block.title}</option>)}</select></div><div className="space-y-2"><label htmlFor="experiment-status" className="text-sm font-medium">Status</label><select id="experiment-status" value={experimentDraft.status} onChange={(event) => setExperimentDraft((draft) => ({ ...draft, status: event.target.value as ExperimentStatus }))} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{(["Belum diuji", "Sedang diuji", "Tervalidasi", "Tidak terbukti"] as ExperimentStatus[]).map((status) => <option key={status}>{status}</option>)}</select></div><div className="space-y-2 md:col-span-2"><label htmlFor="experiment-hypothesis" className="text-sm font-medium">Hipotesis</label><Textarea id="experiment-hypothesis" value={experimentDraft.hypothesis} onChange={(event) => setExperimentDraft((draft) => ({ ...draft, hypothesis: event.target.value }))} placeholder="Contoh: Profesional muda mau membayar Rp150.000 per minggu untuk meal-kit sehat." className="min-h-20" /></div><div className="space-y-2"><label htmlFor="experiment-method" className="text-sm font-medium">Cara menguji</label><Textarea id="experiment-method" value={experimentDraft.method} onChange={(event) => setExperimentDraft((draft) => ({ ...draft, method: event.target.value }))} placeholder="Contoh: Landing page dan iklan selama dua minggu." className="min-h-20" /></div><div className="space-y-2"><label htmlFor="experiment-result" className="text-sm font-medium">Hasil</label><Textarea id="experiment-result" value={experimentDraft.result} onChange={(event) => setExperimentDraft((draft) => ({ ...draft, result: event.target.value }))} placeholder="Isi setelah eksperimen dilakukan." className="min-h-20" /></div><div className="md:col-span-2"><Button onClick={saveExperiment}>Simpan Eksperimen</Button></div></div>}
          {experiments.length ? <div className="space-y-2">{experiments.map((experiment) => <div key={experiment.id} className="rounded-md border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><Badge variant="outline">{canvasDefinitions.business.blocks.find((block) => block.id === experiment.blockId)?.title}</Badge><Badge className={experiment.status === "Tervalidasi" ? "bg-green-600 text-white hover:bg-green-600" : experiment.status === "Tidak terbukti" ? "bg-red-600 text-white hover:bg-red-600" : ""}>{experiment.status}</Badge></div><Button variant="ghost" size="icon" aria-label="Hapus eksperimen" onClick={() => setExperiments((current) => current.filter((item) => item.id !== experiment.id))}><Trash2 className="h-4 w-4" /></Button></div><p className="mt-3 text-sm font-semibold">Hipotesis: {experiment.hypothesis}</p><p className="mt-1 text-sm text-muted-foreground">Uji: {experiment.method}</p>{experiment.result && <p className="mt-1 text-sm text-muted-foreground">Hasil: {experiment.result}</p>}</div>)}</div> : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Belum ada eksperimen. Tambahkan eksperimen untuk mengubah asumsi canvas menjadi bukti nyata.</p>}
        </CardContent></Card>
      </section>

      <Dialog open={wizardStep !== null} onOpenChange={(open) => { if (!open) setWizardStep(null); }}>
        {activeWizardStep && <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto p-5 sm:p-6">
          <DialogHeader className="space-y-3 text-left">
            <Badge className="w-fit bg-blue-600 text-white hover:bg-blue-600">Langkah {wizardStep! + 1} dari {activeWizardSteps.length}</Badge>
            <DialogTitle>{activeWizardStep.title}</DialogTitle>
            <DialogDescription>{activeWizardStep.label}</DialogDescription>
          </DialogHeader>
          <section className="rounded-md border bg-muted/40 p-3"><h3 className="text-sm font-semibold">Penjelasan sederhana</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{activeWizardStep.explanation}</p></section>
          <section className="rounded-md border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950/20"><h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">Contoh ilustratif</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{activeWizardStep.example}</p></section>
          <section><h3 className="text-sm font-semibold">Pertanyaan pemandu</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground">{activeWizardStep.questions.map((question) => <li key={question}>{question}</li>)}</ul></section>
          <section className="space-y-2"><label htmlFor="wizard-answer" className="text-sm font-semibold">Jawaban Anda</label><Textarea id="wizard-answer" autoFocus value={wizardText} onChange={(event) => setWizardText(event.target.value)} placeholder="Tulis jawaban Anda dengan bahasa sederhana..." className="min-h-28" /></section>
          <DialogFooter className="gap-2 sm:justify-between"><Button variant="outline" disabled={wizardStep === 0} onClick={() => { setWizardText(""); setWizardStep(wizardStep! - 1); }}>Sebelumnya</Button><Button onClick={saveWizardStep}>{wizardStep === activeWizardSteps.length - 1 ? "Simpan & Selesai" : "Simpan & Lanjut"}</Button></DialogFooter>
        </DialogContent>}
      </Dialog>

      <Dialog open={editingItem !== null} onOpenChange={(open) => { if (!open) setEditingItem(null); }}>
        {editingItem && <DialogContent className="max-w-xl">
          <DialogHeader className="text-left">
            <DialogTitle>Edit Poin Canvas</DialogTitle>
            <DialogDescription>Perubahan akan tersimpan otomatis dan hasil analisis AI sebelumnya akan perlu dibuat ulang.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2"><label htmlFor="editing-point" className="text-sm font-medium">Poin</label><Textarea id="editing-point" autoFocus value={editingText} onChange={(event) => setEditingText(event.target.value)} className="min-h-32" /></div>
          <DialogFooter><Button variant="outline" onClick={() => setEditingItem(null)}>Batal</Button><Button onClick={saveEditedItem}>Simpan Perubahan</Button></DialogFooter>
        </DialogContent>}
      </Dialog>

      <div className="flex items-center gap-2 text-sm text-muted-foreground"><Save className="h-4 w-4" /> Perubahan tersimpan otomatis di browser perangkat ini.</div>
    </div>
  );
}