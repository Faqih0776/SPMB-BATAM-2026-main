"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import {
  BarChart3,
  Users,
  CheckCircle2,
  Clock,
  Target,
  RefreshCw,
  XCircle,
  Layers,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatsCard } from "@/components/dashboard/stats-card";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

interface JalurQuota {
  idjalur: number;
  nama_jalur: string;
  kuota: number;
  terisi: number;
  total_pendaftar: number;
  diterima: number;
  ditolak: number;
  pending: number;
}

interface SekolahStat {
  sekolah_id: number;
  nama_sekolah: string;
  kuota: number;
  total_pendaftar: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
  sisa_kuota: number;
  jalur_quotas?: JalurQuota[];
}

export default function AdminSekolahStatistik() {
  const { token, admin } = useAdminAuth();
  const router = useRouter();
  const [stats, setStats] = useState<SekolahStat | null>(null);
  const [loading, setLoading] = useState(true);

  const sekolahId = (admin as any)?.sekolah_id;

  const fetchStats = useCallback(async () => {
    if (!token || !sekolahId) return;
    setLoading(true);
    try {
      const res = await fetch(
        getApiUrl(`api/v1/admin/sekolah/statistik?sekolah_id=${sekolahId}`),
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.status && json.data) setStats(json.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [token, sekolahId]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const derived = useMemo(() => {
    if (!stats) return null;
    const { kuota, diterima, total_pendaftar, ditolak, pending_verifikasi, sisa_kuota } = stats;
    return {
      total: total_pendaftar,
      kuota,
      diterima,
      ditolak,
      pending: pending_verifikasi,
      sisa: sisa_kuota,
      persen: kuota > 0 ? Math.min(100, Math.round((diterima / kuota) * 100)) : 0,
    };
  }, [stats]);

  return (
    <AdminLayout
      title="Statistik & Analisis"
      description={`Laporan pendaftaran real-time untuk ${stats?.nama_sekolah || "Sekolah"}`}
    >
      <div className="space-y-6 pb-20">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()} className="h-10 w-10 rounded-xl shrink-0 border-slate-200">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">Statistik</h1>
              <p className="text-xs sm:text-sm font-bold text-slate-400 mt-1 uppercase tracking-tight">
                Laporan pendaftaran real-time sekolah
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={fetchStats}
            disabled={loading}
            className="h-12 sm:h-10 rounded-xl font-black text-xs uppercase tracking-widest gap-2 border-slate-300 bg-white shadow-sm w-full sm:w-auto"
          >
            <RefreshCw className={`h-4 w-4 text-blue-600 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatsCard
            title="Total"
            value={String(derived?.total ?? 0)}
            icon={Users}
            description="Pendaftar"
          />
          <StatsCard
            title="Kuota"
            value={String(derived?.kuota ?? 0)}
            icon={Target}
            color="purple"
            description={`${derived?.sisa ?? 0} Sisa`}
          />
          <StatsCard
            title="Diterima"
            value={String(derived?.diterima ?? 0)}
            icon={CheckCircle2}
            color="emerald"
            description="Verified"
          />
          <StatsCard
            title="Antrian"
            value={String(derived?.pending ?? 0)}
            icon={Clock}
            description="Pending"
          />
        </div>

        {/* Utilisasi Kuota */}
        <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
            <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Utilisasi Kapasitas</h3>
            <span className="ml-auto text-xs font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100 uppercase tracking-widest">
              {derived?.persen ?? 0}% Terisi
            </span>
          </div>
          <div className="p-4 sm:p-8 space-y-8">
            {/* Progress bar */}
            <div>
              <div className="flex justify-between text-xs text-slate-400 font-black uppercase tracking-widest mb-3">
                <span>Persentase Diterima</span>
                <span className="text-slate-900">{derived?.diterima ?? 0} / {derived?.kuota ?? 0} Siswa</span>
              </div>
              <div className="h-4 sm:h-5 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-1000 shadow-sm"
                  style={{ width: `${derived?.persen ?? 0}%` }}
                />
              </div>
            </div>

            {/* Breakdown 4 angka */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              {[
                { label: "Diterima", value: derived?.diterima ?? 0, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
                { label: "Ditolak",  value: derived?.ditolak  ?? 0, color: "text-rose-600",    bg: "bg-rose-50",    border: "border-rose-100" },
                { label: "Antrian",  value: derived?.pending  ?? 0, color: "text-amber-600",   bg: "bg-amber-50",   border: "border-amber-100" },
                { label: "Sisa Kuota", value: derived?.sisa   ?? 0, color: "text-slate-700",   bg: "bg-slate-50",   border: "border-slate-200" },
              ].map((item) => (
                <div key={item.label} className={`${item.bg} border ${item.border} rounded-xl sm:rounded-2xl p-5 text-center group hover:scale-[1.02] transition-transform shadow-sm`}>
                  <p className={`text-2xl sm:text-3xl font-black ${item.color}`}>{item.value}</p>
                  <p className="text-xs text-slate-400 font-bold uppercase mt-1.5 tracking-widest">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Per-Jalur Breakdown */}
        {stats?.jalur_quotas && stats.jalur_quotas.length > 0 && (
          <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-2">
              <Layers className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
              <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Rekapitulasi Jalur</h3>
              <Badge variant="outline" className="ml-auto text-xs font-black uppercase tracking-widest bg-slate-50 text-slate-400 border-slate-200 px-3 py-1">
                {stats.jalur_quotas.length} Aktif
              </Badge>
            </div>
            <div className="divide-y divide-slate-100">
              {stats.jalur_quotas.map((j) => {
                const persen = j.kuota > 0 ? Math.min(100, Math.round((j.diterima / j.kuota) * 100)) : 0;
                const sisa = Math.max(0, j.kuota - j.diterima);
                return (
                  <div key={j.idjalur} className="p-5 sm:p-8 hover:bg-slate-50/50 transition-colors group">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-5 gap-4">
                      <div>
                        <p className="font-black text-slate-900 text-base uppercase tracking-tight">{j.nama_jalur}</p>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1.5">
                          Kuota: <span className="text-slate-900 font-black">{j.kuota}</span> · Sisa: <span className="text-emerald-600 font-black">{sisa}</span>
                        </p>
                      </div>
                      <Badge className="bg-blue-600 text-white font-black text-xs h-7 px-4 shadow-lg shadow-blue-100 uppercase tracking-widest">
                        {persen}% TERISI
                      </Badge>
                    </div>

                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden mb-8 shadow-inner">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-700 shadow-sm"
                        style={{ width: `${persen}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {[
                        { label: "Pendaftar", value: j.total_pendaftar, icon: Users,        color: "text-slate-700" },
                        { label: "Diterima",  value: j.diterima,        icon: CheckCircle2, color: "text-emerald-600" },
                        { label: "Ditolak",   value: j.ditolak,         icon: XCircle,      color: "text-rose-600" },
                        { label: "Antrian",   value: j.pending,         icon: Clock,        color: "text-amber-600" },
                      ].map(({ label, value, icon: Icon, color }) => (
                        <div key={label} className="text-center p-4 rounded-xl border border-slate-50 group-hover:bg-white transition-colors shadow-sm">
                          <p className={`text-xl sm:text-2xl font-black ${color}`}>{value}</p>
                          <div className="flex items-center justify-center gap-2 mt-1.5">
                            <Icon className={`h-3.5 w-3.5 ${color} opacity-40`} />
                            <p className="text-xs text-slate-400 font-black uppercase tracking-widest">{label}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </AdminLayout>
  );
}
