"use client"

import { useAuth } from "@/contexts/AuthContext"
import { ShieldAlert, Clock3, XCircle, LogOut } from "lucide-react"

export default function OTPVerification() {
    const { user, logout } = useAuth()

    const status =
        user?.account_verification_status ||
        (user?.otp_verified === 1 || user?.otp_verified === true ? "verified" : "pending")

    const isRejected = status === "rejected"
    const displayStatus = isRejected ? "ditolak" : "dalam verifikasi"
    const title = isRejected ? "Akun Ditolak" : "Akun Dalam Verifikasi"
    const description = isRejected
        ? user?.account_verification_reason || "Akun belum disetujui oleh admin. Periksa data pendaftaran Anda lalu hubungi admin."
        : "Registrasi Anda sudah diterima. Admin Dinas atau Super Admin akan memverifikasi akun ini langsung di aplikasi sebelum dashboard dapat digunakan penuh."

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-4">
            <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-300 dark:border-slate-800 overflow-hidden">
                <div className="p-8 text-center">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm ${isRejected ? "bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400" : "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"}`}>
                        {isRejected ? <XCircle className="w-8 h-8" /> : <Clock3 className="w-8 h-8" />}
                    </div>

                    <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-2">
                        {title}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                        {description}
                    </p>

                    <div className="inline-flex items-center px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-full text-xs font-medium text-slate-700 dark:text-slate-300">
                        NIK {user?.nik}
                    </div>
                </div>

                <div className="px-8 pb-8">
                    <div className={`rounded-xl border p-4 mb-6 ${isRejected ? "border-rose-200 bg-rose-50 dark:border-rose-900/40 dark:bg-rose-950/20" : "border-amber-200 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/20"}`}>
                        <div className="flex items-start gap-3">
                            <ShieldAlert className={`w-5 h-5 mt-0.5 ${isRejected ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`} />
                            <div className="text-left text-sm text-slate-700 dark:text-slate-300">
                                {isRejected ? (
                                    <p>Status akun Anda saat ini `rejected`. Perbaikan data dilakukan melalui admin.</p>
                                ) : (
                                    <p>Status akun Anda saat ini `{displayStatus}`. Anda tetap bisa login, tetapi fitur dashboard dibuka setelah akun disetujui admin.</p>
                                )}
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={() => logout()}
                        className="w-full h-12 flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl transition-all"
                    >
                        <LogOut className="w-4 h-4" />
                        Keluar
                    </button>
                </div>
            </div>
        </div>
    )
}
