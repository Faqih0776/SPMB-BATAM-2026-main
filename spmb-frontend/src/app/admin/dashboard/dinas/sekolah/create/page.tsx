"use client";

import { useState, useEffect, Suspense } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Save, Building2, MapPin, Globe, Phone, Image as ImageIcon, Ruler, X, Info, PieChart, Target } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { GooglePlacesAutocomplete } from "@/components/google-places-autocomplete";
import { GoogleMap } from "@/components/google-map";
import Link from "next/link";

export const dynamic = "force-dynamic";

type Jenjang = "SD" | "SMP";

function CreateSekolahContent() {
    const { token } = useAdminAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const defaultJenjang = (searchParams.get("jenjang") as Jenjang) || "SMP";

    const [submitting, setSubmitting] = useState(false);
    const [showMap, setShowMap] = useState(false);
    const [mapLocation, setMapLocation] = useState<{
        lat: number;
        lng: number;
    } | null>(null);
    const [imagePreviews, setImagePreviews] = useState<string[]>([]);

    const [formData, setFormData] = useState({
        nama: "",
        jenjang: defaultJenjang,
        quota_zonasi: 0,
        quota_afirmasi: 0,
        quota_perpindahan: 0,
        quota_prestasi: 0,
        alamat: "",
        lat: "",
        long: "",
        no_telp: "",
        website: "",
        total_quota: 0,
        detectedKecamatan: "",
    });

    const [jalurLoading, setJalurLoading] = useState(false);
    const [allJalur, setAllJalur] = useState<any[]>([]);

    // Fetch all jalur once to calculate quotas automatically
    useEffect(() => {
        if (token && allJalur.length === 0) {
            fetchAllJalur();
        }
    }, [token]);

    // Update quotas instantly when jenjang or total_quota or cached jalur data changes
    useEffect(() => {
        if (allJalur.length > 0) {
            updateQuotasFromCache(formData.jenjang, formData.total_quota);
        }
    }, [formData.jenjang, formData.total_quota, allJalur]);

    const fetchAllJalur = async () => {
        setJalurLoading(true);
        try {
            const res = await fetch(getApiUrl("/api/v1/admin/jalur"), {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const result = await res.json();
                setAllJalur(result.data || []);
            }
        } catch (error) {
            console.error("Error fetching jalur data:", error);
        } finally {
            setJalurLoading(false);
        }
    };

    const updateQuotasFromCache = (jenjang: Jenjang, total: number) => {
        const filteredJalur = allJalur.filter((j: any) =>
            (j.jenjang || "").toUpperCase() === jenjang.toUpperCase()
        );

        const newQuotas = {
            quota_zonasi: 0,
            quota_afirmasi: 0,
            quota_perpindahan: 0,
            quota_prestasi: 0,
        };

        filteredJalur.forEach((j: any) => {
            const name = (j.nama_jalur || j.namaJalur || "").toLowerCase();
            const percentage = j.kuota || j.quota || 0;
            const calculated = Math.floor((total * percentage) / 100);

            if (name.includes("zonasi") || name.includes("domisili")) newQuotas.quota_zonasi = calculated;
            else if (name.includes("afirmasi")) newQuotas.quota_afirmasi = calculated;
            else if (name.includes("perpindahan") || name.includes("mutasi")) newQuotas.quota_perpindahan = calculated;
            else if (name.includes("prestasi")) newQuotas.quota_prestasi = calculated;
        });

        setFormData(prev => ({
            ...prev,
            ...newQuotas
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!token) {
            alert("Token tidak tersedia. Silakan login ulang.");
            return;
        }

        if (formData.total_quota <= 0) {
            alert("Total kuota tidak boleh 0!");
            return;
        }

        const submitData = {
            ...formData,
            lat: formData.lat ? parseFloat(formData.lat) : null,
            long: formData.long ? parseFloat(formData.long) : null,
            photos: imagePreviews,
        };

        setSubmitting(true);

        try {
            const res = await fetch(getApiUrl("/api/v1/admin/sekolah"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(submitData),
            });

            if (res.ok) {
                alert("Sekolah berhasil ditambahkan!");
                router.push(`/admin/dashboard/dinas/sekolah?jenjang=${formData.jenjang}`);
            } else {
                const result = await res.json();
                alert("Gagal: " + result.message);
            }
        } catch (error) {
            alert("Gagal menyimpan data: " + error);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminLayout title="Tambah Sekolah" description="Tambah sekolah baru ke sistem">
            <div className="max-w-5xl mx-auto space-y-6">
                {/* Header Section */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full hover:bg-slate-100"
                            onClick={() => router.back()}
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tambah Sekolah Baru</h1>
                            <p className="text-sm text-slate-500 font-medium">Lengkapi data sekolah untuk jenjang {formData.jenjang}</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
                    <form onSubmit={handleSubmit} className="divide-y divide-slate-100">
                        {/* Section 1: Google Maps Finder */}
                        <div className="p-8 space-y-6 bg-slate-100/50">
                            <div className="flex items-center gap-2 mb-2">
                                <MapPin className="h-4 w-4 text-teal-600" />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Cari di Google Maps</h3>
                            </div>

                            <div className="space-y-4">
                                <GooglePlacesAutocomplete
                                    onPlaceSelected={(place) => {
                                        let cleanName = place.nama;
                                        cleanName = cleanName.replace(/Public Elementary School/gi, "SD Negeri");
                                        cleanName = cleanName.replace(/Junior High School/gi, "SMP Negeri");

                                        let detectedJenjang: Jenjang = formData.jenjang;
                                        const upperName = cleanName.toUpperCase();
                                        if (upperName.includes("SMP")) detectedJenjang = "SMP";
                                        else if (upperName.includes("SD ")) detectedJenjang = "SD";

                                        let detectedKecamatan = "";
                                        if (place.address_components) {
                                            const kecComp = place.address_components.find((comp: any) =>
                                                comp.types.includes("administrative_area_level_3")
                                            );
                                            if (kecComp) {
                                                detectedKecamatan = kecComp.long_name.replace(/Kecamatan\s+|Kec\.\s+/gi, "").trim();
                                            }
                                        }

                                        setFormData(prev => ({
                                            ...prev,
                                            nama: cleanName,
                                            jenjang: detectedJenjang,
                                            alamat: place.alamat,
                                            lat: place.lat.toString(),
                                            long: place.long.toString(),
                                            no_telp: place.noTelp || prev.no_telp,
                                            website: place.website || prev.website,
                                            detectedKecamatan: detectedKecamatan,
                                        }));
                                        setMapLocation({ lat: place.lat, lng: place.long });
                                        if (place.photos && place.photos.length > 0) {
                                            setImagePreviews(place.photos);
                                        }
                                        setShowMap(true);
                                    }}
                                    onInputChange={(val) => setFormData(prev => ({ ...prev, nama: val }))}
                                    defaultValue={formData.nama}
                                    label="Ketik nama sekolah atau alamat di sini..."
                                />

                                <p className="text-xs text-slate-500 italic">
                                    💡 Tip: Cari sekolah di atas untuk mengisi Nama, Alamat, No. Telp, Website, dan Peta secara otomatis.
                                </p>

                                {showMap && mapLocation && (
                                    <div className="rounded-xl border border-slate-300 overflow-hidden shadow-sm animate-in fade-in slide-in-from-top-2 duration-500">
                                        <div className="bg-white px-4 py-2 border-b border-slate-100 flex justify-between items-center">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Preview Lokasi</span>
                                            <button type="button" onClick={() => setShowMap(false)} className="text-[10px] font-bold text-rose-500 hover:text-rose-600">Sembunyikan Peta</button>
                                        </div>
                                        <div className="h-[300px]">
                                            <GoogleMap
                                                lat={mapLocation.lat}
                                                lng={mapLocation.lng}
                                                zoom={16}
                                                markerTitle={formData.nama || "Lokasi Sekolah"}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Section 2: Informasi Dasar */}
                        <div className="p-8 space-y-6">
                            <div className="flex items-center gap-2 mb-2">
                                <Building2 className="h-4 w-4 text-teal-600" />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Informasi Utama</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nama Sekolah</label>
                                    <input
                                        type="text"
                                        value={formData.nama}
                                        onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                                        className="w-full h-12 px-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all shadow-sm"
                                        placeholder="Contoh: SMP Negeri 1 Batam"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Jenjang</label>
                                    <select
                                        value={formData.jenjang}
                                        onChange={(e) => setFormData({ ...formData, jenjang: e.target.value as Jenjang })}
                                        className="w-full h-12 px-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all appearance-none cursor-pointer shadow-sm"
                                    >
                                        <option value="SD">SD (Sekolah Dasar)</option>
                                        <option value="SMP">SMP (Sekolah Menengah Pertama)</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Kecamatan (Otomatis)</label>
                                    <input
                                        type="text"
                                        value={formData.detectedKecamatan}
                                        className="w-full h-12 px-4 bg-slate-100 border border-slate-300 rounded-xl text-sm font-bold text-teal-600 focus:outline-none"
                                        readOnly
                                        placeholder="Terdeteksi dari alamat Maps..."
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Alamat Lengkap</label>
                                <textarea
                                    value={formData.alamat}
                                    onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
                                    className="w-full min-h-[100px] p-4 bg-white border border-slate-300 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all shadow-sm"
                                    placeholder="Jl. Gajah Mada No. 1..."
                                    rows={3}
                                    required
                                />
                            </div>
                        </div>

                        {/* Capacity Dashboard Section */}
                        <div className="p-8">
                            <div className="bg-white rounded-3xl border border-slate-300 shadow-sm overflow-hidden flex flex-col">
                                <div className="px-8 py-6 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between">
                                    <h2 className="font-black text-slate-800 flex items-center gap-2 text-xs uppercase tracking-[0.2em]">
                                        <PieChart className="h-4 w-4 text-indigo-600" /> Pengaturan Kuota
                                    </h2>
                                    <Badge variant="outline" className="bg-white text-indigo-600 border-indigo-100 text-[10px] font-black uppercase tracking-widest h-6 px-3">
                                        Live Calculation
                                    </Badge>
                                </div>
                                <div className="p-8 space-y-8">
                                    {/* Total Capacity & Stats Box */}
                                    <div className="p-8 bg-slate-900 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group">
                                        <div className="absolute -top-10 -right-10 opacity-5 rotate-12 transition-transform group-hover:scale-110 duration-700">
                                            <Target className="h-48 w-48" />
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center relative z-10">
                                            {/* Total Input Area */}
                                            <div className="md:col-span-6 border-r border-white/10 pr-8">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-4 font-mono opacity-60">Capacity Dashboard</p>
                                                <div className="relative">
                                                    <input
                                                        type="number"
                                                        value={formData.total_quota}
                                                        onChange={(e) => setFormData({ ...formData, total_quota: parseInt(e.target.value) || 0 })}
                                                        className="bg-transparent text-7xl font-black tracking-tighter text-teal-400 focus:outline-none w-full tabular-nums hover:text-teal-300 transition-colors"
                                                        required
                                                        min="0"
                                                        placeholder="0"
                                                    />
                                                    <div className="text-xs font-black text-slate-500 mt-2 flex items-center gap-2">
                                                        <Ruler className="h-3 w-3" /> TOTAL KURSI TERSEDIA
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Live Stats Area */}
                                            <div className="md:col-span-6 flex justify-between items-center pl-4">
                                                <div className="text-center group/stat">
                                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 group-hover/stat:text-emerald-400 transition-colors">TERISI</p>
                                                    <p className="text-2xl font-black text-emerald-400 tabular-nums">0</p>
                                                </div>
                                                <div className="h-12 w-px bg-white/10" />
                                                <div className="text-center group/stat">
                                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 group-hover/stat:text-amber-400 transition-colors">SISA</p>
                                                    <p className="text-2xl font-black text-amber-400 tabular-nums">
                                                        {formData.total_quota}
                                                    </p>
                                                </div>
                                                <div className="h-12 w-px bg-white/10" />
                                                <div className="text-center group/stat">
                                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 group-hover/stat:text-blue-400 transition-colors">RASIO</p>
                                                    <p className="text-2xl font-black text-blue-400 tabular-nums">0%</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Individual Jalur Boxes */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                        {allJalur
                                            .filter((j: any) => (j.jenjang || "").toUpperCase() === formData.jenjang.toUpperCase())
                                            .map((jq) => {
                                                const calculated = Math.floor((formData.total_quota * (jq.kuota || 0)) / 100);
                                                return (
                                                    <div key={jq.idjalur} className="bg-slate-100/50 p-6 rounded-3xl border border-slate-100 transition-all hover:bg-indigo-50/30 hover:border-indigo-100 group relative">
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 group-hover:text-indigo-500 transition-colors">{jq.nama_jalur}</p>
                                                        <div className="flex items-end justify-between">
                                                            <div>
                                                                <p className="text-3xl font-black text-slate-800 tabular-nums group-hover:text-indigo-600 transition-colors">{calculated}</p>
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">KURSI</p>
                                                            </div>
                                                            <div className="flex flex-col items-end gap-1">
                                                                <Badge variant="outline" className="bg-white border-indigo-100 text-indigo-600 text-[10px] font-black h-6 px-2.5 rounded-lg shadow-sm">
                                                                    {jq.kuota}%
                                                                </Badge>
                                                                <p className="text-[9px] font-bold text-slate-300 italic">*Regulasi</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        }
                                    </div>

                                    <div className="flex items-center gap-2 p-4 bg-emerald-50 rounded-2xl border border-emerald-100/50">
                                        <Info className="h-4 w-4 text-emerald-500" />
                                        <p className="text-[11px] text-amber-700 font-bold leading-relaxed">
                                            Pengaturan kuota ini bersifat dinamis. Perubahan pada Total Kursi akan otomatis memperbarui distribusi jalur sesuai standar regulasi SPMB.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 4: Kontak & Koordinat */}
                        <div className="p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Phone className="h-4 w-4 text-teal-600" />
                                        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Kontak</h3>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">No. Telp Sekolah</label>
                                            <input
                                                type="text"
                                                value={formData.no_telp}
                                                onChange={(e) => setFormData({ ...formData, no_telp: e.target.value })}
                                                className="w-full h-11 px-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                                placeholder="0778-xxxx"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Website</label>
                                            <div className="relative">
                                                <Globe className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                                                <input
                                                    type="url"
                                                    value={formData.website}
                                                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                                                    className="w-full h-11 pl-10 pr-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                                    placeholder="https://..."
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 mb-2">
                                        <MapPin className="h-4 w-4 text-teal-600" />
                                        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Koordinat</h3>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Latitude</label>
                                            <input
                                                type="number"
                                                step="any"
                                                value={formData.lat}
                                                onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                                                className="w-full h-11 px-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                                placeholder="X.XXXX"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Longitude</label>
                                            <input
                                                type="number"
                                                step="any"
                                                value={formData.long}
                                                onChange={(e) => setFormData({ ...formData, long: e.target.value })}
                                                className="w-full h-11 px-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                                placeholder="Y.YYYY"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 5: Galeri */}
                        <div className="p-8 space-y-6">
                            <div className="flex items-center gap-2 mb-2">
                                <ImageIcon className="h-4 w-4 text-teal-600" />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Galeri Sekolah (Opsional)</h3>
                            </div>

                            {imagePreviews.length > 0 ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                                        {imagePreviews.map((img, i) => (
                                            <div key={i} className="aspect-square rounded-xl border border-slate-300 overflow-hidden relative group">
                                                <img src={img} className="w-full h-full object-cover" />
                                                <button
                                                    type="button"
                                                    onClick={() => setImagePreviews(prev => prev.filter((_, idx) => idx !== i))}
                                                    className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
                                                >
                                                    <X className="h-3 w-3 text-rose-500" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setImagePreviews([])}
                                        className="text-xs font-black text-rose-500 uppercase tracking-widest hover:underline"
                                    >
                                        Hapus Semua Foto
                                    </button>
                                </div>
                            ) : (
                                <div className="aspect-video max-h-[200px] rounded-2xl border-2 border-dashed border-slate-300 bg-slate-100 flex flex-col items-center justify-center text-center p-8 group hover:border-teal-500 transition-all cursor-pointer relative overflow-hidden">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={(e) => {
                                            const files = Array.from(e.target.files || []);
                                            files.forEach((file) => {
                                                const reader = new FileReader();
                                                reader.onloadend = () => {
                                                    setImagePreviews((prev) => [...prev, reader.result as string]);
                                                };
                                                reader.readAsDataURL(file);
                                            });
                                        }}
                                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                    />
                                    <div className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                                        <ImageIcon className="h-6 w-6 text-slate-400 group-hover:text-teal-500" />
                                    </div>
                                    <p className="text-sm font-bold text-slate-600">Klik untuk unggah foto sekolah</p>
                                    <p className="text-xs text-slate-400 mt-1">PNG, JPG (Max 5MB)</p>
                                </div>
                            )}
                        </div>

                        {/* Submit Footer */}
                        <div className="p-8 bg-slate-100/80 flex flex-col md:flex-row items-center justify-between gap-4">
                            <p className="text-xs font-medium text-slate-500 max-w-md">
                                Pastikan seluruh data sudah benar sebelum menyimpan. Data sekolah akan langsung diproses dan didaftarkan ke sistem SPMB.
                            </p>
                            <div className="flex items-center gap-3 w-full md:w-auto">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="flex-1 md:flex-none h-12 rounded-xl text-sm font-bold px-8 shadow-sm"
                                    onClick={() => router.back()}
                                    disabled={submitting}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    className="flex-1 md:flex-none h-12 rounded-xl text-sm font-bold px-10 bg-teal-600 hover:bg-teal-700 text-white shadow-lg shadow-teal-100 gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
                                    disabled={submitting}
                                >
                                    {submitting ? (
                                        <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <Save className="h-4 w-4" />
                                    )}
                                    Simpan & Daftarkan Sekolah
                                </Button>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
        </AdminLayout>
    );
}

export default function CreateSekolahPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center">Loading...</div>}>
            <CreateSekolahContent />
        </Suspense>
    );
}
