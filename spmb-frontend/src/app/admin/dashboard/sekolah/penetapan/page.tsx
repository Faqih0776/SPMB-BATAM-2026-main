"use client";

import React, { useEffect, useState } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  Users,
  Calendar,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Badge, badgeVariants } from "@/components/ui/badge";

interface JalurStatus {
  idjalur: number;
  nama_jalur: string;
  urutan_tahap: number;
  is_locked: boolean;
  total_peserta: number;
  processed_peserta: number; 
  pending_peserta: number;
  tanggal_buka: string;
  tanggal_tutup: string;
}

export default function PenetapanPage() {
  const { admin, token } = useAdminAuth();
  const [jalurs, setJalurs] = useState<JalurStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<number | null>(null);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const resJalur = await fetch(getApiUrl("/api/v1/admin/sekolah/jalur"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dataJalur = await resJalur.json();
      
      if (dataJalur.status) {
        const mapped = dataJalur.data.map((j: any): JalurStatus => ({
          idjalur: j.idjalur,
          nama_jalur: j.nama_jalur,
          urutan_tahap: j.urutan_tahap,
          is_locked: j.is_locked || false,
          total_peserta: j.total_peserta || 0,
          processed_peserta: j.processed_peserta || 0,
          pending_peserta: j.pending_peserta || 0,
          tanggal_buka: j.tanggal_buka,
          tanggal_tutup: j.tanggal_tutup
        }));
        setJalurs(mapped);
      }
    } catch {
      toast.error("Gagal memuat status penetapan");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchStatus();
  }, [token]);

  const handleLock = async (jalurId: number, name: string) => {
    if (!confirm(`Apakah Anda yakin ingin melakukan PENETAPAN FINAL untuk jalur ${name}? \n\nSetelah dikunci, data tidak dapat diubah kembali.`)) return;
    
    setSubmitting(jalurId);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/sekolah/penetapan/lock/${jalurId}`), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.status) {
        toast.success(`Penetapan ${name} berhasil dikunci!`);
        fetchStatus();
      } else {
        toast.error(data.message || "Gagal mengunci penetapan");
      }
    } catch {
      toast.error("Terjadi kesalahan jaringan");
    } finally {
      setSubmitting(null);
    }
  };

  if (admin?.role !== "kepala_sekolah") {
    return (
      <AdminLayout title="Akses Terbatas" description="Otoritas Penetapan Kelulusan">
        <div className="flex flex-col items-center justify-center py-32 text-center px-10">
          <div className="h-20 w-20 rounded-full bg-amber-50 flex items-center justify-center mb-6">
            <Lock className="h-10 w-10 text-amber-500" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 mb-2 uppercase tracking-tight">Otoritas Kepala Sekolah</h2>
          <p className="text-slate-500 max-w-sm font-medium leading-relaxed">
            Penetapan kelulusan adalah tanggung jawab penuh Kepala Sekolah. Silakan login menggunakan akun pimpinan untuk mengakses fitur ini.
          </p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Penetapan Kelulusan"
      description="Finalisasi dan penguncian hasil seleksi per jalur pendaftaran"
    >
      <div className="space-y-8">
        <div className="bg-blue-600 rounded-[2rem] p-8 text-white relative overflow-hidden shadow-xl shadow-blue-200">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 blur-3xl -mr-20 -mt-20 rounded-full" />
            <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
                <div className="space-y-2 text-center md:text-left">
                    <h2 className="text-2xl font-black uppercase tracking-tight leading-tight">Prosedur Penetapan Berjenjang</h2>
                    <p className="text-blue-100 font-medium max-w-xl text-sm">
                        Sistem mewajibkan penetapan dilakukan secara berurutan. Anda tidak dapat menetapkan tahap selanjutnya sebelum tahap sebelumnya berstatus <span className="font-black underline">LOCKED</span>.
                    </p>
                </div>
                <div className="bg-white/20 backdrop-blur-md p-4 rounded-2xl border border-white/30 flex items-center gap-4 shrink-0">
                    <ShieldCheck className="h-10 w-10 text-white" />
                    <div className="text-left">
                        <div className="text-[10px] font-black uppercase tracking-widest text-blue-200">Status Otoritas</div>
                        <div className="text-lg font-bold">KEPALA SEKOLAH</div>
                    </div>
                </div>
            </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Total Jalur"
            value={String(jalurs.length)}
            icon={Calendar}
            description="Tahun 2025"
          />
          <StatsCard
            title="Selesai"
            value={String(jalurs.filter((j: JalurStatus) => j.is_locked).length)}
            icon={CheckCircle2}
            description="Telah dikunci"
          />
          <StatsCard
            title="Menunggu"
            value={String(jalurs.filter((j: JalurStatus) => !j.is_locked).length)}
            icon={RefreshCw}
            description="Dalam proses"
          />
          <StatsCard
            title="Keamanan"
            value="ACTIVE"
            icon={FileCheck}
            description="Sequential Lock"
          />
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest ml-2">Daftar Tahapan Jalur</h3>
          
          {loading ? (
             <div className="bg-white rounded-[2rem] border border-slate-200 p-20 text-center space-y-4">
                <RefreshCw className="h-10 w-10 text-blue-500 animate-spin mx-auto" />
                <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Menyinkronkan data penetapan...</p>
             </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {[...jalurs].sort((a: JalurStatus, b: JalurStatus) => a.urutan_tahap - b.urutan_tahap).map((jalur: JalurStatus, index: number) => {
                const isPreviousLocked = index === 0 || jalurs[index-1]?.is_locked;
                const canLock = !jalur.is_locked && isPreviousLocked && (jalur.processed_peserta === jalur.total_peserta || jalur.total_peserta === 0);

                return (
                  <div 
                    key={jalur.idjalur}
                    className={`bg-white rounded-[2rem] border p-1 transition-all ${
                        jalur.is_locked 
                        ? "border-emerald-200 shadow-sm" 
                        : isPreviousLocked ? "border-slate-300 shadow-lg" : "border-slate-100 opacity-70"
                    }`}
                  >
                    <div className="p-8 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-8">
                        <div className="flex items-center gap-6 w-full">
                            <div className={`h-16 w-16 rounded-2xl flex items-center justify-center font-black text-2xl border-2 shrink-0 ${
                                jalur.is_locked 
                                ? "bg-emerald-50 border-emerald-100 text-emerald-500" 
                                : isPreviousLocked ? "bg-blue-50 border-blue-100 text-blue-600" : "bg-slate-50 border-slate-100 text-slate-300"
                            }`}>
                                {jalur.urutan_tahap}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-xl font-black text-slate-900 uppercase tracking-tight truncate">{jalur.nama_jalur}</h4>
                                    {jalur.is_locked ? (
                                        <Badge className="bg-emerald-500 text-white border-none px-2 py-0.5 font-black text-[10px] tracking-widest">LOCKED</Badge>
                                    ) : (
                                        <Badge className={cn(badgeVariants({ variant: "outline" }), "border-slate-300 text-slate-500 px-2 py-0.5 font-black text-[10px] tracking-widest")}>IN PROGRESS</Badge>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-4 mt-2">
                                    <div className="flex items-center gap-1 text-xs font-bold text-slate-500 uppercase tracking-tighter">
                                        <Calendar className="h-3.5 w-3.5" />
                                        {new Date(jalur.tanggal_buka).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} - {new Date(jalur.tanggal_tutup).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                                    </div>
                                    <div className="hidden sm:block h-1 w-1 rounded-full bg-slate-300" />
                                    <div className="flex items-center gap-1 text-xs font-bold text-slate-500 uppercase tracking-tighter">
                                        <Users className="h-3.5 w-3.5" />
                                        {jalur.total_peserta} PENDAFTAR
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row items-center gap-10 w-full xl:w-auto">
                            <div className="w-full sm:w-48 order-2 sm:order-1">
                                <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                                    <span>Verifikasi</span>
                                    <span>{jalur.total_peserta > 0 ? Math.round((jalur.processed_peserta / jalur.total_peserta) * 100) : 100}%</span>
                                </div>
                                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                    <div 
                                        className={`h-full transition-all duration-500 ${jalur.is_locked ? 'bg-emerald-500' : 'bg-blue-600'}`} 
                                        style={{ width: `${jalur.total_peserta > 0 ? (jalur.processed_peserta / jalur.total_peserta) * 100 : 100}%` }} 
                                    />
                                </div>
                                <p className="text-[10px] font-bold text-slate-400 mt-2 text-center uppercase tracking-tighter">
                                    {jalur.processed_peserta} Selesai / {jalur.total_peserta} Total
                                </p>
                            </div>

                            <div className="w-full sm:w-auto order-1 sm:order-2">
                                {jalur.is_locked ? (
                                    <div className="flex items-center justify-center gap-2 text-emerald-600 font-black text-sm uppercase bg-emerald-50 px-6 py-3 rounded-xl border border-emerald-100 w-full sm:w-auto">
                                        <CheckCircle2 className="h-5 w-5" />
                                        TERTETAPKAN
                                    </div>
                                ) : !isPreviousLocked ? (
                                    <div className="flex items-center justify-center gap-2 text-slate-300 font-bold text-sm uppercase px-6 py-3 bg-slate-50 rounded-xl border border-dashed border-slate-200 w-full sm:w-auto">
                                        <Lock className="h-5 w-5" />
                                        TAHAP TERKUNCI
                                    </div>
                                ) : (
                                    <Button
                                        onClick={() => handleLock(jalur.idjalur, jalur.nama_jalur)}
                                        disabled={submitting === jalur.idjalur}
                                        className={`h-14 px-8 rounded-2xl font-black gap-3 shadow-lg transition-all active:scale-95 w-full sm:w-auto text-sm ${
                                            canLock 
                                            ? "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-200" 
                                            : "bg-slate-100 text-slate-400 border border-slate-200 shadow-none cursor-not-allowed"
                                        }`}
                                    >
                                        {submitting === jalur.idjalur ? (
                                            <RefreshCw className="h-5 w-5 animate-spin" />
                                        ) : (
                                            <>
                                                <Unlock className="h-5 w-5" />
                                                KUNCI PENETAPAN
                                            </>
                                        )}
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
