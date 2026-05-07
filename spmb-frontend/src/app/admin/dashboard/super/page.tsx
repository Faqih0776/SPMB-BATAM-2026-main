"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { CoverageSummarySection } from "@/components/admin/coverage-summary-section";
import { RegistrationChart } from "@/components/admin/registration-chart";
import {
  Users,
  Building2,
  GraduationCap,
  Shield,
  FileCheck,
  Activity,
  HardDrive,
  TrendingUp,
  BarChart3,
  Download,
  Layers,
  FileSearch,
  Database,
  CheckCircle,
  Clock,
  Calendar,
  AlertTriangle,
  ChevronRight,
  MoreHorizontal,
  FolderOpen,
  QrCode,
  BookOpen,
  Video,
  Link as LinkIcon,
  HelpCircle,
  Zap,
  Bot as BotIcon,
  MessageCircle,
  MapPinned,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface SystemStats {
  total_admins: number;
  admin_sekolah: number;
  admin_dinas: number;
  admin_superadmin: number;
  total_sekolah_sd: number;
  total_sekolah_smp: number;
  total_peserta_sd: number;
  total_peserta_smp: number;
  daya_tampung_sd: number;
  daya_tampung_smp: number;
  sisa_daya_tampung_sd: number;
  sisa_daya_tampung_smp: number;
  diterima_sd: number;
  diterima_smp: number;
}

interface AuditLog {
  id: number;
  action: string;
  admin_username: string;
  created_at: string;
}

interface HealthStatus {
  status: string;
  services: {
    database: { status: string; latency: number };
    redis: { status: string; latency: number };
    storage: { status: string; usage: string };
  };
}

export const dynamic = "force-dynamic";

export default function SuperAdminDashboard() {
  const { token, admin } = useAdminAuth();
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [activities, setActivities] = useState<AuditLog[]>([]);
  const [activityPage, setActivityPage] = useState(1);
  const [activityLimit, setActivityLimit] = useState(5);
  const [activityTotalPages, setActivityTotalPages] = useState(1);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState("");

  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchActivities(activityPage, activityLimit);
    }
  }, [activityPage, activityLimit, token]);

  const fetchData = async () => {
    setLoading(true);
    await Promise.all([fetchStats(), fetchActivities(1), fetchHealth()]);
    setLoading(false);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 2000);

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

  const fetchStats = async () => {
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/statistik"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data.data);
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const fetchActivities = async (page: number = 1, limit: number = 5) => {
    setLoadingActivities(true);
    try {
      const res = await fetch(getApiUrl(`api/v1/admin/super/audit-logs?page=${page}&limit=${limit}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setActivities(data.data || []);
        setActivityTotalPages(data.totalPages || 1);
      }
    } catch (error) {
      console.error("Error fetching activities:", error);
    } finally {
      setLoadingActivities(false);
    }
  };

  const fetchHealth = async () => {
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/health"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setHealth(data.data);
      }
    } catch (error) {
      console.error("Error fetching health:", error);
    }
  };

  const menuItems = [
    {
      title: "Master Data",
      icon: Database,
      href: "/admin/dashboard/super/master-data",
      color: "bg-indigo-50 text-indigo-600",
    },
    {
      title: "Manage Sekolah",
      icon: Building2,
      href: "/admin/dashboard/super/manage-sekolah",
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Cakupan Kelurahan",
      icon: MapPinned,
      href: "/admin/dashboard/super/cakupan-kelurahan",
      color: "bg-cyan-50 text-cyan-600",
    },
    {
      title: "Manage Jalur",
      icon: Layers,
      href: "/admin/dashboard/super/manage-jalur",
      color: "bg-teal-50 text-teal-600",
    },
    {
      title: "Manage Berkas",
      icon: FolderOpen,
      href: "/admin/dashboard/super/manage-berkas",
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Manage CMS Info",
      icon: Calendar,
      href: "/admin/dashboard/super/manage-cms",
      color: "bg-green-50 text-green-600",
    },
    {
      title: "Kelola Tautan",
      icon: LinkIcon,
      href: "/admin/dashboard/super/manage-links",
      color: "bg-lime-50 text-lime-600",
    },
    {
      title: "Juknis SPMB",
      icon: BookOpen,
      href: "/admin/dashboard/super/manage-cms?tab=juknis",
      color: "bg-violet-50 text-violet-600",
    },
    {
      title: "Kelola FAQ",
      icon: HelpCircle,
      href: "/admin/dashboard/super/manage-cms?tab=faq",
      color: "bg-purple-50 text-purple-600",
    },
    {
      title: "Video Sambutan",
      icon: Video,
      href: "/admin/dashboard/super/manage-greeting",
      color: "bg-pink-50 text-pink-600",
    },
    {
      title: "Cek Aduan",
      icon: MessageCircle,
      href: "/admin/dashboard/super/aduan",
      color: "bg-rose-50 text-rose-600",
    },
    {
      title: "Pengaturan Akun",
      icon: Shield,
      href: "/admin/dashboard/super/manage-admins",
      color: "bg-orange-50 text-orange-600",
    },
    {
      title: "Data Peserta",
      icon: GraduationCap,
      href: "/admin/dashboard/super/peserta",
      color: "bg-amber-50 text-amber-600",
    },
    {
      title: "Data Sekolah",
      icon: Building2,
      href: "/admin/dashboard/super/sekolah",
      color: "bg-yellow-50 text-yellow-600",
    },
    {
      title: "Laporan",
      icon: BarChart3,
      href: "/admin/dashboard/super/reports",
      color: "bg-red-50 text-red-600",
    },
    {
      title: "Export",
      icon: Download,
      href: "/admin/dashboard/super/export",
      color: "bg-red-50 text-red-600",
    },
    {
      title: "Bulk Actions",
      icon: Zap,
      href: "/admin/dashboard/super/bulk-actions",
      color: "bg-yellow-50 text-yellow-600",
    },
    {
      title: "AI Berkas Analis",
      icon: BotIcon,
      href: "/admin/dashboard/super/ai-berkas",
      color: "bg-fuchsia-50 text-fuchsia-600",
    },
    {
      title: "WhatsApp Gateway",
      icon: MessageCircle,
      href: "/admin/dashboard/super/whatsapp",
      color: "bg-green-50 text-green-600",
    },
    {
      title: "Audit Logs",
      icon: FileSearch,
      href: "/admin/dashboard/super/audit-logs",
      color: "bg-slate-100 text-slate-600",
    },
    {
      title: "Backup",
      icon: HardDrive,
      href: "/admin/dashboard/super/backup",
      color: "bg-cyan-50 text-cyan-600",
    },
    {
      title: "Health",
      icon: Activity,
      href: "/admin/dashboard/super/health",
      color: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Selamat Datang, {admin?.full_name?.split(" ")[0]}
            </h1>
            <p className="text-slate-500 text-sm">
              {new Date().toLocaleDateString("id-ID", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-500">Waktu</p>
              <p className="text-lg font-semibold font-mono">
                {currentTime.toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div className="text-right">
              <p className="text-xs text-slate-500">Lokasi</p>
              <p className="text-sm font-semibold capitalize">
                {location || "Loading..."}
              </p>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <div className="bg-white rounded-xl p-5 border border-slate-300 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-blue-50 flex items-center justify-center">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? (
                    <span className="inline-block h-6 w-12 bg-slate-100 rounded animate-pulse" />
                  ) : (
                    stats?.total_admins || 0
                  )}
                </p>
                <p className="text-xs text-slate-500">Total Admin</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-5 border border-slate-300 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center">
                <Building2 className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? (
                    <span className="inline-block h-6 w-12 bg-slate-100 rounded animate-pulse" />
                  ) : (
                    stats?.total_sekolah_sd || 0
                  )}
                </p>
                <p className="text-xs text-slate-500">Sekolah SD</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-5 border border-slate-300 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-violet-50 flex items-center justify-center">
                <GraduationCap className="h-6 w-6 text-violet-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? (
                    <span className="inline-block h-6 w-12 bg-slate-100 rounded animate-pulse" />
                  ) : (
                    stats?.total_sekolah_smp || 0
                  )}
                </p>
                <p className="text-xs text-slate-500">Sekolah SMP</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-5 border border-slate-300 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-teal-50 flex items-center justify-center">
                <Users className="h-6 w-6 text-teal-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? (
                    <span className="inline-block h-6 w-12 bg-slate-100 rounded animate-pulse" />
                  ) : (
                    (stats?.total_peserta_sd || 0) +
                      (stats?.total_peserta_smp || 0)
                  )}
                </p>
                <p className="text-xs text-slate-500">Total Peserta</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-5 border border-slate-300 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-orange-50 flex items-center justify-center">
                <BarChart3 className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? (
                    <span className="inline-block h-6 w-12 bg-slate-100 rounded animate-pulse" />
                  ) : (
                    ((stats?.diterima_sd || 0) + (stats?.diterima_smp || 0))
                  )}
                </p>
                <p className="text-xs text-slate-500">Diterima</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-5 border border-slate-300 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-rose-50 flex items-center justify-center">
                <AlertTriangle className="h-6 w-6 text-rose-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {loading ? (
                    <span className="inline-block h-6 w-12 bg-slate-100 rounded animate-pulse" />
                  ) : (
                    (stats?.daya_tampung_sd || 0) +
                      (stats?.daya_tampung_smp || 0) -
                      ((stats?.diterima_sd || 0) + (stats?.diterima_smp || 0))
                  )}
                </p>
                <p className="text-xs text-slate-500">Sisa Kuota</p>
              </div>
            </div>
          </div>
        </div>

        {/* Capacity Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-6 border border-slate-300 shadow-md flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 mb-4 flex items-center gap-2 text-lg">
              <Building2 className="h-6 w-6 text-blue-500" />
              Kapasitas SD Keseluruhan
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Total Kuota
                </span>
                <span className="text-2xl font-black text-slate-800">
                  {loading
                    ? "..."
                    : (stats?.daya_tampung_sd || 0).toLocaleString("id-ID")}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Terisi
                </span>
                <span className="text-2xl font-black text-blue-600">
                  {loading ? "..." : (stats?.diterima_sd || 0).toLocaleString("id-ID")}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Sisa
                </span>
                <span className="text-2xl font-black text-emerald-600">
                  {loading
                    ? "..."
                    : (stats?.sisa_daya_tampung_sd || 0).toLocaleString("id-ID")}
                </span>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-slate-300 shadow-md flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 mb-4 flex items-center gap-2 text-lg">
              <Building2 className="h-6 w-6 text-violet-500" />
              Kapasitas SMP Keseluruhan
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Total Kuota
                </span>
                <span className="text-2xl font-black text-slate-800">
                  {loading
                    ? "..."
                    : (stats?.daya_tampung_smp || 0).toLocaleString("id-ID")}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Terisi
                </span>
                <span className="text-2xl font-black text-blue-600">
                  {loading ? "..." : (stats?.diterima_smp || 0).toLocaleString("id-ID")}
                </span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl flex flex-col items-center justify-center text-center border border-slate-100">
                <span className="text-[10px] text-slate-500 font-black mb-2 uppercase tracking-widest">
                  Sisa
                </span>
                <span className="text-2xl font-black text-emerald-600">
                  {loading
                    ? "..."
                    : (stats?.sisa_daya_tampung_smp || 0).toLocaleString("id-ID")}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-12 gap-6">
          {/* Left Column - Menu (8 cols) */}
          <div className="col-span-8 space-y-6">
            <div className="bg-white rounded-xl border border-slate-300 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-2 h-full bg-teal-500" />
              <div className="p-5 border-b border-slate-300 bg-slate-50/50">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-teal-600" /> Manajemen
                  Sistem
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

            {/* Charts */}
            {stats && !loading && (
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-4">
                    <div className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                      Statistik
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                      <BarChart3 className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-800">Distribusi Sekolah</h2>
                      <p className="text-xs text-slate-500">Perbandingan SD dan SMP</p>
                    </div>
                  </div>
                  <RegistrationChart
                    title=""
                    data={[
                      { name: "SD", value: stats.total_sekolah_sd },
                      { name: "SMP", value: stats.total_sekolah_smp },
                    ]}
                    type="pie"
                    className="border-0 shadow-none p-0"
                  />
                </div>
                <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-4">
                    <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                      Admin
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                      <Users className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-800">Distribusi Admin</h2>
                      <p className="text-xs text-slate-500">Per peran administrasi</p>
                    </div>
                  </div>
                  <RegistrationChart
                    title=""
                    data={[
                      { name: "Sekolah", value: stats.admin_sekolah },
                      { name: "Dinas", value: stats.admin_dinas },
                      { name: "Super", value: stats.admin_superadmin },
                    ]}
                    type="bar"
                    className="border-0 shadow-none p-0"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Sidebar (4 cols) */}
          <div className="col-span-12 lg:col-span-4 space-y-6">
            {/* System Status */}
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
                    <span className="text-slate-600">Database</span>
                    <span className={`flex items-center gap-1 ${health?.services?.database?.status === 'up' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      <div className={`h-1.5 w-1.5 rounded-full ${health?.services?.database?.status === 'up' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                      {health?.services?.database?.status === 'up' ? 'ONLINE' : 'OFFLINE'}
                    </span>
                  </div>
                  <Progress
                    value={health?.services?.database?.status === 'up' ? 100 : 0}
                    className="h-2 bg-slate-100 shadow-inner"
                  />
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                    <span className="text-slate-600">Redis Cache</span>
                    <span className={`flex items-center gap-1 ${health?.services?.redis?.status === 'up' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      <div className={`h-1.5 w-1.5 rounded-full ${health?.services?.redis?.status === 'up' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                      {health?.services?.redis?.status === 'up' ? 'RUNNING' : 'DOWN'}
                    </span>
                  </div>
                  <Progress
                    value={health?.services?.redis?.status === 'up' ? 100 : 0}
                    className="h-2 bg-slate-100 shadow-inner"
                  />
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                    <span className="text-slate-600">Storage Usage</span>
                    <span className="text-slate-600">
                      {health?.services?.storage?.usage || '0%'}
                    </span>
                  </div>
                  <Progress
                    value={parseInt(health?.services?.storage?.usage || '0')}
                    className="h-2 bg-slate-100 shadow-inner"
                  />
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                    <span className="text-slate-600">API Gateway</span>
                    <span className="text-emerald-600 flex items-center gap-1">
                      <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> STABLE
                    </span>
                  </div>
                  <Progress value={100} className="h-2 bg-slate-100 shadow-inner" />
                </div>
              </div>
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 font-bold">
                    LATENCY
                  </span>
                  <span className="text-sm font-black text-slate-700">
                    {health?.services?.database?.latency || 0}ms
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

            {/* Recent Activity */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-300 flex items-center gap-2 bg-[#0f172a] text-white">
                <Activity className="h-4 w-4 text-teal-400" />
                <h2 className="font-bold text-sm">Aktivitas Terkini</h2>
              </div>
              <div className="p-5 space-y-4">
                {loadingActivities ? (
                  <div className="py-8 text-center text-slate-300">...</div>
                ) : activities.length > 0 ? (
                  <>
                    <div className="divide-y divide-slate-100 -mx-5 -my-5">
                      {activities.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className="p-4 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[9px] font-black text-teal-600 uppercase tracking-tight bg-teal-50 px-2 py-0.5 rounded-full border border-teal-100">
                              {item.action}
                            </span>
                            <span className="text-[9px] text-slate-400 font-bold whitespace-nowrap">
                              {new Date(item.created_at).toLocaleTimeString(
                                "id-ID",
                                { hour: "2-digit", minute: "2-digit" },
                              )}
                            </span>
                          </div>
                          <p className="text-xs text-slate-800 font-bold mt-2 leading-relaxed">
                            Admin <span className="text-slate-600">{item.admin_username}</span> melakukan aksi
                          </p>
                          <div className="flex items-center gap-2 mt-3">
                            <div className="w-5 h-5 rounded-full bg-slate-900 flex items-center justify-center text-[9px] font-black text-white">
                              {item.admin_username.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-[10px] text-slate-500 font-bold">
                              {item.admin_username}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-100 -mx-5 -mb-5 px-5 py-4 bg-slate-50">
                      <div className="flex items-center gap-2">
                        <select
                          value={activityLimit}
                          onChange={(e) => {
                            setActivityLimit(Number(e.target.value));
                            setActivityPage(1);
                          }}
                          className="text-[10px] border border-slate-300 rounded px-2 py-1 bg-white text-slate-600 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
                        >
                          <option value={5}>5 / hal</option>
                          <option value={10}>10 / hal</option>
                          <option value={15}>15 / hal</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setActivityPage(prev => Math.max(1, prev - 1))}
                          disabled={activityPage === 1 || loadingActivities}
                          className="p-1 hover:bg-slate-200 rounded disabled:opacity-30 transition-colors"
                        >
                          <ChevronRight className="h-4 w-4 rotate-180" />
                        </button>
                        <span className="text-[10px] text-slate-600 font-bold">
                          {activityPage} / {activityTotalPages}
                        </span>
                        <button
                          onClick={() => setActivityPage(prev => Math.min(activityTotalPages, prev + 1))}
                          disabled={activityPage === activityTotalPages || loadingActivities}
                          className="p-1 hover:bg-slate-200 rounded disabled:opacity-30 transition-colors"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-12 text-slate-400 text-xs italic">
                    Belum ada aktivitas tercatat
                  </div>
                )}
              </div>
              <div className="px-4 py-4 bg-slate-50 border-t border-slate-100 flex justify-center">
                <Link
                  href="/admin/dashboard/super/audit-logs"
                  className="text-[10px] font-black text-teal-600 hover:text-teal-700 uppercase tracking-[0.2em] transition-colors"
                >
                  Buka Log Audit Lengkap →
                </Link>
              </div>
            </div>
          </div>
        </div>

        <CoverageSummarySection accent="teal" />
      </div>
    </AdminLayout>
  );
}
