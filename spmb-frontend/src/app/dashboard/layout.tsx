"use client"

import { useState, useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar" // Use the improved AppSidebar
import { useAuth } from "@/contexts/AuthContext"
import Link from "next/link"
import {
  User,
  Settings,
  Trash2,
  LogOut,
  ChevronDown,
} from "lucide-react"
import { UserHeader } from "@/components/dashboard/user-header"
import OTPVerification from "@/components/auth/OTPVerification"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, isAuthenticated, loading } = useAuth()
  const router = useRouter()
  const [showMenu, setShowMenu] = useState(false)
  const pathname = usePathname()

  const verificationStatus =
    user?.account_verification_status ||
    (user?.otp_verified === 1 || user?.otp_verified === true ? "verified" : "pending")

  useEffect(() => {
    // Only redirect after loading is complete
    if (!loading && !isAuthenticated) {
      router.replace("/auth/login")
    }
  }, [isAuthenticated, loading, router])

  // Show loading spinner while checking auth or loading user data
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 sm:p-8 bg-white dark:bg-slate-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600 mx-auto"></div>
          <p className="mt-4 text-slate-600 dark:text-slate-400 font-medium">Memuat...</p>
        </div>
      </div>
    )
  }

  // Don't render anything if not authenticated (redirect will happen)
  if (!isAuthenticated) {
    return null
  }

  // Block dashboard and show OTP if not verified
  // Untuk user baru atau user lama yang tidak sengaja menggunakan cache tanpa otp_verified,
  // kita block secara default (undefined juga diblock):
  if (user && verificationStatus !== "verified") {
    return (
      <div className="w-full bg-white dark:bg-slate-950 font-sans">
        <OTPVerification />
      </div>
    )
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="flex-1 flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100">
        <UserHeader sidebarTrigger={<SidebarTrigger className="hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg p-2 transition-colors" />} />

        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
