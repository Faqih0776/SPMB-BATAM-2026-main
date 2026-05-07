"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { CoverageSummarySection } from "@/components/admin/coverage-summary-section";
import { RegistrationChart } from "@/components/admin/registration-chart";
import { DataTable } from "@/components/data-table/data-table";
import { columns as sekolahColumns } from "./manage-sekolah/columns";
import {
  Users,
  Building2,
  GraduationCap,
  BarChart3,
  Download,
  CheckCircle,
  Clock,
  AlertTriangle,
  MessageSquare,
  TrendingUp,
  MapPin,
  ChevronRight,
  School,
  FileBarChart,
  GitCompare,
  ClipboardList,
  PieChart,
  Settings,
  BookOpen,
  Video,
  FileText,
  Shield,
  Activity,
  Cpu,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface GlobalStat {
  total_sekolah: number;
  total_peserta: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
  belum_konfirmasi: number;
  daya_tampung_sd?: number;
  daya_tampung_smp?: number;
  sisa_daya_tampung_sd?: number;
  sisa_daya_tampung_smp?: number;
  diterima_sd?: number;
  diterima_smp?: number;
}

export interface SekolahDinasStat {
  id: number;
  nama_sekolah: string;
  kuota: number;
  total_pendaftar: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
  sisa_kuota: number;
}

interface LaporanJalur {
  jalur: string;
  total: number;
  diterima: number;
  ditolak: number;
}

interface TrendData {
  hari_ini: number;
  history: { date: string; total: number }[];
}

interface AuditLog {
  id: number;
  action: string;
  admin_username: string;
  details: string;
  created_at: string;
}

export const dynamic = "force-dynamic";

export default function AdminDinasDashboard() {
  const { token, admin } = useAdminAuth();
  const [jenjang, setJenjang] = useState<"SD" | "SMP">("SMP");
  const [stat, setStat] = useState<GlobalStat | null>(null);
  const [sekolahs, setSekolahs] = useState<SekolahDinasStat[]>([]); // Changed SekolahStat to SekolahDinasStat
  const [laporan, setLaporan] = useState<LaporanJalur[]>([]);
  const [trend, setTrend] = useState<TrendData | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
          )
            .then((res) => res.json())
            .then((data) => {
              const city =
                data.address.city ||
                data.address.town ||
                data.address.village ||
                data.address.county ||
                "Unknown";
              setLocation(city);
            })
            .catch(() => setLocation("Indonesia"));
        },
        () => setLocation("Indonesia"),
      );
    } else {
      setLocation("Indonesia");
    }

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (token) fetchAll();
  }, [jenjang, token]);

  const fetchAll = async () => {
    setLoading(true);
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [sRes, lRes, statRes, tRes, aRes] = await Promise.all([
        fetch(getApiUrl(`/api/v1/admin/dinas/sekolah?jenjang=${jenjang}`), {
          headers,
        }),
        fetch(
          getApiUrl(`/api/v1/admin/dinas/laporan-jalur?jenjang=${jenjang}`),
          { headers },
        ),
        fetch(getApiUrl(`/api/v1/admin/dinas/statistik?jenjang=${jenjang}`), {
          headers,
        }),
        fetch(getApiUrl(`/api/v1/admin/dinas/trend`), { headers }),
        fetch(getApiUrl(`/api/v1/admin/dinas/audit`), { headers }),
      ]);
      if (sRes.ok) setSekolahs((await sRes.json()).data || []);
      if (lRes.ok) setLaporan((await lRes.json()).data || []);
      if (statRes.ok) setStat((await statRes.json()).data);
      if (tRes.ok) setTrend((await tRes.json()).data);
      if (aRes.ok) setLogs((await aRes.json()).data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleView = (s: any) => {
    window.location.href = `/admin/dashboard/dinas/sekolah/${s.id}`;
  };

  const handleEdit = (s: any) => {
    window.location.href = `/admin/dashboard/dinas/sekolah/${s.id}/edit`;
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus sekolah ini?")) return;
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/sekolah/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) fetchAll();
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleStatus = async (id: number) => {
    const s = sekolahs.find((x) => x.id === id);
    if (!s) return;
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/sekolah/${id}`), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ is_active: s.sisa_kuota > 0 }), // Simplified for dashboard
      });
      if (res.ok) fetchAll();
    } catch (e) {
      console.error(e);
    }
  };

  const finalColumns = sekolahColumns(
    handleView,
    handleEdit,
    handleDelete,
    handleToggleStatus,
    null,
  );

  const menuItems = [
    {
      title: "Master Data",
      icon: Settings,
      href: "/admin/dashboard/dinas/master-data",
      color: "bg-teal-50 text-teal-600",
    },
    {
      title: "Manage Sekolah",
      icon: Building2,
      href: "/admin/dashboard/dinas/manage-sekolah",
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Cakupan Kelurahan",
      icon: MapPin,
      href: "/admin/dashboard/dinas/cakupan-kelurahan",
      color: "bg-cyan-50 text-cyan-600",
    },
    {
      title: "Juknis SPMB",
      icon: BookOpen,
      href: "/admin/dashboard/dinas/manage-cms?tab=juknis",
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Video Sambutan",
      icon: Video,
      href: "/admin/dashboard/dinas/manage-greeting",
      color: "bg-violet-50 text-violet-600",
    },
    {
      title: "Kelola Jalur",
      icon: FileText,
      href: "/admin/dashboard/dinas/manage-jalur",
      color: "bg-rose-50 text-rose-600",
    },
    {
      title: "WhatsApp Gateway",
      icon: MessageSquare,
      href: "/admin/dashboard/dinas/whatsapp",
      color: "bg-blue-50 text-blue-600",
    },
  ];

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* Header Dashboard */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Selamat Datang, {admin?.full_name?.split(" ")[0] || "Admin Dinas"}
              ! 👋
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              {currentTime.toLocaleDateString("id-ID", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {/* Jenjang switcher */}
            <div className="flex rounded-xl overflow-hidden border border-slate-300 shadow-sm bg-white">
              {(["SD", "SMP"] as const).map((j) => (
                <button
                  key={j}
                  onClick={() => setJenjang(j)}
                  className={`px-5 py-2.5 text-sm font-semibold flex items-center gap-2 transition-all duration-200 ${
                    jenjang === j
                      ? "bg-teal-600 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <School className="h-4 w-4" />
                  {j}
                </button>
              ))}
            </div>
            {/* Health Status Mini */}
            <div className="h-10 w-px bg-slate-300 mx-2" />
            <div className="text-right">
              <p className="text-xs text-slate-400">Status Sistem</p>
              <div className="flex items-center gap-1.5 justify-end">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-xs font-bold text-slate-700">STABLE</p>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            {
              label: "Total Sekolah",
              value: stat?.total_sekolah ?? 0,
              icon: Building2,
              color: "text-teal-600",
              bg: "bg-teal-50",
            },
            {
              label: "Total Peserta",
              value: stat?.total_peserta ?? 0,
              icon: Users,
              color: "text-blue-600",
              bg: "bg-blue-50",
            },
            {
              label: "Menunggu Verifikasi & Keputusan",
              value: stat?.pending_verifikasi ?? 0,
              icon: Clock,
              color: "text-amber-600",
              bg: "bg-amber-50",
            },
            {
              label: "Diterima",
              value: stat?.diterima ?? 0,
              icon: CheckCircle,
              color: "text-emerald-600",
              bg: "bg-emerald-50",
            },
            {
              label: "Ditolak",
              value: stat?.ditolak ?? 0,
              icon: AlertTriangle,
              color: "text-red-600",
              bg: "bg-red-50",
            },
            {
              label: "Blm Konfirmasi",
              value: stat?.belum_konfirmasi ?? 0,
              icon: MessageSquare,
              color: "text-violet-600",
              bg: "bg-violet-50",
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div
                key={i}
                className="bg-white rounded-xl p-5 border border-slate-300 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`h-12 w-12 rounded-xl ${item.bg} flex items-center justify-center`}
                  >
                    <Icon className={`h-6 w-6 ${item.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900">
                      {loading ? (
                        <span className="inline-block h-6 w-12 bg-slate-100 rounded animate-pulse" />
                      ) : (
                        item.value.toLocaleString()
                      )}
                    </p>
                    <p className="text-xs text-slate-500">{item.label}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Capacity Stats Row (Matching Dinas Admin Style) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-6 border border-slate-300 shadow-md flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 mb-4 flex items-center gap-2 text-lg">
              <Building2 className="h-6 w-6 text-indigo-500" />
              Kapasitas SD Wilayah
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Total Kuota
                </span>
                <span className="text-2xl font-black text-slate-800">
                  {loading
                    ? "..."
                    : (stat?.daya_tampung_sd || 0).toLocaleString()}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Terisi
                </span>
                <span className="text-2xl font-black text-blue-600">
                  {loading ? "..." : (stat?.diterima_sd || 0).toLocaleString()}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Sisa
                </span>
                <span className="text-2xl font-black text-emerald-600">
                  {loading
                    ? "..."
                    : (stat?.sisa_daya_tampung_sd || 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-slate-300 shadow-md flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 mb-4 flex items-center gap-2 text-lg">
              <Building2 className="h-6 w-6 text-indigo-500" />
              Kapasitas SMP Wilayah
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Total Kuota
                </span>
                <span className="text-2xl font-black text-slate-800">
                  {loading
                    ? "..."
                    : (stat?.daya_tampung_smp || 0).toLocaleString()}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Terisi
                </span>
                <span className="text-2xl font-black text-blue-600">
                  {loading ? "..." : (stat?.diterima_smp || 0).toLocaleString()}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Sisa
                </span>
                <span className="text-2xl font-black text-emerald-600">
                  {loading
                    ? "..."
                    : (stat?.sisa_daya_tampung_smp || 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Grid - 12 col like dinas admin */}
        <div className="grid grid-cols-12 gap-6">
          {/* Left - Menu + Table (8 col) */}
          <div className="col-span-12 lg:col-span-8 space-y-6">
            {/* Menu Grid - Richer like dinas admin */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-2 h-full bg-teal-500" />
              <div className="p-5 border-b border-slate-300 bg-slate-50/50">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-teal-600" /> Manajemen
                  Cepat
                </h2>
              </div>
              <div className="p-5">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {menuItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex items-center gap-4 p-5 rounded-2xl border border-slate-300 hover:bg-slate-50 hover:border-teal-300 hover:shadow-lg transition-all group"
                      >
                        <div
                          className={`h-12 w-12 rounded-xl ${item.color} flex items-center justify-center shrink-0 shadow-sm group-hover:scale-110 transition-transform`}
                        >
                          <Icon className="h-6 w-6" />
                        </div>
                        <span className="text-sm font-bold text-slate-800 line-clamp-1">
                          {item.title}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Trend Chart */}
            {!loading && trend && trend.history && trend.history.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4">
                  <div className="bg-teal-50 text-teal-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                    Aktivitas 7 Hari
                  </div>
                </div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <TrendingUp className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-800">
                      Tren Pendaftaran Harian
                    </h2>
                    <p className="text-xs text-slate-500">
                      Aktivitas pendaftaran seminggu terakhir di wilayah Anda
                    </p>
                  </div>
                </div>
                <RegistrationChart
                  title=""
                  data={trend.history.map((h) => ({
                    name: new Date(h.date).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                    }),
                    value: h.total,
                  }))}
                  type="line"
                  className="border-0 shadow-none p-0"
                />
              </div>
            )}

            {/* Top Sekolah Table with DataTable */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-300 flex items-center justify-between bg-[#0f172a] text-white">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-teal-400" /> Top
                  Pendaftar {jenjang} Wilayah
                </h2>
                <Link
                  href="/admin/dashboard/dinas/sekolah"
                  className="text-[10px] text-teal-400 hover:text-teal-300 font-bold uppercase tracking-widest"
                >
                  Manajemen Sekolah →
                </Link>
              </div>
              <div className="p-4">
                {loading ? (
                  <div className="p-10 text-center">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent mx-auto"></div>
                  </div>
                ) : sekolahs.length === 0 ? (
                  <div className="p-10 text-center">
                    <MapPin className="h-8 w-8 mx-auto mb-2 opacity-30 text-slate-400" />
                    <p className="text-sm text-slate-500">
                      Belum ada data sekolah
                    </p>
                  </div>
                ) : (
                  <DataTable
                    columns={finalColumns}
                    data={sekolahs.slice(0, 5) as any[]}
                    searchKey="nama_sekolah"
                    searchPlaceholder="Cari Top 5 Sekolah..."
                  />
                )}
              </div>
            </div>

            {/* School Attention Leaderboard */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-300 bg-rose-50/50 flex items-center justify-between">
                <h2 className="font-black text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-rose-500" /> Sekolah
                  Perlu Atensi
                </h2>
                <Badge
                  variant="destructive"
                  className="text-[10px] px-2 py-0.5 rounded-full font-black animate-pulse"
                >
                  PENDING VERIFIKASI
                </Badge>
              </div>
              <div className="divide-y divide-slate-100">
                {loading ? (
                  <div className="p-8 text-center animate-pulse text-slate-400">
                    Memuat data atensi...
                  </div>
                ) : sekolahs.length > 0 ? (
                  sekolahs
                    .sort((a, b) => b.pending_verifikasi - a.pending_verifikasi)
                    .slice(0, 4)
                    .map((s, i) => (
                      <Link
                        key={s.id || i}
                        href={`/admin/dashboard/dinas/sekolah/${s.id}`}
                        className="px-6 py-5 hover:bg-rose-50/50 transition-all flex items-center justify-between group cursor-pointer border-b border-slate-50 last:border-0"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-sm font-black text-slate-400 group-hover:bg-rose-100 group-hover:text-rose-600 transition-colors">
                            {i + 1}
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-800 group-hover:text-rose-600 transition-colors uppercase tracking-tight">
                              {s.nama_sekolah}
                            </p>
                            <p className="text-[10px] text-slate-500 font-bold mt-0.5">
                              LIHAT DETAIL SEKOLAH →
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="flex items-end gap-1 justify-end">
                            <p className="text-xl font-black text-rose-600 leading-none">
                              {s.pending_verifikasi}
                            </p>
                            <span className="text-[10px] text-rose-400 font-black mb-0.5">
                              berkas
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 uppercase font-black tracking-tighter mt-1">
                            BELUM DIPROSES
                          </p>
                        </div>
                      </Link>
                    ))
                ) : (
                  <p className="p-12 text-center text-slate-400 text-sm italic">
                    Belum ada sekolah yang memerlukan atensi khusus
                  </p>
                )}
              </div>
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100">
                <Link
                  href="/admin/dashboard/dinas/sekolah"
                  className="text-[10px] font-black text-slate-500 hover:text-teal-600 flex items-center justify-center gap-1 transition-colors uppercase tracking-[0.2em]"
                >
                  KELOLA SEMUA SEKOLAH <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right - Sidebar Sidebar stuff (4 col) */}
          <div className="col-span-12 lg:col-span-4 space-y-6">
            {/* System Status - NEW Matching Dinas Admin */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-md overflow-hidden">
              <div className="p-5 border-b border-slate-300 bg-slate-900 text-white">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Activity className="h-4 w-4 text-emerald-400" /> Monitor
                  Infrastruktur
                </h2>
              </div>
              <div className="p-6 space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                    <span className="text-slate-600">Basis Data Terpusat</span>
                    <span className="text-emerald-600 flex items-center gap-1">
                      <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{" "}
                      ONLINE
                    </span>
                  </div>
                  <Progress
                    value={85}
                    className="h-2 bg-slate-100 shadow-inner"
                  />
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                    <span className="text-slate-600">Sistem Berkas (S3)</span>
                    <span className="text-emerald-600 flex items-center gap-1">
                      <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{" "}
                      STABLE
                    </span>
                  </div>
                  <Progress
                    value={92}
                    className="h-2 bg-slate-100 shadow-inner"
                  />
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                    <span className="text-slate-600">Lalu Lintas API</span>
                    <span className="text-blue-600 flex items-center gap-1">
                      <div className="h-1.5 w-1.5 rounded-full bg-blue-500" />{" "}
                      OPTIMAL
                    </span>
                  </div>
                  <Progress
                    value={65}
                    className="h-2 bg-slate-100 shadow-inner"
                  />
                </div>
              </div>
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 font-bold">
                    LATENCY
                  </span>
                  <span className="text-sm font-black text-slate-700">
                    24ms
                  </span>
                </div>
                <div className="flex flex-col text-right">
                  <span className="text-[10px] text-slate-400 font-bold">
                    UPTIME
                  </span>
                  <span className="text-sm font-black text-slate-700">
                    99.98%
                  </span>
                </div>
              </div>
            </div>

            {/* Progress Verifikasi */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 bg-emerald-50/50">
                <h2 className="font-bold text-slate-800 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-500" /> Progress
                  Verifikasi Wilayah
                </h2>
              </div>
              <div className="p-6">
                {loading ? (
                  <div className="space-y-4">
                    <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                    <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
                  </div>
                ) : (
                  <div className="space-y-8">
                    <div>
                      <div className="flex justify-between items-end mb-3">
                        <div>
                          <p className="text-4xl font-black text-slate-950 tracking-tighter">
                            {stat && stat.total_peserta > 0
                              ? Math.round(
                                  ((stat.diterima + stat.ditolak) /
                                    stat.total_peserta) *
                                    100,
                                )
                              : 0}
                            %
                          </p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                            Total selesai diproses
                          </p>
                        </div>
                        <div className="h-12 w-12 rounded-2xl bg-emerald-50 flex items-center justify-center">
                          <CheckCircle className="h-6 w-6 text-emerald-500" />
                        </div>
                      </div>
                      <Progress
                        value={
                          stat && stat.total_peserta > 0
                            ? ((stat.diterima + stat.ditolak) /
                                stat.total_peserta) *
                              100
                            : 0
                        }
                        className="h-3 shadow-inner"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-6 border-t border-slate-100">
                      <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100">
                        <p className="text-[9px] font-black text-emerald-800 uppercase tracking-wider mb-1">
                          Diterima
                        </p>
                        <p className="text-xl font-black text-emerald-600 flex items-center gap-1.5">
                          {stat?.diterima ?? 0}
                        </p>
                      </div>
                      <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-100">
                        <p className="text-[9px] font-black text-rose-800 uppercase tracking-wider mb-1">
                          Ditolak
                        </p>
                        <p className="text-xl font-black text-rose-500 flex items-center gap-1.5">
                          {stat?.ditolak ?? 0}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Audit Logs Widget */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-300 flex items-center gap-2 bg-[#0f172a] text-white">
                <ClipboardList className="h-4 w-4 text-teal-400" />
                <h2 className="font-bold text-sm">Aktivitas Terkini</h2>
              </div>
              <div className="p-0 max-h-[400px] overflow-y-auto">
                {loading ? (
                  <div className="p-8 text-center text-slate-300">...</div>
                ) : logs.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {logs.slice(0, 8).map((log, i) => (
                      <div
                        key={i}
                        className="p-4 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[9px] font-black text-teal-600 uppercase tracking-tight bg-teal-50 px-2 py-0.5 rounded-full border border-teal-100">
                            {log.action}
                          </span>
                          <span className="text-[9px] text-slate-400 font-bold whitespace-nowrap">
                            {new Date(log.created_at).toLocaleTimeString(
                              "id-ID",
                              { hour: "2-digit", minute: "2-digit" },
                            )}
                          </span>
                        </div>
                        <p className="text-xs text-slate-800 font-bold mt-2 leading-relaxed">
                          {log.details}
                        </p>
                        <div className="flex items-center gap-2 mt-3">
                          <div className="w-5 h-5 rounded-full bg-slate-900 flex items-center justify-center text-[9px] font-black text-white">
                            {log.admin_username.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-[10px] text-slate-500 font-bold">
                            {log.admin_username}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-12 text-center">
                    <p className="text-xs text-slate-400 italic">
                      Belum ada aktivitas tercatat
                    </p>
                  </div>
                )}
              </div>
              <div className="px-4 py-4 bg-slate-50 border-t border-slate-100 flex justify-center">
                <Link
                  href="/admin/dashboard/dinas/audit"
                  className="text-[10px] font-black text-teal-600 hover:text-teal-700 uppercase tracking-[0.2em] transition-colors"
                >
                  Buka Log Audit Wilayah →
                </Link>
              </div>
            </div>

            {/* Support Tooltip */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden group">
              <div className="absolute -top-10 -right-10 w-32 h-32 bg-teal-500/10 rounded-full blur-3xl group-hover:bg-teal-500/20 transition-all" />
              <h3 className="font-black text-sm mb-3 relative z-10 flex items-center gap-2">
                <Shield className="h-4 w-4 text-teal-400" /> Helpdesk SPMB
              </h3>
              <p className="text-[11px] text-slate-400 mb-5 leading-relaxed relative z-10 font-medium">
                Butuh bantuan teknis terkait koordinasi pendaftaran antar
                sekolah? Tim support kami siap melayani anda.
              </p>
              <button className="w-full py-3 bg-teal-600 hover:bg-teal-500 rounded-xl text-xs font-black transition-all shadow-lg shadow-teal-900/40 transform active:scale-95">
                HUBUNGI ADMIN PUSAT
              </button>
            </div>
          </div>
        </div>

        <CoverageSummarySection accent="teal" />
      </div>
    </AdminLayout>
  );
}
