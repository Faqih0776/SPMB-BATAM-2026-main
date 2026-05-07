"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { GitCompare, ChevronRight, Building2, Users, CheckCircle, AlertTriangle, Filter, Search } from "lucide-react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell
} from "recharts";

interface ComparisonResult {
  sekolah1: string;
  sekolah2: string;
  total1: number;
  total2: number;
}

export const dynamic = "force-dynamic";

const KECAMATAN_LIST = [
  "Batam Kota", "Batu Aji", "Bengkong", "Bulang", "Galang",
  "Lubuk Baja", "Nongsa", "Sagulung", "Sei Beduk", "Sekupang",
  "Batu Ampar", "Belakang Padang"
];

export default function AdminDinasComparison() {
  const { token } = useAdminAuth();
  const [jenjang, setJenjang] = useState<"SD" | "SMP">("SMP");
  const [filterKecamatan, setFilterKecamatan] = useState("ALL");
  const [sekolah1, setSekolah1] = useState("");
  const [sekolah2, setSekolah2] = useState("");
  const [sekolahs, setSekolahs] = useState<any[]>([]);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchingSchools, setFetchingSchools] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (token) fetchSchools();
  }, [token, jenjang]);

  const fetchSchools = async () => {
    setFetchingSchools(true);
    setResult(null);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/sekolah?jenjang=${jenjang}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSekolahs(data.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setFetchingSchools(false);
    }
  };

  const filteredSekolahs = filterKecamatan === "ALL"
    ? sekolahs
    : sekolahs.filter(s => s.kecamatan === filterKecamatan);

  const compare = async (s1: string, s2: string) => {
    if (!s1 || !s2) return;
    setLoading(true); setError("");
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/compare?sekolah1=${s1}&sekolah2=${s2}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setResult((await res.json()).data);
      else setError("Gagal mengambil data perbandingan");
    } catch (e) {
      setError("Terjadi kesalahan"); console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect1 = (val: string) => {
    setSekolah1(val);
    if (val && sekolah2) compare(val, sekolah2);
  }

  const handleSelect2 = (val: string) => {
    setSekolah2(val);
    if (sekolah1 && val) compare(sekolah1, val);
  }

  const barData = result ? [
    { name: result.sekolah1, total: result.total1 },
    { name: result.sekolah2, total: result.total2 },
  ] : [];

  return (
    <AdminLayout title="Perbandingan Sekolah" description="Bandingkan performa pendaftaran antar unit sekolah">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link href="/admin/dashboard/dinas" className="text-slate-500 hover:text-teal-600 text-xs font-semibold flex items-center gap-1">
                Dashboard <ChevronRight className="h-3 w-3" />
              </Link>
              <span className="text-xs text-slate-400 font-medium">Comparison</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
              <div className="p-2 bg-indigo-100 rounded-lg">
                <GitCompare className="h-5 w-5 text-indigo-600" />
              </div>
              Head-to-Head Sekolah
            </h1>
          </div>

          <div className="flex bg-white border border-slate-300 rounded-xl p-1 shadow-sm">
            {(["SD", "SMP"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setJenjang(tab)}
                className={`px-6 py-2 rounded-lg text-xs font-black transition-all ${jenjang === tab ? "bg-indigo-600 text-white shadow-md" : "text-slate-500 hover:bg-slate-100"}`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Selection Interface */}
        <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
          <div className="p-6 bg-slate-100/50 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h2 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-400" /> Konfigurasi Perbandingan
            </h2>

            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-slate-400 uppercase mr-1">Filter Wilayah:</span>
              <select
                value={filterKecamatan}
                onChange={(e) => setFilterKecamatan(e.target.value)}
                className="bg-white border border-slate-300 rounded-xl px-4 py-2 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="ALL">Semua Kecamatan</option>
                {KECAMATAN_LIST.map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
          </div>

          <div className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 relative">
              {/* VS Overlay */}
              <div className="hidden md:flex absolute inset-0 items-center justify-center pointer-events-none">
                <div className="w-12 h-12 bg-white border-4 border-slate-50 rounded-full flex items-center justify-center z-10 shadow-xl">
                  <span className="text-xs font-black text-slate-300">VS</span>
                </div>
                <div className="h-4/5 w-px bg-slate-100" />
              </div>

              {/* School 1 Selection */}
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white text-xs font-bold shadow-lg shadow-indigo-100">1</div>
                  <label className="text-xs font-black text-slate-500 uppercase tracking-widest">Pilih Sekolah Pertama</label>
                </div>
                <select
                  value={sekolah1}
                  onChange={(e) => handleSelect1(e.target.value)}
                  disabled={fetchingSchools || loading}
                  className="w-full h-14 px-5 bg-slate-100 border border-slate-300 rounded-2xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all cursor-pointer appearance-none shadow-inner"
                >
                  <option value="">Cari & Pilih Sekolah...</option>
                  {filteredSekolahs.map((s) => (
                    <option key={s.id} value={s.id}>{s.nama_sekolah}</option>
                  ))}
                </select>
              </div>

              {/* School 2 Selection */}
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-full bg-rose-500 flex items-center justify-center text-white text-xs font-bold shadow-lg shadow-rose-100">2</div>
                  <label className="text-xs font-black text-slate-500 uppercase tracking-widest">Pilih Sekolah Kedua</label>
                </div>
                <select
                  value={sekolah2}
                  onChange={(e) => handleSelect2(e.target.value)}
                  disabled={fetchingSchools || loading}
                  className="w-full h-14 px-5 bg-slate-100 border border-slate-300 rounded-2xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 transition-all cursor-pointer appearance-none shadow-inner"
                >
                  <option value="">Cari & Pilih Sekolah...</option>
                  {filteredSekolahs.map((s) => (
                    <option key={s.id} value={s.id}>{s.nama_sekolah}</option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <div className="mt-8 p-4 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-3 text-rose-600 text-sm font-bold animate-shake">
                <AlertTriangle className="h-5 w-5" /> {error}
              </div>
            )}
          </div>
        </div>

        {/* Results Visualizer */}
        {result ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Chart Module */}
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-300 shadow-sm p-8">
              <div className="flex items-center justify-between mb-10">
                <div>
                  <h3 className="text-lg font-black text-slate-900">Statistik Komparatif</h3>
                  <p className="text-xs text-slate-400 font-medium">Berdasarkan jumlah pendaftar tervalidasi</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded bg-indigo-500" />
                    <span className="text-[10px] font-black text-slate-400 uppercase">Unit 1</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded bg-rose-500" />
                    <span className="text-[10px] font-black text-slate-400 uppercase">Unit 2</span>
                  </div>
                </div>
              </div>

              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fontWeight: 900, fill: '#64748b' }}
                      dy={10}
                      hide={true}
                    />
                    <YAxis axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="total" radius={[8, 8, 0, 0]} barSize={80}>
                      {barData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={index === 0 ? '#6366f1' : '#f43f5e'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Scoreboard Module */}
            <div className="lg:col-span-4 space-y-6">
              {[
                { name: result.sekolah1, total: result.total1, color: "indigo", icon: Building2 },
                { name: result.sekolah2, total: result.total2, color: "rose", icon: Building2 },
              ].map((s, i) => (
                <div key={i} className={`bg-white rounded-2xl border-l-8 border-${s.color}-500 border-t border-r border-b border-slate-300 p-6 shadow-sm hover:translate-x-1 transition-transform`}>
                  <div className="flex items-start justify-between mb-4">
                    <div className={`p-2 bg-${s.color}-50 rounded-xl`}>
                      <s.icon className={`h-5 w-5 text-${s.color}-600`} />
                    </div>
                  </div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">SKOR TOTAL UNIT {i + 1}</p>
                  <h4 className="font-black text-slate-900 text-sm leading-tight mb-4 min-h-[2.5rem] line-clamp-2">{s.name}</h4>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-4xl font-black text-${s.color}-600 tabular-nums`}>{s.total}</span>
                    <span className="text-xs font-bold text-slate-400">Pendaftar</span>
                  </div>
                </div>
              ))}

              <div className="bg-slate-900 rounded-2xl p-6 text-white text-center shadow-xl">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Selisih Pendaftaran</p>
                <p className="text-2xl font-black text-amber-400">{Math.abs(result.total1 - result.total2)}</p>
                <p className="text-[9px] text-slate-500 mt-2 font-medium italic">* Data dibandingkan secara head-to-head</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-24 bg-white rounded-3xl border-2 border-dashed border-slate-100 flex flex-col items-center justify-center text-center px-8 shadow-inner">
            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-6">
              <GitCompare className="h-10 w-10 text-slate-200" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Siap untuk Membandingkan?</h3>
            <p className="text-slate-400 max-w-sm text-sm leading-relaxed">
              Pilih dua sekolah dari daftar unit yang tersedia untuk melihat analisis perbandingan performa pendaftaran secara mendalam.
            </p>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

// Small helper to handle AdminLayout transition if needed
function LayoutAdjuster({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[calc(100vh-200px)]">{children}</div>;
}
