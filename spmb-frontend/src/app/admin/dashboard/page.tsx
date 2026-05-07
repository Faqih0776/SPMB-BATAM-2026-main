"use client";

import { useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

export default function AdminDashboardPage() {
  const { admin, isAuthenticated, loading, isSekolah, isDinas, isSuperAdmin } = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!isAuthenticated) {
        router.push("/admin/login");
        return;
      }

      // Baca role dari admin state, fallback ke localStorage jika state belum terupdate
      let role = admin?.role;
      if (!role) {
        try {
          const stored = localStorage.getItem("admin_user");
          if (stored) role = JSON.parse(stored)?.role;
        } catch { /* ignore */ }
      }

      if (role === "sekolah" || role === "kepala_sekolah") {
        router.replace("/admin/dashboard/sekolah");
      } else if (role === "dinas") {
        router.replace("/admin/dashboard/dinas");
      } else if (role === "superadmin") {
        router.replace("/admin/dashboard/super");
      }
    }
  }, [isAuthenticated, admin, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-white">Memuat...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-white">Mengarahkan ke dashboard...</p>
      </div>
    </div>
  );
}
