"use client";

import { useState, useEffect, use } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Save, Building2, RefreshCw, Trash2, MapPin, Globe, Phone, Image as ImageIcon, Ruler, X, Info, PieChart, Target } from "lucide-react";
import { useRouter } from "next/navigation";
import { GooglePlacesAutocomplete } from "@/components/google-places-autocomplete";
import { GoogleMap } from "@/components/google-map";
import Link from "next/link";

export const dynamic = "force-dynamic";

type Jenjang = "SD" | "SMP";

export default function EditSekolahPage({ params }: { params: Promise<{ id: string }> }) {
    const { token } = useAdminAuth();
    const router = useRouter();
    const resolvedParams = use(params);
    const id = resolvedParams.id;

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [showMap, setShowMap] = useState(false);
    const [mapLocation, setMapLocation] = useState<{
        lat: number;
        lng: number;
    } | null>(null);
    const [imagePreviews, setImagePreviews] = useState<string[]>([]);
    const [allJalur, setAllJalur] = useState<any[]>([]);

    const [formData, setFormData] = useState({
        nama: "",
        jenjang: "SMP" as Jenjang,
        quota_zonasi: 0,
        quota_afirmasi: 0,
        quota_perpindahan: 0,
        quota_prestasi: 0,
        alamat: "",
        lat: "",
        long: "",
        no_telp: "",
        website: "",
        is_active: true,
        total_quota: 0,
        detectedKecamatan: "",
        jalur_quotas: [] as any[],
    });

    const [stats, setStats] = useState({
        diterima: 0,
        sisa_kuota: 0,
        total_pendaftar: 0,
        jalurTerisi: {} as Record<number, number>,
    });

    useEffect(() => {
        if (id && token) {
            fetchDetail();
            fetchAllJalur();
        }
    }, [id, token]);

    // Update individual quotas when total_quota or jenjang or allJalur changes
    useEffect(() => {
        if (allJalur.length > 0 && formData.total_quota > 0) {
            updateDynamicQuotas(formData.jenjang, formData.total_quota);
        }
    }, [formData.jenjang, formData.total_quota, allJalur]);

    const fetchAllJalur = async () => {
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
        }
    };

    const updateDynamicQuotas = (jenjang: Jenjang, total: number) => {
        const filteredJalur = allJalur.filter((j: any) =>
            (j.jenjang || "").toUpperCase() === jenjang.toUpperCase()
        );

        const newJalurQuotas = filteredJalur.map((j: any) => {
            const name = j.nama_jalur || j.namaJalur || "";
            const percentage = j.kuota || j.quota || 0;
            const calculated = Math.floor((total * percentage) / 100);

            return {
                idjalur: j.idjalur,
                nama_jalur: name,
                kuota: calculated,
                terisi: stats.jalurTerisi[j.idjalur] || 0
            };
        });

        // Legacy support
        const newLegacyQuotas = {
            quota_zonasi: 0,
            quota_afirmasi: 0,
            quota_perpindahan: 0,
            quota_prestasi: 0,
        };

        newJalurQuotas.forEach((jq: any) => {
            const name = jq.nama_jalur.toLowerCase();
            if (name.includes("zonasi") || name.includes("domisili")) newLegacyQuotas.quota_zonasi = jq.kuota;
            else if (name.includes("afirmasi")) newLegacyQuotas.quota_afirmasi = jq.kuota;
            else if (name.includes("perpindahan") || name.includes("mutasi")) newLegacyQuotas.quota_perpindahan = jq.kuota;
            else if (name.includes("prestasi")) newLegacyQuotas.quota_prestasi = jq.kuota;
        });

        setFormData(prev => ({
            ...prev,
            ...newLegacyQuotas,
            jalur_quotas: newJalurQuotas
        }));
    };

    const fetchDetail = async () => {
        setLoading(true);
        try {
            // Updated to the correct admin-dinas endpoint
            const res = await fetch(getApiUrl(`/api/v1/admin/dinas/sekolah/${id}/detail`), {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const json = await res.json();
                const d = json.data;
                setFormData({
                    nama: d.nama_sekolah,
                    jenjang: d.jenjang,
                    quota_zonasi: d.quota_zonasi || 0,
                    quota_afirmasi: d.quota_afirmasi || 0,
                    quota_perpindahan: d.quota_perpindahan || 0,
                    quota_prestasi: d.quota_prestasi || 0,
                    alamat: d.alamat || "",
                    lat: d.lat?.toString() || "",
                    long: d.long?.toString() || "",
                    no_telp: d.no_telp || "",
                    website: d.website || "",
                    is_active: d.status === 1,
                    total_quota: d.total_quota || 0,
                    detectedKecamatan: d.kecamatan || "",
                    jalur_quotas: d.jalur_quotas || [],
                });
                setStats({
                    diterima: d.diterima || 0,
                    sisa_kuota: d.sisa_kuota || 0,
                    total_pendaftar: d.total_pendaftar || 0,
                    jalurTerisi: (d.jalur_quotas || []).reduce((acc: any, curr: any) => {
                        acc[curr.idjalur] = curr.terisi || 0;
                        return acc;
                    }, {}),
                });
                if (d.lat && d.long) {
                    setMapLocation({ lat: d.lat, lng: d.long });
                    setShowMap(true);
                }
                if (d.photos) {
                    setImagePreviews(Array.isArray(d.photos) ? d.photos : JSON.parse(d.photos || "[]"));
                }
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!token) {
            alert("Token tidak tersedia. Silakan login ulang.");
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
            const res = await fetch(getApiUrl(`/api/v1/admin/sekolah/${id}`), {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(submitData),
            });

            if (res.ok) {
                alert("Sekolah berhasil diperbarui!");
                router.push(`/admin/dashboard/dinas/sekolah/${id}`);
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

    if (loading) {
        return (
            <AdminLayout title="Edit Sekolah" description="Loading data...">
                <div className="flex items-center justify-center p-20">
                    <div className="flex flex-col items-center gap-4">
                        <RefreshCw className="h-8 w-8 text-teal-600 animate-spin" />
                        <p className="text-sm text-slate-500 font-medium">Memuat data sekolah...</p>
                    </div>
                </div>
            </AdminLayout>
        );
    }

    return (
        <AdminLayout title="Edit Sekolah" description="Perbarui informasi sekolah">
            <div className="max-w-5xl mx-auto space-y-6">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <Link href={`/admin/dashboard/dinas/sekolah/${id}`} className="text-slate-500 hover:text-slate-900 text-xs font-semibold flex items-center gap-1 group">
                                <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" /> Detail Sekolah
                            </Link>
                            <div className="w-1 h-1 rounded-full bg-slate-300" />
                            <span className="text-xs text-slate-400 font-medium">Edit Data</span>
                        </div>
                        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
                            <Building2 className="h-6 w-6 text-teal-600" />
                            Edit {formData.nama}
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant="outline"
                            className="rounded-xl h-11 px-6 font-bold"
                            onClick={() => router.back()}
                            disabled={submitting}
                        >
                            Batal
                        </Button>
                        <Button
                            className="bg-teal-600 hover:bg-teal-700 text-white rounded-xl h-11 px-8 font-bold shadow-md shadow-teal-100 gap-2"
                            onClick={handleSubmit}
                            disabled={submitting}
                        >
                            {submitting ? (
                                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <Save className="h-4 w-4" />
                            )}
                            Simpan Perubahan
                        </Button>
                    </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-300 shadow-sm overflow-hidden">
                    <form onSubmit={handleSubmit} className="divide-y divide-slate-100">
                        {/* Maps Finder Section */}
                        <div className="p-8 bg-slate-100/50 space-y-6">
                            <div className="flex items-center gap-2 mb-2">
                                <MapPin className="h-4 w-4 text-teal-600" />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Perbarui Lokasi Maps</h3>
                            </div>

                            <div className="space-y-4">
                                <GooglePlacesAutocomplete
                                    onPlaceSelected={(place) => {
                                        let cleanName = place.nama;
                                        cleanName = cleanName.replace(/Public Elementary School/gi, "SD Negeri");
                                        cleanName = cleanName.replace(/Junior High School/gi, "SMP Negeri");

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
                                    label="Klik untuk mencari ulang di Google Maps..."
                                />

                                {showMap && mapLocation && (
                                    <div className="h-[300px] rounded-2xl overflow-hidden border border-slate-300 shadow-inner">
                                        <GoogleMap
                                            lat={mapLocation.lat}
                                            lng={mapLocation.lng}
                                            zoom={16}
                                            markerTitle={formData.nama || "Lokasi Sekolah"}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Basic Info Section */}
                        <div className="p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nama Sekolah</label>
                                    <input
                                        type="text"
                                        value={formData.nama}
                                        onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                                        className="w-full h-12 px-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Kecamatan (Otomatis)</label>
                                    <input
                                        type="text"
                                        value={formData.detectedKecamatan}
                                        className="w-full h-12 px-4 bg-slate-100 border border-slate-300 rounded-xl text-sm font-bold text-teal-600 focus:outline-none shadow-sm"
                                        readOnly
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Alamat Lengkap</label>
                                <textarea
                                    value={formData.alamat}
                                    onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
                                    className="w-full min-h-[100px] p-4 bg-white border border-slate-300 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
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
                                                    <p className="text-2xl font-black text-emerald-400 tabular-nums">{stats.diterima}</p>
                                                </div>
                                                <div className="h-12 w-px bg-white/10" />
                                                <div className="text-center group/stat">
                                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 group-hover/stat:text-amber-400 transition-colors">SISA</p>
                                                    <p className="text-2xl font-black text-amber-400 tabular-nums">
                                                        {formData.total_quota - stats.diterima > 0 ? formData.total_quota - stats.diterima : 0}
                                                    </p>
                                                </div>
                                                <div className="h-12 w-px bg-white/10" />
                                                <div className="text-center group/stat">
                                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 group-hover/stat:text-blue-400 transition-colors">RASIO</p>
                                                    <p className="text-2xl font-black text-blue-400 tabular-nums">
                                                        {formData.total_quota > 0 ? Math.round((stats.diterima / formData.total_quota) * 100) : 0}%
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Individual Jalur Boxes */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {formData.jalur_quotas && formData.jalur_quotas.length > 0 ? (
                                            formData.jalur_quotas.map((jq, idx) => (
                                                <div key={jq.idjalur} className="bg-slate-50 p-5 rounded-2xl border border-slate-200 transition-all hover:bg-white hover:border-indigo-300 group">
                                                    <div className="flex justify-between items-center mb-3">
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest group-hover:text-indigo-500">{jq.nama_jalur}</p>
                                                        <Badge className="bg-indigo-50 text-indigo-700 border-none text-[9px] font-black">
                                                            {allJalur.find(j => j.idjalur === jq.idjalur)?.kuota || 0}%
                                                        </Badge>
                                                    </div>
                                                    <div className="space-y-3">
                                                        <div className="relative">
                                                            <input
                                                                type="number"
                                                                value={jq.kuota}
                                                                onChange={(e) => {
                                                                    const newQuotas = [...formData.jalur_quotas];
                                                                    newQuotas[idx].kuota = parseInt(e.target.value) || 0;
                                                                    setFormData({ ...formData, jalur_quotas: newQuotas });
                                                                }}
                                                                className="w-full bg-white border border-slate-300 rounded-xl h-10 px-3 text-sm font-bold focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all"
                                                            />
                                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-300 uppercase">Siswa</span>
                                                        </div>
                                                        <div className="flex justify-between items-center text-[10px] font-bold">
                                                            <span className="text-slate-400 uppercase tracking-tighter">Terisi: <span className="text-indigo-600">{jq.terisi}</span></span>
                                                            <span className={`px-2 py-0.5 rounded-full ${jq.terisi >= jq.kuota && jq.kuota > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                                                                {jq.kuota > 0 ? Math.round((jq.terisi / jq.kuota) * 100) : 0}% Kapasitas
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="col-span-full py-10 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 italic text-sm">
                                                Tidak ada data jalur aktif untuk jenjang ini
                                            </div>
                                        )}
                                    </div>

                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2 p-4 bg-emerald-50 rounded-2xl border border-emerald-100/50">
                                            <Info className="h-4 w-4 text-emerald-500" />
                                            <p className="text-[11px] text-amber-700 font-bold leading-relaxed">
                                                Pengaturan kuota ini bersifat dinamis. Perubahan pada Total Kursi akan otomatis memperbarui distribusi jalur sesuai standar regulasi SPMB.
                                            </p>
                                        </div>

                                        {/* Capacity Progress Bar */}
                                        <div className="px-4 py-2">
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-2">
                                                    <div className={`h-2 w-2 rounded-full ${formData.total_quota > 0 && (stats.diterima / formData.total_quota) >= 0.9 ? 'bg-red-500 animate-pulse' : 'bg-teal-500'}`} />
                                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Keterisian Kapasitas</p>
                                                </div>
                                                <p className="text-[10px] font-black text-slate-900">{formData.total_quota > 0 ? Math.round((stats.diterima / formData.total_quota) * 100) : 0}%</p>
                                            </div>
                                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden p-0.5 shadow-inner border border-slate-50">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-1000 ${formData.total_quota > 0 && (stats.diterima / formData.total_quota) >= 0.9 ? "bg-rose-500" : "bg-teal-500"}`}
                                                    style={{ width: `${formData.total_quota > 0 ? Math.min((stats.diterima / formData.total_quota) * 100, 100) : 0}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Contacts & Coordinates */}
                        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-4">
                                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Kontak & Media</h3>
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">No. Telp</label>
                                        <div className="relative">
                                            <Phone className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                                            <input
                                                type="text"
                                                value={formData.no_telp}
                                                onChange={(e) => setFormData({ ...formData, no_telp: e.target.value })}
                                                className="w-full h-11 pl-10 pr-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Website</label>
                                        <div className="relative">
                                            <Globe className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                                            <input
                                                type="url"
                                                value={formData.website}
                                                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                                                className="w-full h-11 pl-10 pr-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Koordinat Lokasi</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Latitude</label>
                                        <input
                                            type="number"
                                            step="any"
                                            value={formData.lat}
                                            onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                                            className="w-full h-11 px-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Longitude</label>
                                        <input
                                            type="number"
                                            step="any"
                                            value={formData.long}
                                            onChange={(e) => setFormData({ ...formData, long: e.target.value })}
                                            className="w-full h-11 px-4 bg-white border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-sm"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Status Card */}
                        <div className="p-8 flex items-center justify-between text-wrap">
                            <div className="flex items-center gap-4">
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${formData.is_active ? "bg-teal-50 text-teal-600" : "bg-slate-100 text-slate-400"}`}>
                                    <Building2 className="h-6 w-6" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-900">Status Aktif Sekolah</p>
                                    <p className="text-xs text-slate-500">Tentukkan apakah sekolah ini aktif dalam sistem SPMB saat ini.</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setFormData({ ...formData, is_active: !formData.is_active })}
                                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none ${formData.is_active ? "bg-teal-600" : "bg-slate-200"}`}
                            >
                                <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${formData.is_active ? "translate-x-6" : "translate-x-1"}`} />
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AdminLayout>
    );
}
