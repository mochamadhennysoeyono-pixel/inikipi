// src/components/master-data/company/relink-company-dialog.tsx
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertTriangle, Building2, Link2, Loader2, Plus, Sparkles } from "lucide-react";
import { useMasterData } from "@/contexts/master-data-context";
import { useToast } from "@/hooks/use-toast";
import type { Company } from "@/types";

interface RelinkCompanyDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  initialTargetCompany?: Company;
}

interface OrphanBucket {
  name: string;
  total: number;
  counts: Record<string, number>;
}

export function RelinkCompanyDialog({
  isOpen,
  onOpenChange,
  initialTargetCompany,
}: RelinkCompanyDialogProps) {
  const {
    companies,
    employees,
    departments,
    positions,
    companyObjectives,
    kpiCategories,
    kboCategories,
    kboSetups,
    kpiSetups,
    appraisalSetups,
    documentTemplates,
    kpiData,
    okrs,
    kboAssessments,
    appraisalTasks,
    courses,
    quizzes,
    learningPrograms,
    mediaFiles,
    emailTemplates,
    whatsappTemplates,
    collabSpaces,
    collabTasks,
    subscriptionLogs,
    relinkCompanyData,
  } = useMasterData();
  const { toast } = useToast();

  const [targetCompanyId, setTargetCompanyId] = useState<string>("");
  const [selectedOldNames, setSelectedOldNames] = useState<string[]>([]);
  const [customOldName, setCustomOldName] = useState<string>("");
  const [manualOldNames, setManualOldNames] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTargetCompanyId(initialTargetCompany?.id || companies[0]?.id || "");
      setSelectedOldNames([]);
      setCustomOldName("");
      setManualOldNames([]);
    }
  }, [isOpen, initialTargetCompany, companies]);

  const companyNameById = useMemo(() => {
    const map = new Map<string, string>();
    companies.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [companies]);

  const orphanBuckets = useMemo<OrphanBucket[]>(() => {
    const validNames = new Set(companies.map((c) => c.name));
    const bucketMap = new Map<string, OrphanBucket>();

    const recordOccurrence = (companyName: string | undefined | null, label: string) => {
      if (!companyName || typeof companyName !== "string") return;
      const trimmed = companyName.trim();
      if (!trimmed || trimmed.toLowerCase() === "global" || trimmed.toLowerCase() === "unknown") return;
      if (validNames.has(companyName)) return;

      let bucket = bucketMap.get(companyName);
      if (!bucket) {
        bucket = { name: companyName, total: 0, counts: {} };
        bucketMap.set(companyName, bucket);
      }
      bucket.total += 1;
      bucket.counts[label] = (bucket.counts[label] || 0) + 1;
    };

    employees.forEach((item) => recordOccurrence(item.company, "Karyawan"));
    departments.forEach((item) => recordOccurrence(item.company, "Departemen"));
    positions.forEach((item) => recordOccurrence(item.company, "Jabatan"));
    companyObjectives.forEach((item) => recordOccurrence(item.company, "Sasaran Perusahaan"));
    kpiCategories.forEach((item) => recordOccurrence(item.company, "Kategori KPI"));
    kboCategories.forEach((item) => recordOccurrence(item.company, "Kategori KBO"));
    kboSetups.forEach((item) => recordOccurrence(item.company, "Setup KBO"));
    kpiSetups.forEach((item) => {
      recordOccurrence(item.company, "Setup KPI");
      item.indicators?.forEach((ind) => {
        if (ind.targetAllocations) {
          Object.keys(ind.targetAllocations).forEach((allocCompany) => {
            recordOccurrence(allocCompany, "Alokasi KPI Induk");
          });
        }
      });
      item.pendingIndicators?.forEach((ind) => {
        if (ind.targetAllocations) {
          Object.keys(ind.targetAllocations).forEach((allocCompany) => {
            recordOccurrence(allocCompany, "Alokasi KPI Induk");
          });
        }
      });
    });
    appraisalSetups.forEach((item) => recordOccurrence(item.company, "Setup Appraisal"));
    documentTemplates.forEach((item) => recordOccurrence(item.company, "Template Dokumen"));
    kpiData.forEach((item) => recordOccurrence(item.company, "Data KPI"));
    okrs.forEach((item) => recordOccurrence(item.company, "OKR"));
    kboAssessments.forEach((item) => recordOccurrence(item.company, "Penilaian KBO"));
    appraisalTasks.forEach((item) => recordOccurrence(item.company, "Tugas KBO"));
    courses.forEach((item) => recordOccurrence(item.company, "Kursus LMS"));
    quizzes.forEach((item) => recordOccurrence(item.company, "Kuis LMS"));
    learningPrograms.forEach((item) => recordOccurrence(item.company, "Program LMS"));
    mediaFiles.forEach((item) => recordOccurrence(item.company, "Media"));
    emailTemplates.forEach((item) => recordOccurrence(item.company, "Template Email"));
    whatsappTemplates.forEach((item) => recordOccurrence(item.company, "Template WA"));
    collabSpaces.forEach((item) => recordOccurrence(item.company, "CollabSpace"));
    collabTasks.forEach((item) => recordOccurrence((item as any).company, "Tugas Collab"));
    subscriptionLogs.forEach((item) => recordOccurrence(item.companyName, "Log Langganan"));

    return Array.from(bucketMap.values()).sort((a, b) => b.total - a.total);
  }, [
    companies,
    employees,
    departments,
    positions,
    companyObjectives,
    kpiCategories,
    kboCategories,
    kboSetups,
    kpiSetups,
    appraisalSetups,
    documentTemplates,
    kpiData,
    okrs,
    kboAssessments,
    appraisalTasks,
    courses,
    quizzes,
    learningPrograms,
    mediaFiles,
    emailTemplates,
    whatsappTemplates,
    collabSpaces,
    collabTasks,
    subscriptionLogs,
  ]);

  const targetCompany = useMemo(
    () => companies.find((c) => c.id === targetCompanyId),
    [companies, targetCompanyId]
  );

  const toggleOldName = (name: string) => {
    setSelectedOldNames((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleAddManualOldName = () => {
    const raw = customOldName;
    if (!raw || !raw.trim()) return;
    if (raw.trim().toLowerCase() === "global") {
      toast({
        variant: "destructive",
        title: "Nama Tidak Valid",
        description: "Nama 'Global' tidak boleh dimigrasi.",
      });
      return;
    }
    if (targetCompany && raw === targetCompany.name) {
      toast({
        variant: "destructive",
        title: "Nama Sama",
        description: "Nama lama sama persis dengan nama perusahaan tujuan.",
      });
      return;
    }

    const alreadyDetected = orphanBuckets.some((b) => b.name === raw);
    if (!alreadyDetected && !manualOldNames.includes(raw)) {
      setManualOldNames((prev) => [...prev, raw]);
    }
    if (!selectedOldNames.includes(raw)) {
      setSelectedOldNames((prev) => [...prev, raw]);
    }
    setCustomOldName("");
  };

  const selectedPreviewTotal = useMemo(() => {
    return selectedOldNames.reduce((sum, name) => {
      const bucket = orphanBuckets.find((b) => b.name === name);
      return sum + (bucket?.total || 0);
    }, 0);
  }, [selectedOldNames, orphanBuckets]);

  const handleSubmit = async () => {
    if (!targetCompanyId || selectedOldNames.length === 0) return;
    setIsSubmitting(true);
    try {
      await relinkCompanyData(selectedOldNames, targetCompanyId);
      setSelectedOldNames([]);
      setManualOldNames([]);
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Gagal Migrasi Data",
        description: error?.message || "Terjadi kesalahan saat menyambungkan data perusahaan.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-primary" />
            Sambungkan Ulang &amp; Migrasi Nama Perusahaan
          </DialogTitle>
          <DialogDescription>
            Pulihkan data karyawan, departemen, jabatan, KPI, KBO, dan OKR yang terlepas akibat perubahan nama Holding atau Anak Perusahaan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2 flex-1 overflow-y-auto pr-1">
          <div className="space-y-2">
            <Label>1. Pilih Perusahaan Tujuan (Nama Saat Ini)</Label>
            <Select value={targetCompanyId} onValueChange={setTargetCompanyId}>
              <SelectTrigger>
                <SelectValue placeholder="Pilih perusahaan tujuan..." />
              </SelectTrigger>
              <SelectContent>
                {companies.map((c) => {
                  const parentName = c.parentId ? companyNameById.get(c.parentId) : undefined;
                  return (
                    <SelectItem key={c.id} value={c.id}>
                      <div className="flex items-center gap-2">
                        <span>{c.name}</span>
                        {c.isHolding && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                            HOLDING
                          </Badge>
                        )}
                        {parentName && (
                          <span className="text-xs text-muted-foreground">
                            (Anak dari {parentName})
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>2. Pilih Nama Perusahaan Lama yang Terputus</Label>
              <Badge variant="outline" className="text-xs">
                {orphanBuckets.length} nama terputus terdeteksi
              </Badge>
            </div>

            {orphanBuckets.length > 0 ? (
              <ScrollArea className="h-48 rounded-md border p-3 bg-muted/20">
                <div className="space-y-2.5">
                  {orphanBuckets.map((bucket, idx) => {
                    const isChecked = selectedOldNames.includes(bucket.name);
                    const topBreakdown = Object.entries(bucket.counts)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 4)
                      .map(([k, v]) => `${v} ${k}`)
                      .join(", ");
                    return (
                      <div
                        key={`${bucket.name}-${idx}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => toggleOldName(bucket.name)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleOldName(bucket.name);
                          }
                        }}
                        className="flex items-start gap-3 p-2.5 rounded-md border bg-background hover:bg-accent/40 cursor-pointer transition-colors"
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => toggleOldName(bucket.name)}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm truncate flex items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              {bucket.name}
                            </span>
                            <Badge variant="secondary" className="text-[11px] shrink-0">
                              {bucket.total} data
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {topBreakdown}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            ) : (
              <div className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                <Sparkles className="h-5 w-5 mx-auto mb-1 opacity-60" />
                Tidak ada nama perusahaan terputus yang terdeteksi otomatis di data termuat. Anda tetap bisa memasukkan nama lama secara manual di bawah.
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="manual-old-name">Tambah Nama Lama Manual (Opsional)</Label>
            <div className="flex gap-2">
              <Input
                id="manual-old-name"
                placeholder="Ketik persis nama perusahaan lama sebelum diubah..."
                value={customOldName}
                onChange={(e) => setCustomOldName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddManualOldName();
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={handleAddManualOldName} className="shrink-0 gap-1">
                <Plus className="h-4 w-4" />
                Tambah
              </Button>
            </div>
            {manualOldNames.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {manualOldNames.map((name, idx) => {
                  const isChecked = selectedOldNames.includes(name);
                  return (
                    <Badge
                      key={`${name}-${idx}`}
                      variant={isChecked ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleOldName(name)}
                    >
                      {name} {isChecked ? "✓" : ""}
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>

          {selectedOldNames.length > 0 && targetCompany && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Konfirmasi Penyambungan Data</AlertTitle>
              <AlertDescription className="text-xs leading-relaxed">
                Sebanyak <strong>{selectedOldNames.length}</strong> nama lama (
                <strong>{selectedOldNames.join(", ")}</strong>) dengan estimasi{" "}
                <strong>{selectedPreviewTotal}</strong> data termuat (plus seluruh record terkait di database) akan disambungkan ke{" "}
                <strong>{targetCompany.name}</strong>.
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
            disabled={isSubmitting || !targetCompanyId || selectedOldNames.length === 0}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Menyambungkan Data...
              </>
            ) : (
              <>
                <Link2 className="mr-2 h-4 w-4" />
                Sambungkan &amp; Migrasi Data
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
