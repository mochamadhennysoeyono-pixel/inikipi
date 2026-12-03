// src/app/api/ai-proxy/route.ts
import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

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
            // ... (implementasi serupa untuk org_structure dan marketing_strategy)
        });
    });
    return result;
}

// ... (Sanitize Trajectory tetap sama)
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
// FASE 15: KEMBALIKAN PROMPT ASLI YANG LENGKAP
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
  `
};

// ====================================================================
// ROUTE HANDLER UTAMA
// ====================================================================
export async function POST(req: Request) {
  // FASE 5: Logging paling awal untuk memastikan route di-hit
  console.log('[AI PROXY] POST /api/ai-proxy HIT at ', new Date().toISOString());

  try {
    const body = await req.json();
    const { promptId, provider, apiKey, model, input } = body;
    console.log(`[AI PROXY] Request received for promptId: ${promptId}`);

    if (!apiKey) { return NextResponse.json({ text: JSON.stringify({ error: 'API Key tidak disediakan.' }) }, { status: 400, headers: { 'Content-Type': 'application/json' } }); }

    const getPrompt = PROMPT_TEMPLATES[promptId];
    if (!getPrompt) { return NextResponse.json({ text: JSON.stringify({ error: `Prompt dengan ID '${promptId}' tidak ditemukan.` }) }, { status: 404, headers: { 'Content-Type': 'application/json' } }); }

    const prompt = getPrompt(input);
    const genAI = new GoogleGenerativeAI(apiKey);
    const generativeModel = genAI.getGenerativeModel({ model });

    const result = await generativeModel.generateContent(prompt);
    const response = await result.response;
    let text = response.text();

    let parsedFromAI: any = {};
    try {
        const jsonString = text.includes('```json') ? text.split('```json')[1].split('```')[0] : text;
        parsedFromAI = JSON.parse(jsonString);
    } catch (e) {
        console.error("[AI PROXY PARSER] Gagal parse JSON. Fallback ke objek kosong.", text);
    }

    let finalResponse: any;
    switch (promptId) {
        case '01_bmc_studio.recommendation': finalResponse = sanitizeRecommendation(parsedFromAI); break;
        case '01_bmc_studio.trajectory': finalResponse = sanitizeTrajectory(parsedFromAI); break;
        // Sanitizer untuk coherence bisa ditambahkan di sini jika perlu
        default: finalResponse = parsedFromAI; break;
    }
    
    // Mengembalikan sesuai kontrak frontend: { text: "{...}" }
    return NextResponse.json({ text: JSON.stringify(finalResponse) });

  } catch (error: any) {
    console.error('[AI PROXY GLOBAL CATCH]', error);
    // FASE 7: Pastikan semua branch error mengembalikan JSON
    let errorMsg = error.message || 'Terjadi kesalahan pada server.';
    if (error.message && error.message.includes('API key not valid')) {
        return NextResponse.json({ text: JSON.stringify({ error: 'API Key tidak valid.' }) }, { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    return NextResponse.json({ text: JSON.stringify({ error: errorMsg }) }, { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}
