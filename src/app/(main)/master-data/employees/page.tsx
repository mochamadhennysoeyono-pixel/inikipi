// src/app/(main)/master-data/employees/page.tsx
"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PlusCircle,
  MoreHorizontal,
  Upload,
  Download,
  User,
  ChevronDown,
  Trash2,
  Send,
  FileSpreadsheet,
  AlertCircle,
  Users,
  Loader2,
  Search,
  X,
} from "lucide-react";
import type { Employee, LoginStatus, Company, SubscriptionPlan } from "@/types";
import { EmployeeFormSheet } from "@/components/master-data/employees/employee-form-sheet";
import { DeleteConfirmationDialog } from "@/components/master-data/delete-confirmation-dialog";
import { useToast } from "@/hooks/use-toast";
import { useMasterData } from "@/contexts/master-data-context";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { id as localeId } from "date-fns/locale";
import { Input } from "@/components/ui/input";
import { isValid } from "date-fns";


const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export default function EmployeesPage() {
  const { currentUser, userRole, updateUserProfile, sendPasswordReset, addUserAsAdmin, setIsLoading } = useAuth();
  const { 
    employees,
    deleteEmployees,
    companies,
    departments,
    positions,
    fetchData,
    subscriptionPlans,
  } = useMasterData();

  const [isSheetOpen, setSheetOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | undefined>(undefined);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [employeesToDelete, setEmployeesToDelete] = useState<Employee[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [isSendingInvitation, setIsSendingInvitation] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState({
    company: "all",
    position: "all",
    department: "all",
  });
  
  const userCompany = useMemo(() => {
    return companies.find(c => c.name === currentUser?.company);
  }, [companies, currentUser]);
  
  const isHoldingAdmin = useMemo(() => userRole === 'manajemen' && !!userCompany?.isHolding, [userRole, userCompany]);
  
  useEffect(() => {
    if (userRole === 'manajemen' && !isHoldingAdmin && currentUser) {
      setFilters(prev => ({ ...prev, company: currentUser.company, department: 'all', position: 'all' }));
    }
     if (userRole === 'manajemen' && isHoldingAdmin) {
      setFilters(prev => ({ ...prev, company: "all", department: 'all', position: 'all' }));
    }
  }, [userRole, currentUser, isHoldingAdmin]);

  const quotaInfo = useMemo(() => {
    if (!currentUser || !userRole || userRole === 'superadmin' || !userCompany) return null;
    
    let relevantCompany: Company | null = userCompany;
    if (userCompany.parentId) {
        relevantCompany = companies.find(c => c.id === userCompany.parentId) || null;
    }

    // Default fallbacks if no plan found
    const DEFAULT_USER_LIMIT = 5;
    const DEFAULT_MGMT_LIMIT = 2;

    const plan = subscriptionPlans.find(p => p.id === relevantCompany?.subscriptionPlanId);
    
    // Resolve final limits (prioritize custom overrides then plan defaults)
    const userLimit = relevantCompany?.customUserLimit ?? plan?.userLimit ?? DEFAULT_USER_LIMIT;
    const mgmtLimit = relevantCompany?.customManagementUserLimit ?? plan?.managementUserLimit ?? DEFAULT_MGMT_LIMIT;

    const groupCompanyNames = relevantCompany?.isHolding 
        ? [relevantCompany.name, ...companies.filter(c => c.parentId === relevantCompany?.id).map(c => c.name)]
        : [relevantCompany?.name || currentUser.company];
        
    const groupEmployees = employees.filter(e => groupCompanyNames.includes(e.company));

    const userCount = groupEmployees.filter(e => e.role === 'user').length;
    const managementCount = groupEmployees.filter(e => e.role === 'manajemen').length;

    const userLimitReached = userLimit !== -1 && userCount >= userLimit;
    const managementLimitReached = mgmtLimit !== -1 && managementCount >= mgmtLimit;

    let message = "";
    if (userLimitReached && managementLimitReached) {
        message = "Kuota akun telah penuh (Staff & Manajemen). Hubungi pusat untuk upgrade.";
    } else if (userLimitReached) {
        message = `Kuota Staff (User) penuh (${userCount}/${userLimit === -1 ? '∞' : userLimit}). Anda hanya dapat menambah Admin.`;
    } else if (managementLimitReached) {
        message = `Kuota Manajemen penuh (${managementCount}/${mgmtLimit === -1 ? '∞' : mgmtLimit}). Anda hanya dapat menambah Staff.`;
    }

    return { 
        userLimitReached, 
        managementLimitReached, 
        message,
        currentUsage: { user: userCount, mgmt: managementCount },
        limits: { user: userLimit, mgmt: mgmtLimit }
    };

  }, [currentUser, userRole, userCompany, companies, subscriptionPlans, employees]);


  const handleFilterChange = (filterType: keyof typeof filters, value: string) => {
     setFilters(prev => {
      const newFilters = { ...prev, [filterType]: value };
      if (filterType === 'company') {
        newFilters.department = 'all';
        newFilters.position = 'all';
      }
      if (filterType === 'department') {
        newFilters.position = 'all';
      }
      return newFilters;
    });
  };

  const manageableCompanies = useMemo(() => {
    if (userRole === 'superadmin') return companies;
    if (isHoldingAdmin && userCompany) {
      const getChildCompanies = (parentId: string): Company[] => {
        const children = companies.filter(c => c.parentId === parentId);
        return [...children, ...children.flatMap(c => getChildCompanies(c.id))];
      };
      return [userCompany, ...getChildCompanies(userCompany.id)];
    }
    if (userCompany) return [userCompany];
    return [];
  }, [userRole, isHoldingAdmin, userCompany, companies]);
  
  const filteredEmployees = useMemo(() => {
    let baseEmployees = employees.filter(e => e.role !== 'superadmin');
    
    if (userRole === 'manajemen') {
        if (isHoldingAdmin) {
            const manageableCompanyNames = manageableCompanies.map(c => c.name?.toLowerCase() || '');
            baseEmployees = baseEmployees.filter(e => manageableCompanyNames.includes(e.company?.toLowerCase() || ''));
        } else if (currentUser) {
            baseEmployees = baseEmployees.filter(e => e.company?.toLowerCase() === currentUser.company?.toLowerCase());
        }
    } else if (userRole === 'user') {
        const isManager = employees.some(e => e.reportsTo === currentUser?.id);
        if (isManager && currentUser) {
            const getSubordinateIdsRecursive = (managerId: string): string[] => {
                const directReports = employees.filter(e => e.reportsTo === managerId).map(e => e.id);
                if (directReports.length === 0) return [];
                return [...directReports, ...directReports.flatMap(id => getSubordinateIdsRecursive(id))];
            };
            const teamIds = [currentUser.id, ...getSubordinateIdsRecursive(currentUser.id)];
            baseEmployees = baseEmployees.filter(e => teamIds.includes(e.id));
        }
    }

    const normalizedSearch = searchTerm.trim().toLowerCase();

    return baseEmployees.filter(employee => {
      const companyMatch = filters.company === 'all' || employee.company?.toLowerCase() === filters.company.toLowerCase();
      const departmentMatch = filters.department === 'all' || employee.department?.toLowerCase() === filters.department.toLowerCase();
      const positionMatch = filters.position === 'all' || employee.position?.toLowerCase() === filters.position.toLowerCase();
      const searchMatch =
        !normalizedSearch ||
        employee.name?.toLowerCase().includes(normalizedSearch) ||
        employee.email?.toLowerCase().includes(normalizedSearch) ||
        employee.company?.toLowerCase().includes(normalizedSearch) ||
        employee.department?.toLowerCase().includes(normalizedSearch) ||
        employee.position?.toLowerCase().includes(normalizedSearch);
      return companyMatch && departmentMatch && positionMatch && searchMatch;
    });
  }, [employees, filters, searchTerm, userRole, currentUser, isHoldingAdmin, manageableCompanies]);


  const uniqueDepartmentOptions = useMemo(() => {
    let relevantDepartments = departments;
    if(filters.company !== 'all') {
        relevantDepartments = relevantDepartments.filter(d => d.company?.toLowerCase() === filters.company.toLowerCase());
    } else if (userRole !== 'superadmin' && isHoldingAdmin) {
        const managedCompanyNames = manageableCompanies.map(c => c.name?.toLowerCase() || '');
        relevantDepartments = relevantDepartments.filter(d => managedCompanyNames.includes(d.company?.toLowerCase() || ''));
    } else if (userRole !== 'superadmin' && !isHoldingAdmin && currentUser) {
        relevantDepartments = relevantDepartments.filter(d => d.company?.toLowerCase() === currentUser.company?.toLowerCase());
    }
    return [...new Set(relevantDepartments.map(d => d.name).filter(Boolean))];
  }, [departments, filters.company, isHoldingAdmin, manageableCompanies, userRole, currentUser]);
  
  const uniquePositionOptions = useMemo(() => {
    let relevantPositions = positions;
    
    if(filters.company !== 'all') {
        relevantPositions = relevantPositions.filter(p => p.company?.toLowerCase() === filters.company.toLowerCase());
    } else if (userRole !== 'superadmin' && isHoldingAdmin) {
        const managedCompanyNames = manageableCompanies.map(c => c.name?.toLowerCase() || '');
        relevantPositions = relevantPositions.filter(p => managedCompanyNames.includes(p.company?.toLowerCase() || ''));
    } else if (userRole !== 'superadmin' && !isHoldingAdmin && currentUser) {
        relevantPositions = relevantPositions.filter(p => p.company?.toLowerCase() === currentUser.company?.toLowerCase());
    }
    
    if (filters.department !== 'all') {
      relevantPositions = relevantPositions.filter(p => p.department?.toLowerCase() === filters.department.toLowerCase());
    }
    return [...new Set(relevantPositions.map(p => p.name).filter(Boolean))];
  }, [positions, filters.company, filters.department, isHoldingAdmin, manageableCompanies, userRole, currentUser]);
  
  const handleSelectAll = (checked: boolean | "indeterminate") => {
    if (checked) {
      const allSelectableIds = filteredEmployees
        .filter(emp => emp.id !== currentUser?.id)
        .map(emp => emp.id);
      setSelectedRowIds(allSelectableIds);
    } else {
      setSelectedRowIds([]);
    }
  };

  const handleRowSelect = (rowId: string) => {
    if (rowId === currentUser?.id) return;

    setSelectedRowIds(prev =>
      prev.includes(rowId) ? prev.filter(id => id !== rowId) : [...prev, rowId]
    );
  };
  
  const openBulkDeleteDialog = () => {
    const itemsToDelete = employees.filter(e => selectedRowIds.includes(e.id));
    setEmployeesToDelete(itemsToDelete);
    setDeleteDialogOpen(true);
  };

  const handleBulkStatusChange = async (status: 'Aktif' | 'Tidak Aktif') => {
      setIsLoading(true);
      try {
          await Promise.all(selectedRowIds.map(id => updateUserProfile(id, { status })));
          toast({
              title: "Aksi Massal Berhasil",
              description: `Status ${selectedRowIds.length} karyawan telah berhasil diubah.`,
          });
          await fetchData();
          setSelectedRowIds([]);
      } finally {
          setIsLoading(false);
      }
  };

  const handleBulkSendInvitation = async () => {
    if (selectedRowIds.length === 0) {
      toast({ variant: 'destructive', title: 'Tidak ada karyawan dipilih.' });
      return;
    }
  
    setIsLoading(true);
    const employeesToSend = employees.filter(e => selectedRowIds.includes(e.id));
    let successCount = 0;
    let errorCount = 0;
  
    try {
        for (const employee of employeesToSend) {
            const result = await sendPasswordReset(employee.email, true); 
            if (result.success) successCount++; else errorCount++;
            await sleep(2000); // 2s throttling for SMTP stability
        }
        
        toast({
            title: "Proses Selesai",
            description: `${successCount} email pembaruan sandi terkirim. ${errorCount} gagal.`,
        });
    } finally {
        setIsLoading(false);
        setSelectedRowIds([]);
        await fetchData();
    }
  };

  const handleAddEmployee = () => {
    if (quotaInfo?.userLimitReached && quotaInfo?.managementLimitReached) {
        toast({ variant: "destructive", title: "Kuota Penuh", description: quotaInfo.message });
        return;
    }
    setSelectedEmployee(undefined);
    setSheetOpen(true);
  };

  const handleEditEmployee = (employee: Employee) => {
    setSelectedEmployee(employee);
    setSheetOpen(true);
  };

  const handleSaveEmployee = async (id: string, employeeData: Omit<Employee, 'id' | 'loginStatus' | 'password'>) => {
    setIsLoading(true);
    try {
        await updateUserProfile(id, employeeData);
        await fetchData();
        toast({ title: "Data Karyawan Diperbarui" });
    } finally {
        setIsLoading(false);
    }
  };
  
  const handleAdd = async (employeeData: Omit<Employee, 'id' | 'loginStatus'>) => {
    if (employeeData.role === 'user' && quotaInfo?.userLimitReached) {
        toast({ variant: "destructive", title: "Kuota Penuh", description: "Batas maksimal akun Staff telah tercapai." });
        return;
    }
    if (employeeData.role === 'manajemen' && quotaInfo?.managementLimitReached) {
        toast({ variant: "destructive", title: "Kuota Penuh", description: "Batas maksimal akun Manajemen telah tercapai." });
        return;
    }

    setIsLoading(true);
    try {
        const result = await addUserAsAdmin(employeeData, false); // Explicitly false: No email on creation
        if(result.success){
            await fetchData();
            toast({ title: "Karyawan Ditambahkan", description: `Akun untuk ${employeeData.name} telah dibuat dengan status No Login.` });
        } else {
            toast({ variant: "destructive", title: "Gagal Menambah Karyawan", description: result.error });
        }
    } finally {
        setIsLoading(false);
    }
  };

  const openDeleteDialog = (employee: Employee) => {
    if (employee.id === currentUser?.id) {
        toast({
            variant: "destructive",
            title: "Tindakan Ditolak",
            description: "Anda tidak dapat menghapus akun Anda sendiri.",
        });
        return;
    }
    setEmployeesToDelete([employee]);
    setDeleteDialogOpen(true);
  };
  
  const handleDelete = async () => {
    if (employeesToDelete && employeesToDelete.length > 0) {
      setIsLoading(true);
      try {
          const idsToDelete = employeesToDelete.map(e => e.id);
          await deleteEmployees(idsToDelete);
          setEmployeesToDelete(null);
          setSelectedRowIds([]);
          await fetchData();
      } finally {
          setIsLoading(false);
      }
    }
  };

  const handleSendInvitation = async (email: string) => {
    setIsSendingInvitation(email);
    setIsLoading(true);
    try {
        const result = await sendPasswordReset(email);
        if (result.success) {
          toast({ title: 'Undangan Terkirim', description: `Email pembaruan kata sandi telah dikirim ke ${email}.` });
          await fetchData();
        } else {
          toast({ variant: 'destructive', title: 'Gagal Mengirim Undangan', description: result.error });
        }
    } finally {
        setIsSendingInvitation(null);
        setIsLoading(false);
    }
  };

  const handleImportClick = () => {
    if (quotaInfo?.userLimitReached && quotaInfo?.managementLimitReached) {
        toast({ variant: "destructive", title: "Kuota Penuh", description: quotaInfo.message });
        return;
    }
    fileInputRef.current?.click();
  };

  const handleDownloadExample = async () => {
    const XLSX = await import('xlsx');
    const headers = [
      'Nama Lengkap', 'Email', 'No. Telepon', 'Perusahaan', 'Departemen', 'Jabatan',
      'Level Jabatan', 'ID Atasan', 'Tanggal Bergabung (YYYY-MM-DD)', 'Role'
    ];
    const exampleData = [
        headers,
        ['Budi Santoso', 'budi.s@contoh.com', '081234567890', 'PT. Contoh Jaya', 'Teknologi', 'Software Engineer', 'Staff', '', '2023-01-15', 'user'],
        ['Ani Yudhoyono', 'ani.y@contoh.com', '089876543210', 'PT. Contoh Jaya', 'Marketing', 'Digital Marketer', 'Staff', '', '2023-03-20', 'user']
    ];
    const worksheet = XLSX.utils.aoa_to_sheet(exampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
    XLSX.writeFile(workbook, "Contoh_Format_Karyawan.xlsx");
  };

  const handleExport = async () => {
    setIsLoading(true);
    try {
        const XLSX = await import('xlsx');
        const dataToExport = filteredEmployees.map(emp => ({
        'ID': emp.id,
        'Nama Lengkap': emp.name,
        'Email': emp.email,
        'No. Telepon': emp.phone,
        'Perusahaan': emp.company,
        'Departemen': emp.department,
        'Jabatan': emp.position,
        'Level Jabatan': emp.level,
        'ID Atasan': emp.reportsTo,
        'Tanggal Bergabung': emp.joinDate,
        'Status Akun': emp.status,
        'Status Login': emp.loginStatus,
        'Role': emp.role
        }));

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Data Karyawan");
        XLSX.writeFile(workbook, "Data_Karyawan.xlsx");
    } finally {
        setIsLoading(false);
    }
  };
  
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const XLSX = await import('xlsx');
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data);
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

        let successCount = 0;
        let failCount = 0;

        for (const row of jsonData) {
            // --- NORMALIZE COMPANY NAME ---
            // Find existing company case-insensitively from the list of manageable companies
            const rawCompany = String(row['Perusahaan'] || '').trim();
            const normalizedCompany = manageableCompanies.find(c => c.name.toLowerCase() === rawCompany.toLowerCase())?.name || rawCompany;

            // --- ROBUST DATE PARSING ---
            let joinDate = new Date().toISOString().split('T')[0];
            if (row['Tanggal Bergabung (YYYY-MM-DD)']) {
                const rawDate = row['Tanggal Bergabung (YYYY-MM-DD)'];
                // If it's an Excel serial date (number)
                if (typeof rawDate === 'number') {
                    const date = new Date((rawDate - 25569) * 86400 * 1000);
                    if (isValid(date)) joinDate = date.toISOString().split('T')[0];
                } else {
                    const date = new Date(rawDate);
                    if (isValid(date)) joinDate = date.toISOString().split('T')[0];
                }
            }

            const employeeData: Omit<Employee, 'id' | 'loginStatus'> = {
                name: row['Nama Lengkap'],
                email: row['Email']?.toLowerCase().trim(),
                phone: String(row['No. Telepon'] || ''),
                company: normalizedCompany,
                department: String(row['Departemen'] || ''),
                position: String(row['Jabatan'] || ''),
                level: row['Level Jabatan'] || 'Staff',
                reportsTo: row['ID Atasan'] || '',
                joinDate: joinDate,
                status: 'Aktif',
                role: (row['Role']?.toLowerCase() === 'manajemen' ? 'manajemen' : 'user'),
            };

            if (!employeeData.name || !employeeData.email || !employeeData.company) {
                failCount++;
                continue;
            }
            
            // Check quota during import
            if (employeeData.role === 'user' && quotaInfo && quotaInfo.userLimitReached) {
                failCount++;
                continue;
            }
            if (employeeData.role === 'manajemen' && quotaInfo && quotaInfo.managementLimitReached) {
                failCount++;
                continue;
            }

            // --- CALL addUserAsAdmin with SILENT flag to prevent flickering global loading ---
            const result = await addUserAsAdmin(employeeData, false, true); 
            if (result.success) {
                successCount++;
            } else {
                failCount++;
            }
            await sleep(1500); // Throttling for stability
        }
        
        await fetchData(true);

        toast({
            title: `Impor Selesai`,
            description: `${successCount} data berhasil diimpor. ${failCount} gagal (cek kuota atau data tidak lengkap).`,
        });
    } catch (e: any) {
        console.error("Import error:", e);
        toast({
            variant: "destructive",
            title: "Gagal Mengimpor",
            description: e.message || 'Terjadi kesalahan saat memproses file.'
        });
    } finally {
        setIsLoading(false);
        if (event.target) event.target.value = '';
    }
  };


  const getLoginStatusBadge = (status: LoginStatus) => {
    switch (status) {
        case "Active": return "bg-green-100 text-green-800 border-green-200";
        case "Invited": return "bg-yellow-100 text-yellow-800 border-yellow-200";
        case "No Login": return "bg-gray-100 text-gray-800 border-gray-200";
        default: return "bg-gray-100 text-gray-800 border-gray-200";
    }
  }

  const showCompanyFilter = userRole === 'superadmin' || isHoldingAdmin;

  return (
    <div className="space-y-6">
      <Card className="shadow-lg border-t-4 border-primary mb-6 overflow-hidden">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                    <Users className="h-6 w-6 text-primary" />
                </div>
                <div>
                    <CardTitle className="font-headline text-2xl">Data Karyawan</CardTitle>
                    <CardDescription>
                        Kelola data karyawan di perusahaan Anda. Menampilkan {filteredEmployees.length} data.
                    </CardDescription>
                </div>
            </div>
             <div className="ml-auto flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
                {selectedRowIds.length > 0 && (
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="h-9 gap-1">
                            <ChevronDown className="ml-2 h-4 w-4" />
                            Aksi Massal ({selectedRowIds.length})
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Pilih Aksi</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={handleBulkSendInvitation}>
                            <Send className="mr-2 h-4 w-4" />
                            Kirim Pembaruan Sandi
                        </DropdownMenuItem>
                         <DropdownMenuItem onClick={() => handleBulkStatusChange("Aktif")}>Ubah Status ke Aktif</DropdownMenuItem>
                         <DropdownMenuItem onClick={() => handleBulkStatusChange("Tidak Aktif")}>Ubah Status ke Tidak Aktif</DropdownMenuItem>
                         <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={openBulkDeleteDialog}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Hapus Pilihan
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                )}
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-9 gap-1" disabled={quotaInfo?.userLimitReached && quotaInfo?.managementLimitReached}>
                             <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">Impor/Ekspor</span>
                             <ChevronDown className="h-3.5 w-3.5" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={handleImportClick}>
                            <Upload className="mr-2 h-4 w-4" /> Impor dari Excel
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={handleExport}>
                            <Download className="mr-2 h-4 w-4" /> Ekspor ke Excel
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={handleDownloadExample}>
                          <FileSpreadsheet className="mr-2 h-4 w-4" /> Unduh Contoh Format
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                 <input type="file" ref={fileInputRef} onChange={handleImport} accept=".xlsx, .xls" style={{ display: 'none' }} />

                <Button size="sm" className="h-9 gap-1 shadow-md" onClick={handleAddEmployee} disabled={quotaInfo?.userLimitReached && quotaInfo?.managementLimitReached}>
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                    Tambah Karyawan
                  </span>
                </Button>
             </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
            {quotaInfo?.message && (
                <Alert variant={quotaInfo.userLimitReached && quotaInfo.managementLimitReached ? "destructive" : "default"} className="mb-4">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{quotaInfo.message}</AlertDescription>
                </Alert>
            )}
            <div className="flex flex-col gap-4 mb-6 p-4 border rounded-lg bg-muted/30">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cari nama karyawan, perusahaan, departemen, atau jabatan..."
                  className="pl-9 pr-9 bg-background"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Hapus pencarian"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className={cn(
                "grid grid-cols-1 sm:grid-cols-2 gap-4",
                showCompanyFilter ? "md:grid-cols-3" : "md:grid-cols-2"
              )}>
                {showCompanyFilter && (
                  <Select value={filters.company} onValueChange={(value) => handleFilterChange('company', value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filter Perusahaan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Perusahaan</SelectItem>
                      {manageableCompanies.map(company => (
                        <SelectItem key={company.id} value={company.name}>{company.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Select value={filters.department} onValueChange={(value) => handleFilterChange('department', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter Departemen" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Departemen</SelectItem>
                     {uniqueDepartmentOptions.map((department, idx) => (
                      <SelectItem key={`${department}-${idx}`} value={department}>{department}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filters.position} onValueChange={(value) => handleFilterChange('position', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter Jabatan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Jabatan</SelectItem>
                    {uniquePositionOptions.map((position, idx) => (
                      <SelectItem key={`${position}-${idx}`} value={position}>{position}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40px]">
                      <Checkbox
                          checked={selectedRowIds.length > 0 && selectedRowIds.length === filteredEmployees.filter(e => e.id !== currentUser?.id).length && filteredEmployees.length > 1}
                          onCheckedChange={(checked) => handleSelectAll(checked)}
                          aria-label="Pilih semua"
                      />
                  </TableHead>
                  <TableHead>Karyawan</TableHead>
                  <TableHead className="hidden md:table-cell">Jabatan</TableHead>
                  <TableHead className="hidden lg:table-cell">No. Telepon</TableHead>
                  <TableHead className="hidden lg:table-cell">Status Akun</TableHead>
                  <TableHead className="hidden lg:table-cell">Status Login</TableHead>
                  <TableHead>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEmployees.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      Tidak ada data karyawan yang sesuai.
                    </TableCell>
                  </TableRow>
                )}
                {filteredEmployees.map((employee) => (
                  <TableRow key={employee.id} data-state={selectedRowIds.includes(employee.id) && "selected"}>
                    <TableCell>
                          <Checkbox
                              checked={selectedRowIds.includes(employee.id)}
                              onCheckedChange={() => handleRowSelect(employee.id)}
                              aria-label={`Pilih ${employee.name}`}
                              disabled={employee.id === currentUser?.id}
                          />
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <div className="hidden h-9 w-9 sm:flex items-center justify-center rounded-full bg-muted">
                          <User className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="grid gap-0.5">
                          <span className="font-medium">{employee.name}</span>
                          <span className="text-sm text-muted-foreground sm:hidden">{employee.position}</span>
                          <span className="text-xs text-muted-foreground hidden sm:inline">{employee.email}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{employee.position}</TableCell>
                    <TableCell className="hidden lg:table-cell">{employee.phone || '-'}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <Badge variant={employee.status === "Aktif" ? "default" : "outline"}>
                        {employee.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <Badge variant="outline" className={cn("font-medium", getLoginStatusBadge(employee.loginStatus))}>
                        {employee.loginStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button aria-haspopup="true" size="icon" variant="ghost" disabled={isSendingInvitation === employee.email}>
                            {isSendingInvitation === employee.email ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                            <span className="sr-only">Buka menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                          <DropdownMenuItem onClick={() => handleEditEmployee(employee)}>Ubah</DropdownMenuItem>
                          <DropdownMenuItem onClick={async () => await handleSendInvitation(employee.email)}>
                            <Send className="mr-2 h-4 w-4" />
                            Kirim Pembaruan Sandi
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive" onClick={() => openDeleteDialog(employee)} disabled={employee.id === currentUser?.id}>Hapus</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <EmployeeFormSheet 
        isOpen={isSheetOpen} 
        onOpenChange={setSheetOpen} 
        employee={selectedEmployee} 
        onSave={handleSaveEmployee}
        onAdd={handleAdd}
        quotaInfo={quotaInfo as any}
      />
      <DeleteConfirmationDialog
        isOpen={isDeleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDelete}
        itemName={employeesToDelete?.length === 1 ? employeesToDelete[0].name : `${employeesToDelete?.length} item`}
        itemType="karyawan"
      />
    </div>
  );
}
