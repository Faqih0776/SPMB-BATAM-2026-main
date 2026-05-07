"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { getNextRegistrationPage, getRegistrationStepState } from "@/lib/registration-steps";
import {
  School,
  MapPin,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Info,
  GraduationCap,
  Building2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { GoogleMap } from "@/components/google-map";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";


// Schema — jalur tidak perlu dipilih di sini, diambil dari status peserta
const sekolahSchema = z
  .object({
    idsekolah1: z
      .number({
        required_error: "Pilih sekolah pilihan pertama",
        invalid_type_error: "Pilih sekolah pilihan pertama",
      })
      .min(1, "Pilih sekolah pilihan pertama"),
    idsekolah2: z.number().optional().nullable(),
    idjalur: z.number().optional(),
  })
  .refine(
    (data) =>
      !data.idsekolah2 ||
      data.idsekolah2 === 0 ||
      data.idsekolah1 !== data.idsekolah2,
    {
      message: "Sekolah pilihan kedua tidak boleh sama dengan pilihan pertama",
      path: ["idsekolah2"],
    },
  )
  ;

type SekolahForm = z.infer<typeof sekolahSchema>;

interface Sekolah {
  id: number;
  nama_sekolah: string;
  alamat?: string;
  jenjang: string;
  quota_zonasi: number;
  lat?: number;
  long?: number;
  irisan?: string | null;
  jarak_km?: number;
  status?: number;
}

function formatJarak(km?: number): string | null {
  if (km == null || isNaN(km)) return null;
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

const formatSchoolName = (name: string) => {
  if (!name) return "";
  let f = name;
  f = f.replace(/Public Elementary School/gi, "SDN");
  f = f.replace(/State Primary School/gi, "SDN");
  f = f.replace(/Public Junior High School/gi, "SMPN");
  f = f.replace(/State Junior High School/gi, "SMPN");
  f = f.replace(/SD Negeri/gi, "SDN").replace(/SMP Negeri/gi, "SMPN");
  f = f.replace(/SD\s+N\s+/gi, "SDN ").replace(/SMP\s+N\s+/gi, "SMPN ");
  return f.replace(/\s+/g, " ").trim();
};

const isCoverageBasedPath = (pathName?: string | null) => {
  const lower = (pathName || "").toLowerCase();
  return lower.includes("zonasi") || lower.includes("domisili") || lower.includes("afirmasi");
};

export default function SekolahPage() {
  const { token, isAuthenticated, user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [sekolahList, setSekolahList] = useState<Sekolah[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentJalurId, setCurrentJalurId] = useState<number | null>(null);
  const [currentJalurNama, setCurrentJalurNama] = useState<string>("");
  const [currentKelurahanId, setCurrentKelurahanId] = useState<number | null>(
    null,
  );
  const [prestasiTotal, setPrestasiTotal] = useState<number | null>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SekolahForm>({
    resolver: zodResolver(sekolahSchema),
    defaultValues: { idsekolah1: 0, idsekolah2: 0 },
  });

  const selectedSekolah1 = watch("idsekolah1");
  const selectedSekolah2 = watch("idsekolah2");

  useEffect(() => {
    register("idsekolah1", { valueAsNumber: true });
    register("idsekolah2", { valueAsNumber: true });
  }, [register]);

  useEffect(() => {
    if (!isAuthenticated || !user || !token) return;

    const fetchData = async () => {
      setIsLoadingData(true);
      try {
        const jenjang = user.jenjang ? user.jenjang.toUpperCase().trim() : "";

        // First fetch profile and status to get idKelurahan and coordinates
        const [statusRes, profileRes] = await Promise.all([
          fetch(`${API_URL}/api/v1/peserta/status`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/v1/peserta/profile`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        // Extract idKelurahan and coordinates from profile
        let idKelurahan: number | null = null;
        let lat: number | null = null;
        let long: number | null = null;
        let profileData: any = null;

        if (profileRes.ok) {
          const pd = await profileRes.json();
          profileData = pd?.data ?? null;
          idKelurahan = Number(profileData?.idkelurahan) || null;
          lat = profileData?.lat ? Number(profileData.lat) : null;
          long = profileData?.long ? Number(profileData.long) : null;
          setCurrentKelurahanId(idKelurahan);
        }

        let idJalurData: any = null;
          if (statusRes.ok) {
            const sd = await statusRes.json();
            idJalurData = sd.data;
          
          const stepState = getRegistrationStepState(idJalurData);
          if (!stepState.sekolahOpen) {
            const blockedMessage = !stepState.dataDiriDone
              ? "Lengkapi data diri terlebih dahulu"
              : !stepState.jalurDone
                ? "Pilih jalur pendaftaran terlebih dahulu"
                : !stepState.prestasiDone && stepState.prestasiOpen
                  ? "Lengkapi data prestasi terlebih dahulu"
                  : !stepState.berkasDone
                    ? "Lengkapi berkas terlebih dahulu"
                    : !stepState.perwalianDone
                      ? "Lengkapi data orang tua terlebih dahulu"
                      : "Lengkapi langkah sebelumnya terlebih dahulu";
            toast.error(blockedMessage);
            router.replace(getNextRegistrationPage(idJalurData));
            return;
          }
           // Pre-fill pilihan sekolah yang sudah ada
           setValue("idsekolah1", Number(idJalurData?.idsekolah1) || 0);
           setValue("idsekolah2", Number(idJalurData?.idsekolah2) || 0);
           // Simpan jalur yang sudah dipilih
           const jid = idJalurData?.idjalur || null;
           setCurrentJalurId(jid);
           setCurrentJalurNama(idJalurData?.nama_jalur || "");
           setPrestasiTotal(
             idJalurData?.total_skor_prestasi != null
               ? Number(idJalurData.total_skor_prestasi)
               : null,
           );
           if (jid) setValue("idjalur", jid);
         }

        // Now fetch schools.
        // - Jalur Zonasi/Domisili/Afirmasi: pakai sekolah berdasarkan kelurahan irisan langsung
        // - Jalur lain (Prestasi/Afirmasi/dll): tampilkan semua sekolah
        let sekolahUrl = `${API_URL}/api/v1/sekolah`;
        const isCoverage = isCoverageBasedPath(idJalurData?.nama_jalur);
        if (isCoverage && idKelurahan && jenjang) {
          sekolahUrl = `${API_URL}/api/v1/sekolah/kelurahan/${idKelurahan}?jenjang=${encodeURIComponent(jenjang)}`;
        } else if (isCoverage && lat && long && jenjang) {
          const params = new URLSearchParams({
            jenjang,
            lat: lat.toString(),
            long: long.toString(),
          });

          if (idKelurahan) {
            params.append("id_kelurahan", idKelurahan.toString());
          }

          sekolahUrl = `${API_URL}/api/v1/sekolah/recommend?${params.toString()}`;
        } else {
          sekolahUrl = `${API_URL}/api/v1/sekolah?jenjang=${jenjang}`;
        }

        const sekolahRes = await fetch(sekolahUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (sekolahRes.ok) {
          const d = await sekolahRes.json();
          setSekolahList(d.data || []);
        }

        // Handle auto-pick from search (moved here)
        if (idJalurData) {
          const storedSchoolId = localStorage.getItem("selected_school_id");
          const storedJenjang = localStorage.getItem("selected_school_jenjang");
          if (storedSchoolId && storedJenjang === jenjang && !idJalurData?.idsekolah1) {
            const id = Number(storedSchoolId);
            setValue("idsekolah1", id, { shouldValidate: true });
            toast.info(`Sekolah ${localStorage.getItem("selected_school_name") || "pilihan"} telah dipilih otomatis.`);
          }
        }

        if (profileData) {
          setCurrentKelurahanId(Number(profileData?.idkelurahan) || null);
        }
      } catch {
        toast.error("Gagal memuat data sekolah");
      } finally {
        setIsLoadingData(false);
      }
    };

    fetchData();
  }, [isAuthenticated, token, user, setValue]);

  const onSubmit = async (data: SekolahForm) => {
    if (!currentJalurId) {
      toast.error("Pilih jalur pendaftaran terlebih dahulu");
      router.push("/dashboard/jalur");
      return;
    }

    setIsSaving(true);
    try {
      const body = {
        idsekolah1: data.idsekolah1,
        idsekolah2: data.idsekolah2,
        // Pilihan ke-3 hanya untuk Dinas/Super Admin (auto-assign). Peserta tidak boleh mengirim pilihan 3.
        idsekolah3: 0,
        idjalur: currentJalurId || 0,
      };
      const res = await fetch(`${API_URL}/api/v1/peserta/sekolah`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const result = await res.json();
      if (res.ok) {
        toast.success("Pilihan sekolah berhasil disimpan!");
        window.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(() => {
          router.push("/dashboard/konfirmasi");
        }, 900);
      } else {
        toast.error(result.message || "Gagal menyimpan pilihan");
      }
    } catch {
      toast.error("Terjadi kesalahan");
    } finally {
      setIsSaving(false);
    }
  };

  const filteredSekolah = useMemo(() => {
    let list = sekolahList;

    // STRICT JENJANG FILTER
    if (user?.jenjang) {
      const uJenjang = user.jenjang.toUpperCase().trim();
      list = list.filter((s) => s.jenjang === uJenjang);
    }

    // STATUS FILTER (Only Active Schools)
    // Beberapa endpoint tidak selalu mengirim `status`; anggap aktif kecuali status=0.
    list = list.filter((s) => s.status == null || s.status === 1);

    if (searchTerm) {
      const lo = searchTerm.toLowerCase();
      list = list.filter(
        (s) =>
          s.nama_sekolah.toLowerCase().includes(lo) ||
          formatSchoolName(s.nama_sekolah).toLowerCase().includes(lo) ||
          (s.alamat || "").toLowerCase().includes(lo),
      );
    }

    if (isCoverageBasedPath(currentJalurNama)) {
      if (!currentKelurahanId) {
        return list;
      }

      list = list.filter((s) => {
        const irisan = (s.irisan || "").trim();
        if (!irisan) {
          return false;
        }

        const coverageIds = irisan
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);

        return coverageIds.includes(String(currentKelurahanId));
      });
    }

    return list;
  }, [
    sekolahList,
    searchTerm,
    user?.jenjang,
    currentJalurNama,
    currentKelurahanId,
  ]);

  const getSekolahName = (id: any) =>
    formatSchoolName(
      sekolahList.find((s) => Number(s.id) === Number(id))?.nama_sekolah || "",
    ) || "Belum dipilih";
  const isCoveragePath = isCoverageBasedPath(currentJalurNama);

  if (isLoadingData || authLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-600/20 border-t-blue-600" />
          <School className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-blue-600 animate-pulse" />
        </div>
        <p className="text-slate-500 font-medium">Memuat data sekolah...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 pb-12 px-4 sm:px-0">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-[2rem] bg-gradient-to-br from-blue-700 to-indigo-800 p-6 sm:p-8 text-white shadow-xl shadow-blue-900/10">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 rounded-full bg-black/10 blur-3xl" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 bg-white/20 backdrop-blur-md rounded-2xl">
              <School className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight">
                Pilihan Sekolah
              </h1>
              <p className="text-blue-200 text-sm mt-0.5">
                Tentukan 2 sekolah tujuan pendaftaran Anda
              </p>
            </div>
          </div>

          {/* Step badge */}
          <div className="mt-4 flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 bg-white/15 backdrop-blur-sm rounded-2xl px-4 py-2 border border-white/20">
              <Badge className="bg-white/20 text-white hover:bg-white/20 border-none text-[10px] font-bold uppercase tracking-wider">
                Langkah 3 dari 5
              </Badge>
              <div className="w-px h-3 bg-white/20 mx-1" />
              <span className="text-sm text-blue-100 font-medium">
                Jenjang Anda:
              </span>
              <span className="text-white font-bold">
                {user?.jenjang?.toUpperCase() || "-"}
              </span>
            </div>
            {currentJalurId && (
              <div className="flex items-center gap-2 bg-emerald-500/20 backdrop-blur-sm rounded-2xl px-4 py-2 border border-emerald-500/30">
                <GraduationCap className="h-4 w-4 text-emerald-200" />
                <span className="text-xs text-emerald-100 font-medium">
                  Jalur: {currentJalurNama}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* LEFT: School list */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-slate-900 rounded-[24px] p-6 shadow-sm border border-slate-100 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-blue-500" />
                    Daftar Sekolah
                  </h3>
                  <p className="text-sm text-slate-500">
                    Pilih <strong>dua sekolah berbeda</strong> sebagai pilihan 1
                    dan 2 setelah jalur pendaftaran ditentukan.
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari nama sekolah..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {errors.idsekolah1 && (
                <div className="mb-4 bg-red-50 text-red-600 p-3 rounded-xl text-sm flex gap-2 border border-red-100">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  {errors.idsekolah1.message}
                </div>
              )}
              {errors.idsekolah2 && (
                <div className="mb-4 bg-red-50 text-red-600 p-3 rounded-xl text-sm flex gap-2 border border-red-100">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  {errors.idsekolah2.message}
                </div>
              )}

              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-2">
                {isCoveragePath && !currentKelurahanId && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    Lengkapi kelurahan di data diri terlebih dahulu agar sekolah
                    untuk jalur ini bisa difilter sesuai cakupan kelurahan.
                  </div>
                )}
                {filteredSekolah.map((sekolah) => {
                  const isS1 = Number(selectedSekolah1) === Number(sekolah.id);
                  const isS2 = Number(selectedSekolah2) === Number(sekolah.id);
                  return (
                    <div
                      key={sekolah.id}
                      className={`relative p-4 rounded-xl border-2 transition-all ${
                        isS1
                          ? "border-blue-500 bg-blue-50 shadow-sm"
                          : isS2
                            ? "border-indigo-500 bg-indigo-50 shadow-sm"
                            : "border-slate-100 hover:border-blue-200 bg-white"
                      }`}
                    >
                      {isS1 && (
                        <div className="absolute -top-2 -right-2 bg-blue-600 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow border-2 border-white z-10">
                          Pilihan 1
                        </div>
                      )}
                      {isS2 && (
                        <div className="absolute -top-2 -right-2 bg-indigo-600 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow border-2 border-white z-10">
                          Pilihan 2
                        </div>
                      )}
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4
                              className={`font-bold truncate ${isS1 ? "text-blue-700" : isS2 ? "text-indigo-700" : "text-slate-800"}`}
                            >
                              {formatSchoolName(sekolah.nama_sekolah)}
                            </h4>
                            <div className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-900/20 px-1.5 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-800/50">
                              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_5px_rgba(16,185,129,0.8)]" />
                              <span className="text-[7px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-tighter">
                                Live Connection Active
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {sekolah.alamat || "Alamat tidak tersedia"}
                            </span>
                          </div>
                          {formatJarak(sekolah.jarak_km) && (
                            <div className="flex items-center gap-1 mt-1">
                              <span className="text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100 rounded-full px-2 py-0.5">
                                📍 Jarak {formatJarak(sekolah.jarak_km)} dari rumah
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const id = Number(sekolah.id);
                              setValue("idsekolah1", isS1 ? 0 : id, {
                                shouldValidate: true,
                              });
                              if (!isS1 && isS2) setValue("idsekolah2", 0);
                            }}
                            disabled={isS2}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                              isS1
                                ? "bg-blue-600 text-white"
                                : "bg-white text-slate-600 border border-slate-300 hover:border-blue-300 hover:text-blue-600"
                            } ${isS2 ? "opacity-40 cursor-not-allowed" : "active:scale-95"}`}
                          >
                            {isS1 && <CheckCircle2 className="h-3 w-3" />}
                            {isS1 ? "Pilihan 1" : "Pilih 1"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const id = Number(sekolah.id);
                              setValue("idsekolah2", isS2 ? 0 : id, {
                                shouldValidate: true,
                              });
                              if (!isS2 && isS1) setValue("idsekolah1", 0);
                            }}
                            disabled={isS1}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                              isS2
                                ? "bg-indigo-600 text-white"
                                : "bg-white text-slate-600 border border-slate-300 hover:border-indigo-300 hover:text-indigo-600"
                            } ${isS1 ? "opacity-40 cursor-not-allowed" : "active:scale-95"}`}
                          >
                            {isS2 && <CheckCircle2 className="h-3 w-3" />}
                            {isS2 ? "Pilihan 2" : "Pilih 2"}
                          </button>
                        </div>
                      </div>

                      {/* Map for selected */}
                      {(isS1 || isS2) &&
                        sekolah.lat &&
                        sekolah.long && (
                        <div className="mt-4 rounded-xl overflow-hidden border border-slate-300 h-44 z-0 shadow-inner">
                          <GoogleMap
                            lat={Number(sekolah.lat)}
                            lng={Number(sekolah.long)}
                            zoom={16}
                            markerTitle={formatSchoolName(sekolah.nama_sekolah)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredSekolah.length === 0 && (
                  <div className="text-center py-10 text-slate-400">
                    <Search className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Sekolah tidak ditemukan</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Summary */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-[24px] p-6 shadow-xl shadow-slate-200/50 border border-slate-100">
                <h3 className="font-bold text-slate-800 mb-6 pb-4 border-b border-slate-100">
                  Ringkasan Pilihan
                </h3>

                {/* Jalur info */}
                <div className="mb-5 p-3 bg-blue-50 rounded-xl border border-blue-100">
                  <p className="text-xs font-semibold text-blue-500 uppercase tracking-wider mb-1">
                    Jalur Pendaftaran
                  </p>
                  {currentJalurId ? (
                    <p className="font-bold text-blue-900">
                      {currentJalurNama || `ID ${currentJalurId}`}
                    </p>
                  ) : (
                    <p className="text-amber-600 font-semibold text-sm">
                      ⚠ Belum dipilih
                    </p>
                  )}
                </div>

                <div className="space-y-5 relative">
                  <div className="absolute left-3.5 top-2 bottom-2 w-0.5 bg-slate-100 -z-10" />

                  {/* Pilihan 1 */}
                  <div className="flex gap-3">
                    <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 border-4 border-white font-bold text-xs">
                      1
                    </div>
                    <div>
                      <p className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-0.5">
                        Pilihan 1
                      </p>
                      <p className="font-bold text-slate-800 text-sm leading-snug">
                        {getSekolahName(selectedSekolah1)}
                      </p>
                    </div>
                  </div>

                  {/* Pilihan 2 */}
                  <div className="flex gap-3">
                    <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 border-4 border-white font-bold text-xs">
                      2
                    </div>
                    <div>
                      <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider mb-0.5">
                        Pilihan 2
                      </p>
                      <p className="font-bold text-slate-800 text-sm leading-snug">
                        {selectedSekolah2
                          ? getSekolahName(selectedSekolah2)
                          : "Belum dipilih"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={isSaving || !selectedSekolah1}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-xl font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />{" "}
                        Menyimpan...
                      </>
                    ) : (
                      <>
                        <span>Simpan & Lanjutkan</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                  {selectedSekolah1 > 0 && currentJalurId && (
                    <p className="text-[10px] text-center text-blue-600 mt-2 font-medium italic">
                      Langkah selanjutnya: Lengkapi data orang tua
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 flex gap-3">
                <Info className="h-5 w-5 text-amber-600 shrink-0" />
                <p className="text-xs text-amber-800 leading-relaxed">
                  {isCoveragePath
                    ? "Untuk jalur zonasi, domisili, atau afirmasi, pilihan sekolah mengikuti cakupan kelurahan yang diatur admin. Jarak hanya menjadi informasi tambahan, bukan aturan pembatas utama."
                    : "Untuk jalur selain zonasi, domisili, atau afirmasi, Anda dapat memilih sekolah yang tersedia tanpa pembatasan cakupan kelurahan."}
                </p>
              </div>
              {/prestasi|akademik/i.test(currentJalurNama || "") && (
                <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100">
                  <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600 mb-1">
                    Skor Prestasi
                  </p>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-bold text-indigo-900">
                      {prestasiTotal != null ? prestasiTotal.toFixed(2) : "0.00"}
                    </p>
                    <button
                      type="button"
                      onClick={() => router.push("/dashboard/prestasi")}
                      className="text-[10px] font-black uppercase tracking-widest text-indigo-700 hover:underline"
                    >
                      Ubah Data Prestasi
                    </button>
                  </div>
                  <p className="text-[10px] text-indigo-700/80 mt-1">
                    Pastikan nilai rapor & sertifikat sesuai dokumen asli.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
