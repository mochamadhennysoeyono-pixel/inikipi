// src/components/master-data/company/split-company-dialog.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckSquare,
  GitBranch,
  Loader2,
  Search,
  Sparkles,
  Square,
  Users,
} from "lucide-react";
import { useMasterData } from "@/contexts/master-data-context";
import { useToast } from "@/hooks/use-toast";
import type { Company } from "@/types";

interface SplitCompanyDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  initialSourceCompany?: Company;
  initialTargetCompany?: Company;
}

export function SplitCompanyDialog({
  isOpen,
  onOpenChange,
  initialSourceCompany,
  initialTargetCompany,
}: SplitCompanyDialogProps) {
  const {
    companies,
    employees,
    departments,
    positions,
    kpiSetups,
    kboSetups,
    appraisalSetups,
    companyObjectives,
    kpiCategories,
    kboCategories,
    documentTemplates,
    courses,
    quizzes,
    learningPrograms,
    collabSpaces,
    kpiData,
    okrs,
    kboAssessments,
    appraisalTasks,
    splitCompanyData,
  } = useMasterData();
  const { toast } = useToast();

  const [sourceCompanyId, setSourceCompanyId] = useState<string>("");
  const [targetCompanyId, setTargetCompanyId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<string>("employees");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");

  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [selectedDepartmentIds, setSelectedDepartmentIds] = useState<string[]>([]);
  const [selectedPositionIds, setSelectedPositionIds] = useState<string[]>([]);
  const [selectedKpiSetupIds, setSelectedKpiSetupIds] = useState<string[]>([]);
  const [selectedKboSetupIds, setSelectedKboSetupIds] = useState<string[]>([]);
  const [selectedAppraisalSetupIds, setSelectedAppraisalSetupIds] = useState<string[]>([]);
  const [selectedObjectiveIds, setSelectedObjectiveIds] = useState<string[]>([]);
  const [selectedKpiCatIds, setSelectedKpiCatIds] = useState<string[]>([]);
  const [selectedKboCatIds, setSelectedKboCatIds] = useState<string[]>([]);
  const [selectedDocTemplateIds, setSelectedDocTemplateIds] = useState<string[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [selectedQuizIds, setSelectedQuizIds] = useState<string[]>([]);
  const [selectedProgramIds, setSelectedProgramIds] = useState<string[]>([]);
  const [selectedCollabSpaceIds, setSelectedCollabSpaceIds] = useState<string[]>([]);

  const [cascadeEmployeeData, setCascadeEmployeeData] = useState<boolean>(true);
  const [autoEnsureOrgStructure, setAutoEnsureOrgStructure] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const resetSelections = () => {
    setSelectedEmployeeIds([]);
    setSelectedDepartmentIds([]);
    setSelectedPositionIds([]);
    setSelectedKpiSetupIds([]);
    setSelectedKboSetupIds([]);
    setSelectedAppraisalSetupIds([]);
    setSelectedObjectiveIds([]);
    setSelectedKpiCatIds([]);
    setSelectedKboCatIds([]);
    setSelectedDocTemplateIds([]);
    setSelectedCourseIds([]);
    setSelectedQuizIds([]);
    setSelectedProgramIds([]);
    setSelectedCollabSpaceIds([]);
    setSearchQuery("");
    setDepartmentFilter("all");
  };

  useEffect(() => {
    if (!isOpen) return;
    resetSelections();
    setActiveTab("employees");
    setCascadeEmployeeData(true);
    setAutoEnsureOrgStructure(true);

    const holdingCompany = companies.find((c) => c.isHolding);
    let defaultSourceId = initialSourceCompany?.id || "";
    if (!defaultSourceId && initialTargetCompany?.parentId) {
      defaultSourceId = initialTargetCompany.parentId;
    }
    if (!defaultSourceId) {
      defaultSourceId = holdingCompany?.id || companies[0]?.id || "";
    }

    let defaultTargetId = initialTargetCompany?.id || "";
    if (!defaultTargetId || defaultTargetId === defaultSourceId) {
      const candidate =
        companies.find((c) => c.parentId === defaultSourceId && c.id !== defaultSourceId) ||
        companies.find((c) => c.id !== defaultSourceId);
      defaultTargetId = candidate?.id || "";
    }

    setSourceCompanyId(defaultSourceId);
    setTargetCompanyId(defaultTargetId);
  }, [isOpen, initialSourceCompany, initialTargetCompany, companies]);

  const handleSourceChange = (newSourceId: string) => {
    setSourceCompanyId(newSourceId);
    resetSelections();
    if (targetCompanyId === newSourceId) {
      const nextTarget =
        companies.find((c) => c.parentId === newSourceId && c.id !== newSourceId) ||
        companies.find((c) => c.id !== newSourceId);
      setTargetCompanyId(nextTarget?.id || "");
    }
  };

  const companyNameById = useMemo(() => {
    const map = new Map<string, string>();
    companies.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [companies]);

  const employeeCountByCompany = useMemo(() => {
    const map = new Map<string, number>();
    employees.forEach((e) => {
      if (e.company) {
        map.set(e.company, (map.get(e.company) || 0) + 1);
      }
    });
    return map;
  }, [employees]);

  const sourceCompany = useMemo(
    () => companies.find((c) => c.id === sourceCompanyId),
    [companies, sourceCompanyId]
  );

  const targetCompany = useMemo(
    () => companies.find((c) => c.id === targetCompanyId),
    [companies, targetCompanyId]
  );

  const sourceName = sourceCompany?.name || "";

  const sourceEmployees = useMemo(
    () => (sourceName ? employees.filter((e) => e.company === sourceName) : []),
    [employees, sourceName]
  );
  const sourceDepartments = useMemo(
    () => (sourceName ? departments.filter((d) => d.company === sourceName) : []),
    [departments, sourceName]
  );
  const sourcePositions = useMemo(
    () => (sourceName ? positions.filter((p) => p.company === sourceName) : []),
    [positions, sourceName]
  );
  const sourceKpiSetups = useMemo(
    () => (sourceName ? kpiSetups.filter((s) => s.company === sourceName) : []),
    [kpiSetups, sourceName]
  );
  const sourceKboSetups = useMemo(
    () => (sourceName ? kboSetups.filter((s) => s.company === sourceName) : []),
    [kboSetups, sourceName]
  );
  const sourceAppraisalSetups = useMemo(
    () => (sourceName ? appraisalSetups.filter((s) => s.company === sourceName) : []),
    [appraisalSetups, sourceName]
  );
  const sourceObjectives = useMemo(
    () => (sourceName ? companyObjectives.filter((o) => o.company === sourceName) : []),
    [companyObjectives, sourceName]
  );
  const sourceKpiCats = useMemo(
    () => (sourceName ? kpiCategories.filter((c) => c.company === sourceName) : []),
    [kpiCategories, sourceName]
  );
  const sourceKboCats = useMemo(
    () => (sourceName ? kboCategories.filter((c) => c.company === sourceName) : []),
    [kboCategories, sourceName]
  );
  const sourceDocTemplates = useMemo(
    () => (sourceName ? documentTemplates.filter((d) => d.company === sourceName) : []),
    [documentTemplates, sourceName]
  );
  const sourceCourses = useMemo(
    () => (sourceName ? courses.filter((c) => c.company === sourceName) : []),
    [courses, sourceName]
  );
  const sourceQuizzes = useMemo(
    () => (sourceName ? quizzes.filter((q) => q.company === sourceName) : []),
    [quizzes, sourceName]
  );
  const sourcePrograms = useMemo(
    () => (sourceName ? learningPrograms.filter((p) => p.company === sourceName) : []),
    [learningPrograms, sourceName]
  );
  const sourceCollabSpaces = useMemo(
    () => (sourceName ? collabSpaces.filter((s) => s.company === sourceName) : []),
    [collabSpaces, sourceName]
  );

  const uniqueDepartmentFilterOptions = useMemo(() => {
    const names = new Set<string>();
    sourceEmployees.forEach((e) => {
      if (e.department) names.add(e.department);
    });
    sourceDepartments.forEach((d) => {
      if (d.name) names.add(d.name);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [sourceEmployees, sourceDepartments]);

  const employeeStatsById = useMemo(() => {
    const map = new Map<string, { kpi: number; okr: number; kbo: number; task: number }>();
    const ensure = (id: string) => {
      let item = map.get(id);
      if (!item) {
        item = { kpi: 0, okr: 0, kbo: 0, task: 0 };
        map.set(id, item);
      }
      return item;
    };

    kpiData.forEach((k) => {
      if (k.company === sourceName && k.employeeId) ensure(k.employeeId).kpi += 1;
    });
    okrs.forEach((o) => {
      if (o.company === sourceName && o.ownerId) ensure(o.ownerId).okr += 1;
    });
    kboAssessments.forEach((a) => {
      if (a.company === sourceName && a.subjectId) ensure(a.subjectId).kbo += 1;
    });
    appraisalTasks.forEach((t) => {
      if (t.company === sourceName && t.subjectId) ensure(t.subjectId).task += 1;
    });
    return map;
  }, [kpiData, okrs, kboAssessments, appraisalTasks, sourceName]);

  const q = searchQuery.trim().toLowerCase();

  const filteredEmployees = useMemo(() => {
    return sourceEmployees.filter((emp) => {
      const deptMatch = departmentFilter === "all" || emp.department === departmentFilter;
      if (!deptMatch) return false;
      if (!q) return true;
      return (
        emp.name?.toLowerCase().includes(q) ||
        emp.email?.toLowerCase().includes(q) ||
        emp.department?.toLowerCase().includes(q) ||
        emp.position?.toLowerCase().includes(q) ||
        emp.level?.toLowerCase().includes(q)
      );
    });
  }, [sourceEmployees, departmentFilter, q]);

  const filteredDepartments = useMemo(() => {
    return sourceDepartments.filter((d) => {
      if (departmentFilter !== "all" && d.name !== departmentFilter) return false;
      if (!q) return true;
      return d.name?.toLowerCase().includes(q);
    });
  }, [sourceDepartments, departmentFilter, q]);

  const filteredPositions = useMemo(() => {
    return sourcePositions.filter((p) => {
      if (departmentFilter !== "all" && p.department !== departmentFilter) return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.department?.toLowerCase().includes(q)
      );
    });
  }, [sourcePositions, departmentFilter, q]);

  const toggleId = (id: string, list: string[], setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSelectVisibleEmployees = (selectAll: boolean) => {
    const visibleIds = filteredEmployees.map((e) => e.id);
    if (selectAll) {
      setSelectedEmployeeIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    } else {
      const visibleSet = new Set(visibleIds);
      setSelectedEmployeeIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    }
  };

  const handleAutoMatchSetups = () => {
    if (selectedEmployeeIds.length === 0) {
      toast({
        variant: "destructive",
        title: "Pilih Karyawan Terlebih Dahulu",
        description: "Centang minimal satu karyawan agar sistem bisa mencocokkan Setup KPI & KBO terkait.",
      });
      return;
    }

    const selectedEmps = sourceEmployees.filter((e) => selectedEmployeeIds.includes(e.id));
    const empKeys = new Set(selectedEmps.map((e) => `${e.department}::${e.position}::${e.level}`));
    const empDepts = new Set(selectedEmps.map((e) => e.department).filter(Boolean));
    const empPosDept = new Set(selectedEmps.map((e) => `${e.department}::${e.position}`));

    const matchedKpiIds = sourceKpiSetups
      .filter((s) => empKeys.has(`${s.department}::${s.position}::${s.level}`))
      .map((s) => s.id);

    const matchedKboIds = sourceKboSetups
      .filter((s) => {
        if (s.department && s.position) {
          return empPosDept.has(`${s.department}::${s.position}`);
        }
        if (s.department) {
          return empDepts.has(s.department);
        }
        return false;
      })
      .map((s) => s.id);

    setSelectedKpiSetupIds((prev) => Array.from(new Set([...prev, ...matchedKpiIds])));
    setSelectedKboSetupIds((prev) => Array.from(new Set([...prev, ...matchedKboIds])));

    toast({
      title: "Pencocokan Setup Selesai",
      description: `${matchedKpiIds.length} Setup KPI dan ${matchedKboIds.length} Setup KBO yang cocok dengan karyawan terpilih ditandai. Silakan tinjau sebelum memindahkan.`,
    });
  };

  const estimatedCascadeCounts = useMemo(() => {
    if (!cascadeEmployeeData || selectedEmployeeIds.length === 0) {
      return { kpi: 0, okr: 0, kbo: 0, task: 0 };
    }
    return selectedEmployeeIds.reduce(
      (acc, empId) => {
        const st = employeeStatsById.get(empId);
        if (st) {
          acc.kpi += st.kpi;
          acc.okr += st.okr;
          acc.kbo += st.kbo;
          acc.task += st.task;
        }
        return acc;
      },
      { kpi: 0, okr: 0, kbo: 0, task: 0 }
    );
  }, [cascadeEmployeeData, selectedEmployeeIds, employeeStatsById]);

  const totalExplicitSelected =
    selectedEmployeeIds.length +
    selectedDepartmentIds.length +
    selectedPositionIds.length +
    selectedKpiSetupIds.length +
    selectedKboSetupIds.length +
    selectedAppraisalSetupIds.length +
    selectedObjectiveIds.length +
    selectedKpiCatIds.length +
    selectedKboCatIds.length +
    selectedDocTemplateIds.length +
    selectedCourseIds.length +
    selectedQuizIds.length +
    selectedProgramIds.length +
    selectedCollabSpaceIds.length;

  const totalSetupSelected =
    selectedKpiSetupIds.length + selectedKboSetupIds.length + selectedAppraisalSetupIds.length;

  const totalOtherSelected =
    selectedObjectiveIds.length +
    selectedKpiCatIds.length +
    selectedKboCatIds.length +
    selectedDocTemplateIds.length +
    selectedCourseIds.length +
    selectedQuizIds.length +
    selectedProgramIds.length +
    selectedCollabSpaceIds.length;

  const handleSubmit = async () => {
    if (!sourceCompanyId || !targetCompanyId || totalExplicitSelected === 0) return;
    setIsSubmitting(true);
    try {
      await splitCompanyData({
        sourceCompanyId,
        targetCompanyId,
        employeeIds: selectedEmployeeIds,
        departmentIds: selectedDepartmentIds,
        positionIds: selectedPositionIds,
        kpiSetupIds: selectedKpiSetupIds,
        kboSetupIds: selectedKboSetupIds,
        appraisalSetupIds: selectedAppraisalSetupIds,
        companyObjectiveIds: selectedObjectiveIds,
        kpiCategoryIds: selectedKpiCatIds,
        kboCategoryIds: selectedKboCatIds,
        documentTemplateIds: selectedDocTemplateIds,
        courseIds: selectedCourseIds,
        quizIds: selectedQuizIds,
        learningProgramIds: selectedProgramIds,
        collabSpaceIds: selectedCollabSpaceIds,
        cascadeEmployeeData,
        autoEnsureOrgStructure,
      });
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Gagal Memisahkan Data",
        description: error?.message || "Terjadi kesalahan saat memindahkan data ke perusahaan tujuan.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-primary" />
            Pisahkan &amp; Pindahkan Data Perusahaan
          </DialogTitle>
          <DialogDescription>
            Pindahkan karyawan, struktur organisasi, setup, serta riwayat KPI/OKR/KBO yang terlanjur tergabung di Holding kembali ke Anak Perusahaan yang benar.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1 flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-lg border bg-muted/20">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">1. Perusahaan Sumber (Data Tercampur)</Label>
              <Select value={sourceCompanyId} onValueChange={handleSourceChange}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Pilih perusahaan sumber..." />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((c, idx) => {
                    const empCount = employeeCountByCompany.get(c.name) || 0;
                    return (
                      <SelectItem key={`src-${c.id}-${idx}`} value={c.id}>
                        <div className="flex items-center gap-2">
                          <span>{c.name}</span>
                          {c.isHolding && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                              HOLDING
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">({empCount} karyawan)</span>
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">2. Perusahaan Tujuan (Pindahkan Ke)</Label>
              <Select value={targetCompanyId} onValueChange={setTargetCompanyId}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Pilih perusahaan tujuan..." />
                </SelectTrigger>
                <SelectContent>
                  {companies
                    .filter((c) => c.id !== sourceCompanyId)
                    .map((c, idx) => {
                      const parentName = c.parentId ? companyNameById.get(c.parentId) : undefined;
                      const empCount = employeeCountByCompany.get(c.name) || 0;
                      return (
                        <SelectItem key={`tgt-${c.id}-${idx}`} value={c.id}>
                          <div className="flex items-center gap-2">
                            <span>{c.name}</span>
                            {c.isHolding && (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                HOLDING
                              </Badge>
                            )}
                            {parentName && (
                              <span className="text-xs text-muted-foreground">
                                (Anak {parentName})
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground">({empCount})</span>
                          </div>
                        </SelectItem>
                      );
                    })}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            <label className="flex items-start gap-2.5 p-2.5 rounded-md border bg-background cursor-pointer hover:bg-accent/30">
              <Checkbox
                checked={cascadeEmployeeData}
                onCheckedChange={(v) => setCascadeEmployeeData(Boolean(v))}
                className="mt-0.5"
              />
              <div>
                <p className="font-semibold">Ikut pindahkan riwayat kinerja karyawan terpilih</p>
                <p className="text-muted-foreground">
                  Otomatis memindahkan Data KPI, OKR, Penilaian KBO, Tugas Appraisal, Dokumen, &amp; Tugas Collab milik karyawan yang dicentang.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-2.5 rounded-md border bg-background cursor-pointer hover:bg-accent/30">
              <Checkbox
                checked={autoEnsureOrgStructure}
                onCheckedChange={(v) => setAutoEnsureOrgStructure(Boolean(v))}
                className="mt-0.5"
              />
              <div>
                <p className="font-semibold">Otomatis lengkapi Departemen &amp; Jabatan tujuan</p>
                <p className="text-muted-foreground">
                  Memindahkan entri duplikat/tak terpakai atau membuatkan Departemen &amp; Jabatan milik karyawan pindah agar struktur tetap utuh di kedua perusahaan.
                </p>
              </div>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama karyawan, email, departemen, jabatan, atau setup..."
                className="pl-9 h-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-full sm:w-[220px] h-9">
                <SelectValue placeholder="Filter Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Departemen</SelectItem>
                {uniqueDepartmentFilterOptions.map((dept, idx) => (
                  <SelectItem key={`flt-dept-${dept}-${idx}`} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid grid-cols-2 sm:grid-cols-4 h-auto">
              <TabsTrigger value="employees" className="text-xs py-2 gap-1.5">
                <Users className="h-3.5 w-3.5" />
                Karyawan
                {selectedEmployeeIds.length > 0 && (
                  <Badge variant="default" className="h-4 px-1.5 text-[10px]">
                    {selectedEmployeeIds.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="org" className="text-xs py-2 gap-1.5">
                Dept &amp; Jabatan
                {selectedDepartmentIds.length + selectedPositionIds.length > 0 && (
                  <Badge variant="default" className="h-4 px-1.5 text-[10px]">
                    {selectedDepartmentIds.length + selectedPositionIds.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="setups" className="text-xs py-2 gap-1.5">
                Setup KPI/KBO
                {totalSetupSelected > 0 && (
                  <Badge variant="default" className="h-4 px-1.5 text-[10px]">
                    {totalSetupSelected}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="others" className="text-xs py-2 gap-1.5">
                Lainnya
                {totalOtherSelected > 0 && (
                  <Badge variant="default" className="h-4 px-1.5 text-[10px]">
                    {totalOtherSelected}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="employees" className="mt-3 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs text-muted-foreground">
                  Menampilkan {filteredEmployees.length} dari {sourceEmployees.length} karyawan di{" "}
                  <strong>{sourceName || "-"}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => handleSelectVisibleEmployees(true)}
                    disabled={filteredEmployees.length === 0}
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    Pilih Semua Tampil
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => handleSelectVisibleEmployees(false)}
                    disabled={filteredEmployees.length === 0}
                  >
                    <Square className="h-3.5 w-3.5" />
                    Batal Tampil
                  </Button>
                </div>
              </div>

              <ScrollArea className="h-60 rounded-md border p-2.5 bg-muted/10">
                {filteredEmployees.length > 0 ? (
                  <div className="space-y-1.5">
                    {filteredEmployees.map((emp, idx) => {
                      const isChecked = selectedEmployeeIds.includes(emp.id);
                      const st = employeeStatsById.get(emp.id);
                      const totalRel = (st?.kpi || 0) + (st?.okr || 0) + (st?.kbo || 0) + (st?.task || 0);
                      return (
                        <div
                          key={`emp-${emp.id}-${idx}`}
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleId(emp.id, selectedEmployeeIds, setSelectedEmployeeIds)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleId(emp.id, selectedEmployeeIds, setSelectedEmployeeIds);
                            }
                          }}
                          className="flex items-center gap-3 p-2 rounded-md border bg-background hover:bg-accent/40 cursor-pointer"
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={() =>
                              toggleId(emp.id, selectedEmployeeIds, setSelectedEmployeeIds)
                            }
                            onClick={(e) => e.stopPropagation()}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm truncate">{emp.name}</span>
                              <Badge variant="outline" className="text-[10px]">
                                {emp.level}
                              </Badge>
                              {emp.role === "manajemen" && (
                                <Badge variant="secondary" className="text-[10px]">
                                  Admin
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {emp.department || "-"} • {emp.position || "-"} • {emp.email}
                            </p>
                          </div>
                          {totalRel > 0 && (
                            <Badge variant="secondary" className="text-[10px] shrink-0">
                              {totalRel} riwayat
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-44 flex items-center justify-center text-sm text-muted-foreground">
                    Tidak ada karyawan yang cocok di perusahaan sumber.
                  </div>
                )}
              </ScrollArea>
            </TabsContent>

            <TabsContent value="org" className="mt-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Departemen ({filteredDepartments.length})
                  </Label>
                  <ScrollArea className="h-60 rounded-md border p-2 bg-muted/10">
                    {filteredDepartments.length > 0 ? (
                      <div className="space-y-1.5">
                        {filteredDepartments.map((dept, idx) => {
                          const isChecked = selectedDepartmentIds.includes(dept.id);
                          const empCount = sourceEmployees.filter(
                            (e) => e.department === dept.name
                          ).length;
                          return (
                            <div
                              key={`dept-${dept.id}-${idx}`}
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                toggleId(dept.id, selectedDepartmentIds, setSelectedDepartmentIds)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleId(dept.id, selectedDepartmentIds, setSelectedDepartmentIds);
                                }
                              }}
                              className="flex items-center gap-2.5 p-2 rounded-md border bg-background hover:bg-accent/40 cursor-pointer"
                            >
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={() =>
                                  toggleId(dept.id, selectedDepartmentIds, setSelectedDepartmentIds)
                                }
                                onClick={(e) => e.stopPropagation()}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{dept.name}</p>
                                <p className="text-[10px] text-muted-foreground">
                                  ID: {dept.id.slice(0, 6)} • {empCount} karyawan
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground text-center py-8">
                        Tidak ada departemen.
                      </p>
                    )}
                  </ScrollArea>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Jabatan ({filteredPositions.length})
                  </Label>
                  <ScrollArea className="h-60 rounded-md border p-2 bg-muted/10">
                    {filteredPositions.length > 0 ? (
                      <div className="space-y-1.5">
                        {filteredPositions.map((pos, idx) => {
                          const isChecked = selectedPositionIds.includes(pos.id);
                          const empCount = sourceEmployees.filter(
                            (e) => e.position === pos.name && e.department === pos.department
                          ).length;
                          return (
                            <div
                              key={`pos-${pos.id}-${idx}`}
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                toggleId(pos.id, selectedPositionIds, setSelectedPositionIds)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleId(pos.id, selectedPositionIds, setSelectedPositionIds);
                                }
                              }}
                              className="flex items-center gap-2.5 p-2 rounded-md border bg-background hover:bg-accent/40 cursor-pointer"
                            >
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={() =>
                                  toggleId(pos.id, selectedPositionIds, setSelectedPositionIds)
                                }
                                onClick={(e) => e.stopPropagation()}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{pos.name}</p>
                                <p className="text-[10px] text-muted-foreground truncate">
                                  {pos.department} • ID: {pos.id.slice(0, 6)} • {empCount} karyawan
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground text-center py-8">
                        Tidak ada jabatan.
                      </p>
                    )}
                  </ScrollArea>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="setups" className="mt-3 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs text-muted-foreground">
                  Pilih Setup KPI, Setup KBO, &amp; Setup Appraisal milik anak perusahaan.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={handleAutoMatchSetups}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Tandai Setup yang Cocok dengan Karyawan Terpilih
                </Button>
              </div>

              <ScrollArea className="h-60 rounded-md border p-2.5 bg-muted/10 space-y-3">
                <div className="space-y-3">
                  {sourceKpiSetups.length > 0 && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-primary">
                        Setup KPI ({sourceKpiSetups.length})
                      </Label>
                      {sourceKpiSetups
                        .filter(
                          (s) =>
                            (!q ||
                              s.position?.toLowerCase().includes(q) ||
                              s.department?.toLowerCase().includes(q) ||
                              s.level?.toLowerCase().includes(q)) &&
                            (departmentFilter === "all" || s.department === departmentFilter)
                        )
                        .map((s, idx) => {
                          const isChecked = selectedKpiSetupIds.includes(s.id);
                          return (
                            <div
                              key={`kpis-${s.id}-${idx}`}
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                toggleId(s.id, selectedKpiSetupIds, setSelectedKpiSetupIds)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleId(s.id, selectedKpiSetupIds, setSelectedKpiSetupIds);
                                }
                              }}
                              className="flex items-center gap-2.5 p-2 rounded-md border bg-background hover:bg-accent/40 cursor-pointer"
                            >
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={() =>
                                  toggleId(s.id, selectedKpiSetupIds, setSelectedKpiSetupIds)
                                }
                                onClick={(e) => e.stopPropagation()}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {s.position} ({s.level})
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {s.department} • Periode {s.validFrom} s/d {s.validTo} •{" "}
                                  {s.indicators?.length || 0} indikator
                                </p>
                              </div>
                              <Badge variant="outline" className="text-[10px]">
                                {s.status}
                              </Badge>
                            </div>
                          );
                        })}
                    </div>
                  )}

                  {sourceKboSetups.length > 0 && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-primary">
                        Setup KBO ({sourceKboSetups.length})
                      </Label>
                      {sourceKboSetups
                        .filter(
                          (s) =>
                            !q ||
                            s.categoryName?.toLowerCase().includes(q) ||
                            s.department?.toLowerCase().includes(q) ||
                            s.position?.toLowerCase().includes(q)
                        )
                        .map((s, idx) => {
                          const isChecked = selectedKboSetupIds.includes(s.id);
                          return (
                            <div
                              key={`kbos-${s.id}-${idx}`}
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                toggleId(s.id, selectedKboSetupIds, setSelectedKboSetupIds)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleId(s.id, selectedKboSetupIds, setSelectedKboSetupIds);
                                }
                              }}
                              className="flex items-center gap-2.5 p-2 rounded-md border bg-background hover:bg-accent/40 cursor-pointer"
                            >
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={() =>
                                  toggleId(s.id, selectedKboSetupIds, setSelectedKboSetupIds)
                                }
                                onClick={(e) => e.stopPropagation()}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{s.categoryName}</p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {[s.department, s.position, s.level].filter(Boolean).join(" • ") ||
                                    "Semua"}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}

                  {sourceAppraisalSetups.length > 0 && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-primary">
                        Setup Appraisal ({sourceAppraisalSetups.length})
                      </Label>
                      {sourceAppraisalSetups.map((s, idx) => {
                        const isChecked = selectedAppraisalSetupIds.includes(s.id);
                        return (
                          <div
                            key={`appr-${s.id}-${idx}`}
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                              toggleId(
                                s.id,
                                selectedAppraisalSetupIds,
                                setSelectedAppraisalSetupIds
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                toggleId(
                                  s.id,
                                  selectedAppraisalSetupIds,
                                  setSelectedAppraisalSetupIds
                                );
                              }
                            }}
                            className="flex items-center gap-2.5 p-2 rounded-md border bg-background hover:bg-accent/40 cursor-pointer"
                          >
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={() =>
                                toggleId(
                                  s.id,
                                  selectedAppraisalSetupIds,
                                  setSelectedAppraisalSetupIds
                                )
                              }
                              onClick={(e) => e.stopPropagation()}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                Siklus {s.cycle} ({s.period || `${s.periodStart} - ${s.periodEnd}`})
                              </p>
                              <p className="text-xs text-muted-foreground">Status: {s.status}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {sourceKpiSetups.length === 0 &&
                    sourceKboSetups.length === 0 &&
                    sourceAppraisalSetups.length === 0 && (
                      <p className="text-xs text-muted-foreground text-center py-8">
                        Tidak ada setup di perusahaan sumber.
                      </p>
                    )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="others" className="mt-3">
              <ScrollArea className="h-60 rounded-md border p-2.5 bg-muted/10">
                <div className="space-y-3">
                  {[
                    {
                      label: "Sasaran Perusahaan",
                      items: sourceObjectives.map((o) => ({ id: o.id, title: o.objectiveName, sub: `${o.bscPerspective} • ${o.period}` })),
                      selected: selectedObjectiveIds,
                      setter: setSelectedObjectiveIds,
                    },
                    {
                      label: "Kategori KPI",
                      items: sourceKpiCats.map((c) => ({ id: c.id, title: `${c.code} - ${c.name}`, sub: c.description })),
                      selected: selectedKpiCatIds,
                      setter: setSelectedKpiCatIds,
                    },
                    {
                      label: "Kategori KBO",
                      items: sourceKboCats.map((c) => ({ id: c.id, title: c.name, sub: c.description })),
                      selected: selectedKboCatIds,
                      setter: setSelectedKboCatIds,
                    },
                    {
                      label: "Template Dokumen",
                      items: sourceDocTemplates.map((d) => ({ id: d.id, title: d.name, sub: d.category })),
                      selected: selectedDocTemplateIds,
                      setter: setSelectedDocTemplateIds,
                    },
                    {
                      label: "Kursus LMS",
                      items: sourceCourses.map((c) => ({ id: c.id, title: c.title, sub: c.status })),
                      selected: selectedCourseIds,
                      setter: setSelectedCourseIds,
                    },
                    {
                      label: "Kuis LMS",
                      items: sourceQuizzes.map((qz) => ({ id: qz.id, title: qz.title, sub: `${qz.questions?.length || 0} soal` })),
                      selected: selectedQuizIds,
                      setter: setSelectedQuizIds,
                    },
                    {
                      label: "Program LMS",
                      items: sourcePrograms.map((p) => ({ id: p.id || "", title: p.title, sub: p.status })),
                      selected: selectedProgramIds,
                      setter: setSelectedProgramIds,
                    },
                    {
                      label: "CollabSpace",
                      items: sourceCollabSpaces.map((sp) => ({ id: sp.id, title: sp.name, sub: `${sp.memberIds?.length || 0} anggota` })),
                      selected: selectedCollabSpaceIds,
                      setter: setSelectedCollabSpaceIds,
                    },
                  ]
                    .filter((group) => group.items.length > 0)
                    .map((group, gIdx) => {
                      const visibleItems = group.items.filter(
                        (it) =>
                          it.id &&
                          (!q ||
                            it.title?.toLowerCase().includes(q) ||
                            it.sub?.toLowerCase().includes(q))
                      );
                      if (visibleItems.length === 0) return null;
                      return (
                        <div key={`grp-${group.label}-${gIdx}`} className="space-y-1.5">
                          <Label className="text-xs font-semibold text-primary">
                            {group.label} ({visibleItems.length})
                          </Label>
                          {visibleItems.map((it, idx) => {
                            const isChecked = group.selected.includes(it.id);
                            return (
                              <div
                                key={`${group.label}-${it.id}-${idx}`}
                                role="button"
                                tabIndex={0}
                                onClick={() => toggleId(it.id, group.selected, group.setter)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    toggleId(it.id, group.selected, group.setter);
                                  }
                                }}
                                className="flex items-center gap-2.5 p-2 rounded-md border bg-background hover:bg-accent/40 cursor-pointer"
                              >
                                <Checkbox
                                  checked={isChecked}
                                  onCheckedChange={() => toggleId(it.id, group.selected, group.setter)}
                                  onClick={(e) => e.stopPropagation()}
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{it.title}</p>
                                  {it.sub && (
                                    <p className="text-xs text-muted-foreground truncate">{it.sub}</p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}

                  {sourceObjectives.length === 0 &&
                    sourceKpiCats.length === 0 &&
                    sourceKboCats.length === 0 &&
                    sourceDocTemplates.length === 0 &&
                    sourceCourses.length === 0 &&
                    sourceQuizzes.length === 0 &&
                    sourcePrograms.length === 0 &&
                    sourceCollabSpaces.length === 0 && (
                      <p className="text-xs text-muted-foreground text-center py-8">
                        Tidak ada data tambahan lainnya di perusahaan sumber.
                      </p>
                    )}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>

          {totalExplicitSelected > 0 && sourceCompany && targetCompany && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Ringkasan Pemisahan Data</AlertTitle>
              <AlertDescription className="text-xs leading-relaxed">
                Memindahkan dari <strong>{sourceCompany.name}</strong> ke{" "}
                <strong>{targetCompany.name}</strong>: <strong>{selectedEmployeeIds.length}</strong>{" "}
                karyawan
                {cascadeEmployeeData &&
                  estimatedCascadeCounts.kpi +
                    estimatedCascadeCounts.okr +
                    estimatedCascadeCounts.kbo +
                    estimatedCascadeCounts.task >
                    0 && (
                    <>
                      {" "}
                      (beserta estimasi{" "}
                      <strong>
                        {estimatedCascadeCounts.kpi} KPI, {estimatedCascadeCounts.okr} OKR,{" "}
                        {estimatedCascadeCounts.kbo} KBO, {estimatedCascadeCounts.task} Tugas
                      </strong>
                      )
                    </>
                  )}
                , <strong>{selectedDepartmentIds.length}</strong> departemen,{" "}
                <strong>{selectedPositionIds.length}</strong> jabatan,{" "}
                <strong>{totalSetupSelected}</strong> setup, dan{" "}
                <strong>{totalOtherSelected}</strong> item lainnya.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="pt-2 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={
              isSubmitting ||
              !sourceCompanyId ||
              !targetCompanyId ||
              sourceCompanyId === targetCompanyId ||
              totalExplicitSelected === 0
            }
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Memindahkan Data...
              </>
            ) : (
              <>
                <ArrowRightLeft className="mr-2 h-4 w-4" />
                Pindahkan Data Terpilih ({totalExplicitSelected})
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
