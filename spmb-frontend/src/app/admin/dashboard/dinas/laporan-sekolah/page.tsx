"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { FileBarChart, ChevronRight, ChevronLeft, School, Building2, Users, CheckCircle, Clock, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { Progress } from "@/components/ui/progress";

interface SekolahStat {
  id: number;
  nama_sekolah: string;
  total_pendaftar: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
  kuota: number;
  sisa_kuota: number;
}

export const dynamic = "force-dynamic";

export default function AdminDinasLaporanSekolah() {
  const { token } = useAdminAuth();
  const [jenjang, setJenjang] = useState<"SD" | "SMP">("SMP");
  const [sekolahs, setSekolahs] = useState<SekolahStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<SekolahStat | null>(null);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(8);

  const filteredSekolahs = sekolahs.filter(s => s.nama_sekolah.toLowerCase().includes(search.toLowerCase()));

  const totalPages = Math.ceil(filteredSekolahs.length / itemsPerPage);
  const paginatedSekolahs = filteredSekolahs.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, jenjang, itemsPerPage]);

  useEffect(() => {
    if (token) fetchData();
  }, [jenjang, token]);

  const fetchData = async () => {
    setLoading(true);
    setSelected(null);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/sekolah?jenjang=${jenjang}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setSekolahs((await res.json()).data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fillPct = (s: SekolahStat) => s.kuota > 0 ? Math.round((s.diterima / s.kuota) * 100) : 0;

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <Link href="/admin/dashboard/dinas" className="text-teal-600 hover:text-teal-700 text-xs flex items-center gap-1">
                Dashboard <ChevronRight className="h-3 w-3" />
              </Link>
              <span className="text-xs text-slate-400">Laporan Sekolah</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <FileBarChart className="h-6 w-6 text-teal-600" />
              Laporan per Sekolah
            </h1>
          </div>
          <div className="flex rounded-xl overflow-hidden border border-slate-300 shadow-sm">
            {(["SD", "SMP"] as const).map((j) => (
              <button key={j} onClick={() => setJenjang(j)}
                className={`px-5 py-2.5 text-sm font-semibold flex items-center gap-2 transition-all ${jenjang === j ? "bg-teal-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}>
                <School className="h-4 w-4" />{j}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden flex flex-col lg:flex-row min-h-[600px] lg:h-[750px]">
          {/* Sidebar / List Sekolah (Kiri) */}
          <div className="w-full lg:w-2/5 border-r border-slate-300 bg-slate-100/50 flex flex-col">
            <div className="p-4 border-b border-slate-300 bg-white/80 backdrop-blur-md sticky top-0 z-10">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Cari nama sekolah..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
                <School className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-28 bg-white border border-slate-300 rounded-xl animate-pulse" />
                ))
              ) : filteredSekolahs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="w-16 h-16 bg-slate-100 flex items-center justify-center rounded-2xl mb-4">
                    <Building2 className="h-8 w-8 text-slate-400" />
                  </div>
                  <p className="text-slate-500 font-medium">Sekolah tidak ditemukan</p>
                  <p className="text-slate-400 text-xs mt-1">Gunakan kata kunci pencarian yang lain.</p>
                </div>
              ) : (
                paginatedSekolahs.map((s) => {
                  const fill = fillPct(s);
                  const isSelected = selected?.id === s.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => setSelected(s)}
                      className={`group cursor-pointer p-4 rounded-xl border transition-all duration-200 ${isSelected
                        ? "bg-teal-600 border-teal-600 shadow-lg shadow-teal-600/20 text-white transform scale-[1.02]"
                        : "bg-white border-slate-300 hover:border-teal-300 hover:shadow-md text-slate-800"
                        }`}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex gap-3 items-center">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${isSelected ? "bg-white/20 text-white" : "bg-teal-50 text-teal-600 group-hover:bg-teal-100"
                            }`}>
                            <School className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className={`font-bold text-sm line-clamp-1 ${isSelected ? "text-white" : "text-slate-800"}`}>
                              {s.nama_sekolah}
                            </h3>
                            <div className={`text-[11px] font-medium flex items-center gap-2 mt-1 ${isSelected ? "text-teal-100" : "text-slate-500"}`}>
                              <span className="flex items-center gap-1"><Users className="h-3 w-3" /> Pendaftar: {s.total_pendaftar}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className={isSelected ? "text-teal-100" : "text-slate-500"}>Kapasitas Terisi</span>
                          <span className={`${isSelected ? "text-white" : fill >= 80 ? "text-rose-500" : fill >= 50 ? "text-emerald-500" : "text-teal-600"}`}>
                            {fill}%
                          </span>
                        </div>
                        <div className={`h-1.5 w-full rounded-full overflow-hidden ${isSelected ? "bg-white/20" : "bg-slate-100"}`}>
                          <div
                            className={`h-full rounded-full transition-all duration-1000 ${isSelected ? "bg-white" : fill >= 80 ? "bg-rose-500" : fill >= 50 ? "bg-amber-400" : "bg-teal-500"
                              }`}
                            style={{ width: `${fill}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 0 && (
              <div className="p-4 border-t border-slate-300 bg-white/90 backdrop-blur-sm flex flex-col sm:flex-row items-center justify-between gap-3 mt-auto sticky bottom-0 z-10">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Tampilkan:</span>
                  <select
                    value={itemsPerPage}
                    onChange={(e) => setItemsPerPage(Number(e.target.value))}
                    className="text-xs border border-slate-300 rounded-lg bg-white text-slate-700 px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                  >
                    {[8, 15, 25, 50, 100].map(n => (
                      <option key={n} value={n}>{n} baris</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded-lg border border-slate-300 text-slate-500 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {/* Page Numbers */}
                  <div className="flex items-center px-1">
                    {Array.from({ length: totalPages }).map((_, i) => {
                      const page = i + 1;
                      // Show first, last, current, and adjacent pages
                      if (
                        page === 1 ||
                        page === totalPages ||
                        (page >= currentPage - 1 && page <= currentPage + 1)
                      ) {
                        return (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs font-medium transition-colors ${currentPage === page
                              ? "bg-teal-600 text-white"
                              : "text-slate-600 hover:bg-slate-100"
                              }`}
                          >
                            {page}
                          </button>
                        );
                      } else if (
                        page === currentPage - 2 ||
                        page === currentPage + 2
                      ) {
                        return <span key={page} className="text-slate-400 text-xs px-1">...</span>;
                      }
                      return null;
                    })}
                  </div>

                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded-lg border border-slate-300 text-slate-500 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Detail Panel (Kanan) */}
          <div className="w-full lg:w-3/5 bg-white flex flex-col h-full bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-teal-50/30 via-white to-white relative">
            {selected ? (
              <div className="flex-1 flex flex-col h-full overflow-y-auto">
                {/* Header Detail */}
                <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/90 backdrop-blur-md z-10">
                  <div>
                    <span className="text-xs font-bold tracking-wider text-teal-600 bg-teal-50 px-2.5 py-1 rounded-md uppercase mb-2 inline-block">Jenjang {jenjang}</span>
                    <h2 className="text-2xl font-black text-slate-800 tracking-tight">{selected.nama_sekolah}</h2>
                    <p className="text-sm text-slate-500 mt-1 flex items-center gap-1">
                      <FileBarChart className="h-4 w-4" /> Detail Laporan SPMB
                    </p>
                  </div>
                  <Link
                    href={`/admin/dashboard/dinas/sekolah/${selected.id}`}
                    className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors shadow-sm"
                  >
                    Buka Profil <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>

                {/* Content Detail */}
                <div className="p-8 space-y-8 flex-1">

                  {/* Kuota Card Besar */}
                  <div className="bg-gradient-to-br from-teal-500 to-emerald-600 rounded-3xl p-6 text-white shadow-lg shadow-teal-500/20 relative overflow-hidden">
                    <div className="absolute top-0 right-0 -mt-8 -mr-8 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">

                      <div className="flex-1">
                        <p className="text-teal-100 font-medium text-sm mb-1">Status Kapasitas Sekolah (Fill Rate)</p>
                        <div className="flex items-end gap-3">
                          <h3 className="text-5xl font-black tracking-tighter">{fillPct(selected)}<span className="text-3xl font-bold text-teal-200">%</span></h3>
                        </div>
                        <div className="mt-5 w-full bg-black/20 rounded-full h-2 mb-2 p-0.5">
                          <div className="bg-white h-1 rounded-full shadow-sm transition-all duration-1000" style={{ width: `${fillPct(selected)}%` }} />
                        </div>
                        <div className="flex justify-between text-xs text-teal-100 font-medium">
                          <span>0 Siswa</span>
                          <span>Max: {selected.kuota.toLocaleString("id-ID")} Siswa</span>
                        </div>
                      </div>

                      <div className="w-px h-24 bg-white/20 hidden md:block" />

                      <div className="flex md:flex-col gap-6 w-full md:w-auto">
                        <div>
                          <p className="text-teal-100 text-xs font-semibold uppercase tracking-wider mb-1">Total Pendaftar</p>
                          <p className="text-2xl font-bold">{selected.total_pendaftar.toLocaleString("id-ID")} <span className="text-sm font-normal text-teal-200">Siswa</span></p>
                        </div>
                        <div>
                          <p className="text-teal-100 text-xs font-semibold uppercase tracking-wider mb-1">Sisa Kuota</p>
                          <p className="text-2xl font-bold">{selected.sisa_kuota.toLocaleString("id-ID")} <span className="text-sm font-normal text-teal-200">Kursi</span></p>
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* Grid Metrics Cepat */}
                  <div>
                    <h3 className="text-sm font-bold tracking-widest text-slate-400 uppercase mb-4">Statistik Verifikasi Dokumen</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-white rounded-2xl p-5 border border-slate-300 shadow-sm hover:border-emerald-300 transition-colors group">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                          <CheckCircle className="h-5 w-5" />
                        </div>
                        <p className="text-3xl font-black text-slate-800">{selected.diterima}</p>
                        <p className="text-sm text-slate-500 font-medium mt-1">Diterima Lulus</p>
                      </div>

                      <div className="bg-white rounded-2xl p-5 border border-slate-300 shadow-sm hover:border-amber-300 transition-colors group">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                          <Clock className="h-5 w-5" />
                        </div>
                        <p className="text-3xl font-black text-slate-800">{selected.pending_verifikasi}</p>
                        <p className="text-sm text-slate-500 font-medium mt-1">Dalam Verifikasi</p>
                      </div>

                      <div className="bg-white rounded-2xl p-5 border border-slate-300 shadow-sm hover:border-rose-300 transition-colors group">
                        <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3 group-hover:bg-rose-500 group-hover:text-white transition-colors">
                          <AlertTriangle className="h-5 w-5" />
                        </div>
                        <p className="text-3xl font-black text-slate-800">{selected.ditolak}</p>
                        <p className="text-sm text-slate-500 font-medium mt-1">Berkas Ditolak</p>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-100/50">
                <div className="w-32 h-32 mb-6 relative">
                  <div className="absolute inset-0 bg-teal-100 rounded-full animate-pulse opacity-50" />
                  <div className="absolute inset-4 bg-teal-50 rounded-full" />
                  <FileBarChart className="absolute inset-0 m-auto h-12 w-12 text-teal-600" />
                </div>
                <h3 className="text-2xl font-bold text-slate-800 mb-2">Pilih Sekolah Profil</h3>
                <p className="text-slate-500 max-w-sm">Klik salah satu sekolah pada daftar di sebelah kiri untuk melihat detail laporan dan statistik secara lengkap.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
