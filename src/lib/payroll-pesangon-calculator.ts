
import { HR_REGULASI } from "./regulasi";

// --- TYPE DEFINITIONS ---
export type PayrollMethod = "gross" | "nett" | "grossup";
export type TaxStatus = keyof typeof HR_REGULASI.ptkp;
export type KpiMethod = "maksimal" | "nol" | "minimal" | "mutlak" | "limit";

export interface PayrollArgs {
    basicSalary: number;
    fixedAllowance: number;
    variableAllowance: number;
    taxStatus: TaxStatus;
    method: PayrollMethod;
    jkkRate: number;
    includePension: boolean;
    applyDtp: boolean;
}

export interface PayrollResult {
    fixedWage: number;
    taxStatus: TaxStatus;
    grossSalary: number;
    takeHomePay: number;
    tax: number;
    totalCost: number;
    employeeBpjs: number;
    employerBpjs: number;
    dtpIncentive: number;
    method: PayrollMethod;
    bpjsTk: { jhtEmployee: number, jhtEmployer: number, jpEmployee: number, jpEmployer: number, jkkEmployer: number, jkmEmployer: number };
    bpjsKes: { employee: number, employer: number };
}

export interface SeveranceArgs {
    fixedWage: number;
    startDate: string;
    endDate: string;
    pesangonMultiplier: number;
    upmkMultiplier: number;
    remainingLeave: number;
    travelCost: number;
    includeHousing: boolean;
}

export interface SeveranceResult {
    total: number;
    net: number;
    tax: number;
    masaKerja: string;
    severance: number;
    upmk: number;
    uph: number;
}

export interface KpiItem {
    id: number | string;
    name: string;
    weight: number;
    target: number;
    actual: number;
    method: KpiMethod;
}

export interface PayoutArgs {
    kpis: KpiItem[];
    fixedWage: number;
    targetBonusInMonths: number;
    payroll: PayrollResult;
}

export interface PayoutResult {
    kpis: any[];
    grossBonus: number;
    netBonus: number;
    taxOnBonus: number;
    targetBonus: number;
    weightedScore: number;
    payoutMultiplier: number;
}


// --- CORE FUNCTIONS ---

export function calculatePayroll(args: PayrollArgs): PayrollResult {
    const { basicSalary, fixedAllowance, variableAllowance, taxStatus, method, jkkRate, includePension, applyDtp } = args;

    const fixedWage = basicSalary + fixedAllowance;
    const ptkpInfo = HR_REGULASI.ptkp[taxStatus];
    if (!ptkpInfo) throw new Error("Invalid tax status");

    const bpjsTkWageBase = Math.min(fixedWage, HR_REGULASI.bpjsTK.jp.cap);
    const bpjsKesWageBase = Math.min(fixedWage, HR_REGULASI.bpjsKes.cap);

    const jhtEmployee = fixedWage * HR_REGULASI.bpjsTK.jht.employee;
    const jhtEmployer = fixedWage * HR_REGULASI.bpjsTK.jht.employer;
    const jpEmployee = includePension ? bpjsTkWageBase * HR_REGULASI.bpjsTK.jp.employee : 0;
    const jpEmployer = includePension ? bpjsTkWageBase * HR_REGULASI.bpjsTK.jp.employer : 0;
    const jkkEmployer = fixedWage * jkkRate;
    const jkmEmployer = fixedWage * HR_REGULASI.bpjsTK.jkm.employer;
    const kesEmployee = bpjsKesWageBase * HR_REGULASI.bpjsKes.rate.employee;
    const kesEmployer = bpjsKesWageBase * HR_REGULASI.bpjsKes.rate.employer;

    const totalEmployeeDeduction = jhtEmployee + jpEmployee + kesEmployee;
    const employerPremi = jkkEmployer + jkmEmployer + kesEmployer;
    const employerContributions = jhtEmployer + jpEmployer + employerPremi;

    let grossSalary = fixedWage + variableAllowance;
    let pph21Tax = 0;
    let dtpIncentive = 0;
    let tunjanganPajak = 0;

    let brutoPphBulanan = grossSalary + employerPremi;
    let terRate = getTerRate(brutoPphBulanan, ptkpInfo.terCategory);

    if (method === "gross") {
        pph21Tax = brutoPphBulanan * terRate;
    } else if (method === "grossup") {
        const tunjangan = (brutoPphBulanan * terRate) / (1 - terRate);
        tunjanganPajak = isFinite(tunjangan) ? tunjangan : brutoPphBulanan * terRate; // fallback for 100% rate
        grossSalary += tunjanganPajak;
        brutoPphBulanan += tunjanganPajak;
        terRate = getTerRate(brutoPphBulanan, ptkpInfo.terCategory);
        pph21Tax = brutoPphBulanan * terRate;
    } else { // Nett method
        pph21Tax = brutoPphBulanan * terRate;
        tunjanganPajak = pph21Tax;
    }
    
    if (applyDtp && (basicSalary + fixedAllowance) <= 10000000) {
        dtpIncentive = pph21Tax;
    }

    let takeHomePay = grossSalary - totalEmployeeDeduction;
    if (method === "gross") {
        takeHomePay -= pph21Tax;
    }
    
    if (applyDtp) {
        // For DTP, tax is not deducted but paid to employee
        takeHomePay = (grossSalary - totalEmployeeDeduction - pph21Tax) + dtpIncentive;
    }

    let totalCost = fixedWage + variableAllowance + employerContributions;
    if (method === "nett") {
        totalCost += tunjanganPajak;
    } else if (method === "grossup") {
        // For gross-up, the tunjangan is already in the grossSalary
        totalCost = grossSalary - variableAllowance + employerContributions;
    }

    return {
        fixedWage,
        taxStatus,
        grossSalary,
        takeHomePay,
        tax: pph21Tax,
        totalCost,
        employeeBpjs: totalEmployeeDeduction,
        employerBpjs: employerContributions,
        dtpIncentive,
        method,
        bpjsTk: { jhtEmployee, jhtEmployer, jpEmployee, jpEmployer, jkkEmployer, jkmEmployer },
        bpjsKes: { employee: kesEmployee, employer: kesEmployer },
    };
}

export function calculateSeverance(args: SeveranceArgs): SeveranceResult {
    const { fixedWage, startDate, endDate, pesangonMultiplier, upmkMultiplier, remainingLeave, travelCost, includeHousing } = args;

    const start = new Date(startDate);
    const end = new Date(endDate);
    const years = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    const masaKerja = `${Math.floor(years)} tahun ${Math.floor((years * 12) % 12)} bulan`;

    const pesangonFactor = getPesangonFactor(years) * pesangonMultiplier;
    const upmkFactor = getUpmkFactor(years) * upmkMultiplier;

    const severance = pesangonFactor * fixedWage;
    const upmk = upmkFactor * fixedWage;
    const sisaCuti = (fixedWage / 30) * remainingLeave;
    const housing = includeHousing ? (severance + upmk) * 0.15 : 0;
    const uph = sisaCuti + travelCost + housing;
    
    const total = severance + upmk + uph;
    const tax = calculatePesangonTax(total);
    const net = total - tax;

    return { total, net, tax, masaKerja, severance, upmk, uph };
}

export function calculatePayout(args: PayoutArgs): PayoutResult {
    const { kpis, fixedWage, targetBonusInMonths, payroll } = args;
    const ptkpInfo = HR_REGULASI.ptkp[payroll.taxStatus];
    if (!ptkpInfo) throw new Error("Invalid tax status in payroll data for payout calculation");

    const totalWeight = kpis.reduce((sum, kpi) => sum + kpi.weight, 0);

    const kpisWithScores = kpis.map(kpi => {
        const achievement = calculateKpiAchievement(kpi);
        const weightedAchievement = (achievement * kpi.weight) / (totalWeight || 1);
        return { ...kpi, achievement, weightedAchievement };
    });

    const weightedScore = kpisWithScores.reduce((sum, kpi) => sum + kpi.weightedAchievement, 0);
    const payoutMultiplier = weightedScore <= 0.5 ? 0 : (weightedScore - 0.5) * 2;

    const targetBonus = fixedWage * targetBonusInMonths;
    const grossBonus = targetBonus * payoutMultiplier;

    const brutoGajiSebulan = payroll.grossSalary + (payroll.method !== 'gross' ? payroll.employerBpjs - payroll.bpjsTk.jhtEmployer - payroll.bpjsTk.jpEmployer : 0);
    
    const terRateExisting = getTerRate(brutoGajiSebulan, ptkpInfo.terCategory);
    const terRateWithBonus = getTerRate(brutoGajiSebulan + grossBonus, ptkpInfo.terCategory);
    
    const taxBeforeBonus = brutoGajiSebulan * terRateExisting;
    const taxAfterBonus = (brutoGajiSebulan + grossBonus) * terRateWithBonus;
    const taxOnBonus = taxAfterBonus - taxBeforeBonus;

    const netBonus = grossBonus - taxOnBonus;

    return {
        kpis: kpisWithScores,
        grossBonus,
        netBonus,
        taxOnBonus,
        targetBonus,
        weightedScore,
        payoutMultiplier
    };
}

// --- HELPER FUNCTIONS ---

function getTerRate(monthlyGross: number, category: 'A' | 'B' | 'C') {
    const rates = HR_REGULASI.ter[category];
    if (!rates) return 0; // Safety check

    for (const [limit, rate] of rates) {
        if (monthlyGross <= limit) {
            return rate;
        }
    }
    return rates[rates.length - 1][1];
}

function getPesangonFactor(years: number) {
    if (years < 1) return 1; if (years < 2) return 2; if (years < 3) return 3; if (years < 4) return 4;
    if (years < 5) return 5; if (years < 6) return 6; if (years < 7) return 7; if (years < 8) return 8;
    return 9;
}

function getUpmkFactor(years: number) {
    if (years < 3) return 0; if (years < 6) return 2; if (years < 9) return 3; if (years < 12) return 4;
    if (years < 15) return 5; if (years < 18) return 6; if (years < 21) return 7; if (years < 24) return 8;
    return 10;
}

function calculatePesangonTax(amount: number) {
    if (amount <= 50_000_000) return 0;
    if (amount <= 100_000_000) return (amount - 50_000_000) * 0.05;
    if (amount <= 500_000_000) return (50_000_000 * 0.05) + ((amount - 100_000_000) * 0.15);
    return (50_000_000 * 0.05) + (400_000_000 * 0.15) + ((amount - 500_000_000) * 0.25);
}

function calculateKpiAchievement(kpi: KpiItem): number {
    const { target, actual, method } = kpi;
    if (target === 0) {
        if (method === 'nol') return actual === 0 ? 1 : 0;
        return 1;
    }
    let score = 0;
    switch (kpi.method) {
        case 'maksimal': score = actual / target; break;
        case 'minimal': score = 1 + (target - actual) / target; break;
        case 'mutlak': score = actual >= target ? 1 : 0; break;
        case 'limit': score = Math.min(actual / target, 1); break;
        case 'nol': score = actual === 0 ? 1 : 0; break;
    }
    return !isFinite(score) || score < 0 ? 0 : score;
}
