"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle,
  FileText,
  GraduationCap,
  Home,
  Key,
  LogOut,
  MessageSquare,
  Printer,
  Route,
  School,
  User,
  Users,
} from "lucide-react";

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
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import {
  getRegistrationStepState,
  isActivePrestasiJalur,
  isStepReopenableAfterFinalization,
} from "@/lib/registration-steps";

const userMenuGroups = [
  {
    group: "Utama",
    items: [
      { title: "Dashboard", url: "/dashboard", icon: Home },
      { title: "Status Pendaftaran", url: "/dashboard/status", icon: CheckCircle },
      { title: "Hasil Kelulusan", url: "/dashboard/kelulusan", icon: GraduationCap },
    ],
  },
  {
    group: "Data Pendaftaran",
    items: [
      { title: "Data Diri", url: "/dashboard/data-diri", icon: User },
      { title: "Pilih Jalur", url: "/dashboard/jalur", icon: Route },
      { title: "Data Prestasi", url: "/dashboard/prestasi", icon: GraduationCap },
      { title: "Berkas", url: "/dashboard/berkas", icon: FileText },
      { title: "Orang Tua", url: "/dashboard/perwalian", icon: Users },
      { title: "Pilih Sekolah", url: "/dashboard/sekolah", icon: School },
      { title: "Konfirmasi", url: "/dashboard/konfirmasi", icon: CheckCircle },
    ],
  },
  {
    group: "Dokumen & Bantuan",
    items: [
      { title: "Cetak Bukti", url: "/dashboard/cetak", icon: Printer },
      { title: "Pusat Bantuan", url: "/dashboard/pengaduan", icon: MessageSquare },
    ],
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { logout, token, isAuthenticated } = useAuth();
  const { settings } = useSystemSettings();
  const { setOpenMobile, isMobile } = useSidebar();
  const [mounted, setMounted] = useState(false);
  const [jalurName, setJalurName] = useState("");
  const [statusData, setStatusData] = useState<any>(null);
  const [stepState, setStepState] = useState(() =>
    getRegistrationStepState(null),
  );

  const isAdminPath = pathname?.startsWith("/admin");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const fetchPesertaStatus = async () => {
      if (!isAuthenticated || !token || isAdminPath) return;

      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/status`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!response.ok) return;

        const result = await response.json();
        setStatusData(result?.data || null);
        setStepState(getRegistrationStepState(result?.data));
        setJalurName(String(result?.data?.nama_jalur || ""));
      } catch (error) {
        console.error("Failed to load sidebar registration steps", error);
      }
    };

    fetchPesertaStatus();
  }, [isAdminPath, isAuthenticated, pathname, token]);

  const isActive = (url: string) => {
    if (url === "/dashboard" || url === "/admin/dashboard") {
      return pathname === url;
    }
    return pathname === url || pathname.startsWith(`${url}/`);
  };

  const handleLogout = async () => {
    if (confirm("Apakah Anda yakin ingin keluar?")) {
      await logout();
      window.location.href = "/auth/login";
    }
  };

  if (!mounted) return null;

  const isJalurPrestasi = isActivePrestasiJalur({
    nama_jalur: jalurName,
  });
  const isRejectedStep = (itemUrl: string): boolean => {
    if (!stepState.konfirmasiDone) return false;

    switch (itemUrl) {
      case "/dashboard/data-diri":
        return isStepReopenableAfterFinalization(statusData, "data-diri");
      case "/dashboard/prestasi":
        return isStepReopenableAfterFinalization(statusData, "prestasi");
      case "/dashboard/berkas":
        return isStepReopenableAfterFinalization(statusData, "berkas");
      case "/dashboard/perwalian":
        return isStepReopenableAfterFinalization(statusData, "perwalian");
      case "/dashboard/sekolah":
        return isStepReopenableAfterFinalization(statusData, "sekolah");
      case "/dashboard/jalur":
      case "/dashboard/konfirmasi":
      default:
        return false;
    }
  };

  return (
    <Sidebar className="border-r print:hidden">
      <SidebarHeader className="h-16 flex flex-row items-center gap-3 border-b bg-background px-4">
        <div className="flex aspect-square size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-sm">
            {settings?.sidebar_logo ? (
              <img src={settings.sidebar_logo} alt="Logo" className="h-[28px] w-[28px] object-contain" />
            ) : (
              <GraduationCap className="h-5 w-5 text-slate-600" />
            )}
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-bold text-slate-900">SPMB Batam</p>
            <p className="truncate text-[10px] font-medium leading-tight text-slate-500">
              {isAdminPath ? "Administrator" : "Portal Peserta"}
            </p>
          </div>
      </SidebarHeader>

      <SidebarContent className="bg-background">
        {userMenuGroups.map((group) => (
          <SidebarGroup key={group.group}>
            <SidebarGroupLabel className="px-3 text-[10px] font-bold tracking-wider text-slate-500">
              {group.group}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  if (!isAdminPath && item.url === "/dashboard/prestasi" && !isJalurPrestasi) {
                    return null;
                  }

                  const active = isActive(item.url);
                  const isDataPendaftaranGroup = group.group === "Data Pendaftaran";
                  const isLocked =
                    !isAdminPath &&
                    isDataPendaftaranGroup &&
                    stepState.konfirmasiDone &&
                    !isRejectedStep(item.url);
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.title}
                        className={cn(
                          "transition-colors",
                          isLocked &&
                            "cursor-not-allowed text-slate-400 opacity-60 hover:bg-muted",
                          active &&
                            !isLocked &&
                            "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                          !active &&
                            !isLocked &&
                            "text-slate-700 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                        )}
                      >
                        <Link
                          href={isLocked ? "#" : item.url}
                          className="flex w-full items-center gap-3"
                          onClick={(event) => {
                            if (isLocked) {
                              event.preventDefault();
                              return;
                            }
                            if (isMobile) setOpenMobile(false);
                          }}
                        >
                          <item.icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t bg-muted/30">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="text-slate-600 hover:bg-blue-50 hover:text-blue-600"
            >
              <Link href="/dashboard/ubah-password" className="flex items-center gap-3">
                <Key className="h-4 w-4" />
                <span className="text-sm">Ganti Password</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <button
              onClick={handleLogout}
              className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
