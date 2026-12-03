"use client";

import { useEffect } from 'react';
import { useAiStore } from "@/store/ai";
import { Toaster, toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Check, Loader2 } from "lucide-react";
import Link from "next/link";

// All the tool definitions remain the same
const strategyTools = [
  {
    title: "Business Model Canvas Studio",
    description: "Susun & analisis Business Model Canvas, plus Value Proposition Canvas & Lean Canvas dalam satu tempat.",
    aiReady: true,
    link: "/tools/business-model-canvas"
  },
  {
    title: "HR Strategic Metrics Studio",
    description: "Bangun dashboard metrik HR strategis yang selaras dengan tujuan bisnis.",
    aiReady: true,
    link: "/tools/hr-strategic-metrics"
  },
  {
    title: "Workforce Scenario Simulator",
    description: "Simulasikan skenario tenaga kerja (headcount, biaya, pertumbuhan) beberapa tahun ke depan.",
    aiReady: true,
    link: "/tools/workforce-scenario-simulator"
  },
  {
    title: "HR Operating Budget Cockpit",
    description: "Kelola & pantau anggaran operasional fungsi HR secara terpusat.",
    aiReady: true,
    link: "/tools/hr-operating-budget"
  },
  {
    title: "Balanced Scorecard Simulator & KPI Library",
    description: "Susun scorecard 4 perspektif & rekomendasi KPI terbobot sesuai konteks organisasi, lengkap pustaka KPI umum.",
    aiReady: true,
    link: "/tools/balanced-scorecard"
  }
];

const recruitmentTools = [
    {
        title: "Kamus Kompetensi Builder & Library",
        description: "Susun kamus kompetensi 3 tier (inti/manajerial/teknis) lengkap level proficiency & indikator perilaku, plus pustaka kompetensi umum.",
        aiReady: true,
        link: "/tools/kamus-kompetensi"
    },
    {
        title: "Job Description Generator",
        description: "Susun deskripsi jabatan yang lengkap & terstruktur dengan cepat.",
        aiReady: true,
        link: "/tools/job-description-generator"
    },
    {
        title: "Job Evaluation Studio",
        description: "Evaluasi & bandingkan bobot jabatan untuk struktur grading yang adil.",
        aiReady: true,
        link: "/tools/job-evaluation-studio"
    },
    {
        title: "Job Description Analysis Studio",
        description: "Analisis kualitas & kelengkapan deskripsi jabatan yang sudah ada.",
        aiReady: true,
        link: "/tools/job-description-analysis-studio"
    },
    {
        title: "CV-JD Matching Studio",
        description: "Cocokkan CV kandidat terhadap deskripsi jabatan secara sistematis.",
        aiReady: true,
        link: "/tools/cv-jd-matching-studio"
    }
];

const talentTools = [
    {
        title: "Onboarding Experience Tracker",
        description: "Pantau pengalaman & progres onboarding karyawan baru.",
        aiReady: true,
        link: "/tools/onboarding-experience-tracker"
    },
    {
        title: "Organizational Network Analysis (ONA)",
        description: "Petakan jaringan kolaborasi & pengaruh informal dalam organisasi.",
        aiReady: true,
        link: "/tools/organizational-network-analysis"
    },
    {
        title: "Talent Succession 9-Box Simulator",
        description: "Petakan talenta di matriks 9-box untuk perencanaan suksesi.",
        aiReady: true,
        link: "/tools/talent-succession-9-box-simulator"
    },
    {
        title: "Performance Calibration Facilitator",
        description: "Fasilitasi sesi kalibrasi penilaian kinerja lintas tim agar adil & konsisten.",
        aiReady: true,
        link: "/tools/performance-calibration-facilitator"
    },
    {
        title: "Retention Risk Predictor",
        description: "Identifikasi indikator risiko karyawan berpotensi resign.",
        aiReady: true,
        link: "/tools/retention-risk-predictor"
    },
    {
        title: "Skills Inventory & Talent Marketplace",
        description: "Petakan inventaris keterampilan & mobilitas talenta internal.",
        aiReady: true,
        link: "/tools/skills-inventory-talent-marketplace"
    },
    {
        title: "Payroll & Pesangon Simulator",
        description: "Hitung gaji, BPJS, PPh 21 (TER), pesangon, zakat, dan performance-to-payout bridge.",
        aiReady: false,
        link: "/tools/payroll-pesangon-simulator"
    }
];

const organizationTools = [
    {
        title: "Workload Analysis Studio",
        description: "Analis beban kerja untuk menentukan kebutuhan headcount yang tepat.",
        aiReady: true,
        link: "/tools/workload-analysis-studio"
    },
    {
        title: "SOP Generator Studio",
        description: "Susun Standard Operating Procedure yang rapi & terstruktur.",
        aiReady: true,
        link: "/tools/sop-generator-studio"
    }
];

const compensationTools = [
    {
        title: "Compensation Equity & Benchmarking Analyzer",
        description: "Analisis kesetaraan & benchmarking kompensasi internal-eksternal.",
        aiReady: true,
        link: "/tools/compensation-equity-benchmarking-analyzer"
    }
];

const legalTools = [
    {
        title: "Compliance Tracker Ketenagakerjaan",
        description: "Checklist kepatuhan hukum ketenagakerjaan terkini, dengan penilaian risiko.",
        aiReady: true,
        link: "/tools/compliance-tracker-ketenagakerjaan"
    },
    {
        title: "PKWT/PKWTT Studio",
        description: "Susun draf Perjanjian Kerja (PKWT/PKWTT) lengkap dengan lampiran perhitungan.",
        aiReady: true,
        link: "/tools/pkwt-pkwtt-studio"
    },
    {
        title: "Peraturan Perusahaan & PKB Studio",
        description: "Susun draf Peraturan Perusahaan atau Perjanjian Kerja Bersama.",
        aiReady: true,
        link: "/tools/peraturan-perusahaan-pkb-studio"
    }
];

const cultureTools = [
    {
        title: "AI Readiness & Reskilling Studio",
        description: "Nilai kesiapan organisasi menghadapi AI & susun rencana reskilling.",
        aiReady: true,
        link: "/tools/ai-readiness-reskilling-studio"
    },
    {
        title: "Employee Engagement Survey Analyzer",
        description: "Analisis hasil survei keterlibatan karyawan secara mendalam.",
        aiReady: true,
        link: "/tools/employee-engagement-survey-analyzer"
    },
    {
        title: "Employer Branding & EVP Diagnostic",
        description: "Diagnosis kekuatan Employee Value Proposition & merek perusahaan sebagai pemberi kerja.",
        aiReady: true,
        link: "/tools/employer-branding-evp-diagnostic"
    },
    {
        title: "M&A People Due Diligence",
        description: "Susun due diligence aspek SDM dalam proses merger & akuisisi.",
        aiReady: true,
        link: "/tools/ma-people-due-diligence"
    }
];

const AiProviderConfig = () => {
  const {
    provider,
    model,
    apiKey,
    remember,
    status,
    setProvider,
    setModel,
    setApiKey,
    setRemember,
    validateApiKey,
  } = useAiStore();

  useEffect(() => {
    if (status === "loading") {
      toast.loading("Mengecek API key...");
    } else {
      toast.dismiss();
      if (status === "valid") {
        toast.success("API Key valid & siap digunakan!");
      }
      if (status === "invalid") {
        toast.error("API Key tidak valid, coba periksa lagi.");
      }
    }
  }, [status]);

  const isLoading = status === 'loading';

  return (
    <Card className="bg-slate-900 text-white">
      <CardContent className="p-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
          <div className="space-y-2 md:col-span-2">
            <Label className="text-xs font-bold text-slate-400">PROVIDER AI</Label>
            <Select value={provider} onValueChange={setProvider} disabled={isLoading}>
              <SelectTrigger className="bg-slate-800 border-slate-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="google">Google (Gemini)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label className="text-xs font-bold text-slate-400">MODEL</Label>
            <Select value={model} onValueChange={setModel} disabled={isLoading}>
              <SelectTrigger className="bg-slate-800 border-slate-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gemini-3.5-flash">gemini-3.5-flash</SelectItem>
                <SelectItem value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 md:col-span-3">
            <Label className="text-xs font-bold text-slate-400">API KEY</Label>
            <Input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="bg-slate-800 border-slate-700"
              disabled={isLoading}
            />
            <Link href="/docs/referensi_tools/Panduan%20Mendapatkan%20API%20Key%20AI%20%E2%80%94%20uwongke.html" className="text-xs text-yellow-400 hover:underline">
              Belum punya? Dapatkan gratis →
            </Link>
          </div>
          <div className="flex min-h-10 items-center gap-2 md:col-span-1 md:mt-7">
            <Checkbox
              id="ingat"
              checked={remember}
              onCheckedChange={(checked) => setRemember(Boolean(checked))}
              disabled={isLoading}
            />
            <Label htmlFor="ingat">INGAT</Label>
          </div>
          <div className="md:col-span-2 md:mt-7">
            <Badge
              className={`w-full flex justify-center items-center ${{
                idle: "bg-slate-500",
                loading: "bg-yellow-500",
                valid: "bg-green-700",
                invalid: "bg-red-700",
              }[status]} text-white`}
            >
              {status === "valid" && <Check className="w-4 h-4 mr-1" />}
              {{
                idle: "Belum dites",
                loading: "Mengecek...",
                valid: "API Key Siap",
                invalid: "Tidak Valid",
              }[status]}
            </Badge>
          </div>
          <div className="md:col-span-2 md:mt-7">
            <Button onClick={validateApiKey} className="bg-white text-black w-full" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              TES API KEY
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};


const ToolCard = ({ title, description, aiReady, link }: { title: string, description: string, aiReady: boolean, link: string }) => {
  const aiStatus = useAiStore((state) => state.status);
  const isAiReady = aiReady && aiStatus === "valid";

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">{title}</CardTitle>
        <Badge
          variant={isAiReady ? "secondary" : "outline"}
          className={isAiReady ? "w-fit bg-green-600 text-white hover:bg-green-600" : "w-fit"}
        >
          {aiReady ? (
            isAiReady ? (
              <>
                <Check className="w-4 h-4 mr-1" />
                AI Siap
              </>
            ) : (
              "API key belum siap"
            )
          ) : (
            "Tanpa AI"
          )}
        </Badge>
      </CardHeader>
      <CardContent className="flex-grow">
        <p className="text-muted-foreground text-sm">{description}</p>
      </CardContent>
      <div className="p-6 pt-0">
        <Link href={link} className="text-sm font-semibold text-primary hover:underline">
          Buka Tools →
        </Link>
      </div>
    </Card>
  );
};

const ToolsPage = () => {
  return (
    <div className="space-y-8">
      <Toaster richColors />
      <AiProviderConfig />

      <div>
        <h1 className="text-2xl font-bold">
          Selamat datang kembali, silakan baca dengan teliti.
        </h1>
        <p className="text-muted-foreground mt-2">
          Pilih tools di bawah. Tiap tools berjalan sepenuhnya di browser Anda —
          kalkulasi inti (BPJS, PPh 21, pesangon, dll.) tidak bergantung pada
          AI. Untuk tools yang memakai AI (generator dokumen, analisis naratif),
          masukkan API key provider AI pilihan Anda sendiri langsung di
          masing-masing tools; API key itu tersimpan hanya di browser Anda,
          tidak pernah melalui server kami. Belum punya API key?{" "}
          <Link
            href="/docs/referensi_tools/Panduan%20Mendapatkan%20API%20Key%20AI%20%E2%80%94%20uwongke.html"
            className="text-primary hover:underline"
          >
            Lihat panduan langkah-demi-langkah di sini
          </Link>
          .
        </p>
      </div>

      <Card>
        <CardContent className="p-6">
          <Accordion type="single" collapsible defaultValue="item-1">
            <AccordionItem value="item-1" className="border-b-0">
              <AccordionTrigger className="text-lg font-semibold">
                Bingung mulai dari mana? Lihat alur rekomendasi
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pt-4">
                <p className="text-muted-foreground">
                  27 tools ini saling berkaitan — beberapa jadi bahan untuk tool
                  lain. Urutan di bawah membantu Anda tidak mengerjakan ulang.
                </p>
                <p className="text-muted-foreground">
                  Tidak semua orang perlu mulai dari Tahap 1 — kalau organisasi
                  Anda sudah punya kamus kompetensi, deskripsi jabatan, dan
                  grading yang mapan, langsung saja lompat ke tahap yang relevan
                  dengan kebutuhan Anda saat ini. Tapi kalau baru merapikan
                  fondasi dari nol, urutan Tahap 1 → 2 → dst. ini akan
                  menghemat banyak pekerjaan ulang, karena beberapa tool
                  memakai hasil dari tool sebelumnya sebagai bahan.
                </p>
                <ol className="list-decimal list-inside space-y-3 text-muted-foreground">
                  <li>
                    <span className="font-semibold text-foreground">
                      Fondasi Arsitektur Jabatan
                    </span>{" "}
                    – kamus kompetensi, deskripsi jabatan, grading
                  </li>
                  <li>
                    <span className="font-semibold text-foreground">
                      Strategi & Perencanaan Tenaga Kerja
                    </span>{" "}
                    – model bisnis, metrik HR, headcount, anggaran
                  </li>
                  <li>
                    <span className="font-semibold text-foreground">
                      Rekrutmen Aktif
                    </span>{" "}
                    – analisis JD & pencocokan CV kandidat
                  </li>
                  <li>
                    <span className="font-semibold text-foreground">
                      Kelola Talenta & Kinerja Berjalan
                    </span>{" "}
                    – onboarding, kalibrasi kinerja, suksesi, retensi, payroll
                  </li>
                  <li>
                    <span className="font-semibold text-foreground">
                      Operasional, Kompensasi & Kepatuhan
                    </span>{" "}
                    – beban kerja, SOP, kompensasi, dokumen hukum
                    ketenagakerjaan
                  </li>
                  <li>
                    <span className="font-semibold text-foreground">
                      Budaya, Perubahan & Isu Khusus
                    </span>{" "}
                    – engagement, employer branding, ONA, kesiapan AI, M&A due
                    diligence
                  </li>
                </ol>
                <Button className="mt-4">
                  Lihat Playbook & Progress Saya →
                </Button>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
      
      <div>
        <h2 className="text-xl font-semibold">Strategi & Perencanaan</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {strategyTools.map((tool) => (
            <ToolCard key={tool.title} {...tool} />
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-semibold">Rekrutmen & Arsitektur Jabatan</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {recruitmentTools.map((tool) => (
            <ToolCard key={tool.title} {...tool} />
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-semibold">Talenta & Kinerja</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {talentTools.map((tool) => (
            <ToolCard key={tool.title} {...tool} />
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-semibold">Organisasi & Proses</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {organizationTools.map((tool) => (
            <ToolCard key={tool.title} {...tool} />
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-semibold">Kompensasi</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {compensationTools.map((tool) => (
            <ToolCard key={tool.title} {...tool} />
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-semibold">Hukum Ketenagakerjaan & Kepatuhan</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {legalTools.map((tool) => (
            <ToolCard key={tool.title} {...tool} />
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-semibold">Budaya & Perubahan</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {cultureTools.map((tool) => (
            <ToolCard key={tool.title} {...tool} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ToolsPage;
