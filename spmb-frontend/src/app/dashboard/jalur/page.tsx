"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
    GraduationCap,
    CheckCircle2,
    ArrowRight,
    Loader2,
    ChevronRight,
    Info,
    Globe,
    Star,
    Layers,
    Award,
    Home,
    BookOpen,
    Clock,
    Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { isPrestasiJalurStatus } from "@/lib/registration-steps";

export const dynamic = "force-dynamic";

interface Jalur {
    idjalur: number;
    nama_jalur: string;
    kode_jalur?: string;
    deskripsi?: string;
    jenjang?: string;
    kuota?: number;
    terisi?: number;
    tanggal_buka?: string;
    tanggal_tutup?: string;
    status?: number;
}

// Icon mapping per keyword jalur
function JalurIcon({ nama }: { nama: string }) {
    const lower = nama.toLowerCase();
    if (lower.includes("prestasi") || lower.includes("akademik")) return <Award className="h-6 w-6" />;
    if (lower.includes("afirmasi") || lower.includes("kip") || lower.includes("miskin")) return <Home className="h-6 w-6" />;
    if (lower.includes("mutasi") || lower.includes("pindah")) return <Globe className="h-6 w-6" />;
    if (lower.includes("zonasi") || lower.includes("domisili")) return <Layers className="h-6 w-6" />;
    if (lower.includes("alumni")) return <Users className="h-6 w-6" />;
    return <BookOpen className="h-6 w-6" />;
}

// Color mapping
function jalurColors(idx: number) {
    const colors = [
        { bg: "from-indigo-500 to-purple-600", light: "bg-indigo-50 border-indigo-200 text-indigo-700", icon: "bg-indigo-100 text-indigo-600" },
        { bg: "from-emerald-500 to-teal-600", light: "bg-emerald-50 border-emerald-200 text-emerald-700", icon: "bg-emerald-100 text-emerald-600" },
        { bg: "from-orange-500 to-amber-600", light: "bg-orange-50 border-orange-200 text-orange-700", icon: "bg-orange-100 text-orange-600" },
        { bg: "from-rose-500 to-pink-600", light: "bg-rose-50 border-rose-200 text-rose-700", icon: "bg-rose-100 text-rose-600" },
        { bg: "from-sky-500 to-blue-600", light: "bg-sky-50 border-sky-200 text-sky-700", icon: "bg-sky-100 text-sky-600" },
    ];
    return colors[idx % colors.length];
}

export default function JalurPage() {
    const { token, user } = useAuth();
    const router = useRouter();
    const [jalurList, setJalurList] = useState<Jalur[]>([]);
    const [selectedJalur, setSelectedJalur] = useState<Jalur | null>(null);
    const [currentJalurId, setCurrentJalurId] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

    useEffect(() => {
        if (token) fetchData();
    }, [token]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const API_KEY = process.env.NEXT_PUBLIC_API_KEY || "spmb-api-key-change-in-production";
            
            // Parallel: fetch jalur list + current status
            const [jalurRes, statusRes] = await Promise.all([
                fetch(`${API_URL}/api/v1/info/jalur`, {
                    headers: { "X-API-KEY": API_KEY }
                }),
                fetch(`${API_URL}/api/v1/peserta/status`, {
                    headers: { 
                        Authorization: `Bearer ${token}`,
                        "X-API-KEY": API_KEY
                    },
                }),
            ]);

            let jid: number | null = null;
            
            if (statusRes.ok) {
                const sd = await statusRes.json();
                jid = sd.data?.idjalur || null;
                setCurrentJalurId(jid);
            }

            if (jalurRes.ok) {
                const jd = await jalurRes.json();
                const list = jd.data || [];
                setJalurList(list);
                
                // Pre-select current jalur if list is now available
                if (jid) {
                    const found = list.find((j: any) => j.idjalur === jid);
                    if (found) setSelectedJalur(found);
                }
            }
        } catch (e) {
            console.error("Fetch data error:", e);
            toast.error("Gagal memuat data jalur");
        } finally {
            setLoading(false);
        }
    };

    // Set selected jalur once list and currentJalurId are available
    useEffect(() => {
        if (currentJalurId && jalurList.length > 0) {
            const found = jalurList.find((j) => j.idjalur === currentJalurId);
            if (found) setSelectedJalur(found);
        }
    }, [currentJalurId, jalurList]);

    const handleSave = async () => {
        if (!selectedJalur) {
            toast.error("Pilih jalur terlebih dahulu");
            return;
        }
        setSaving(true);
        try {
            const API_KEY = process.env.NEXT_PUBLIC_API_KEY || "spmb-api-key-change-in-production";
            console.log("🚀 Sending Select Jalur Request:", {
                url: `${API_URL}/api/v1/peserta/jalur`,
                id_jalur: selectedJalur.idjalur,
                token: token ? "Available" : "Missing"
            });

            const res = await fetch(`${API_URL}/api/v1/peserta/jalur`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                    "X-API-KEY": API_KEY,
                },
                body: JSON.stringify({ id_jalur: selectedJalur.idjalur }),
            });

            const data = await res.json();
            console.log("📥 Server Response:", { status: res.status, data });

            if (res.ok && data.status) {
                toast.success(`Jalur ${selectedJalur.nama_jalur} berhasil dipilih!`);
                const isPrestasiJalur = isPrestasiJalurStatus({
                    idjalur: selectedJalur.idjalur,
                    nama_jalur: selectedJalur.nama_jalur,
                });
                setTimeout(() => {
                  router.push(isPrestasiJalur ? "/dashboard/prestasi" : "/dashboard/berkas");
                }, 900);
            } else {
                toast.error(data.message || "Gagal menyimpan jalur");
            }
        } catch (error) {
            console.error("❌ Request Error:", error);
            toast.error("Terjadi kesalahan");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                <p className="text-slate-500 font-medium">Memuat daftar jalur...</p>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-8 pb-16 px-4 sm:px-0">

            {/* Header Banner */}
            <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-indigo-700 via-violet-600 to-purple-700 p-8 text-white shadow-2xl shadow-indigo-900/20">
                <div className="absolute -top-16 -right-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
                <div className="absolute -bottom-12 -left-12 h-48 w-48 rounded-full bg-black/10 blur-3xl" />
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-white/20 backdrop-blur-md rounded-2xl shadow-inner">
                            <GraduationCap className="h-8 w-8 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black tracking-tight">Pilih Jalur Pendaftaran</h1>
                            <div className="flex items-center gap-2 mt-1">
                                <Badge className="bg-white/20 text-white hover:bg-white/20 border-none text-[10px] font-bold uppercase tracking-wider">
                                    Langkah 2 dari 5
                                </Badge>
                                {currentJalurId && (
                                    <Badge className="bg-emerald-400 text-emerald-950 hover:bg-emerald-400 border-none text-[10px] font-bold">
                                        Sudah Dipilih
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </div>
                    <p className="text-indigo-100 text-sm leading-relaxed max-w-xl">
                        Pilih jalur yang sesuai dengan kondisi Anda. Jalur yang dipilih akan menentukan
                        dokumen apa saja yang perlu diunggah. Pastikan pilihan Anda sesuai sebelum melanjutkan.
                    </p>
                </div>
            </div>

            {/* Info Box */}
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4">
                <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                    <p className="text-sm font-semibold text-amber-900 mb-0.5">Perhatian Sebelum Memilih</p>
                    <p className="text-sm text-amber-800">
                        Pilihan jalur mempengaruhi berkas yang perlu Anda upload. Setelah memilih jalur, Anda masih bisa mengganti pilihan ini.
                        Jalur zonasi atau domisili akan membatasi pilihan sekolah berdasarkan cakupan kelurahan yang diatur admin.
                    </p>
                </div>
            </div>

            {/* Jalur Cards */}
            {jalurList.filter(j => !user?.jenjang || j.jenjang === user.jenjang.toUpperCase()).length === 0 ? (
                <div className="text-center py-16">
                    <GraduationCap className="h-16 w-16 text-slate-300 mx-auto mb-4" />
                    <h3 className="text-lg font-bold text-slate-500">Belum ada jalur tersedia untuk jenjang Anda</h3>
                    <p className="text-sm text-slate-400 mt-1">Sistem menyaring jalur otomatis berdasarkan jenjang akun Anda.</p>
                </div>
            ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                    {jalurList
                        .filter(j => !user?.jenjang || j.jenjang === user.jenjang.toUpperCase())
                        .map((jalur, idx) => {
                            const colors = jalurColors(idx);
                            const isSelected = selectedJalur?.idjalur === jalur.idjalur;
                            const isCurrent = currentJalurId === jalur.idjalur;
                            const now = new Date();
                            const isOpen = jalur.tanggal_buka && jalur.tanggal_tutup && now >= new Date(jalur.tanggal_buka) && now <= new Date(jalur.tanggal_tutup);

                            return (
                                <button
                                    key={jalur.idjalur}
                                    type="button"
                                    onClick={() => {
                                        if (!isOpen) {
                                            toast.error(`Pendaftaran jalur ${jalur.nama_jalur} sedang tidak dibuka`);
                                            return;
                                        }
                                        setSelectedJalur(jalur);
                                    }}
                                    className={`
                                        relative w-full text-left rounded-3xl border-2 p-5 transition-all duration-300
                                        ${!isOpen ? "opacity-60 grayscale-[0.5] border-slate-200 cursor-not-allowed" : 
                                          isSelected
                                            ? "border-indigo-500 bg-indigo-50 shadow-xl shadow-indigo-100 scale-[1.01]"
                                            : "border-slate-300 bg-white hover:border-indigo-300 hover:shadow-lg hover:-translate-y-0.5"
                                        }
                                    `}
                                >
                                    {isCurrent && (
                                        <div className="absolute -top-2 -right-2 bg-emerald-500 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-md">
                                            Jalur Saat Ini
                                        </div>
                                    )}
                                    <div className="flex items-start gap-4">
                                        <div className={`p-3 rounded-2xl shrink-0 ${isSelected ? `bg-gradient-to-br ${colors.bg} text-white` : colors.icon}`}>
                                            <JalurIcon nama={jalur.nama_jalur} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="font-black text-slate-800 text-base leading-tight">{jalur.nama_jalur}</h3>
                                                {isSelected && (
                                                    <div className="shrink-0 h-6 w-6 rounded-full bg-indigo-500 flex items-center justify-center">
                                                        <CheckCircle2 className="h-4 w-4 text-white" />
                                                    </div>
                                                )}
                                            </div>
                                            {jalur.kode_jalur && (
                                                <Badge variant="outline" className={`mt-1 text-[10px] font-bold ${colors.light}`}>
                                                    {jalur.kode_jalur}
                                                </Badge>
                                            )}
                                            {jalur.deskripsi && (
                                                <p className="text-sm text-slate-500 mt-2 leading-relaxed line-clamp-2">{jalur.deskripsi}</p>
                                            )}
                                            <div className="flex flex-col gap-3 mt-3">
                                                {jalur.tanggal_buka && jalur.tanggal_tutup && (
                                                    <div className="flex flex-col gap-2">
                                                        <div className="flex items-center gap-1.5 text-xs font-medium">
                                                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                                                            <span className="text-slate-600">
                                                                {new Date(jalur.tanggal_buka).toLocaleDateString("id-ID", { day: "numeric", month: "long" })}
                                                                {" – "}
                                                                {new Date(jalur.tanggal_tutup).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                                                            </span>
                                                        </div>
                                                        
                                                        {(() => {
                                                            const now = new Date();
                                                            const start = new Date(jalur.tanggal_buka);
                                                            const end = new Date(jalur.tanggal_tutup);
                                                            
                                                            if (now < start) {
                                                                return (
                                                                    <Badge variant="outline" className="w-fit bg-amber-50 text-amber-700 border-amber-200 text-[10px] py-0">
                                                                        Belum Dibuka
                                                                    </Badge>
                                                                );
                                                            } else if (now > end) {
                                                                return (
                                                                    <Badge variant="outline" className="w-fit bg-rose-50 text-rose-700 border-rose-200 text-[10px] py-0">
                                                                        Sudah Ditutup
                                                                    </Badge>
                                                                );
                                                            } else {
                                                                return (
                                                                    <Badge variant="outline" className="w-fit bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] py-0">
                                                                        Pendaftaran Aktif
                                                                    </Badge>
                                                                );
                                                            }
                                                        })()}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                </div>
            )}

            {/* Selected Confirmation */}
            {selectedJalur && (
                <div className="bg-indigo-50 border-2 border-indigo-200 rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-2xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-200">
                            <CheckCircle2 className="h-6 w-6 text-white" />
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">Jalur Dipilih</p>
                            <p className="text-lg font-black text-indigo-900">{selectedJalur.nama_jalur}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold px-6 py-3 rounded-2xl transition-all shadow-lg shadow-indigo-200 disabled:opacity-70 disabled:cursor-not-allowed w-full sm:w-auto justify-center"
                    >
                        {saving ? (
                            <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</>
                        ) : (
                            <><CheckCircle2 className="h-4 w-4" /> Simpan & Lanjutkan<ArrowRight className="h-4 w-4 ml-1" /></>
                        )}
                    </button>
                </div>
            )}

        </div>
    );
}
