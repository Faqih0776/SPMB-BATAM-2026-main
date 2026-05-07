"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { ArrowRight, CheckCircle2, Clock, Layers, Users, ShieldCheck, XCircle } from "lucide-react";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Badge } from "@/components/ui/badge";

interface JalurInfo {
  idjalur: number;
  nama_jalur: string;
  jenjang?: string;
  status?: number;
  tanggal_buka?: string;
  tanggal_tutup?: string;
  tanggal_pengumuman?: string;
  deskripsi?: string;
}

interface JalurCard extends JalurInfo {
  total_peserta: number;
  pending_verifikasi: number;
}

export const dynamic = "force-dynamic";

export default function VerifikasiBerkasJalurPage() {
  const { token } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [jalurList, setJalurList] = useState<JalurCard[]>([]);

  useEffect(() => {
    if (!token) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        const jalurRes = await fetch(getApiUrl("/api/v1/admin/sekolah/jalur"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const jalurJson = jalurRes.ok ? await jalurRes.json() : { data: [] };
        const source = Array.isArray(jalurJson.data) ? jalurJson.data : [];
        
        const rows = await Promise.all(
          source.map(async (jalur: JalurInfo) => {
            try {
              const pesertaRes = await fetch(
                getApiUrl(`/api/v1/admin/sekolah/peserta/by-jalur/${jalur.idjalur}`),
                { headers: { Authorization: `Bearer ${token}` } },
              );
              const pesertaJson = pesertaRes.ok ? await pesertaRes.json() : { data: [] };
              const peserta = Array.isArray(pesertaJson.data) ? pesertaJson.data : [];

              return {
                ...jalur,
                total_peserta: peserta.length,
                pending_verifikasi: peserta.filter((item: any) => {
                  const status = String(item.status_berkas || "").toUpperCase();
                  const pilihanSekolah = Number(item.pilihan_sekolah) || 0;
                  return (
                    (pilihanSekolah === 0 || pilihanSekolah === 1) &&
                    Boolean(item.complete_berkas) &&
                    status !== "APPROVED" &&
                    status !== "DITERIMA" &&
                    status !== "TERVERIFIKASI" &&
                    status !== "DITOLAK" &&
                    status !== "REVISI"
                  );
                }).length,
              } satisfies JalurCard;
            } catch {
              return {
                ...jalur,
                total_peserta: 0,
                pending_verifikasi: 0,
              } satisfies JalurCard;
            }
          }),
        );

        setJalurList(rows);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token]);

  const totalPeserta = jalurList.reduce((acc, curr) => acc + curr.total_peserta, 0);
  const totalPending = jalurList.reduce((acc, curr) => acc + curr.pending_verifikasi, 0);
  const activeJalurCount = jalurList.filter(j => Number(j.status) === 1).length;

  return (
    <AdminLayout
      title="Verifikasi Berkas"
      description="Pilih jalur pendaftaran untuk memproses verifikasi berkas peserta"
    >
      <div className="space-y-8 pb-20">
        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Total Peserta"
            value={String(totalPeserta)}
            icon={Users}
            description="Semua jalur"
          />
          <StatsCard
            title="Pending"
            value={String(totalPending)}
            icon={Clock}
            color="amber"
            description="Menunggu verifikasi"
          />
          <StatsCard
            title="Jalur Aktif"
            value={String(activeJalurCount)}
            icon={Layers}
            color="blue"
            description="Siap diproses"
          />
          <StatsCard
            title="Sistem"
            value="SECURE"
            icon={ShieldCheck}
            color="emerald"
            description="Sinkronisasi aktif"
          />
        </div>

        {/* Jalur Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            [...Array(6)].map((_, idx) => (
              <div
                key={idx}
                className="h-64 rounded-[2rem] border border-slate-200 bg-white animate-pulse"
              />
            ))
          ) : jalurList.length === 0 ? (
            <div className="md:col-span-2 lg:col-span-3 rounded-[2rem] border border-dashed border-slate-200 bg-slate-50/50 p-16 text-center">
              <Layers className="mx-auto mb-4 h-12 w-12 text-slate-200" />
              <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Jalur Tidak Ditemukan</h3>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
                Belum ada jalur pendaftaran untuk sekolah Anda.
              </p>
            </div>
          ) : (
            jalurList.map((jalur) => {
              const isActive = Number(jalur.status) === 1;
              const tglBuka = jalur.tanggal_buka ? new Date(jalur.tanggal_buka).toLocaleDateString("id-ID", { day: '2-digit', month: 'short' }) : "-";
              const tglTutup = jalur.tanggal_tutup ? new Date(jalur.tanggal_tutup).toLocaleDateString("id-ID", { day: '2-digit', month: 'short' }) : "-";
              const tglPengumuman = jalur.tanggal_pengumuman ? new Date(jalur.tanggal_pengumuman).toLocaleDateString("id-ID", { day: '2-digit', month: 'short', year: 'numeric' }) : "-";

              return (
                <Link
                  key={jalur.idjalur}
                  href={`/admin/dashboard/sekolah/verifikasi-jalur/${jalur.idjalur}`}
                  className={`group bg-white rounded-[2rem] border-2 p-6 sm:p-8 transition-all flex flex-col justify-between h-full relative overflow-hidden ${
                    isActive 
                      ? "border-slate-100 hover:border-blue-500 hover:shadow-2xl hover:shadow-blue-100/50" 
                      : "border-slate-100 bg-slate-50/50 opacity-90 grayscale-[0.5]"
                  }`}
                >
                  {isActive && (
                    <div className="absolute top-0 right-0 p-4">
                      <div className="bg-emerald-500 h-2.5 w-2.5 rounded-full shadow-[0_0_12px_rgba(16,185,129,0.8)] animate-pulse" />
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between">
                      <div className={`h-14 w-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-500 ${isActive ? "bg-blue-600 shadow-lg shadow-blue-100" : "bg-slate-300 shadow-lg shadow-slate-100"}`}>
                        <Layers className="h-7 w-7 text-white" />
                      </div>
                      <Badge className={`${isActive ? "bg-blue-50 text-blue-600 border-blue-100" : "bg-slate-100 text-slate-500 border-slate-200"} text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border`}>
                        {jalur.jenjang || "UMUM"}
                      </Badge>
                    </div>
                    
                    <div className="mt-6">
                      <h3 className="font-black text-slate-900 text-xl leading-tight uppercase tracking-tight group-hover:text-blue-600 transition-colors">
                        {jalur.nama_jalur}
                      </h3>
                      <p className="text-[11px] text-slate-400 font-bold mt-2 line-clamp-2 leading-relaxed h-8">
                        {jalur.deskripsi || "Verifikasi pendaftaran calon peserta didik baru jalur " + jalur.nama_jalur}
                      </p>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3">
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 group-hover:bg-white transition-colors">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                           <Clock className="h-3 w-3" /> Periode
                        </p>
                        <p className="text-xs font-black text-slate-700">
                          {tglBuka} — {tglTutup}
                        </p>
                      </div>
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 group-hover:bg-white transition-colors">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                           <ShieldCheck className="h-3 w-3" /> Hasil
                        </p>
                        <p className="text-xs font-black text-slate-700">
                          {tglPengumuman}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-6">
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Terdaftar</p>
                          <p className="text-2xl font-black text-slate-900 leading-none">{jalur.total_peserta}</p>
                        </div>
                        <div className="h-10 w-px bg-slate-100" />
                        <div>
                          <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-0.5">Pending</p>
                          <p className="text-2xl font-black text-amber-600 leading-none">{jalur.pending_verifikasi}</p>
                        </div>
                    </div>
                    <div className={`flex items-center gap-1.5 text-[10px] font-black px-4 py-2 rounded-xl border uppercase tracking-widest transition-all ${
                      isActive 
                        ? "text-emerald-600 bg-emerald-50 border-emerald-100 shadow-sm shadow-emerald-50" 
                        : "text-red-500 bg-red-50 border-red-100"
                    }`}>
                      {isActive ? (
                        <><CheckCircle2 className="h-3.5 w-3.5" /> Aktif</>
                      ) : (
                        <><XCircle className="h-3.5 w-3.5" /> Tutup</>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
