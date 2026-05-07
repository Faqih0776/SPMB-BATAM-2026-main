"use client";

import { useState, useEffect } from "react";
import {
  Bell,
  Search,
  Settings,
  User,
  LogOut,
  Shield,
  LayoutDashboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/mode-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface DashboardHeaderProps {
  sidebarTrigger?: React.ReactNode;
}

export function DashboardHeader({ sidebarTrigger }: DashboardHeaderProps) {
  const { admin, logout, token } = useAdminAuth();
  const router = useRouter();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (token && admin) {
      if (admin.role !== "sekolah") {
        // Only sekolah has a stable notification endpoint here.
        // Skip admin-side live fetch to avoid noisy 403 responses on mount.
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      const endpoint = "api/v1/admin/sekolah/notifikasi";

      fetch(getApiUrl(endpoint), {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(async (res) => {
          if (!res.ok) {
            return null;
          }
          return res.json();
        })
        .then((data) => {
          if (data?.status && data?.data) {
            const list = Array.isArray(data.data) ? data.data : [];
            setNotifications(list.slice(0, 5));
            setUnreadCount(list.length > 5 ? 5 : list.length);
          }
        })
        .catch(() => {
          // Silent fail: header notifications are non-critical.
        });
    }
  }, [token, admin]);

  const getSystemSettingsUrl = () => {
    switch (admin?.role) {
      case "superadmin":
        return "/admin/dashboard/super/settings";
      case "dinas":
        return "/admin/dashboard/dinas/settings";
      case "sekolah":
        return "/admin/dashboard/sekolah/setting";
      default:
        return "#";
    }
  };

  const getProfileUrl = () => {
    return "/admin/profile";
  };

  if (!admin) return null;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-white px-6 shadow-sm sticky top-0 z-40">
      <div className="flex items-center gap-4">
        {sidebarTrigger}
        <div className="h-6 w-[1px] bg-slate-200 hidden md:block mx-2" />
        <div
          className="hidden lg:flex items-center gap-2 group cursor-pointer"
          onClick={() => {
            const path = admin.role === "superadmin" ? "super" : admin.role;
            router.push(`/admin/dashboard/${path}`);
          }}
        >
          <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all overflow-hidden border border-slate-100 shadow-sm">
            {admin?.sekolah_logo ? (
              <img
                src={admin.sekolah_logo}
                alt="Logo"
                className="h-full w-full object-contain"
              />
            ) : (
              <LayoutDashboard className="h-4 w-4" />
            )}
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">
              DASHBOARD
            </p>
            <p className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors uppercase">
              {admin.role === "superadmin"
                ? "Super Admin"
                : admin.role === "sekolah"
                  ? "Sekolah"
                  : admin.role === "dinas"
                    ? "Dinas"
                    : admin.role}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Search - Hidden on mobile */}
        <div className="hidden md:flex relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
          <input
            type="search"
            placeholder="Cari data..."
            className="h-10 w-48 lg:w-64 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none focus:ring-4 focus:ring-blue-100 focus:bg-white focus:border-blue-400 transition-all font-medium"
          />
        </div>

        <div className="flex items-center gap-1.5 md:gap-3">
          <ModeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-10 w-10 rounded-xl hover:bg-slate-100"
              >
                <Bell className="h-5 w-5 text-slate-600" />
                {unreadCount > 0 && (
                  <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-80 rounded-2xl p-0 overflow-hidden shadow-2xl border-slate-200"
            >
              <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-black text-xs text-slate-900 uppercase tracking-widest">
                  Notifikasi
                </h3>
                {unreadCount > 0 && (
                  <Badge className="bg-blue-600">{unreadCount} Baru</Badge>
                )}
              </div>
              <div className="max-h-[350px] overflow-auto">
                {notifications.length > 0 ? (
                  notifications.map((n, i) => (
                    <DropdownMenuItem
                      key={i}
                      className="p-4 focus:bg-blue-50 cursor-pointer border-b last:border-0 border-slate-100 flex gap-4 items-start"
                    >
                      <div className="h-10 w-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                        <Shield className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-900 leading-tight mb-1">
                          {n.judul || n.message || "Sistem Update"}
                        </p>
                        <p className="text-xs text-slate-500 line-clamp-2">
                          {n.pesan ||
                            "Pemberitahuan sistem baru telah masuk ke akun Anda."}
                        </p>
                      </div>
                    </DropdownMenuItem>
                  ))
                ) : (
                  <div className="p-8 text-center text-slate-400">
                    <Bell className="h-10 w-10 mx-auto mb-3 opacity-20" />
                    <p className="text-sm font-medium italic">
                      Tidak ada notifikasi baru
                    </p>
                  </div>
                )}
              </div>
              <div className="p-3 bg-slate-50 border-t border-slate-100">
                <Button
                  asChild
                  variant="ghost"
                  className="w-full justify-center h-10 rounded-xl text-blue-600 font-bold text-xs"
                >
                  <Link href={`/admin/dashboard/${admin.role}/notifikasi`}>
                    Lihat Semua Notifikasi
                  </Link>
                </Button>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="h-11 gap-3 rounded-2xl px-2 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-all"
              >
                <div className="flex flex-col items-end text-right hidden sm:flex">
                  <span className="text-[10px] font-black text-blue-600 uppercase tracking-tighter leading-none mb-1">
                    {admin.role === "superadmin"
                      ? "System Administrator"
                      : admin.role === "dinas"
                        ? "Dinas Operator"
                        : admin.role === "sekolah"
                          ? "School Admin"
                          : admin.role}
                  </span>
                  <span className="text-xs font-bold text-slate-900 truncate max-w-[120px]">
                    {admin.full_name}
                  </span>
                </div>
                <Avatar className="h-9 w-9 border-2 border-white shadow-sm ring-1 ring-slate-100">
                  <AvatarImage
                    src={`https://avatar.vercel.sh/${admin.username}.png`}
                  />
                  <AvatarFallback className="bg-blue-600 text-white font-black text-xs">
                    {admin.full_name.substring(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-64 rounded-2xl p-2 shadow-2xl border-slate-200"
            >
              <div className="p-4 bg-slate-50 rounded-xl mb-2 flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black text-sm">
                  {admin.full_name.substring(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 truncate">
                    {admin.full_name}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500 truncate">
                    {admin.email}
                  </p>
                </div>
              </div>
              <DropdownMenuSeparator className="bg-slate-100 mx-2" />
              <DropdownMenuItem
                asChild
                className="rounded-xl h-11 focus:bg-blue-50 cursor-pointer"
              >
                <Link
                  href={getProfileUrl()}
                  className="flex items-center gap-3 w-full"
                >
                  <User className="h-4 w-4 text-slate-500" />
                  <span className="font-bold text-xs text-slate-700">
                    Profil Saya
                  </span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                asChild
                className="rounded-xl h-11 focus:bg-blue-50 cursor-pointer"
              >
                <Link
                  href={getSystemSettingsUrl()}
                  className="flex items-center gap-3 w-full"
                >
                  <Settings className="h-4 w-4 text-slate-500" />
                  <span className="font-bold text-xs text-slate-700">
                    Pengaturan
                  </span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-slate-100 mx-2" />
              <DropdownMenuItem
                onClick={logout}
                className="rounded-xl h-11 focus:bg-red-50 text-red-600 focus:text-red-700 cursor-pointer"
              >
                <div className="flex items-center gap-3 w-full">
                  <LogOut className="h-4 w-4" />
                  <span className="font-bold text-xs uppercase tracking-widest">
                    Logout Akun
                  </span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
