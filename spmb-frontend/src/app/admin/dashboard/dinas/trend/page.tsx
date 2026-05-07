"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { TrendingUp, ChevronRight, Calendar, Users, ArrowUp, Filter, RefreshCcw } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from "recharts";

export const dynamic = "force-dynamic";

const KECAMATAN_LIST = [
  "Batam Kota", "Batu Aji", "Bengkong", "Bulang", "Galang",
  "Lubuk Baja", "Nongsa", "Sagulung", "Sei Beduk", "Sekupang",
  "Batu Ampar", "Belakang Padang"
];

export default function AdminDinasTrend() {
  const { token } = useAdminAuth();
  const [trend, setTrend] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filterJenjang, setFilterJenjang] = useState("SMP");
  const [filterKecamatan, setFilterKecamatan] = useState("ALL");

  useEffect(() => {
    if (token) fetchData();
  }, [token, filterJenjang, filterKecamatan]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const url = new URL(getApiUrl("/api/v1/admin/dinas/trend"));
      url.searchParams.append("jenjang", filterJenjang);
      if (filterKecamatan !== "ALL") {
        url.searchParams.append("kecamatan", filterKecamatan);
      }

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setTrend((await res.json()).data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const chartData = trend?.history?.map((item: any) => ({
    date: new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    total: item.total
  })) || [];

  return (
    <AdminLayout title="Analisis Trend" description="Pantau pertumbuhan pendaftaran secara real-time">
      <div className="space-y-6">
        {/* Header with Breadcrumb */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link href="/admin/dashboard/dinas" className="text-slate-500 hover:text-teal-600 text-xs font-semibold flex items-center gap-1">
                Dashboard <ChevronRight className="h-3 w-3" />
              </Link>
              <span className="text-xs text-slate-400 font-medium">Trend</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
              <div className="p-2 bg-teal-100 rounded-lg">
                <TrendingUp className="h-5 w-5 text-teal-600" />
              </div>
              Analisis Pertumbuhan
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-white border border-slate-300 rounded-xl p-1 shadow-sm">
              <button
                onClick={() => setFilterJenjang("SD")}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${filterJenjang === "SD" ? "bg-teal-600 text-white shadow-md" : "text-slate-500 hover:bg-slate-100"}`}
              >
                SD
              </button>
              <button
                onClick={() => setFilterJenjang("SMP")}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${filterJenjang === "SMP" ? "bg-teal-600 text-white shadow-md" : "text-slate-500 hover:bg-slate-100"}`}
              >
                SMP
              </button>
            </div>

            <select
              value={filterKecamatan}
              onChange={(e) => setFilterKecamatan(e.target.value)}
              className="bg-white border border-slate-300 rounded-xl px-4 py-2 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
            >
              <option value="ALL">Semua Kecamatan</option>
              {KECAMATAN_LIST.map(k => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              className="rounded-xl border-slate-300 text-slate-600 font-bold"
            >
              <RefreshCcw className={`h-3.5 w-3.5 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Update
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6">
          {/* Main Chart Column */}
          <div className="col-span-12 lg:col-span-8 space-y-6">
            {/* Today's Summary Card */}
            <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-6 overflow-hidden relative group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-teal-500/5 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-500" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="flex items-center gap-6">
                  <div className="w-20 h-20 rounded-2xl bg-teal-50 flex items-center justify-center shadow-inner">
                    <Calendar className="h-10 w-10 text-teal-600" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 bg-teal-100 text-teal-800 text-[10px] font-black uppercase tracking-widest rounded-full">Real-time</span>
                      <p className="text-slate-500 text-sm font-semibold">Pendaftaran Hari Ini</p>
                    </div>
                    <p className="text-5xl font-black text-slate-900 tracking-tight">
                      {loading ? "..." : (trend?.hari_ini ?? 0)}
                      <span className="text-lg text-slate-400 ml-2 font-medium">Peserta</span>
                    </p>
                  </div>
                </div>

                <div className="bg-slate-100 border border-slate-100 px-6 py-4 rounded-2xl flex flex-col justify-center min-w-[180px]">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Jenjang Aktif</p>
                  <p className="text-xl font-bold text-slate-800">{filterJenjang}</p>
                  <p className="text-xs text-slate-500 mt-1">{filterKecamatan === "ALL" ? "Seluruh Batam" : `Kec. ${filterKecamatan}`}</p>
                </div>
              </div>
            </div>

            {/* Performance Chart */}
            <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-8">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight">Grafik Pertumbuhan</h2>
                  <p className="text-xs text-slate-500">Statistik harian selama 7 hari terakhir</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-teal-500" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Pendaftar</span>
                  </div>
                </div>
              </div>

              <div className="h-[350px] w-full">
                {loading ? (
                  <div className="w-full h-full bg-slate-100 rounded-xl animate-pulse flex items-center justify-center">
                    <p className="text-slate-300 font-bold">Memuat Chart...</p>
                  </div>
                ) : chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0d9488" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis
                        dataKey="date"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                        dy={10}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                      />
                      <Tooltip
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontWeight: 'bold' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="total"
                        stroke="#0d9488"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#colorTotal)"
                        animationDuration={1500}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="w-full h-full bg-slate-100 rounded-xl flex flex-col items-center justify-center text-center p-8">
                    <Users className="h-12 w-12 text-slate-200 mb-4" />
                    <p className="text-slate-400 font-bold text-sm">Tidak ada data untuk periode ini</p>
                    <p className="text-slate-400 text-xs mt-1">Coba sesuaikan filter atau pilih jenjang lain</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar Insights */}
          <div className="col-span-12 lg:col-span-4 space-y-6">
            <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
              <div className="absolute -bottom-6 -right-6 w-32 h-32 bg-teal-500/20 rounded-full blur-2xl" />

              <h2 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400 mb-6 flex items-center gap-2">
                <TrendingUp className="h-3.5 w-3.5 text-teal-400" /> Ringkasan Insight
              </h2>

              <div className="space-y-4">
                {[
                  { label: "Volume Hari Ini", value: loading ? "—" : `${trend?.hari_ini ?? 0} Peserta`, color: "text-white" },
                  { label: "Status Pendaftaran", value: "Terbuka", color: "text-emerald-400" },
                  { label: "Sinkronisasi", value: "Otomatis", color: "text-sky-400" },
                  { label: "Kecamatan", value: filterKecamatan === "ALL" ? "Global" : filterKecamatan, color: "text-white" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
                    <span className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">{item.label}</span>
                    <span className={`text-sm font-black ${item.color}`}>{item.value}</span>
                  </div>
                ))}
              </div>

              <div className="mt-8 p-4 bg-white/5 rounded-xl border border-white/10">
                <p className="text-[10px] text-slate-400 font-medium leading-relaxed italic">
                  * Data ini digunakan untuk memantau beban server dan antrian verifikasi berkas secara real-time.
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                  <Filter className="h-5 w-5 text-emerald-600" />
                </div>
                <h2 className="font-bold text-slate-900">Filter Berlaku</h2>
              </div>

              <div className="space-y-4">
                <div className="p-4 bg-slate-100 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Jenjang SPMB</p>
                  <p className="text-sm font-bold text-slate-800">{filterJenjang === "SD" ? "Sekolah Dasar" : "Sekolah Menengah Pertama"}</p>
                </div>
                <div className="p-4 bg-slate-100 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Area Wilayah</p>
                  <p className="text-sm font-bold text-slate-800">{filterKecamatan === "ALL" ? "Seluruh Wilayah Kota Batam" : `Kecamatan ${filterKecamatan}`}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
