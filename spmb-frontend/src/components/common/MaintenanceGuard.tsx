"use client";

import React from "react";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { AlertTriangle, Hammer, ShieldAlert } from "lucide-react";

export function MaintenanceGuard({ children }: { children: React.ReactNode }) {
    const { settings, loading } = useSystemSettings();

    // Skip maintenance check for admin paths
    const isAdminPath = typeof window !== "undefined" && window.location.pathname.startsWith("/admin");

    if (loading) return children;

    if (settings?.maintenance_mode && !isAdminPath) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-100 p-6 font-sans">
                <div className="max-w-md w-full text-center space-y-8 animate-in fade-in zoom-in duration-500">
                    <div className="relative inline-block">
                        <div className="absolute -inset-4 bg-amber-500/20 rounded-full blur-2xl animate-pulse" />
                        <div className="relative bg-white p-5 rounded-2xl shadow-xl border border-amber-100">
                            <Hammer className="w-12 h-12 text-amber-500 mx-auto" />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Sistem Maintenance</h1>
                        <p className="text-slate-600 leading-relaxed text-lg">
                            {settings.maintenance_message || "Maaf, sistem sedang dalam pemeliharaan rutin. Kami akan segera kembali."}
                        </p>
                    </div>

                    <div className="p-4 bg-white rounded-xl border border-slate-300 shadow-sm flex items-center gap-4 text-left">
                        <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 flex-shrink-0">
                            <ShieldAlert className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-900">Keamanan Terjamin</p>
                            <p className="text-xs text-slate-500">Data Anda tetap aman selama pemeliharaan sistem.</p>
                        </div>
                    </div>

                    <p className="text-sm text-slate-400 font-medium pt-4">© 2025 SPMB Kota Batam</p>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
