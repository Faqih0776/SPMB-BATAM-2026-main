"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Save, Search, Trash2, CheckCircle2, AlertCircle, Loader2, Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

type Jenjang = "SD" | "SMP";

interface PendingSchool {
    query: string;
    status: "idle" | "searching" | "found" | "not_found" | "adding" | "added" | "error";
    error?: string;
    data?: {
        nama: string;
        alamat: string;
        lat: number;
        long: number;
        jenjang: Jenjang;
        no_telp?: string;
        website?: string;
        photos?: string[];
    };
}

function BulkAddSekolahContent() {
    const { token } = useAdminAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialJenjang = (searchParams.get("jenjang")?.toUpperCase() as Jenjang) || "SD";

    const [inputQueries, setInputQueries] = useState("");
    const [schools, setSchools] = useState<PendingSchool[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [scriptLoaded, setScriptLoaded] = useState(false);
    const [allJalur, setAllJalur] = useState<any[]>([]);

    // Load Google Maps Script
    useEffect(() => {
        if (typeof window !== "undefined" && (window as any).googleMapsLoaded) {
            setScriptLoaded(true);
            return;
        }

        const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
        if (!apiKey) return;

        if (document.querySelector(`script[src*="maps.googleapis.com"]`)) {
            setScriptLoaded(true);
            return;
        }

        const script = document.createElement("script");
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&language=id&callback=initGoogleMapsBulk`;
        script.async = true;
        script.defer = true;

        (window as any).initGoogleMapsBulk = () => {
            setScriptLoaded(true);
            (window as any).googleMapsLoaded = true;
        };

        document.head.appendChild(script);
    }, []);

    // Load Jalur for default quotas
    useEffect(() => {
        if (token) {
            fetch(getApiUrl("/api/v1/admin/super/jalur"), {
                headers: { Authorization: `Bearer ${token}` },
            })
                .then(res => res.json())
                .then(result => setAllJalur(result.data || []))
                .catch(err => console.error("Error fetching jalur:", err));
        }
    }, [token]);

    const handleSearchAll = async () => {
        const queries = inputQueries
            .split("\n")
            .map(q => q.trim())
            .filter(q => q.length > 0);

        if (queries.length === 0) return;

        const newSchools = queries.map(q => ({
            query: q,
            status: "idle" as const,
        }));

        setSchools(newSchools);
        setIsProcessing(true);

        for (let i = 0; i < newSchools.length; i++) {
            await resolveSchool(i, queries[i]);
        }

        setIsProcessing(false);
    };

    const resolveSchool = async (index: number, query: string) => {
        if (!(window as any).google) return;

        setSchools(prev => {
            const next = [...prev];
            next[index].status = "searching";
            return next;
        });

        try {
            // Standardize query to include Batam heavily to bias results
            const batamQuery = query.toLowerCase().includes("batam") ? query : `${query} Batam`;

            const placesService = new (window as any).google.maps.places.PlacesService(document.createElement("div"));

            // 1. Text Search is much better for finding specific named schools than Autocomplete
            const searchResults = await new Promise<any[]>((resolve) => {
                placesService.textSearch(
                    {
                        query: batamQuery,
                        location: new (window as any).google.maps.LatLng(1.1316, 104.0687), // Center on Batam
                        radius: 50000
                    },
                    (res: any[], status: string) => {
                        if (status === (window as any).google.maps.places.PlacesServiceStatus.OK && res && res.length > 0) {
                            // Filter valid results in Batam manually to avoid random Jakarta/Semarang results
                            const batamResults = res.filter(r => {
                                const addr = (r.formatted_address || "").toLowerCase();
                                return addr.includes("batam") || addr.includes("kepulauan riau") || addr.includes("kepri");
                            });
                            // If our filter found Batam matches, use them. Otherwise fallback to top result.
                            resolve(batamResults.length > 0 ? batamResults : [res[0]]);
                        } else {
                            resolve([]);
                        }
                    }
                );
            });

            if (searchResults.length === 0) {
                setSchools(prev => {
                    const next = [...prev];
                    next[index].status = "not_found";
                    return next;
                });
                return;
            }

            // 2. Get Details to extract phone, website, photos
            const details = await new Promise<any>((resolve) => {
                placesService.getDetails(
                    {
                        placeId: searchResults[0].place_id,
                        fields: ["name", "geometry", "formatted_address", "formatted_phone_number", "photos", "website"]
                    },
                    (res: any, status: string) => {
                        if (status === (window as any).google.maps.places.PlacesServiceStatus.OK && res) {
                            resolve(res);
                        } else {
                            resolve(searchResults[0]); // fallback
                        }
                    }
                );
            });

            let name = details.name || searchResults[0].name;

            // 3. Name Standardization (e.g. "SMPN 004 Batam" -> "SMP Negeri 4 Batam")
            name = name.replace(/Public Elementary School/gi, "SD Negeri");
            name = name.replace(/Junior High School/gi, "SMP Negeri");
            name = name.replace(/State Elementary School/gi, "SD Negeri");
            name = name.replace(/State Junior High School/gi, "SMP Negeri");

            // Title Case
            name = name.replace(/\w\S*/g, (txt: string) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());

            // Specific keywords standardization
            name = name.replace(/\bSmp\b/gi, "SMP");
            name = name.replace(/\bSd\b/gi, "SD");
            name = name.replace(/\bSmpn\b/gi, "SMP Negeri");
            name = name.replace(/\bSdn\b/gi, "SD Negeri");

            // Fix leading zero paddings (e.g., "SMP Negeri 004" -> "SMP Negeri 4")
            name = name.replace(/(SMP Negeri|SD Negeri)\s+0+(\d+)/gi, "$1 $2");

            // Fix missing spacing before number (e.g., "SMP Negeri4" -> "SMP Negeri 4")
            name = name.replace(/(SMP Negeri|SD Negeri)(\d+)/gi, "$1 $2");

            // Detect Jenjang
            let jenjang: Jenjang = initialJenjang;
            const upperName = name.toUpperCase();
            if (upperName.includes("SMP") || upperName.includes("JUNIOR HIGH")) {
                jenjang = "SMP";
            } else if (upperName.includes("SD ") || upperName.includes("SDN ") || upperName.includes("ELEMENTARY")) {
                jenjang = "SD";
            }

            setSchools(prev => {
                const next = [...prev];
                next[index].status = "found";
                next[index].data = {
                    nama: name,
                    alamat: details.formatted_address || "",
                    lat: details.geometry.location.lat(),
                    long: details.geometry.location.lng(),
                    jenjang: jenjang,
                    no_telp: details.formatted_phone_number,
                    website: details.website,
                    photos: details.photos?.slice(0, 3).map((p: any) => p.getUrl({ maxWidth: 400, maxHeight: 300 })),
                };
                return next;
            });
        } catch (err) {
            setSchools(prev => {
                const next = [...prev];
                next[index].status = "error";
                next[index].error = String(err);
                return next;
            });
        }
    };

    const handleAddAll = async () => {
        const readyToAdd = schools.filter(s => s.status === "found");
        if (readyToAdd.length === 0) return;

        setIsProcessing(true);

        for (let i = 0; i < schools.length; i++) {
            if (schools[i].status === "found") {
                await createSchool(i);
            }
        }

        setIsProcessing(false);
    };

    const createSchool = async (index: number) => {
        const school = schools[index];
        if (!school.data) return;

        setSchools(prev => {
            const next = [...prev];
            next[index].status = "adding";
            return next;
        });

        try {
            const jenjang = school.data.jenjang;
            const filteredJalur = allJalur.filter((j: any) => (j.jenjang || "").toUpperCase() === jenjang.toUpperCase());

            const quotas = {
                quota_zonasi: 0,
                quota_afirmasi: 0,
                quota_perpindahan: 0,
                quota_prestasi: 0,
            };

            filteredJalur.forEach((j: any) => {
                const name = (j.nama_jalur || j.namaJalur || "").toLowerCase();
                const kuota = j.kuota || j.quota || 0;
                if (name.includes("zonasi") || name.includes("domisili")) quotas.quota_zonasi = kuota;
                else if (name.includes("afirmasi")) quotas.quota_afirmasi = kuota;
                else if (name.includes("perpindahan") || name.includes("mutasi")) quotas.quota_perpindahan = kuota;
                else if (name.includes("prestasi")) quotas.quota_prestasi = kuota;
            });

            const res = await fetch(getApiUrl("/api/v1/admin/super/sekolah"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    ...school.data,
                    ...quotas,
                    lat: school.data.lat,
                    long: school.data.long,
                    no_telp: school.data.no_telp ? school.data.no_telp.substring(0, 20) : "",
                }),
            });

            if (res.ok) {
                setSchools(prev => {
                    const next = [...prev];
                    next[index].status = "added";
                    return next;
                });
            } else {
                const err = await res.json();
                throw new Error(err.message || "Gagal membuat sekolah");
            }
        } catch (err) {
            setSchools(prev => {
                const next = [...prev];
                next[index].status = "error";
                next[index].error = String(err);
                return next;
            });
        }
    };

    return (
        <AdminLayout title="Bulk Search Add Sekolah" description="Tambah banyak sekolah sekaligus dengan pencarian Google">
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="sm" onClick={() => router.back()} className="gap-2">
                        <ArrowLeft className="h-4 w-4" />
                        Kembali
                    </Button>
                    <h1 className="text-2xl font-bold">Bulk Search Add Sekolah</h1>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <div className="rounded-xl border bg-card p-6 shadow-sm">
                            <label className="text-sm font-medium mb-2 block">Daftar Pencarian (Satu baris satu sekolah)</label>
                            <textarea
                                className="w-full h-60 p-3 rounded-md border bg-background text-sm focus:ring-2 focus:ring-primary outline-none"
                                placeholder="SMP Negeri 1 Batam&#10;SMP Negeri 2 Batam&#10;SD Negeri 01 Batam Kota"
                                value={inputQueries}
                                onChange={(e) => setInputQueries(e.target.value)}
                                disabled={isProcessing}
                            />
                            <Button
                                onClick={handleSearchAll}
                                className="w-full mt-4"
                                disabled={isProcessing || !scriptLoaded || !inputQueries.trim()}
                            >
                                {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                                Cari & Validasi Data
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="rounded-xl border bg-card shadow-sm h-[600px] flex flex-col">
                            <div className="p-4 border-b flex items-center justify-between">
                                <h3 className="font-semibold text-sm">Hasil Pencarian ({schools.length})</h3>
                                <Button
                                    size="sm"
                                    onClick={handleAddAll}
                                    disabled={isProcessing || !schools.some(s => s.status === "found")}
                                >
                                    <Plus className="mr-2 h-4 w-4" />
                                    Tambah Semua yang Valid
                                </Button>
                            </div>
                            <div className="flex-1 overflow-auto p-4 space-y-3">
                                {schools.length === 0 && (
                                    <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-50">
                                        <Search className="h-10 w-10 mb-2" />
                                        <p className="text-sm">Belum ada hasil pencarian</p>
                                    </div>
                                )}
                                {schools.map((school, i) => (
                                    <div key={i} className="p-3 rounded-lg border bg-white flex items-start gap-3 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <h4 className="font-medium text-sm truncate">
                                                    {school.data?.nama || school.query}
                                                </h4>
                                                {school.data && (
                                                    <Badge variant="secondary" className="text-[10px] h-4">
                                                        {school.data.jenjang}
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-muted-foreground line-clamp-1">
                                                {school.data?.alamat || (school.status === "searching" ? "Mencari..." : "Siap dicari")}
                                            </p>
                                            {school.error && (
                                                <p className="text-[10px] text-red-500 mt-1 italic">{school.error}</p>
                                            )}
                                        </div>
                                        <div className="shrink-0 flex items-center h-full">
                                            {school.status === "searching" && <Loader2 className="h-4 w-4 animate-spin text-blue-500" />}
                                            {school.status === "found" && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                                            {school.status === "not_found" && <AlertCircle className="h-4 w-4 text-emerald-400" />}
                                            {school.status === "added" && <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200">Selesai</Badge>}
                                            {school.status === "adding" && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                                            {school.status === "error" && <AlertCircle className="h-4 w-4 text-red-500" />}

                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 ml-1 text-muted-foreground hover:text-red-500"
                                                onClick={() => setSchools(prev => prev.filter((_, idx) => idx !== i))}
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}

export default function BulkAddSekolahPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center">Loading...</div>}>
            <BulkAddSekolahContent />
        </Suspense>
    );
}
