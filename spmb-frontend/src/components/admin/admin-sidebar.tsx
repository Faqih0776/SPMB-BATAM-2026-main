"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Database,
  GraduationCap,
  Building2,
  Settings,
  LogOut,
  Home,
  FileText,
  BarChart3,
  Download,
  Layers,
  FileSearch,
  ShieldCheck,
  Activity,
  HardDrive,
  MessageCircle,
  QrCode,
  FolderOpen,
  Calendar,
  Video,
  HelpCircle,
  UserPlus,
  Bot as BotIcon,
  Zap,
  BookOpen,
  MessageSquare,
  FileBarChart,
  GitCompare,
  ClipboardList,
  TrendingUp,
  Users,
  School,
  Link as LinkIcon,
  Trophy,
  Megaphone,
  Lock,
} from "lucide-react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";

interface JalurItem {
  idjalur: number;
  nama_jalur: string;
}

export default function AdminSidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { admin, logout, token } = useAdminAuth();
  const [jalurList, setJalurList] = useState<JalurItem[]>([]);

  useEffect(() => {
    if (!token || (admin?.role !== "sekolah" && admin?.role !== "kepala_sekolah")) return;
    fetch(`${process.env.NEXT_PUBLIC_API_URL || ""}/api/v1/admin/sekolah/jalur`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => { if (d.status) setJalurList(d.data || []); })
      .catch(() => {});
  }, [token, admin?.role]);

  const isActive = (path: string, exact = false) => {
    if (exact) {
      if (path.includes("?")) {
        const [basePath, query] = path.split("?");
        const params = new URLSearchParams(query);
        const allParamsMatch = Array.from(params.entries()).every(
          ([key, value]) => searchParams.get(key) === value
        );
        return pathname === basePath && allParamsMatch;
      }
      return pathname === path;
    }

    if (path === "/admin") {
      return (
        pathname === "/admin" ||
        pathname === "/admin/dashboard" ||
        pathname === "/admin/dashboard/super" ||
        pathname === "/admin/dashboard/dinas" ||
        pathname === "/admin/dashboard/sekolah"
      );
    }
    return pathname.startsWith(path);
  };

  return (
    <aside className="w-64 bg-slate-900 text-white flex flex-col">
      {/* Logo */}
      <div className="p-6 border-b border-slate-800">
        <Link href="/admin" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg">SPMB Admin</h1>
            <p className="text-xs text-slate-400">Sistem Penerimaan</p>
          </div>
        </Link>
      </div>

      {/* User Info */}
      {admin && (
        <div className="p-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{admin.username}</p>
              <p className="text-xs text-slate-400 capitalize">{admin.role}</p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        <Link
          href="/admin"
          className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin") ? "bg-blue-600" : "hover:bg-slate-800"
            }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="font-medium">Dashboard</span>
        </Link>

        {/* Menu Admin Dashboard - hanya untuk superadmin */}
        {admin?.role === "superadmin" && (
          <div className="pt-2 space-y-1">
            <p className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Menu Utama
            </p>

            <Link
              href="/admin/dashboard/super/master-data"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/master-data")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Database className="w-5 h-5" />
              <span className="font-medium">Master Data</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-sekolah"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/manage-sekolah")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Building2 className="w-5 h-5" />
              <span className="font-medium">Manage Sekolah</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-jalur"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/manage-jalur")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Layers className="w-5 h-5" />
              <span className="font-medium">Manage Jalur</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-berkas"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/manage-berkas")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <FolderOpen className="w-5 h-5" />
              <span className="font-medium">Manage Berkas</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-menu"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/manage-menu")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <QrCode className="w-5 h-5" />
              <span className="font-medium">Kelola Menu Web</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-cms"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${pathname === "/admin/dashboard/super/manage-cms" && !searchParams.get("tab")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Calendar className="w-5 h-5" />
              <span className="font-medium">Manage CMS Info</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-cms?tab=juknis"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${pathname === "/admin/dashboard/super/manage-cms" && searchParams.get("tab") === "juknis"
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <BookOpen className="w-5 h-5 text-amber-400" />
              <span className="font-medium">Juknis SPMB</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-cms?tab=faq"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${pathname === "/admin/dashboard/super/manage-cms" && searchParams.get("tab") === "faq"
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <HelpCircle className="w-5 h-5 text-purple-400" />
              <span className="font-medium">Kelola FAQ</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-greeting"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/manage-greeting")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Video className="w-5 h-5" />
              <span className="font-medium">Video Sambutan</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-cms?tab=video-tutorial"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${pathname === "/admin/dashboard/super/manage-cms" && searchParams.get("tab") === "video-tutorial"
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Video className="w-5 h-5 text-red-400" />
              <span className="font-medium">Video Tutorial</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-cms?tab=informasi"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${(pathname === "/admin/dashboard/super/manage-cms" && (searchParams.get("tab") === "informasi" || searchParams.get("tab") === "information"))
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <FileText className="w-5 h-5 text-green-400" />
              <span className="font-medium">Informasi / Berita</span>
            </Link>

            <Link
              href="/admin/dashboard/super/pengaduan"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/pengaduan")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <MessageSquare className="w-5 h-5 text-orange-400" />
              <span className="font-medium">Pusat Pengaduan</span>
            </Link>

            <Link
              href="/admin/dashboard/super/manage-admins"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/manage-admins")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span className="font-medium">Pengaturan Akun</span>
            </Link>

            <p className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider mt-4">
              Data & Laporan
            </p>

            <Link
              href="/admin/dashboard/super/peserta"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/peserta")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <GraduationCap className="w-5 h-5" />
              <span className="font-medium">Data Peserta</span>
            </Link>

            <Link
              href="/admin/dashboard/super/unverified-otp"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/unverified-otp")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <UserPlus className="w-5 h-5" />
              <span className="font-medium">Verifikasi Akun</span>
            </Link>

            <Link
              href="/admin/dashboard/super/sekolah"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/sekolah")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <FileText className="w-5 h-5" />
              <span className="font-medium">Data Sekolah</span>
            </Link>

            <Link
              href="/admin/dashboard/super/reports"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/reports")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <BarChart3 className="w-5 h-5" />
              <span className="font-medium">Laporan & Analytics</span>
            </Link>

            <Link
              href="/admin/dashboard/super/export"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/export")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Download className="w-5 h-5" />
              <span className="font-medium">Export Data</span>
            </Link>

            <Link
              href="/admin/dashboard/super/bulk-actions"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/bulk-actions")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Zap className="w-5 h-5 text-amber-400" />
              <span className="font-medium text-amber-50">Bulk Actions</span>
            </Link>

            <Link
              href="/admin/dashboard/super/ranking"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/ranking")
                ? "bg-amber-500"
                : "hover:bg-slate-800"
                }`}
            >
              <Trophy className="w-5 h-5 text-amber-400" />
              <span className="font-medium">Ranking Peserta</span>
            </Link>

            <Link
              href="/admin/dashboard/super/audit-logs"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/audit-logs")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <FileSearch className="w-5 h-5" />
              <span className="font-medium">Audit Logs</span>
            </Link>

            <Link
              href="/admin/dashboard/super/ai-berkas"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/ai-berkas")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <BotIcon className="w-5 h-5 text-blue-400" />
              <span className="font-medium">AI Berkas Analis</span>
            </Link>

            <Link
              href="/admin/dashboard/super/whatsapp"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/whatsapp")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <MessageCircle className="w-5 h-5 text-emerald-400" />
              <span className="font-medium">WhatsApp Gateway</span>
            </Link>

            <p className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider mt-4">
              System
            </p>

            <Link
              href="/admin/dashboard/super/manage-links"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/manage-links")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <LinkIcon className="w-5 h-5" />
              <span className="font-medium">Kelola Tautan</span>
            </Link>

            <Link
              href="/admin/dashboard/super/backup"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/backup")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <HardDrive className="w-5 h-5" />
              <span className="font-medium">Backup</span>
            </Link>

            <Link
              href="/admin/dashboard/super/health"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/super/health")
                ? "bg-blue-600"
                : "hover:bg-slate-800"
                }`}
            >
              <Activity className="w-5 h-5" />
              <span className="font-medium">Health</span>
            </Link>
          </div>
        )}

        {/* Menu untuk Dinas */}
        {admin?.role === "dinas" && (
          <div className="pt-2 space-y-1">
            <p className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Dinas Menu
            </p>

            <Link
              href="/admin/dashboard/dinas/statistik"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/statistik") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <BarChart3 className="w-5 h-5 text-teal-400" />
              <span className="font-medium">Statistik Wilayah</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/sekolah"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/sekolah") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <Building2 className="w-5 h-5" />
              <span className="font-medium">Data Sekolah</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/peserta"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/peserta") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <Users className="w-5 h-5" />
              <span className="font-medium">Data Peserta</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/laporan-jalur"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/laporan-jalur") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <FileBarChart className="w-5 h-5 text-emerald-400" />
              <span className="font-medium">Laporan Jalur</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/comparison"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/comparison") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <GitCompare className="w-5 h-5 text-amber-400" />
              <span className="font-medium">Bandingkan Sekolah</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/pengaduan"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/pengaduan") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <MessageSquare className="w-5 h-5" />
              <span className="font-medium">Cek Pengaduan</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/ranking"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/ranking") ? "bg-amber-500" : "hover:bg-slate-800"}`}
            >
              <Trophy className="w-5 h-5 text-amber-400" />
              <span className="font-medium">Ranking Peserta</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/audit"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/audit") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <ClipboardList className="w-5 h-5 text-slate-400" />
              <span className="font-medium">Audit Trail</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/manage-sekolah"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/manage-sekolah") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <Building2 className="w-5 h-5 text-blue-400" />
              <span className="font-medium">Manage Sekolah</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/manage-jalur"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/manage-jalur") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <Layers className="w-5 h-5 text-indigo-400" />
              <span className="font-medium">Manage Jalur</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/manage-berkas"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/manage-berkas") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <FolderOpen className="w-5 h-5 text-amber-400" />
              <span className="font-medium">Manage Berkas</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/master-data"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/master-data") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <Database className="w-5 h-5 text-slate-400" />
              <span className="font-medium">Master Data</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/manage-cms"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/manage-cms") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <Calendar className="w-5 h-5 text-emerald-400" />
              <span className="font-medium">Manage CMS Info</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/whatsapp"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/whatsapp") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <MessageCircle className="w-5 h-5 text-green-400" />
              <span className="font-medium">WhatsApp Gateway</span>
            </Link>

            <Link
              href="/admin/dashboard/dinas/export"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/dinas/export") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <Download className="w-5 h-5" />
              <span className="font-medium">Export Data</span>
            </Link>
          </div>
        )}

        {/* Menu untuk Sekolah & Kepala Sekolah */}
        {(admin?.role === "sekolah" || admin?.role === "kepala_sekolah") && (
          <div className="pt-2 space-y-1">
            <p className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              {admin?.role === "kepala_sekolah" ? "Kepala Sekolah Menu" : "Sekolah Menu"}
            </p>

            <Link
              href="/admin/dashboard/sekolah/peserta"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/peserta") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <Users className="w-5 h-5" />
              <span className="font-medium">Data Peserta</span>
            </Link>

            <Link
              href="/admin/dashboard/sekolah/statistik"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/statistik") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <BarChart3 className="w-5 h-5" />
              <span className="font-medium">Statistik Sekolah</span>
            </Link>

            <Link
              href="/admin/dashboard/sekolah/laporan"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/laporan") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <FileText className="w-5 h-5" />
              <span className="font-medium">Laporan Kelulusan</span>
            </Link>

            <Link
              href="/admin/dashboard/sekolah/riwayat"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/riwayat") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <FileSearch className="w-5 h-5 text-amber-400" />
              <span className="font-medium">Riwayat Verifikasi</span>
            </Link>

            <Link
              href="/admin/dashboard/sekolah/ranking"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/ranking") ? "bg-amber-500" : "hover:bg-slate-800"}`}
            >
              <Trophy className="w-5 h-5 text-amber-400" />
              <span className="font-medium">Ranking Peserta</span>
            </Link>

            {jalurList.length > 0 && (
              <div>
                <p className="px-4 pt-3 pb-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                  Verifikasi per Jalur
                </p>
                {jalurList.map((j) => (
                  <Link
                    key={j.idjalur}
                    href={`/admin/dashboard/sekolah/verifikasi-jalur/${j.idjalur}`}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors text-sm ${
                      isActive(`/admin/dashboard/sekolah/verifikasi-jalur/${j.idjalur}`)
                        ? "bg-blue-600"
                        : "hover:bg-slate-800"
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-blue-400 flex-shrink-0" />
                    <span className="font-medium truncate">{j.nama_jalur}</span>
                  </Link>
                ))}
              </div>
            )}

            <Link
              href="/admin/dashboard/sekolah/audit"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/audit") ? "bg-slate-600" : "hover:bg-slate-800"}`}
            >
              <ClipboardList className="w-5 h-5 text-slate-400" />
              <span className="font-medium">Audit Log</span>
            </Link>

            <Link
              href="/admin/dashboard/sekolah/setting"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/setting") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <School className="w-5 h-5 text-blue-400" />
              <span className="font-medium">Profil Sekolah</span>
            </Link>

            <Link
              href="/admin/dashboard/sekolah/notifikasi"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/notifikasi") ? "bg-blue-600" : "hover:bg-slate-800"}`}
            >
              <MessageCircle className="w-5 h-5 text-emerald-400" />
              <span className="font-medium">Notifikasi</span>
            </Link>

            {admin?.role === "kepala_sekolah" && (
              <Link
                href="/admin/dashboard/sekolah/penetapan"
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/penetapan") ? "bg-amber-600" : "hover:bg-slate-800"}`}
              >
                <Lock className="w-5 h-5 text-amber-400" />
                <span className="font-medium">Penetapan Kelulusan</span>
              </Link>
            )}

            {admin?.role === "kepala_sekolah" && (
              <Link
                href="/admin/dashboard/sekolah/pengumuman"
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/pengumuman") ? "bg-emerald-600" : "hover:bg-slate-800"}`}
              >
                <Megaphone className="w-5 h-5 text-emerald-300" />
                <span className="font-medium">Pengumuman</span>
              </Link>
            )}

            {admin?.role === "kepala_sekolah" && (
              <Link
                href="/admin/dashboard/sekolah/operator"
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/operator") ? "bg-indigo-600" : "hover:bg-slate-800"}`}
              >
                <Users className="w-5 h-5 text-indigo-400" />
                <span className="font-medium">Manajemen Operator</span>
              </Link>
            )}

            <Link
              href="/admin/dashboard/sekolah/pengaduan"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive("/admin/dashboard/sekolah/pengaduan") ? "bg-orange-600" : "hover:bg-slate-800"}`}
            >
              <MessageSquare className="w-5 h-5 text-orange-400" />
              <span className="font-medium">Pengaduan Tiket</span>
            </Link>
          </div>
        )}

        <div className="pt-4 border-t border-slate-800 mt-4">
          <Link
            href="/"
            className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <Home className="w-5 h-5" />
            <span className="font-medium">Ke Website</span>
          </Link>

          <button
            onClick={() => logout()}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-red-900/30 text-red-400 transition-colors mt-1"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Keluar</span>
          </button>
        </div>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-slate-800">
        <Link
          href={admin?.role === "superadmin" ? "/admin/dashboard/super/settings" : admin?.role === "dinas" ? "/admin/dashboard/dinas/settings" : "/admin/dashboard/sekolah/setting"}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive(admin?.role === "superadmin" ? "/admin/dashboard/super/settings" : admin?.role === "dinas" ? "/admin/dashboard/dinas/settings" : "/admin/dashboard/sekolah/setting", true) ? "bg-slate-800" : "hover:bg-slate-800"}`}
        >
          <Settings className="w-5 h-5" />
          <span className="font-medium">System Settings</span>
        </Link>
      </div>
    </aside>
  );
}
