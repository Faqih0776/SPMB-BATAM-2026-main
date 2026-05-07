"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
    User,
    Mail,
    Shield,
    Calendar,
    Building2,
    Phone,
    Key,
    CheckCircle2,
    Activity,
    LogOut,
    Sparkles,
    Loader2,
    Camera,
    ShieldCheck,
    Fingerprint,
    History,
    Globe,
    Cpu,
} from "lucide-react";
import { toast } from "sonner";

export const dynamic = "force-dynamic";

interface AdminProfile {
    id: number;
    username: string;
    email: string;
    full_name: string;
    role: string;
    sekolah_id?: number;
    sekolah_name?: string;
    phone?: string;
    is_active: boolean;
    last_login?: string;
}

export default function AdminProfilePage() {
    const { admin, logout, token } = useAdminAuth();
    const [profile, setProfile] = useState<AdminProfile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!token) return;
        fetch(getApiUrl("/api/v1/admin/auth/me"), {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.status && data.data) {
                    setProfile(data.data);
                }
            })
            .catch(() => {
                if (admin) setProfile(admin as unknown as AdminProfile);
            })
            .finally(() => setLoading(false));
    }, [token, admin]);

    const displayProfile = profile || (admin as unknown as AdminProfile);

    if (!admin) return null;

    const initials = displayProfile?.full_name?.substring(0, 2).toUpperCase() || "AD";

    const getRoleInfo = (role: string) => {
        switch (role) {
            case "superadmin": return { label: "Super Administrator", color: "bg-purple-600", light: "bg-purple-50", text: "text-purple-600" };
            case "dinas": return { label: "Operator Dinas", color: "bg-blue-600", light: "bg-blue-50", text: "text-blue-600" };
            case "sekolah": return { label: "Admin Sekolah", color: "bg-emerald-600", light: "bg-emerald-50", text: "text-emerald-600" };
            default: return { label: role, color: "bg-slate-600", light: "bg-slate-50", text: "text-slate-600" };
        }
    };

    const roleInfo = getRoleInfo(displayProfile?.role);

    return (
        <AdminLayout title="" description="">
            <div className="min-h-screen pb-20">
                {loading ? (
                    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
                        <div className="relative">
                            <Loader2 className="w-12 h-12 animate-spin text-blue-600" />
                            <div className="absolute inset-0 scale-150 blur-2xl bg-blue-400/20 rounded-full" />
                        </div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] animate-pulse">Sinkronisasi Profil...</p>
                    </div>
                ) : (
                    <div className="space-y-8 max-w-6xl mx-auto px-4 sm:px-6">
                        
                        {/* Premium Hero Section - Clean Style */}
                        <div className="relative group">
                            <div className="relative bg-white rounded-[2rem] border border-slate-200 p-8 md:p-12 shadow-xl overflow-hidden">
                                {/* Static Decorative Background Elements */}
                                <div className="absolute top-0 right-0 w-96 h-96 bg-blue-50/50 rounded-full -mr-32 -mt-32 mix-blend-multiply opacity-70" />
                                <div className="absolute bottom-0 left-0 w-72 h-72 bg-slate-50 rounded-full -ml-24 -mb-24 mix-blend-multiply opacity-70" />
                                
                                <div className="relative z-10 flex flex-col lg:flex-row items-center lg:items-end gap-10">
                                    {/* Avatar - Static Glow */}
                                    <div className="relative">
                                        <div className="absolute -inset-4 bg-blue-500 rounded-full blur-3xl opacity-10" />
                                        <div className="relative">
                                            <Avatar className="h-32 w-32 md:h-48 md:w-48 border-[6px] border-white shadow-xl ring-1 ring-slate-200">
                                                <AvatarImage src={`https://avatar.vercel.sh/${displayProfile?.username}.png`} />
                                                <AvatarFallback className="bg-slate-100 text-slate-400 text-5xl font-black">{initials}</AvatarFallback>
                                            </Avatar>
                                            <div className="absolute bottom-4 right-4 h-10 w-10 rounded-2xl bg-blue-600 border-4 border-white flex items-center justify-center shadow-xl">
                                                <Camera className="h-4 w-4 text-white" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Profile Info */}
                                    <div className="flex-1 text-center lg:text-left space-y-4">
                                        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
                                            <Badge className={`${roleInfo.color} text-white px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase border-none shadow-lg shadow-${roleInfo.color}/10`}>
                                                <ShieldCheck className="h-3 w-3 mr-2" />
                                                {roleInfo.label}
                                            </Badge>
                                            <Badge variant="outline" className="border-slate-200 text-slate-400 px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase bg-white">
                                                <Fingerprint className="h-3 w-3 mr-2 text-blue-500" />
                                                Verified Admin
                                            </Badge>
                                        </div>
                                        <div>
                                            <h1 className="text-3xl md:text-6xl font-black text-slate-900 tracking-tighter leading-none mb-3">
                                                {displayProfile?.full_name}
                                            </h1>
                                            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 text-slate-400 text-sm font-bold">
                                                <span className="flex items-center gap-1.5">
                                                    <Sparkles className="h-4 w-4 text-orange-400" />
                                                    @{displayProfile?.username}
                                                </span>
                                                <span className="hidden sm:inline opacity-30">•</span>
                                                <span className="flex items-center gap-1.5">
                                                    <Mail className="h-4 w-4 text-blue-400" />
                                                    {displayProfile?.email}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-6 pt-4 border-t border-slate-100">
                                            <div className="text-center lg:text-left">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Status Keaktifan</p>
                                                <div className="flex items-center gap-2">
                                                    <div className="h-2 w-2 rounded-full bg-emerald-500" />
                                                    <span className="text-xs font-black text-emerald-600 uppercase tracking-tighter">Sesi Aktif Sekarang</span>
                                                </div>
                                            </div>
                                            <div className="h-8 w-px bg-slate-100 hidden sm:block" />
                                            <div className="text-center lg:text-left">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Terakhir Diakses</p>
                                                <div className="flex items-center gap-2">
                                                    <History className="h-3.5 w-3.5 text-slate-400" />
                                                    <span className="text-xs font-black text-slate-600 uppercase tracking-tighter">
                                                        {displayProfile?.last_login ? new Date(displayProfile.last_login).toLocaleString("id-ID") : "Baru Saja"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Main Grid Content */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                            
                            {/* Account Details - Left Column */}
                            <div className="lg:col-span-8 space-y-8">
                                <Card className="rounded-[2rem] border-slate-200 shadow-sm overflow-hidden bg-white">
                                    <div className="bg-slate-50/50 px-8 py-6 border-b border-slate-200 flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                                                <Cpu className="h-5 w-5" />
                                            </div>
                                            <div>
                                                <h3 className="font-black text-slate-900 uppercase tracking-tight">Data Otentikasi</h3>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Informasi primer akun administrator</p>
                                            </div>
                                        </div>
                                        <Globe className="h-5 w-5 text-slate-200" />
                                    </div>
                                    <CardContent className="p-8">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
                                            {[
                                                { label: "Nama Identitas", value: displayProfile?.full_name, icon: User },
                                                { label: "ID Pengguna", value: displayProfile?.username, icon: Sparkles },
                                                { label: "Email Korespondensi", value: displayProfile?.email, icon: Mail },
                                                { label: "Kontak Telepon", value: displayProfile?.phone || "Tidak Tersedia", icon: Phone, italic: !displayProfile?.phone },
                                            ].map((field) => (
                                                <div key={field.label} className="space-y-3">
                                                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{field.label}</Label>
                                                    <div className="relative">
                                                        <field.icon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300 transition-colors" />
                                                        <Input 
                                                            readOnly 
                                                            value={field.value || ""} 
                                                            className={`pl-11 h-14 bg-slate-50 border-slate-200 rounded-2xl font-black text-slate-800 focus:ring-4 focus:ring-blue-50 focus:border-blue-400 ${field.italic ? "italic text-slate-400 font-bold" : ""}`} 
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Security Banner Card */}
                                <div className="relative rounded-[2rem] bg-slate-900 p-8 text-white overflow-hidden shadow-xl">
                                    <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/10 rounded-full blur-3xl -mr-32 -mt-32" />
                                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                                        <div className="flex items-center gap-6">
                                            <div className="h-16 w-16 rounded-[1.5rem] bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center shrink-0">
                                                <Key className="h-8 w-8 text-blue-400" />
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-black uppercase tracking-tight mb-1 italic">Kredensial Keamanan</h3>
                                                <p className="text-slate-400 text-xs font-bold leading-relaxed uppercase tracking-widest">Ganti password secara berkala untuk menjaga integritas data sistem.</p>
                                            </div>
                                        </div>
                                        <Button 
                                            className="bg-white text-slate-900 hover:bg-slate-100 h-14 px-10 rounded-2xl font-black text-xs uppercase tracking-widest transition-all"
                                            onClick={() => toast.info("Modul pengaturan password sedang dipersiapkan.")}
                                        >
                                            Perbarui Sandi
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Sidebar Info - Right Column */}
                            <div className="lg:col-span-4 space-y-6">
                                <Card className="rounded-[2rem] border-slate-200 shadow-sm overflow-hidden bg-white">
                                    <CardHeader className="bg-slate-50/50 p-8 border-b border-slate-100">
                                        <CardTitle className="text-sm font-black uppercase tracking-widest text-slate-900">Hak Akses</CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-8 space-y-6">
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between p-5 rounded-2xl bg-slate-50 border border-slate-100">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-8 w-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                                                        <Shield className="h-4 w-4" />
                                                    </div>
                                                    <span className="text-xs font-black text-slate-700 uppercase tracking-tighter">Level Role</span>
                                                </div>
                                                <Badge className={`${roleInfo.light} ${roleInfo.text} border-none font-black text-[10px] uppercase px-3 py-1`}>{displayProfile?.role}</Badge>
                                            </div>
                                            <div className="flex items-center justify-between p-5 rounded-2xl bg-slate-50 border border-slate-100">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                                        <Activity className="h-4 w-4" />
                                                    </div>
                                                    <span className="text-xs font-black text-slate-700 uppercase tracking-tighter">Integritas Akun</span>
                                                </div>
                                                <Badge className="bg-emerald-100 text-emerald-600 border-none font-black text-[10px] uppercase px-3 py-1">Verified</Badge>
                                            </div>
                                            <div className="flex items-center justify-between p-5 rounded-2xl bg-slate-50 border border-slate-100">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-8 w-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
                                                        <Calendar className="h-4 w-4" />
                                                    </div>
                                                    <span className="text-xs font-black text-slate-700 uppercase tracking-tighter">Periode</span>
                                                </div>
                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">2024/2025</span>
                                            </div>
                                        </div>

                                        {displayProfile?.role === "sekolah" && (
                                            <div className="p-6 rounded-[1.5rem] bg-blue-600 text-white relative overflow-hidden shadow-lg shadow-blue-50">
                                                <Building2 className="absolute top-0 right-0 h-24 w-24 -mr-8 -mt-8 opacity-10" />
                                                <div className="relative z-10">
                                                    <p className="text-[9px] font-black uppercase tracking-[0.2em] mb-2 text-blue-200">Institusi Afiliasi</p>
                                                    <h4 className="text-lg font-black tracking-tight leading-tight mb-2 uppercase italic">{displayProfile?.sekolah_name || "Nama Sekolah"}</h4>
                                                    <div className="h-1 w-12 bg-white/30 rounded-full mb-3" />
                                                    <p className="text-[10px] font-bold text-blue-100 uppercase tracking-widest leading-relaxed">Administrator penuh untuk operasional pendaftaran sekolah.</p>
                                                </div>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                <Button
                                    onClick={logout}
                                    className="w-full h-16 rounded-[2rem] bg-white border-2 border-red-100 text-red-500 hover:bg-red-50 hover:border-red-200 transition-all flex items-center justify-center gap-4 group shadow-sm"
                                >
                                    <div className="h-8 w-8 rounded-full bg-red-50 flex items-center justify-center group-hover:bg-red-500 group-hover:text-white transition-all">
                                        <LogOut className="h-4 w-4" />
                                    </div>
                                    <span className="font-black text-xs uppercase tracking-[0.25em]">Hentikan Sesi</span>
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
