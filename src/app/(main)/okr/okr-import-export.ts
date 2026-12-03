
// src/app/(main)/okr/okr-import-export.ts
import { toast } from '@/hooks/use-toast';
import { OKR, Employee, KeyResult } from '@/types';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

// --- Helper Data & Functions ---
const priorities = ['Crucial', 'Medium', 'Normal'];
const krTypes = ['Percentage', 'Numeric', 'Milestone', 'Binary'];
const ownershipModels = ['single_owner', 'split_ownership', 'delegated'];
const calcMethodLabels: { [key: string]: string } = {
    HIGHER_IS_BETTER: 'Meningkatkan Nilai (Higher is Better)',
    LOWER_IS_BETTER: 'Menurunkan Nilai (Lower is Better)',
    ZERO_IS_BEST: 'Menuju Nol (Zero is Best)',
    EXACT_TARGET: 'Mempertahankan Nilai (Exact Target)',
    MAXIMUM_LIMIT: 'Batas Maksimum (Maximum Limit)',
    MINIMUM_LIMIT: 'Batas Minimum (Minimum Limit)',
};

const getCellValue = (cell: ExcelJS.Cell): string => {
    if (cell.value === null || cell.value === undefined) return '';
    if (typeof cell.value === 'object' && cell.value !== null) {
        if ('richText' in cell.value) {
            return cell.value.richText.map(rt => rt.text).join('').trim();
        }
        if ('text' in cell.value) {
             return (cell.value as any).text.trim();
        }
        return cell.text.trim(); 
    }
    return cell.value.toString().trim();
};


// --- Main Functions ---

export const handleDownloadTemplate = async (
    employees: Employee[],
    departments: any[],
    positions: any[],
) => {
    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet('Template Setup OKR');
    const refSheet = workbook.addWorksheet('ReferensiValidasi');
    refSheet.state = 'hidden';

    // --- 1. Setup Headers and Column Widths ---
    const headers = [
        'Perusahaan', 'Departemen', 'Jabatan', 'Objective Owner Name',
        'Objective Name', 'Start Date (YYYY-MM-DD)', 'End Date (YYYY-MM-DD)', 'Priority', 'Objective Description',
        'Key Result Name', 'KR Type', 'KR Calculation Method', 'KR Ownership Model', 'KR Weight (%)', 'KR Unit', 'KR Baseline Value', 'KR Target Value', 'KR Description',
        'Sub-Item Text (Milestone/Checklist)', 'Sub-Item Owner Name', 'Sub-Item Target (Contributor)'
    ];
    
    ws.getRow(1).values = headers;
    ws.getRow(1).font = { bold: true };

    headers.forEach((header, index) => {
        ws.getColumn(index + 1).width = header.length < 15 ? 15 : header.length + 2;
    });

    // --- 2. Create Named Ranges & Apply Validation in One Go ---
    const addValidation = (rangeName: string, refCol: string, mainCols: string[], data: string[]) => {
        if (data && data.length > 0) {
            // a. Populate the reference sheet
            refSheet.getCell(`${refCol}1`).value = rangeName; // Header for clarity
            data.forEach((item, i) => {
                refSheet.getCell(`${refCol}${i + 2}`).value = item;
            });
            
            // b. Create a named range for the list
            workbook.definedNames.add(`'${refSheet.name}'!$${refCol}$2:$${refCol}$${data.length + 1}`, rangeName);

            // c. Apply data validation to the main columns
            mainCols.forEach(colLetter => {
                for (let i = 2; i <= 1000; i++) {
                    ws.getCell(`${colLetter}${i}`).dataValidation = {
                        type: 'list',
                        allowBlank: true,
                        formulae: [`=${rangeName}`], // Use the named range
                        showErrorMessage: true,
                        errorTitle: 'Input Tidak Valid',
                        error: 'Silakan pilih nilai dari daftar dropdown.'
                    };
                }
            });
        }
    };
    
    addValidation('Departemen', 'B', ['B'], departments.map(d => d.name).sort());
    addValidation('Jabatan', 'C', ['C'], positions.map(p => p.name).sort());
    addValidation('Karyawan', 'A', ['D', 'T'], employees.map(e => e.name).sort());
    addValidation('Prioritas', 'D', ['H'], priorities);
    addValidation('TipeKR', 'E', ['K'], krTypes);
    addValidation('ModelKepemilikan', 'F', ['M'], ownershipModels);
    addValidation('MetodeKalkulasi', 'G', ['L'], Object.values(calcMethodLabels));

    // --- 3. Write and Download File ---
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, 'template_setup_okr_cerdas.xlsx');
};

export const handleImport = async (
    event: React.ChangeEvent<HTMLInputElement>,
    employees: Employee[],
    addOkr: (okr: Omit<OKR, 'id'>) => Promise<void>,
    toast: any
) => {
    const file = event.target.files?.[0];
    if (!file) return toast({ title: 'Impor Gagal', description: 'Tidak ada file yang dipilih.', variant: 'destructive' });

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = new ExcelJS.Workbook();
            await workbook.xlsx.load(data);
            const ws = workbook.getWorksheet(1);
            if (!ws) throw new Error('Worksheet \'Template Setup OKR\' tidak ditemukan.');

            const headerRow = ws.getRow(1);
            if (!headerRow.cellCount) throw new Error('Header tidak ditemukan di file.');
            const headers = (headerRow.values as string[]).slice(1);

            const okrGroups: any[][] = [];
            let currentGroup: any[] = [];

            for (let i = 2; i <= ws.rowCount; i++) {
                const row = ws.getRow(i);
                const objNameCell = row.getCell(headers.indexOf('Objective Name') + 1);
                if (getCellValue(objNameCell)) {
                    if (currentGroup.length > 0) okrGroups.push(currentGroup);
                    currentGroup = [row];
                } else {
                    if(currentGroup.length > 0) currentGroup.push(row);
                }
            }
            if (currentGroup.length > 0) okrGroups.push(currentGroup);

            if (okrGroups.length === 0) throw new Error('Tidak ada data OKR yang bisa dibaca dari file.');

            for (const group of okrGroups) {
                const mainRow = group[0] as ExcelJS.Row;
                const getRowValue = (headerName: string) => getCellValue(mainRow.getCell(headers.indexOf(headerName) + 1));

                const ownerName = getRowValue('Objective Owner Name');
                const owner = employees.find(emp => emp.name.trim() === ownerName);
                if (!owner) throw new Error(`Pemilik Objective \'${ownerName}\' tidak ditemukan.`);
                
                const keyResults: Partial<KeyResult>[] = processKRGroup(group, headers, employees);
                
                const payload: Omit<OKR, 'id'> = {
                    objective: getRowValue('Objective Name'),
                    ownerId: owner.id,
                    ownerName: owner.name,
                    company: getRowValue('Perusahaan') || owner.company,
                    description: getRowValue('Objective Description') || '',
                    priority: getRowValue('Priority') as any || 'Medium',
                    startDate: new Date(getRowValue('Start Date (YYYY-MM-DD)')),
                    endDate: new Date(getRowValue('End Date (YYYY-MM-DD)')),
                    status: 'Draft', 
                    progress: 0,
                    parentObjectiveId: null,
                    keyResults: keyResults as KeyResult[],
                };

                await addOkr(payload);
            }

            toast({ title: 'Impor Berhasil', description: `${okrGroups.length} OKR berhasil diproses.` });
        } catch (error: any) {
            console.error("Import error:", error);
            toast({ title: 'Impor Gagal', description: error.message, variant: 'destructive' });
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsArrayBuffer(file);
};

function processKRGroup(group: ExcelJS.Row[], headers: string[], employees: Employee[]): Partial<KeyResult>[] {
    const keyResults: Partial<KeyResult>[] = [];
    let currentKRRows: ExcelJS.Row[] = [];

    group.forEach(row => {
        const krName = getCellValue(row.getCell(headers.indexOf('Key Result Name') + 1));
        if (krName) {
            if (currentKRRows.length > 0) keyResults.push(buildKR(currentKRRows, headers, employees));
            currentKRRows = [row];
        } else {
            if (currentKRRows.length > 0) currentKRRows.push(row);
        }
    });
    if (currentKRRows.length > 0) keyResults.push(buildKR(currentKRRows, headers, employees));

    return keyResults;
}

function buildKR(krRows: ExcelJS.Row[], headers: string[], employees: Employee[]): Partial<KeyResult> {
    const mainRow = krRows[0];
    const getRowValue = (headerName: string) => getCellValue(mainRow.getCell(headers.indexOf(headerName) + 1));
    const getCalcMethodKey = (label: string) => Object.keys(calcMethodLabels).find(key => calcMethodLabels[key].trim() === label.trim());
    
    const kr: Partial<KeyResult> = {
        id: `kr_${Date.now()}_${Math.random()}`.replace('.',''),
        name: getRowValue('Key Result Name'),
        description: getRowValue('KR Description'),
        type: getRowValue('KR Type') as any,
        calculationMethod: getCalcMethodKey(getRowValue('KR Calculation Method')) || 'HIGHER_IS_BETTER',
        ownershipModel: getRowValue('KR Ownership Model') as any,
        weight: parseFloat(getRowValue('KR Weight (%)')) || 0,
        unit: getRowValue('KR Unit'),
        startValue: parseFloat(getRowValue('KR Baseline Value')) || 0,
        targetValue: parseFloat(getRowValue('KR Target Value')) || 0,
        currentValue: 0,
        progress: 0,
        milestones: [],
        checklist: [],
        contributors: [],
    };

    if (kr.ownershipModel === 'delegated' || kr.ownershipModel === 'split_ownership') {
        krRows.forEach(row => {
            const getSubRowValue = (headerName: string) => getCellValue(row.getCell(headers.indexOf(headerName) + 1));
            const subItemOwnerName = getSubRowValue('Sub-Item Owner Name');
            if (!subItemOwnerName) return;

            const subOwner = employees.find(e => e.name.trim() === subItemOwnerName);
            if (!subOwner) throw new Error(`Pemilik sub-item \'${subItemOwnerName}\' tidak ditemukan.`);

            if (kr.ownershipModel === 'delegated') {
                const text = getSubRowValue('Sub-Item Text (Milestone/Checklist)');
                if (text) {
                    const item = {
                        id: `item_${Date.now()}_${Math.random()}`.replace('.', ''),
                        text, ownerId: subOwner.id, ownerName: subOwner.name, completed: false
                    };
                    if (kr.type === 'Milestone') kr.milestones?.push(item);
                    else if (kr.type === 'Binary') kr.checklist?.push(item);
                }
            } else if (kr.ownershipModel === 'split_ownership') {
                 const target = getSubRowValue('Sub-Item Target (Contributor)');
                 if(target) {
                     kr.contributors?.push({
                         ownerId: subOwner.id, ownerName: subOwner.name,
                         targetValue: parseFloat(target), currentValue: 0
                     });
                 }
            }
        });
         if (kr.ownershipModel === 'split_ownership' && kr.contributors) {
            kr.targetValue = kr.contributors.reduce((sum, c) => sum + (c.targetValue || 0), 0);
        }
    }

    return kr;
}

export const handleExport = async (okrs: OKR[], employees: Employee[]) => {
    // This function can be implemented later if needed
    toast({ title: 'Fitur Dalam Pengembangan', description: 'Fitur ekspor data OKR akan segera tersedia.' });
}
