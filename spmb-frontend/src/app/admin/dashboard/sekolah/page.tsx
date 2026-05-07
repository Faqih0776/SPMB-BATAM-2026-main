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
  Bell,
  ShieldCheck,
  FileText,
  ArrowRight,
  School,
  Settings,
  BadgeCheck,
  LifeBuoy,
  FileDown,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface JalurQuota {
  idjalur: number;
  nama_jalur: string;
  kuota: number;
  terisi: number;
}

interface RecentRegistration {
  id: number;
  nomor: string;
  no_pendaftaran: string;
  nama: string;
  jalur: string;
  status: string;
  created_at: string;
}

interface SekolahStats {
  total_peserta: number;
  total_pendaftar: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
  kuota: number;
  sisa_kuota: number;
  nama_sekolah: string;
  jalur_quotas: JalurQuota[];
  recent_registrations: RecentRegistration[];
}

export const dynamic = "force-dynamic";

export default function SekolahDashboard() {
  const { token, admin } = useAdminAuth();
  const [stats, setStats] = useState<SekolahStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState("");

  useEffect(() => {
    if (token) {
      fetchStats();
    }
  }, [token]);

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
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah/statistik"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data.data);
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const menuItems = [
    {
      title: "Statistik",
      icon: BarChart3,
      href: "/admin/dashboard/sekolah/statistik",
    },
    {
      title: "Data Peserta",
      icon: GraduationCap,
      href: "/admin/dashboard/sekolah/peserta",
    },
    {
      title: "Verifikasi Berkas",
      icon: ShieldCheck,
      href: "/admin/dashboard/sekolah/verifikasi-jalur",
    },
    {
      title: "Ranking & Seleksi",
      icon: Layers,
      href: "/admin/dashboard/sekolah/ranking",
    },
    {
      title: "Pengumuman",
      icon: Bell,
      href: "/admin/dashboard/sekolah/pengumuman",
    },
    {
      title: "Laporan & Rekap",
      icon: FileText,
      href: "/admin/dashboard/sekolah/laporan",
    },
    {
      title: "Riwayat Aktivitas",
      icon: Clock,
      href: "/admin/dashboard/sekolah/riwayat",
    },
    {
      title: "Pengaduan",
      icon: HelpCircle,
      href: "/admin/dashboard/sekolah/pengaduan",
    },
    {
      title: "Biodata Sekolah",
      icon: Building2,
      href: "/admin/dashboard/sekolah/biodata",
    },
    {
      title: "Kelola Operator",
      icon: Users,
      href: "/admin/dashboard/sekolah/operator",
    },
    {
      title: "Notifikasi",
      icon: MessageCircle,
      href: "/admin/dashboard/sekolah/notifikasi",
    },
    {
      title: "Audit Trail",
      icon: FileSearch,
      href: "/admin/dashboard/sekolah/audit",
    },
    {
      title: "Zonasi Peserta",
      icon: MapPinned,
      href: "/admin/dashboard/sekolah/peserta?tab=map",
    },
    {
      title: "Export Data",
      icon: FileDown,
      href: "/admin/dashboard/sekolah/laporan?tab=export",
    },
    {
      title: "Juknis SPMB",
      icon: BookOpen,
      href: "/juknis",
    },
    {
      title: "Dukungan IT",
      icon: LifeBuoy,
      href: "/kontak",
    },
    {
      title: "Pengaturan Akun",
      icon: Settings,
      href: "/admin/dashboard/sekolah/setting",
    },
  ];

  const totalPeserta = stats?.total_peserta ?? stats?.total_pendaftar ?? 0;
  const kuotaUsedPct = stats && stats.kuota > 0
    ? Math.round(((stats.kuota - (stats.sisa_kuota ?? 0)) / stats.kuota) * 100)
    : 0;

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight uppercase">
              Dashboard {admin?.full_name?.split(" ")[0]}
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm font-bold mt-1 uppercase tracking-tight">
              {new Date().toLocaleDateString("id-ID", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
          <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end bg-slate-50 p-3 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-right">
              <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Waktu Sistem</p>
              <p className="text-sm sm:text-base font-black text-slate-900 font-mono">
                {currentTime.toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div className="text-right">
              <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Lokasi</p>
              <p className="text-xs sm:text-sm font-black text-blue-600 uppercase tracking-tight">
                {location || "Mencari..."}
              </p>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { label: "Total Pendaftar", value: totalPeserta, icon: Users, color: "blue", bg: "bg-blue-50", text: "text-blue-600", border: "border-blue-100" },
            { label: "Pending", value: stats?.pending_verifikasi || 0, icon: Clock, color: "amber", bg: "bg-amber-50", text: "text-amber-600", border: "border-amber-100" },
            { label: "Berkas Lolos", value: stats?.diterima || 0, icon: CheckCircle, color: "emerald", bg: "bg-emerald-50", text: "text-emerald-600", border: "border-emerald-100" },
            { label: "Sisa Kuota", value: stats?.sisa_kuota || 0, icon: School, color: "violet", bg: "bg-violet-50", text: "text-violet-600", border: "border-violet-100" },
          ].map((item) => (
            <div key={item.label} className={`bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm hover:shadow-md transition-all group`}>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className={`h-10 w-10 sm:h-12 sm:w-12 rounded-xl ${item.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <item.icon className={`h-5 w-5 sm:h-6 sm:w-6 ${item.text}`} />
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-none">
                    {item.value.toLocaleString()}
                  </p>
                  <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase mt-1.5 tracking-widest">{item.label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Capacity Progress */}
        <div className="bg-white rounded-2xl sm:rounded-[2rem] p-4 sm:p-8 border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Utilisasi Kapasitas</h3>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">Alokasi Kuota Sekolah</p>
              </div>
            </div>
            <Badge className="bg-indigo-600 text-white font-black text-xs h-8 px-4 shadow-lg shadow-indigo-100 uppercase tracking-widest w-fit">
              {kuotaUsedPct}% Terpakai
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-8">
            {[
              { label: "Total Kuota", value: stats?.kuota || 0, color: "text-slate-800", bg: "bg-slate-50" },
              { label: "Terisi", value: stats?.diterima || 0, color: "text-blue-600", bg: "bg-blue-50" },
              { label: "Sisa Slot", value: stats?.sisa_kuota || 0, color: "text-emerald-600", bg: "bg-emerald-50" },
              { label: "Ditolak", value: stats?.ditolak || 0, color: "text-rose-600", bg: "bg-rose-50" },
            ].map((box) => (
              <div key={box.label} className={`${box.bg} p-4 rounded-xl sm:rounded-2xl border border-slate-100 text-center shadow-sm`}>
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">{box.label}</p>
                <p className={`text-xl sm:text-2xl font-black ${box.color}`}>{box.value.toLocaleString("id-ID")}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
             <div className="flex justify-between text-xs font-black uppercase tracking-widest text-slate-400">
               <span>Pemanfaatan Kuota</span>
               <span className="text-slate-900">{kuotaUsedPct}%</span>
             </div>
             <div className="h-3 sm:h-4 bg-slate-100 rounded-full overflow-hidden shadow-inner">
               <div
                 className="h-full bg-indigo-500 rounded-full transition-all duration-1000 shadow-sm"
                 style={{ width: `${kuotaUsedPct}%` }}
               />
             </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20">
          {/* Menu Items */}
          <div className="col-span-1 lg:col-span-8 space-y-6">
            <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
                <Zap className="h-4 w-4 text-orange-500" />
                <h2 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Navigasi Utama</h2>
              </div>
              <div className="p-4 sm:p-8">
                <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-3">
                  {menuItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl border border-slate-200 bg-white hover:bg-blue-50/50 hover:border-blue-300 transition-all group shadow-sm text-center"
                      >
                        <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-slate-50 flex items-center justify-center mb-2 group-hover:bg-blue-600 group-hover:text-white transition-all group-hover:scale-105">
                          <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 group-hover:text-white transition-colors" />
                        </div>
                        <span className="text-[9px] sm:text-[10px] font-black text-slate-700 uppercase tracking-tight leading-tight">
                          {item.title}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="col-span-1 lg:col-span-4 space-y-6">
            {/* Quick Stats per Jalur */}
            <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <h2 className="font-black text-slate-900 text-sm uppercase tracking-tight">Kapasitas Jalur</h2>
                <BadgeCheck className="h-4 w-4 text-blue-500" />
              </div>
              <div className="p-5 sm:p-8 space-y-5">
                {stats?.jalur_quotas && stats.jalur_quotas.length > 0 ? (
                  stats.jalur_quotas.map((jq) => {
                    const pct = jq.kuota > 0 ? (jq.terisi / jq.kuota) * 100 : 0;
                    return (
                      <div key={jq.idjalur} className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-black text-slate-700 uppercase tracking-tight truncate mr-2">{jq.nama_jalur}</span>
                          <span className="text-slate-400 font-black tabular-nums shrink-0">{jq.terisi}/{jq.kuota}</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden shadow-inner">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${
                              pct > 90 ? "bg-rose-500" : pct > 70 ? "bg-amber-500" : "bg-blue-600"
                            }`}
                            style={{ width: `${Math.min(pct, 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-6">
                    <Database className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Data Jalur Kosong</p>
                  </div>
                )}
              </div>
            </div>

            {/* Recent Registrations */}
            <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <h2 className="font-black text-slate-900 text-sm uppercase tracking-tight">Pendaftar Terbaru</h2>
                <Link href="/admin/dashboard/sekolah/peserta" className="text-[10px] font-black text-blue-600 hover:text-blue-700 flex items-center gap-1 uppercase tracking-widest">
                  Semua <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {stats?.recent_registrations && stats.recent_registrations.length > 0 ? (
                  stats.recent_registrations.slice(0, 5).map((reg) => (
                    <Link
                      key={reg.id}
                      href={`/admin/dashboard/sekolah/peserta/${reg.id}`}
                      className="flex items-center gap-4 p-4 sm:p-5 hover:bg-slate-50/80 transition-all group"
                    >
                      <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center text-xs font-black text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all shrink-0">
                        {(reg.nama || "P").substring(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-black text-slate-900 text-xs uppercase tracking-tight truncate">{reg.nama}</p>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">{reg.no_pendaftaran}</p>
                      </div>
                      <Badge className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-lg shrink-0 ${
                        reg.status?.toUpperCase() === "DITERIMA" ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                        reg.status?.toUpperCase() === "DITOLAK" ? "bg-rose-50 text-rose-600 border-rose-100" :
                        reg.status?.toUpperCase() === "REVISI" ? "bg-amber-50 text-amber-600 border-amber-100" :
                        "bg-amber-50 text-amber-600 border-amber-100"
                      }`}>
                        {reg.status || "PENDING"}
                      </Badge>
                    </Link>
                  ))
                ) : (
                  <div className="p-10 text-center">
                    <Users className="w-12 h-12 text-slate-100 mx-auto mb-3" />
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Belum Ada Antrian</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <CoverageSummarySection accent="blue" />
      </div>
    </AdminLayout>
  );
}
