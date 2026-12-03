// src/app/(main)/okr/okr-detail-view.tsx
"use client";

import { useMemo } from 'react';
import type { OKR, KeyResult, ProgressUpdate } from '@/types';
import { useAuth } from '@/contexts/auth-context';
import { useMasterData } from '@/contexts/master-data-context';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { format, formatDistanceToNow } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { 
    Target, 
    User, 
    Calendar, 
    Flame, 
    Shield, 
    TrendingUp, 
    ChevronLeft, 
    ArrowRight, 
    History 
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRouter } from 'next/navigation';
import { calculateKRScore, CalculationMethod } from '../../../lib/okr-calculator'; // IMPORT THE NEW CALCULATOR

const PriorityBadge = ({ priority }: { priority: OKR['priority'] }) => {
    const variant = priority === 'Crucial' ? 'destructive' : priority === 'Medium' ? 'secondary' : 'outline';
    const icon = priority === 'Crucial' ? <Flame className="h-3 w-3 mr-1" /> : priority === 'Medium' ? <TrendingUp className="h-3 w-3 mr-1" /> : <Shield className="h-3 w-3 mr-1" />;
    return <Badge variant={variant} className="flex items-center gap-1">{icon} {priority}</Badge>;
};

const getDate = (date: any): Date | null => {
    if (!date) return null;
    if (date instanceof Date) return date;
    if (typeof date.toDate === 'function') {
        return date.toDate();
    }
    const d = new Date(date);
    if (isNaN(d.getTime())) {
        return null;
    }
    return d;
};

// Helper to map old direction to new method for backward compatibility
function mapDirectionToCalculationMethod(kr: KeyResult): CalculationMethod {
    const direction = (kr as any).direction;
    if (kr.calculationMethod) return kr.calculationMethod as CalculationMethod;
    switch (direction) {
        case 'increase': return 'HIGHER_IS_BETTER';
        case 'decrease': return 'LOWER_IS_BETTER';
        case 'achieve_zero': return 'ZERO_IS_BEST';
        case 'stay_at': return 'EXACT_TARGET';
        default: return 'HIGHER_IS_BETTER';
    }
}

const KeyResultHistory = ({ history }: { history: ProgressUpdate[] }) => {
    if (!history || history.length === 0) {
        return <p className="text-xs text-muted-foreground italic text-center py-4">Belum ada riwayat pembaruan untuk Key Result ini.</p>;
    }

    return (
        <div className="space-y-4 pt-4">
            {history.slice().reverse().map(update => {
                const updateDate = getDate(update.timestamp);
                return (
                    <div key={update.id} className="flex items-start gap-3">
                        <div className="bg-muted rounded-full p-2">
                             <History className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-bold">{update.authorName}</p>
                                <p className="text-xs text-muted-foreground">
                                    {updateDate ? formatDistanceToNow(updateDate, { addSuffix: true, locale: localeId }) : 'Baru saja'}
                                </p>
                            </div>
                            <p className="text-xs text-foreground/90 mt-0.5 whitespace-pre-wrap">{update.notes}</p>
                            {(update.newValue !== undefined && update.previousValue !== undefined) && (
                                <p className="text-[10px] text-muted-foreground mt-1 font-mono">
                                    Progres: {update.previousValue?.toFixed(1) || 0}% &rarr; {update.newValue?.toFixed(1) || 0}%
                                </p>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export const OKRDetailView = ({ okr }: { okr: OKR }) => {
    const router = useRouter();
    const startDate = getDate(okr.startDate);
    const endDate = getDate(okr.endDate);

    // UPDATE: Calculate all KR scores using the new engine
    const keyResultScores = useMemo(() => {
        return okr.keyResults.map(kr => {
            const calculationMethod = mapDirectionToCalculationMethod(kr);
            const result = calculateKRScore({
                method: calculationMethod,
                baseline: kr.startValue,
                target: kr.targetValue,
                actual: kr.currentValue,
            });
            return { ...kr, progress: result.finalScore ?? 0 };
        });
    }, [okr.keyResults]);

    // UPDATE: Calculate total progress based on weighted scores
    const totalProgress = useMemo(() => {
        const weightedKrs = keyResultScores.filter(kr => kr.weight && kr.weight > 0);
        if (weightedKrs.length === 0) {
            if (keyResultScores.length === 0) return 0;
            // If no weights, average the progress
            const sum = keyResultScores.reduce((acc, kr) => acc + kr.progress, 0);
            return sum / keyResultScores.length;
        } else {
            // If there are weights, use them
            const sum = weightedKrs.reduce((acc, kr) => acc + (kr.progress * (kr.weight! / 100)), 0);
            return sum;
        }
    }, [keyResultScores]);

    return (
        <div className="space-y-6">
            <Button variant="ghost" onClick={() => router.push('/okr')} className="-ml-4">
                <ChevronLeft className="mr-2 h-4 w-4" />
                Kembali ke Daftar OKR
            </Button>
            <Card>
                <CardHeader>
                    <div className="flex justify-between items-start gap-4">
                        <div>
                            <Badge variant="outline" className="mb-2">{okr.status}</Badge>
                            <CardTitle className="font-headline text-2xl">{okr.objective}</CardTitle>
                            {okr.description && (
                                <CardDescription className="pt-2 max-w-prose">{okr.description}</CardDescription>
                            )}
                        </div>
                         <div className="flex flex-col items-end gap-2 flex-shrink-0">
                            <PriorityBadge priority={okr.priority} />
                            <div className="text-xs text-muted-foreground flex items-center gap-2">
                                <Calendar className="h-4 w-4" />
                                <span>{startDate ? format(startDate, "d MMM yy", { locale: localeId }) : ''} - {endDate ? format(endDate, "d MMM yyyy", { locale: localeId }) : ''}</span>
                            </div>
                        </div>
                    </div>
                     <div className="flex items-center gap-2 text-sm text-muted-foreground border-t pt-4 mt-4">
                        <User className="h-4 w-4" />
                        <span>Penanggung Jawab: <span className="font-semibold text-foreground">{okr.ownerName}</span></span>
                    </div>
                </CardHeader>
                <CardContent>
                     <div className="space-y-1">
                        <div className="flex justify-between items-center text-sm font-medium">
                            <span>Progres Total Objective</span>
                            <span className="text-primary font-bold text-lg">{totalProgress.toFixed(1)}%</span>
                        </div>
                        <Progress value={totalProgress} className="h-3" />
                    </div>
                </CardContent>
            </Card>

            <Tabs defaultValue="deliverables">
                <TabsList>
                    <TabsTrigger value="deliverables">Key Results</TabsTrigger>
                    <TabsTrigger value="timeline" disabled>Aktivitas</TabsTrigger>
                    <TabsTrigger value="team" disabled>Tim</TabsTrigger>
                    <TabsTrigger value="files" disabled>Files</TabsTrigger>
                    <TabsTrigger value="logs">Riwayat Aktivitas</TabsTrigger>
                </TabsList>
                <TabsContent value="deliverables" className="mt-4">
                    <Card>
                        <CardHeader><CardTitle>Daftar Key Results</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                             {keyResultScores.map(kr => {
                                 const unit = kr.unit || (kr.type === 'Percentage' ? '%' : '');

                                 return (
                                    <Tabs defaultValue="progress" key={kr.id}>
                                        <div className="p-4 border rounded-lg space-y-3">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="font-bold">{kr.name}</p>
                                                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-1">
                                                        <span className="bg-muted px-1.5 py-0.5 rounded border">Mulai: {kr.startValue}{unit}</span>
                                                        <ArrowRight className="h-3 w-3" />
                                                        <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded border border-primary/20 font-bold">Target: {kr.targetValue}{unit}</span>
                                                    </div>
                                                </div>
                                                <p className="text-lg font-black text-primary">{kr.progress.toFixed(1)}%</p>
                                            </div>
                                            <Progress value={kr.progress} className="h-2" />
                                            <div className="flex justify-between items-center text-[11px] text-muted-foreground">
                                                <span className="font-mono">
                                                    Aktual: {kr.currentValue.toLocaleString('id-ID')}{unit}
                                                </span>
                                                <span>
                                                    Owner: <span className="font-bold text-foreground">{kr.ownerName || okr.ownerName}</span>
                                                </span>
                                            </div>
                                            <TabsList className="grid grid-cols-2 w-full max-w-xs mt-2">
                                                <TabsTrigger value="progress" className="text-xs">Detail Progres</TabsTrigger>
                                                <TabsTrigger value="history" className="text-xs">Riwayat Update</TabsTrigger>
                                            </TabsList>
                                            <TabsContent value="progress">
                                                <p className="text-xs text-muted-foreground italic text-center py-4">Tampilan detail progres KR ada di sini.</p>
                                            </TabsContent>
                                            <TabsContent value="history">
                                                <KeyResultHistory history={kr.history || []} />
                                            </TabsContent>
                                        </div>
                                    </Tabs>
                                 )
                             })}
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="logs" className="mt-4">
                    <Card>
                        <CardHeader><CardTitle>Riwayat Aktivitas</CardTitle></CardHeader>
                        <CardContent>
                            {okr.activityLog && okr.activityLog.length > 0 ? (
                                <div className="space-y-4">
                                    {okr.activityLog.slice().reverse().map(log => (
                                        <div key={log.id} className="p-3 border-l-2 border-primary bg-muted/30 rounded-r-lg">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="font-bold text-sm">{log.authorName}</span>
                                                <span className="text-[10px] text-muted-foreground">{log.timestamp && typeof log.timestamp.toDate === 'function' ? format(log.timestamp.toDate(), "d MMM yyyy, HH:mm") : 'Baru saja'}</span>
                                            </div>
                                            <p className="text-sm text-foreground/80">{log.comment}</p>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-muted-foreground text-sm italic p-8 text-center border-2 border-dashed rounded-lg">Belum ada catatan aktivitas.</p>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
};
