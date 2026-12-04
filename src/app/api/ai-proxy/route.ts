// src/app/api/ai-proxy/route.ts
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

// ====================================================================
// KONTRAK DATA FINAL & EKSPLISIT
// ====================================================================
const DEFAULT_ORG_TIER = { note: '', roles: [] };
const DEFAULT_MARKETING_TIER = { approach: '', channels: [], note: '' };
const DEFAULT_INVESTMENT_TIER = { note: '', items: [] };

const DEFAULT_RECOMMENDATION = {
    org_structure: { minimal: { ...DEFAULT_ORG_TIER }, moderat: { ...DEFAULT_ORG_TIER }, ideal: { ...DEFAULT_ORG_TIER } },
    marketing_strategy: { minimal: { ...DEFAULT_MARKETING_TIER }, moderat: { ...DEFAULT_MARKETING_TIER }, ideal: { ...DEFAULT_MARKETING_TIER } },
    investment_estimate: { minimal: { ...DEFAULT_INVESTMENT_TIER }, moderat: { ...DEFAULT_INVESTMENT_TIER }, ideal: { ...DEFAULT_INVESTMENT_TIER } },
    risks: [],
};

const DEFAULT_TRAJECTORY = { minimal: [], moderat: [], ideal: [] };

// ====================================================================
// HELPER & NORMALIZER
// ====================================================================
function isObject(v: any): v is object { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function logNormalization(field: string, expected: string, received: any) { console.log(`[AI PROXY NORMALIZER] field=${field}, expected=${expected}, received=${typeof received}. Normalizing.`); }

function normalizeInvestmentItem(item: any): object | null {
    if (!isObject(item)) return null;
    return { component: typeof item.component === 'string' ? item.component : '', amount: typeof item.amount === 'number' ? item.amount : 0, note: typeof item.note === 'string' ? item.note : '' };
}

function sanitizeRecommendation(data: any): any {
    const saneData = isObject(data) ? data : {};
    const result = JSON.parse(JSON.stringify(DEFAULT_RECOMMENDATION));

    // Mapping moderate -> moderat
    if (saneData.org_structure?.moderate) { saneData.org_structure.moderat = saneData.org_structure.moderate; }
    if (saneData.marketing_strategy?.moderate) { saneData.marketing_strategy.moderat = saneData.marketing_strategy.moderate; }
    if (saneData.investment_estimate?.moderate) { saneData.investment_estimate.moderat = saneData.investment_estimate.moderate; }

    Object.keys(result).forEach(section => {
        if (section === 'risks') {
            if (Array.isArray(saneData.risks)) { result.risks = saneData.risks.filter(isObject); } 
            else { logNormalization('risks', 'array', saneData.risks); }
            return;
        }
        if (!isObject(saneData[section])) {
            logNormalization(section, 'object', saneData[section]);
            return;
        }
        Object.keys(result[section]).forEach(tier => {
            const sourceTier = saneData[section][tier];
            if (!isObject(sourceTier)) { logNormalization(`${section}.${tier}`, 'object', sourceTier); return; }
            
            if (section === 'investment_estimate') {
                result[section][tier].note = typeof sourceTier.note === 'string' ? sourceTier.note : '';
                if (Array.isArray(sourceTier.items)) { result[section][tier].items = sourceTier.items.map(normalizeInvestmentItem).filter(Boolean); }
                else { logNormalization(`${section}.${tier}.items`, 'array', sourceTier.items); }
            }
        });
    });
    return result;
}

function sanitizeTrajectory(data: any): any {
    const saneData = isObject(data) ? data : {};
    const result = JSON.parse(JSON.stringify(DEFAULT_TRAJECTORY));
    if (saneData.moderate) { saneData.moderat = saneData.moderate; }
    Object.keys(result).forEach(tier => {
        if (Array.isArray(saneData[tier])) { result[tier] = saneData[tier].filter(isObject); }
        else { logNormalization(`trajectory.${tier}`, 'array', saneData[tier]); }
    });
    return result;
}

// ====================================================================
// PROMPT TEMPLATES SERVER-SIDE
// ====================================================================
const PROMPT_TEMPLATES: Record<string, (input: any) => string> = {
  '01_bmc_studio.coherence': (input: { summary: string }) => `
    Anda adalah konsultan bisnis strategis McKinsey. Analisis Business Model Canvas berikut.
    BMC Data: ${input.summary}
    Tugas: Berikan skor koherensi (0-100), narasi ringkas (2-3 kalimat), 2-3 kekuatan utama, dan 2-4 isu/kelemahan beserta saran perbaikan konkret.
    Format output HARUS JSON valid tanpa markdown: { "coherence_score": number, "overall_narrative": string, "strengths": string[], "issues": [{ "blocks": string, "issue": string, "suggestion": string }] }
  `,
  '01_bmc_studio.recommendation': (input: { summary: string }) => `
    Anda adalah seorang Chief Strategy Officer (CSO) virtual. Berdasarkan BMC berikut, susun rekomendasi strategis.
    BMC Data: ${input.summary}
    Tugas: Susun 4 area rekomendasi. PENTING: JSON Anda HARUS memiliki SEMUA 4 kunci level atas: "org_structure", "marketing_strategy", "investment_estimate", dan "risks".
    Untuk "org_structure", "marketing_strategy", dan "investment_estimate", berikan opsi untuk 3 skenario (minimal, moderate, ideal).
    Untuk "risks", berikan daftar risiko.
    Format output HARUS berupa JSON yang valid, tanpa markdown, dengan struktur persis seperti ini:
    {
      "org_structure": { "minimal": { "note": "", "roles": [] }, "moderate": { "note": "", "roles": [] }, "ideal": { "note": "", "roles": [] } },
      "marketing_strategy": { "minimal": { "approach": "", "channels": [], "note": "" }, "moderate": { "approach": "", "channels": [], "note": "" }, "ideal": { "approach": "", "channels": [], "note": "" } },
      "investment_estimate": { "minimal": { "note": "", "items": [] }, "moderate": { "note": "", "items": [] }, "ideal": { "note": "", "items": [] } },
      "risks": []
    }
  `,
  '01_bmc_studio.trajectory': (input: { summary: string }) => `
    Anda adalah seorang CEO. Berdasarkan BMC berikut, susunlah trajectory 12 bulan.
    BMC Data: ${input.summary}
    Tugas: Untuk setiap 3 skenario (Minimal, Moderat, Ideal), buatlah daftar milestone per kuartal (cth. Bulan 1-3, 4-6, 7-9, 10-12).
    Format output HARUS berupa JSON yang valid, tanpa markdown, dengan struktur persis seperti ini:
    {
      "minimal": [], "moderate": [], "ideal": []
    }
  `,
  'bmc_studio.coherence': (input: { companyName?: string; canvasSummary: string }) =>
    `Anda adalah fasilitator strategi bisnis. Analisis koherensi Business Model Canvas berikut untuk bisnis bernama ${input.companyName || "tanpa nama"}. Berikan respons Bahasa Indonesia yang praktis untuk orang awam. Jangan membuat fakta baru. Nilai hanya konsistensi dari data yang tersedia. Balas HANYA JSON valid dengan struktur: {"score":number 0-100,"summary":"string singkat","strengths":["string"],"issues":[{"blocks":"nama blok","issue":"masalah sederhana","suggestion":"langkah praktis"}],"nextSteps":["string"]}. Maksimal 3 strengths, 3 issues, dan 3 nextSteps.\n\n${input.canvasSummary}`,
  'bmc_studio.cross_canvas': (input: { canvasSummary: string }) =>
    `Anda adalah fasilitator strategi bisnis. Bandingkan Business Model Canvas, Value Proposition Canvas, dan Lean Canvas berikut. Fokus pada apakah masalah pelanggan, target pelanggan, solusi/nilai, saluran, dan pendapatan mengarah ke cerita bisnis yang sama. Berikan respons Bahasa Indonesia sederhana, praktis, dan jangan menciptakan fakta baru. Balas HANYA JSON valid: {"score":number 0-100,"summary":"string singkat","alignedPoints":["string"],"misalignments":[{"across":"canvas atau blok terkait","issue":"masalah sederhana","suggestion":"langkah praktis"}],"nextSteps":["string"]}. Maksimal 3 poin tiap daftar.\n\n${input.canvasSummary}`,
  'bmc_studio.value_proposition': (input: { companyName?: string; context?: string }) =>
    `Anda adalah fasilitator strategi bisnis. Berikan maksimal 3 poin singkat Value Proposition dalam Bahasa Indonesia untuk ${input.companyName || "bisnis ini"}. Konteks canvas saat ini: ${input.context || "belum ada"}. Jawab sebagai daftar poin tanpa judul.`
};

// ====================================================================
// ROUTE HANDLER UTAMA
// ====================================================================
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { promptId, provider, apiKey, model, input } = body;

    const effectiveApiKey =
      (typeof apiKey === 'string' && apiKey.trim()) ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENAI_API_KEY ||
      '';

    if (!effectiveApiKey) {
      return NextResponse.json(
        { valid: false, text: JSON.stringify({ error: 'API Key tidak disediakan.' }) },
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const effectiveModel = (typeof model === 'string' && model.trim()) || 'gemini-2.5-flash';
    const ai = new GoogleGenAI({ apiKey: effectiveApiKey });

    if (promptId === 'validate_key') {
      if (provider && provider !== 'google') {
        return NextResponse.json({ valid: false, error: 'Provider tidak didukung.' }, { status: 400 });
      }
      await ai.models.generateContent({
        model: effectiveModel,
        contents: 'Reply with OK.',
      });
      return NextResponse.json({ valid: true });
    }

    const getPrompt = PROMPT_TEMPLATES[promptId];
    if (!getPrompt) {
      return NextResponse.json(
        { text: JSON.stringify({ error: `Prompt dengan ID '${promptId}' tidak ditemukan.` }) },
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const prompt = getPrompt(input || {});
    const response = await ai.models.generateContent({
      model: effectiveModel,
      contents: prompt,
    });
    const text = response.text || '';

    if (promptId === 'bmc_studio.value_proposition') {
      return NextResponse.json({ text });
    }

    if (promptId === 'bmc_studio.coherence' || promptId === 'bmc_studio.cross_canvas') {
      const cleaned = text.replace(/^```json\s*|\s*```$/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return NextResponse.json({ text: JSON.stringify(parsed), data: parsed });
    }

    let parsedFromAI: any = {};
    try {
      const jsonString = text.includes('```json') ? text.split('```json')[1].split('```')[0] : text;
      parsedFromAI = JSON.parse(jsonString);
    } catch {
      console.error("[AI PROXY PARSER] Gagal parse JSON. Fallback ke objek kosong.", text);
    }

    let finalResponse: any;
    switch (promptId) {
      case '01_bmc_studio.recommendation': finalResponse = sanitizeRecommendation(parsedFromAI); break;
      case '01_bmc_studio.trajectory': finalResponse = sanitizeTrajectory(parsedFromAI); break;
      default: finalResponse = parsedFromAI; break;
    }

    return NextResponse.json({ text: JSON.stringify(finalResponse) });
  } catch (error: any) {
    console.error('[AI PROXY GLOBAL CATCH]', error);
    const errorMsg = error?.message || 'Terjadi kesalahan pada server.';
    if (errorMsg.includes('API key not valid') || errorMsg.includes('API_KEY_INVALID')) {
      return NextResponse.json(
        { valid: false, text: JSON.stringify({ error: 'API Key tidak valid.' }) },
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return NextResponse.json(
      { valid: false, text: JSON.stringify({ error: errorMsg }) },
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
