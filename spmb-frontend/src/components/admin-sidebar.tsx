"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  Home,
  Users,
  Building2,
  MapPinned,
  FileText,
  Settings,
  BarChart3,
  Download,
  Activity,
  UserPlus,
  Megaphone,
  Bot as BotIcon,
  ShieldCheck,
  Shield,
  Layers,
  HardDrive,
  MessageCircle,
  QrCode,
  Calendar,
  BookOpen,
  Video,
  HelpCircle,
  MessageSquare,
  FileBarChart,
  GitCompare,
  ClipboardList,
  GraduationCap,
  Zap,
  TrendingUp,
  Cpu,
  FolderOpen,
  Bell,
  UserCircle,
  Info,
  Link as LinkIcon,
  Clock,
  FileDown,
  FileSearch,
  KeyRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { getApiUrl } from "@/lib/api";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";

export function AdminSidebar() {
  const { admin, logout, token } = useAdminAuth();
  const { settings } = useSystemSettings();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const sidebarLogo = admin?.sekolah_logo || settings?.sidebar_logo;

  // Don't render on server to avoid hydration mismatch
  if (!mounted || !admin) {
    return null;
  }

  const isActive = (url: string) => {
    const [basePath, query] = url.split("?");
    if (pathname !== basePath) return false;

    if (query) {
      const params = new URLSearchParams(query);
      return Array.from(params.entries()).every(
        ([key, value]) => searchParams.get(key) === value
      );
    }
    return Array.from(searchParams.entries()).length === 0;
  };

  type AdminRole = "superadmin" | "dinas" | "sekolah" | "kepala_sekolah";
  type MenuItem = { title: string; url: string; icon: LucideIcon };
  type MenuGroup = { group: string; items: MenuItem[] };

  const sekolahMenu: MenuGroup[] = [
    {
      group: "UTAMA",
      items: [
        {
          title: "Dashboard Utama",
          url: "/admin/dashboard/sekolah",
          icon: Home,
        },
        {
          title: "Kelola Peserta",
          url: "/admin/dashboard/sekolah/peserta",
          icon: GraduationCap,
        },
        {
          title: "Verifikasi Berkas",
          url: "/admin/dashboard/sekolah/verifikasi-jalur",
          icon: ShieldCheck,
        },
        {
          title: "Ranking & Seleksi",
          url: "/admin/dashboard/sekolah/ranking",
          icon: Layers,
        },
      ],
    },
    {
      group: "DATA & REKAP",
      items: [
        {
          title: "Daya Tampung",
          url: "/admin/dashboard/sekolah/kuota",
          icon: ClipboardList,
        },
        {
          title: "Riwayat Verifikasi",
          url: "/admin/dashboard/sekolah/riwayat",
          icon: Clock,
        },
        {
          title: "Insight & Statistik",
          url: "/admin/dashboard/sekolah/statistik",
          icon: BarChart3,
        },
        {
          title: "Export Laporan",
          url: "/admin/dashboard/sekolah/laporan",
          icon: FileDown,
        },
        {
          title: "Audit Trail",
          url: "/admin/dashboard/sekolah/audit",
          icon: FileSearch,
        },
      ],
    },
    {
      group: "PROFIL & SISTEM",
      items: [
        {
          title: "Profil Sekolah",
          url: "/admin/dashboard/sekolah/biodata",
          icon: Building2,
        },
        {
          title: "Pusat Notifikasi",
          url: "/admin/dashboard/sekolah/notifikasi",
          icon: Bell,
        },
        {
          title: "Pengaduan Peserta",
          url: "/admin/dashboard/sekolah/pengaduan",
          icon: MessageSquare,
        },
        {
          title: "Pengaturan Sistem",
          url: "/admin/dashboard/sekolah/setting",
          icon: Settings,
        },
      ],
    },
  ];

  const kepalaSekolahMenu: MenuGroup[] = [
    {
      group: "UTAMA",
      items: [
        {
          title: "Dashboard Utama",
          url: "/admin/dashboard/sekolah",
          icon: Home,
        },
        {
          title: "Kelola Peserta",
          url: "/admin/dashboard/sekolah/peserta",
          icon: GraduationCap,
        },
        {
          title: "Verifikasi Berkas",
          url: "/admin/dashboard/sekolah/verifikasi-jalur",
          icon: ShieldCheck,
        },
        {
          title: "Ranking & Seleksi",
          url: "/admin/dashboard/sekolah/ranking",
          icon: Layers,
        },
        {
          title: "Kelola Operator",
          url: "/admin/dashboard/sekolah/operator",
          icon: Users,
        },
        {
          title: "Update Pengumuman",
          url: "/admin/dashboard/sekolah/pengumuman",
          icon: Megaphone,
        },
      ],
    },
    ...sekolahMenu.slice(1),
  ];

  // Tambahkan pengaduan ke kepalaSekolahMenu jika belum ada
  const kepalaSekolahWithPengaduan: MenuGroup[] = kepalaSekolahMenu.map(g => {
    if (g.group === "PROFIL & SISTEM") {
      const hasPengaduan = g.items.some(i => i.url.includes("pengaduan"));
      if (!hasPengaduan) {
        return {
          ...g,
          items: [
            ...g.items,
            {
              title: "Pengaduan Tiket",
              url: "/admin/dashboard/sekolah/pengaduan",
              icon: MessageSquare,
            },
          ],
        };
      }
    }
    return g;
  });

  const menuItems: Record<AdminRole, MenuGroup[]> = {
    superadmin: [
      {
        group: "MENU UTAMA",
        items: [
          {
            title: "Dashboard",
            url: "/admin/dashboard/super",
            icon: Home,
          },
          {
            title: "Data Peserta",
            url: "/admin/dashboard/super/peserta",
            icon: GraduationCap,
          },
          {
            title: "Reset Password Peserta",
            url: "/admin/dashboard/super/peserta?mode=reset-password",
            icon: KeyRound,
          },
          {
            title: "Verifikasi Akun",
            url: "/admin/dashboard/super/unverified-otp",
            icon: Shield,
          },
          {
            title: "Data Sekolah",
            url: "/admin/dashboard/super/sekolah",
            icon: Building2,
          },
          {
            title: "Pusat Pengaduan",
            url: "/admin/dashboard/super/pengaduan",
            icon: MessageSquare,
          },
        ],
      },
      {
        group: "MANAJEMEN KONTEN",
        items: [
          {
            title: "Jadwal Pendaftaran",
            url: "/admin/dashboard/super/manage-cms?tab=timeline",
            icon: Calendar,
          },
          {
            title: "Persyaratan",
            url: "/admin/dashboard/super/manage-cms?tab=requirements",
            icon: FileText,
          },
          {
            title: "Alur Pendaftaran",
            url: "/admin/dashboard/super/manage-cms?tab=flow",
            icon: Layers,
          },
          {
            title: "Kelola FAQ",
            url: "/admin/dashboard/super/manage-cms?tab=faq",
            icon: HelpCircle,
          },
          {
            title: "Juknis SPMB",
            url: "/admin/dashboard/super/manage-cms?tab=juknis",
            icon: BookOpen,
          },
          {
            title: "Update Informasi",
            url: "/admin/dashboard/super/manage-cms?tab=information",
            icon: Info,
          },
          {
            title: "Video Tutorial",
            url: "/admin/dashboard/super/manage-cms?tab=video-tutorial",
            icon: Video,
          },
          {
            title: "Kelola Tautan",
            url: "/admin/dashboard/super/manage-links",
            icon: LinkIcon,
          },
        ],
      },
      {
        group: "PENGATURAN DATA",
        items: [
          {
            title: "Master Data",
            url: "/admin/dashboard/super/master-data",
            icon: Settings,
          },
          {
            title: "Manage Sekolah",
            url: "/admin/dashboard/super/manage-sekolah",
            icon: Building2,
          },
          {
            title: "Cakupan Kelurahan",
            url: "/admin/dashboard/super/cakupan-kelurahan",
            icon: MapPinned,
          },
          {
            title: "Manage Jalur",
            url: "/admin/dashboard/super/manage-jalur",
            icon: FileText,
          },
          {
            title: "Manage Berkas",
            url: "/admin/dashboard/super/manage-berkas",
            icon: FolderOpen,
          },
          {
            title: "Parameter Prestasi",
            url: "/admin/dashboard/super/parameter-prestasi",
            icon: Zap,
          },
          {
            title: "Kelola Admin",
            url: "/admin/dashboard/super/manage-admins",
            icon: ShieldCheck,
          },
          {
            title: "Bulk Actions",
            url: "/admin/dashboard/super/bulk-actions",
            icon: Zap,
          },
        ],
      },
      {
        group: "ANALYTICS & TOOLS",
        items: [
          {
            title: "Laporan & Analytics",
            url: "/admin/dashboard/super/reports",
            icon: BarChart3,
          },
          {
            title: "Export Data",
            url: "/admin/dashboard/super/export",
            icon: Download,
          },
          {
            title: "WhatsApp Gateway",
            url: "/admin/dashboard/super/whatsapp",
            icon: MessageCircle,
          },
          {
            title: "AI Berkas Analis",
            url: "/admin/dashboard/super/ai-berkas",
            icon: BotIcon,
          },
        ],
      },
      {
        group: "SISTEM",
        items: [
          {
            title: "Audit Logs",
            url: "/admin/dashboard/super/audit-logs",
            icon: FileText,
          },
          {
            title: "Backup System",
            url: "/admin/dashboard/super/backup",
            icon: Activity,
          },
          {
            title: "System Health",
            url: "/admin/dashboard/super/health",
            icon: Activity,
          },
          {
            title: "System Settings",
            url: "/admin/dashboard/super/settings",
            icon: Settings,
          },
        ],
      },
    ],
    sekolah: sekolahMenu,
    kepala_sekolah: kepalaSekolahWithPengaduan,
    dinas: [
      {
        group: "MENU UTAMA",
        items: [
          {
            title: "Dashboard",
            url: "/admin/dashboard/dinas",
            icon: Home,
          },
          {
            title: "Data Peserta",
            url: "/admin/dashboard/dinas/peserta",
            icon: GraduationCap,
          },
          {
            title: "Reset Password Peserta",
            url: "/admin/dashboard/dinas/peserta?mode=reset-password",
            icon: KeyRound,
          },
          {
            title: "Verifikasi Berkas",
            url: "/admin/dashboard/dinas/verifikasi-berkas",
            icon: ShieldCheck,
          },
          {
            title: "Verifikasi Akun",
            url: "/admin/dashboard/dinas/unverified-otp",
            icon: Shield,
          },
          {
            title: "Data Sekolah",
            url: "/admin/dashboard/dinas/sekolah",
            icon: Building2,
          },
          {
            title: "Pusat Pengaduan",
            url: "/admin/dashboard/dinas/pengaduan",
            icon: MessageSquare,
          },
        ],
      },
      {
        group: "MANAJEMEN KONTEN",
        items: [
          {
            title: "Jadwal Pendaftaran",
            url: "/admin/dashboard/dinas/manage-cms?tab=timeline",
            icon: Calendar,
          },
          {
            title: "Persyaratan",
            url: "/admin/dashboard/dinas/manage-cms?tab=requirements",
            icon: FileText,
          },
          {
            title: "Alur Pendaftaran",
            url: "/admin/dashboard/dinas/manage-cms?tab=flow",
            icon: Layers,
          },
          {
            title: "Kelola FAQ",
            url: "/admin/dashboard/dinas/manage-cms?tab=faq",
            icon: HelpCircle,
          },
          {
            title: "Juknis SPMB",
            url: "/admin/dashboard/dinas/manage-cms?tab=juknis",
            icon: BookOpen,
          },
          {
            title: "Update Informasi",
            url: "/admin/dashboard/dinas/manage-cms?tab=information",
            icon: Info,
          },
          {
            title: "Video Tutorial",
            url: "/admin/dashboard/dinas/manage-cms?tab=video-tutorial",
            icon: Video,
          },
          {
            title: "Kelola Tautan",
            url: "/admin/dashboard/dinas/manage-links",
            icon: LinkIcon,
          },
        ],
      },
      {
        group: "PENGATURAN DATA",
        items: [
          {
            title: "Master Data",
            url: "/admin/dashboard/dinas/master-data",
            icon: Settings,
          },
          {
            title: "Manage Sekolah",
            url: "/admin/dashboard/dinas/manage-sekolah",
            icon: Building2,
          },
          {
            title: "Cakupan Kelurahan",
            url: "/admin/dashboard/dinas/cakupan-kelurahan",
            icon: MapPinned,
          },
          {
            title: "Manage Jalur",
            url: "/admin/dashboard/dinas/manage-jalur",
            icon: FileText,
          },
          {
            title: "Manage Berkas",
            url: "/admin/dashboard/dinas/manage-berkas",
            icon: FolderOpen,
          },
          {
            title: "Parameter Prestasi",
            url: "/admin/dashboard/dinas/parameter-prestasi",
            icon: Zap,
          },
          {
            title: "Kelola Admin",
            url: "/admin/dashboard/dinas/manage-admins",
            icon: ShieldCheck,
          },
          {
            title: "Bulk Actions",
            url: "/admin/dashboard/dinas/bulk-actions",
            icon: Zap,
          },
        ],
      },
      {
        group: "ANALYTICS & TOOLS",
        items: [
          {
            title: "Laporan & Analytics",
            url: "/admin/dashboard/dinas/reports",
            icon: BarChart3,
          },
          {
            title: "Bandingkan Sekolah",
            url: "/admin/dashboard/dinas/comparison",
            icon: GitCompare,
          },
          {
            title: "WhatsApp Gateway",
            url: "/admin/dashboard/dinas/whatsapp",
            icon: MessageCircle,
          },
          {
            title: "AI Berkas Analis",
            url: "/admin/dashboard/dinas/ai-berkas",
            icon: Cpu,
          },
          {
            title: "Export Data",
            url: "/admin/dashboard/dinas/export",
            icon: Download,
          },
        ],
      },
      {
        group: "SISTEM",
        items: [
          {
            title: "Audit Trail",
            url: "/admin/dashboard/dinas/audit",
            icon: ClipboardList,
          },
          {
            title: "System Health",
            url: "/admin/dashboard/dinas/health",
            icon: Activity,
          },
          {
            title: "System Settings",
            url: "/admin/dashboard/dinas/settings",
            icon: Settings,
          },
        ],
      },
    ],
  };

  const groups = menuItems[admin.role as AdminRole] || [];

  return (
    <Sidebar className="border-r">
      <SidebarHeader className="h-16 flex flex-row items-center gap-3 px-4 border-b bg-background">
        <div className="flex aspect-square size-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 overflow-hidden shadow-sm border border-slate-200">
          {sidebarLogo ? (
            <img src={sidebarLogo} alt="Logo" className="h-[28px] w-[28px] object-contain" />
          ) : (
            <Building2 className="h-5 w-5 text-slate-600" />
          )}
        </div>
        <div className="flex flex-col min-w-0 group-data-[collapsible=icon]:hidden">
          <p className="text-sm font-bold text-slate-900 capitalize truncate">
            {(admin.role === "sekolah" || admin.role === "kepala_sekolah") && admin.sekolah_name
              ? admin.sekolah_name
              : admin.role}
          </p>
          <p className="text-[10px] font-medium text-slate-500 truncate leading-tight">
            {admin.username}
          </p>
        </div>
      </SidebarHeader>
      <SidebarContent className="bg-background">
        {groups.map((group) => (
          <SidebarGroup key={group.group}>
            <SidebarGroupLabel className="px-3 text-[10px] font-bold text-slate-500 tracking-wider">
              {group.group}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.url)}
                      tooltip={item.title}
                    >
                      <Link href={item.url} className="transition-colors">
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t bg-muted/30">
        <SidebarMenu className="space-y-1">
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="text-slate-600 hover:text-blue-600 hover:bg-blue-50">
              <Link href="/admin/profile">
                <UserCircle className="h-4 w-4" />
                <span>Profil Saya</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={logout}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Activity className="h-4 w-4" />
              <span>Keluar</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
