"use client"

import { useEffect, useState } from "react"
import { useRouter, usePathname } from "next/navigation"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AdminSidebar } from "@/components/admin-sidebar"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { getApiUrl } from "@/lib/api"
import { Separator } from "@/components/ui/separator"
import { SidebarInset } from "@/components/ui/sidebar"
import { useAdminAuth } from "@/contexts/AdminAuthContext"
import { Button } from "@/components/ui/button"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const { isAuthenticated, loading, admin, isSekolah, token, logout } = useAdminAuth()
  const router = useRouter()
  const [checking, setChecking] = useState(false)

  // Check if school is non-active (Block if status is explicitly NOT 1)
  const isSchoolInactive = isSekolah && admin?.sekolah_id && admin?.sekolah_status !== undefined && admin?.sekolah_status !== 1;

  const handleRefreshStatus = async () => {
    if (!token) return
    setChecking(true)
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah/my"), {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) {
        const json = await res.json()
        if (json.data && json.data.status !== undefined) {
          const freshAdmin = { ...admin, sekolah_status: json.data.status }
          localStorage.setItem("admin_user", JSON.stringify(freshAdmin))
          window.location.reload()
        }
      }
    } finally {
      setChecking(false)
    }
  }

  // Don't show sidebar on login page
  const isLoginPage = pathname === "/admin/login"

  // 1. Basic Auth Guard
  useEffect(() => {
    if (!isLoginPage && !loading && !isAuthenticated) {
      router.replace("/admin/login")
    }
  }, [isAuthenticated, loading, isLoginPage, router])

  // 2. Immediate Status Verification for School Admins
  useEffect(() => {
    if (isAuthenticated && isSekolah && token && !isLoginPage) {
      fetch(getApiUrl("/api/v1/admin/sekolah/my"), {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(res => res.json())
      .then(json => {
        const currentStatus = json.data?.status;
        if (currentStatus !== undefined) {
          if (currentStatus !== admin?.sekolah_status) {
            const freshAdmin = { ...admin, sekolah_status: currentStatus }
            localStorage.setItem("admin_user", JSON.stringify(freshAdmin))
            if (currentStatus !== 1) {
              window.location.reload()
            }
          }
        }
      })
      .catch(err => console.error("Critical status check failed:", err))
    }
  }, [isAuthenticated, isSekolah, token, isLoginPage])

  // Login page doesn't need auth check or sidebar
  if (isLoginPage) {
    return <>{children}</>
  }

  // Show loading spinner while checking auth or loading admin data
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Memuat...</p>
        </div>
      </div>
    )
  }

  // Don't render anything if not authenticated (redirect will happen)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <p className="text-gray-600">Mengalihkan ke halaman login...</p>
        </div>
      </div>
    )
  }

  // Blocking screen for inactive school
  if (isSchoolInactive) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 p-6 text-white text-center">
        <div className="max-w-md space-y-6">
          <div className="h-24 w-24 bg-rose-500/20 rounded-full flex items-center justify-center mx-auto border border-rose-500/50">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black uppercase tracking-tighter">Sekolah Nonaktif</h1>
            <p className="text-slate-400 font-medium">
              Maaf, akses dashboard untuk <span className="text-white font-bold">{admin?.sekolah_name}</span> saat ini ditangguhkan (Nonaktif).
            </p>
          </div>
          <div className="p-4 bg-white/5 rounded-xl border border-white/10 text-sm leading-relaxed text-slate-300">
            "Sekolah Anda berstatus nonaktif di sistem pusat. Silakan hubungi Administrator/Developer untuk aktivasi kembali."
          </div>
          
          <div className="flex flex-col gap-3">
            <Button 
              onClick={handleRefreshStatus}
              disabled={checking}
              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-bold border-none shadow-lg transition-all"
            >
              {checking ? "Mengecek..." : "Perbarui Status Sekarang"}
            </Button>
            
            <Button 
              variant="ghost"
              className="w-full h-11 text-slate-400 hover:text-white hover:bg-white/5 font-bold" 
              onClick={() => logout()}
            >
              Keluar Sistem (Logout)
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset className="flex-1 flex flex-col min-h-screen">
        <DashboardHeader sidebarTrigger={<SidebarTrigger />} />
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

