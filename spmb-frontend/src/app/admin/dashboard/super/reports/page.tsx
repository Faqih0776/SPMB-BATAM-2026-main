"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  GraduationCap,
  Users,
  Building2,
  FileCheck,
  RefreshCw,
  Award,
  BarChart3,
  Activity,
  Target,
  Calendar,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Percent,
  School,
  Download,
  Filter,
} from "lucide-react";
import Link from "next/link";
import { Progress } from "@/components/ui/progress";

export const dynamic = "force-dynamic";

import { useRouter } from "next/navigation";
import { getApiUrl } from "@/lib/api";

interface ReportData {
  total_pendaftar: number;
  growth_pendaftar: number;
  total_verifikasi: number;
  total_sekolah: number;
  total_sekolah_sd: number;
  total_sekolah_smp: number;
  total_lulus: number;
  jalur_distribution: { name: string; value: number }[];
  verifikasi_trend: { date: string; verified: number; unverified: number }[];
  sekolah_ranking: { nama: string; total: number; lulus: number }[];
  kelulusan_per_jalur: { jalur: string; lulus: number; tidak_lulus: number }[];
}

export default function SuperAdminReports() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"week" | "month" | "year">("month");
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState<ReportData | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "sekolah" | "jalur" | "verifikasi">("overview");

  const fetchReports = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const url = getApiUrl(
        `api/v1/admin/super/reports?type=dashboard&period=${period}&tahun=${year}`
      );
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        console.error("Backend Error Details:", errBody);

        if (res.status === 401 || (errBody.message && errBody.message.toLowerCase().includes("token"))) {
          router.push("/admin/login");
          return;
        }

        throw new Error(errBody.message || "Gagal mengambil data");
      }
      const result = await res.json();
      if (result.status) setData(result.data);
    } catch (err: any) {
      console.error("Error fetching reports:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [token, period, year]);

  const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

  // Derived
  const totalPendaftar = data?.total_pendaftar || 0;
  const totalVerifikasi = data?.total_verifikasi || 0;
  const totalSekolah = data?.total_sekolah || 0;
  const totalLulus = data?.total_lulus || 0;
  const rasioVerifikasi = totalPendaftar > 0 ? (totalVerifikasi / totalPendaftar) * 100 : 0;
  const rasioKelulusan = totalPendaftar > 0 ? (totalLulus / totalPendaftar) * 100 : 0;
  const growthPendaftar = data?.growth_pendaftar || 0;

  const jalurData = data?.jalur_distribution || [];
  const verifikasiData = (data?.verifikasi_trend || []).map((d) => ({
    ...d,
    total: d.verified + d.unverified,
    month: d.date
      ? new Date(d.date + "-01").toLocaleDateString("id-ID", {
        month: "short",
        year: "2-digit",
      })
      : d.date,
  }));
  const sekolahData = data?.sekolah_ranking || [];
  const kelulusanData = data?.kelulusan_per_jalur || [];
  const totalJalur = jalurData.reduce((s, d) => s + d.value, 0);

  const tabs = [
    { id: "overview", label: "Ringkasan", icon: BarChart3 },
    { id: "sekolah", label: "Sekolah", icon: Building2 },
    { id: "jalur", label: "Jalur & Kelulusan", icon: Award },
    { id: "verifikasi", label: "Verifikasi", icon: FileCheck },
  ] as const;

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* ── Header ──────────────────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Laporan & Analytics
            </h1>
            <p className="text-slate-500 text-sm">
              Analisis lengkap data SPMB –{" "}
              {new Date().toLocaleDateString("id-ID", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as any)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="week">7 Hari</option>
              <option value="month">30 Hari</option>
              <option value="year">Tahun Ini</option>
            </select>
            <input
              type="number"
              value={year}
              onChange={(e) =>
                setYear(parseInt(e.target.value) || new Date().getFullYear())
              }
              className="h-9 w-20 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={fetchReports}
              disabled={loading}
              className="h-9 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* ── Stats Row ───────────────────────────────────────── */}
        <div className="grid grid-cols-6 gap-4">
          {/* Total Pendaftar */}
          <div className="bg-white rounded-xl p-5 border border-slate-300">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? "–" : totalPendaftar}
                </p>
                <p className="text-xs text-slate-500">Pendaftar</p>
              </div>
            </div>
            {!loading && (
              <div className="flex items-center gap-1 mt-3 text-xs">
                {growthPendaftar >= 0 ? (
                  <ArrowUpRight className="h-3 w-3 text-emerald-600" />
                ) : (
                  <ArrowDownRight className="h-3 w-3 text-red-600" />
                )}
                <span className={growthPendaftar >= 0 ? "text-emerald-600" : "text-red-600"}>
                  {growthPendaftar >= 0 ? "+" : ""}
                  {growthPendaftar}%
                </span>
              </div>
            )}
          </div>

          {/* Terverifikasi */}
          <div className="bg-white rounded-xl p-5 border border-slate-300">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                <FileCheck className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? "–" : totalVerifikasi}
                </p>
                <p className="text-xs text-slate-500">Terverifikasi</p>
              </div>
            </div>
            {!loading && (
              <div className="mt-3">
                <Progress value={rasioVerifikasi} className="h-1.5" />
                <p className="text-xs text-slate-400 mt-1">{rasioVerifikasi.toFixed(1)}%</p>
              </div>
            )}
          </div>

          {/* Sekolah */}
          <div className="bg-white rounded-xl p-5 border border-slate-300">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-violet-50 flex items-center justify-center">
                <Building2 className="h-5 w-5 text-violet-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? "–" : totalSekolah}
                </p>
                <p className="text-xs text-slate-500">Sekolah</p>
              </div>
            </div>
            {!loading && (
              <p className="text-xs text-slate-400 mt-3">
                SD: {data?.total_sekolah_sd || 0} · SMP: {data?.total_sekolah_smp || 0}
              </p>
            )}
          </div>

          {/* Lulus */}
          <div className="bg-white rounded-xl p-5 border border-slate-300">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                <GraduationCap className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? "–" : totalLulus}
                </p>
                <p className="text-xs text-slate-500">Lulus</p>
              </div>
            </div>
            {!loading && (
              <p className="text-xs text-slate-400 mt-3">
                {totalPendaftar - totalLulus} belum lulus
              </p>
            )}
          </div>

          {/* Rasio Kelulusan */}
          <div className="bg-white rounded-xl p-5 border border-slate-300">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-cyan-50 flex items-center justify-center">
                <Target className="h-5 w-5 text-cyan-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? "–" : `${rasioKelulusan.toFixed(1)}%`}
                </p>
                <p className="text-xs text-slate-500">Kelulusan</p>
              </div>
            </div>
            {!loading && (
              <div className="mt-3">
                <Progress value={rasioKelulusan} className="h-1.5" />
              </div>
            )}
          </div>

          {/* Jalur Aktif */}
          <div className="bg-white rounded-xl p-5 border border-slate-300">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-rose-50 flex items-center justify-center">
                <Activity className="h-5 w-5 text-rose-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? "–" : jalurData.length}
                </p>
                <p className="text-xs text-slate-500">Jalur Aktif</p>
              </div>
            </div>
            {!loading && (
              <p className="text-xs text-slate-400 mt-3">{totalJalur} via jalur</p>
            )}
          </div>
        </div>

        {/* ── Tabs ─────────────────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-300">
          <div className="border-b border-slate-300 px-5">
            <div className="flex gap-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === tab.id
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-700"
                      }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Tab: Overview ───────────────────────────────── */}
          {activeTab === "overview" && (
            <div className="p-5">
              {loading ? (
                <div className="grid grid-cols-2 gap-6">
                  <div className="h-[320px] bg-slate-100 rounded-lg animate-pulse" />
                  <div className="h-[320px] bg-slate-100 rounded-lg animate-pulse" />
                </div>
              ) : (
                <div className="grid grid-cols-12 gap-6">
                  {/* Left: Area chart + bar chart */}
                  <div className="col-span-8 space-y-6">
                    {/* Tren Verifikasi */}
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 mb-4">
                        Tren Verifikasi Berkas
                      </h3>
                      {verifikasiData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                          <AreaChart data={verifikasiData}>
                            <defs>
                              <linearGradient id="gVerified" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="gUnverified" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                            <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                            <Tooltip
                              contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                            />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            <Area type="monotone" dataKey="verified" stroke="#10b981" fill="url(#gVerified)" strokeWidth={2} name="Terverifikasi" dot={{ r: 3 }} />
                            <Area type="monotone" dataKey="unverified" stroke="#ef4444" fill="url(#gUnverified)" strokeWidth={2} name="Belum Verifikasi" dot={{ r: 3 }} />
                          </AreaChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
                          Belum ada data tren verifikasi
                        </div>
                      )}
                    </div>

                    {/* Kelulusan per Jalur */}
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 mb-4">
                        Kelulusan per Jalur
                      </h3>
                      {kelulusanData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={kelulusanData} barGap={2}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="jalur" tick={{ fontSize: 11, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                            <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                            <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            <Bar dataKey="lulus" fill="#10b981" name="Lulus" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="tidak_lulus" fill="#ef4444" name="Tidak Lulus" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-[220px] flex items-center justify-center text-sm text-slate-400">
                          Belum ada data kelulusan
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Sidebar: Pie + Jenjang */}
                  <div className="col-span-4 space-y-6">
                    {/* Distribusi Jalur */}
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 mb-4">
                        Distribusi Jalur
                      </h3>
                      {jalurData.length > 0 ? (
                        <>
                          <ResponsiveContainer width="100%" height={180}>
                            <PieChart>
                              <Pie
                                data={jalurData}
                                cx="50%"
                                cy="50%"
                                innerRadius={45}
                                outerRadius={75}
                                paddingAngle={3}
                                dataKey="value"
                              >
                                {jalurData.map((_: any, i: number) => (
                                  <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="transparent" />
                                ))}
                              </Pie>
                              <Tooltip
                                contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                                formatter={(v: any) => [`${v} peserta`, "Jumlah"]}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="space-y-2 mt-2">
                            {jalurData.map((item: any, i: number) => {
                              const pct = totalJalur > 0 ? ((item.value / totalJalur) * 100).toFixed(1) : "0";
                              return (
                                <div key={i} className="flex items-center gap-2 text-sm">
                                  <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                                  <span className="flex-1 text-slate-600 truncate">{item.name}</span>
                                  <span className="text-slate-900 font-medium">{item.value}</span>
                                  <span className="text-slate-400 text-xs w-10 text-right">{pct}%</span>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      ) : (
                        <div className="h-[180px] flex items-center justify-center text-sm text-slate-400">
                          Belum ada data
                        </div>
                      )}
                    </div>

                    {/* Ringkasan Jenjang */}
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 mb-4">
                        Per Jenjang
                      </h3>
                      <div className="space-y-3">
                        <div className="p-3 rounded-lg bg-slate-100">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <div className="h-7 w-7 rounded bg-blue-500 flex items-center justify-center text-white text-xs font-bold">
                                SD
                              </div>
                              <span className="text-sm text-slate-700">Sekolah Dasar</span>
                            </div>
                            <span className="text-sm font-bold text-slate-900">
                              {data?.total_sekolah_sd || 0}
                            </span>
                          </div>
                          <Progress
                            value={totalSekolah > 0 ? ((data?.total_sekolah_sd || 0) / totalSekolah) * 100 : 0}
                            className="h-1"
                          />
                        </div>
                        <div className="p-3 rounded-lg bg-slate-100">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <div className="h-7 w-7 rounded bg-emerald-500 flex items-center justify-center text-white text-xs font-bold">
                                SMP
                              </div>
                              <span className="text-sm text-slate-700">Sekolah Menengah</span>
                            </div>
                            <span className="text-sm font-bold text-slate-900">
                              {data?.total_sekolah_smp || 0}
                            </span>
                          </div>
                          <Progress
                            value={totalSekolah > 0 ? ((data?.total_sekolah_smp || 0) / totalSekolah) * 100 : 0}
                            className="h-1"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Quick Links */}
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 mb-3">
                        Menu Cepat
                      </h3>
                      <div className="space-y-1.5">
                        {[
                          { label: "Data Peserta", href: "/admin/dashboard/super/peserta", icon: Users },
                          { label: "Data Sekolah", href: "/admin/dashboard/super/sekolah", icon: Building2 },
                          { label: "Export Data", href: "/admin/dashboard/super/export", icon: Download },
                        ].map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              className="flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 transition-colors text-sm text-slate-600 group"
                            >
                              <div className="flex items-center gap-2">
                                <Icon className="h-4 w-4 text-slate-400" />
                                {item.label}
                              </div>
                              <ChevronRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-500 transition-colors" />
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Tab: Sekolah ────────────────────────────────── */}
          {activeTab === "sekolah" && (
            <div className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Top 10 Sekolah Terpopuler
                </h3>
                <span className="text-xs text-slate-400">
                  {sekolahData.length} sekolah
                </span>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : sekolahData.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider w-10">
                          #
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                          Nama Sekolah
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wider w-24">
                          Pendaftar
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wider w-20">
                          Lulus
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wider w-24">
                          Ditolak
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider w-44">
                          Tingkat Kelulusan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sekolahData.slice(0, 10).map((s, idx) => {
                        const pct = s.total > 0 ? (s.lulus / s.total) * 100 : 0;
                        const ditolak = s.total - s.lulus;
                        return (
                          <tr key={s.nama} className="hover:bg-slate-100 transition-colors">
                            <td className="px-4 py-3">
                              <div
                                className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold ${idx === 0
                                  ? "bg-amber-100 text-amber-700"
                                  : idx === 1
                                    ? "bg-slate-100 text-slate-600"
                                    : idx === 2
                                      ? "bg-emerald-100 text-emerald-700"
                                      : "bg-slate-100 text-slate-400"
                                  }`}
                              >
                                {idx + 1}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="h-7 w-7 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 text-xs font-bold shrink-0">
                                  {s.nama?.charAt(0)?.toUpperCase() || "?"}
                                </div>
                                <span className="text-sm font-medium text-slate-700">
                                  {s.nama}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center text-sm font-semibold text-slate-900">
                              {s.total}
                            </td>
                            <td className="px-4 py-3 text-center text-sm font-semibold text-emerald-600">
                              {s.lulus}
                            </td>
                            <td className="px-4 py-3 text-center text-sm font-semibold text-red-500">
                              {ditolak}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-700 ${pct >= 70
                                      ? "bg-emerald-500"
                                      : pct >= 40
                                        ? "bg-emerald-500"
                                        : "bg-red-500"
                                      }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-xs font-medium text-slate-600 w-10 text-right">
                                  {pct.toFixed(1)}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="h-40 flex items-center justify-center text-sm text-slate-400">
                  Belum ada data ranking sekolah
                </div>
              )}

              {/* Jenjang breakdown under table */}
              {!loading && (
                <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100">
                  <div className="text-center p-4 bg-slate-100 rounded-lg">
                    <p className="text-xl font-bold text-slate-900">{totalSekolah}</p>
                    <p className="text-xs text-slate-500 mt-1">Total Sekolah</p>
                  </div>
                  <div className="text-center p-4 bg-slate-100 rounded-lg">
                    <p className="text-xl font-bold text-blue-600">{data?.total_sekolah_sd || 0}</p>
                    <p className="text-xs text-slate-500 mt-1">Sekolah SD</p>
                  </div>
                  <div className="text-center p-4 bg-slate-100 rounded-lg">
                    <p className="text-xl font-bold text-emerald-600">{data?.total_sekolah_smp || 0}</p>
                    <p className="text-xs text-slate-500 mt-1">Sekolah SMP</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Tab: Jalur & Kelulusan ──────────────────────── */}
          {activeTab === "jalur" && (
            <div className="p-5">
              {loading ? (
                <div className="grid grid-cols-2 gap-6">
                  <div className="h-[320px] bg-slate-100 rounded-lg animate-pulse" />
                  <div className="h-[320px] bg-slate-100 rounded-lg animate-pulse" />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-6">
                  {/* Distribusi Jalur Detail */}
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-4">
                      Distribusi Pendaftar per Jalur
                    </h3>
                    {jalurData.length > 0 ? (
                      <div className="flex flex-col items-center">
                        <ResponsiveContainer width="100%" height={220}>
                          <PieChart>
                            <Pie
                              data={jalurData}
                              cx="50%"
                              cy="50%"
                              innerRadius={55}
                              outerRadius={90}
                              paddingAngle={3}
                              dataKey="value"
                              label={({ name, value }) => `${name}: ${value}`}
                            >
                              {jalurData.map((_: any, i: number) => (
                                <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="transparent" />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="w-full space-y-2 mt-4">
                          {jalurData.map((item: any, i: number) => {
                            const pct = totalJalur > 0 ? ((item.value / totalJalur) * 100) : 0;
                            return (
                              <div key={i} className="flex items-center gap-3">
                                <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                                <span className="flex-1 text-sm text-slate-600">{item.name}</span>
                                <span className="text-sm font-semibold text-slate-900">{item.value}</span>
                                <div className="w-24">
                                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: COLORS[i % COLORS.length] }} />
                                  </div>
                                </div>
                                <span className="text-xs text-slate-400 w-10 text-right">{pct.toFixed(1)}%</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="h-[300px] flex items-center justify-center text-sm text-slate-400">
                        Belum ada data distribusi jalur
                      </div>
                    )}
                  </div>

                  {/* Kelulusan per Jalur */}
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-4">
                      Kelulusan per Jalur
                    </h3>
                    {kelulusanData.length > 0 ? (
                      <>
                        <ResponsiveContainer width="100%" height={260}>
                          <BarChart data={kelulusanData} barGap={2}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="jalur" tick={{ fontSize: 11, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                            <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                            <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            <Bar dataKey="lulus" fill="#10b981" name="Lulus" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="tidak_lulus" fill="#ef4444" name="Tidak Lulus" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                        {/* Summary */}
                        <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-100">
                          <div className="text-center p-3 bg-slate-100 rounded-lg">
                            <p className="text-lg font-bold text-emerald-600">
                              {kelulusanData.reduce((s, d) => s + d.lulus, 0)}
                            </p>
                            <p className="text-xs text-slate-500">Total Lulus</p>
                          </div>
                          <div className="text-center p-3 bg-slate-100 rounded-lg">
                            <p className="text-lg font-bold text-red-500">
                              {kelulusanData.reduce((s, d) => s + d.tidak_lulus, 0)}
                            </p>
                            <p className="text-xs text-slate-500">Total Tidak Lulus</p>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="h-[300px] flex items-center justify-center text-sm text-slate-400">
                        Belum ada data kelulusan
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Tab: Verifikasi ─────────────────────────────── */}
          {activeTab === "verifikasi" && (
            <div className="p-5">
              {loading ? (
                <div className="h-[400px] bg-slate-100 rounded-lg animate-pulse" />
              ) : (
                <div className="space-y-6">
                  {/* Stats row */}
                  <div className="grid grid-cols-4 gap-4">
                    <div className="p-4 bg-slate-100 rounded-lg text-center">
                      <p className="text-2xl font-bold text-slate-900">{totalPendaftar}</p>
                      <p className="text-xs text-slate-500 mt-1">Total Pendaftar</p>
                    </div>
                    <div className="p-4 bg-slate-100 rounded-lg text-center">
                      <p className="text-2xl font-bold text-emerald-600">{totalVerifikasi}</p>
                      <p className="text-xs text-slate-500 mt-1">Terverifikasi</p>
                    </div>
                    <div className="p-4 bg-slate-100 rounded-lg text-center">
                      <p className="text-2xl font-bold text-red-500">{totalPendaftar - totalVerifikasi}</p>
                      <p className="text-xs text-slate-500 mt-1">Belum Verifikasi</p>
                    </div>
                    <div className="p-4 bg-slate-100 rounded-lg text-center">
                      <p className="text-2xl font-bold text-slate-900">{rasioVerifikasi.toFixed(1)}%</p>
                      <p className="text-xs text-slate-500 mt-1">Rasio Verifikasi</p>
                    </div>
                  </div>

                  {/* Progress */}
                  <div>
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-slate-600">Progress Verifikasi</span>
                      <span className="font-medium text-slate-900">
                        {totalVerifikasi} / {totalPendaftar}
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                        style={{ width: `${rasioVerifikasi}%` }}
                      />
                    </div>
                  </div>

                  {/* Trend Chart */}
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-4">
                      Tren Verifikasi Bulanan
                    </h3>
                    {verifikasiData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={300}>
                        <AreaChart data={verifikasiData}>
                          <defs>
                            <linearGradient id="gV2" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="gU2" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Area type="monotone" dataKey="verified" stroke="#10b981" fill="url(#gV2)" strokeWidth={2} name="Terverifikasi" dot={{ r: 4, fill: "#10b981" }} />
                          <Area type="monotone" dataKey="unverified" stroke="#ef4444" fill="url(#gU2)" strokeWidth={2} name="Belum Verifikasi" dot={{ r: 4, fill: "#ef4444" }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-[300px] flex items-center justify-center text-sm text-slate-400">
                        Belum ada data tren verifikasi
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Footer Info ─────────────────────────────────── */}
        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span>
            Terakhir diperbarui:{" "}
            {new Date().toLocaleString("id-ID", {
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          <span>
            Periode:{" "}
            {period === "week"
              ? "7 Hari Terakhir"
              : period === "month"
                ? "30 Hari Terakhir"
                : "Tahun " + year}
          </span>
        </div>
      </div>
    </AdminLayout>
  );
}
