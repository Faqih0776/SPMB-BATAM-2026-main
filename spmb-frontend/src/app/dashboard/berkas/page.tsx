"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  File as FileIcon,
  ShieldCheck,
  GraduationCap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getApiUrl } from "@/lib/api";
import { getRegistrationStepState, getNextRegistrationPage } from "@/lib/registration-steps";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface MasterBerkas {
  id: number;
  nama_berkas: string;
  kode_berkas: string;
  is_required: boolean;
  tipe_allowed: string;
  max_size_kb: number;
  keterangan: string;
}

interface PesertaBerkas {
  id: number;
  id_berkas: number;
  file_path: string;
  file_size: number;
  status: string;
  catatan_admin: string;
}

interface FileState {
  file: File | null;
  preview: string | null;
  type: "image" | "pdf" | null;
  uploaded_path?: string;
  status?: string;
  catatan_admin?: string;
}

function isRejectedStatus(status?: string): boolean {
  const normalized = (status || "").toUpperCase();
  return (
    normalized === "REJECTED" ||
    normalized === "DITOLAK" ||
    normalized === "REVISI"
  );
}

function isPendingReverification(state?: Partial<FileState>): boolean {
  if (!state?.uploaded_path) return false;
  const normalizedStatus = (state.status || "").toUpperCase();
  return (
    normalizedStatus === "PENDING" &&
    Boolean((state.catatan_admin || "").trim())
  );
}

function isSatisfiedDoc(state?: Partial<FileState>): boolean {
  if (!state?.uploaded_path) return false;
  if (isRejectedStatus(state.status)) return false;
  if (isPendingReverification(state)) return false;
  return true;
}

interface RegistrationStatus {
  idjalur?: number | null;
  nama_jalur?: string | null;
  tanggal_lahir?: string | null;
  complete_datadiri?: number | null;
  complete_perwalian?: number | null;
  complete_berkas?: number | null;
  self_konfirmation?: number | null;
}

interface ParticipantProfile {
  nama_lengkap?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  jenis_kelamin?: "L" | "P";
  idagama?: number;
  nisn?: string | null;
  alamat?: string | null;
  idkelurahan?: number | null;
  lat?: number | null;
  long?: number | null;
  asal_sekolah?: string | null;
  kurang_mampu?: number | boolean | null;
  desil?: number | null;
  khusus?: number | boolean | null;
  keterangan_khusus?: string | null;
  berasal_dari_tk?: number | boolean | null;
  asal_tk?: string | null;
  kota?: string | null;
  provinsi?: string | null;
  transportasi?: number | null;
  gender_confirm?: boolean | null;
}

export default function BerkasPage() {
  const { token } = useAuth();
  const router = useRouter();
  const [masterBerkas, setMasterBerkas] = useState<MasterBerkas[]>([]);
  const [userBerkas, setUserBerkas] = useState<Record<number, FileState>>({});
  const [loading, setLoading] = useState(true);
  const [uploadingField, setUploadingField] = useState<number | null>(null);
  const [idJalur, setIdJalur] = useState<number | null>(null);
  const [jalurNama, setJalurNama] = useState<string>("");
  const [tanggalLahir, setTanggalLahir] = useState<string>("");
  const [participantProfile, setParticipantProfile] =
    useState<ParticipantProfile | null>(null);
  const [kondisiKhusus, setKondisiKhusus] = useState<{
    kurang_mampu: number;
    desil: number;
    khusus: number;
    keterangan_khusus: string;
  }>({
    kurang_mampu: 0,
    desil: 0,
    khusus: 0,
    keterangan_khusus: "",
  });
  const [savingKondisiKhusus, setSavingKondisiKhusus] = useState(false);
  const [uploadSummary, setUploadSummary] = useState<{
    namaBerkas: string;
    totalUploaded: number;
    totalRequired: number;
    requiredRemaining: number;
  } | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState<any>(null);
  const isJalurAfirmasi = /afirmasi/i.test(jalurNama || "");

  useEffect(() => {
    if (token) {
      initData();
    }
  }, [token]);

  const initData = async () => {
    setLoading(true);
    try {
      // 1. Ambil status peserta untuk mendapat id_jalur
      let currentJalurId: number | null = null;
      try {
        const statusRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/status`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          const stepState = getRegistrationStepState(statusData?.data);
          setRegistrationStatus(statusData?.data);

          currentJalurId = statusData.data?.idjalur || null;
          setIdJalur(currentJalurId);
          setJalurNama(statusData.data?.nama_jalur || "");
          setTanggalLahir(statusData.data?.tanggal_lahir || "");
        }
      } catch {}

      // 2. Ambil master berkas — filter by jalur peserta via query param
      try {
        const profileRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/profile`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (profileRes.ok) {
          const profileData = await profileRes.json();
          const profile = (profileData?.data || {}) as ParticipantProfile;
          setParticipantProfile(profile);
          setKondisiKhusus({
            kurang_mampu: toFlagNumber(profile.kurang_mampu),
            desil: Number(profile.desil) || 0,
            khusus: toFlagNumber(profile.khusus),
            keterangan_khusus: profile.keterangan_khusus || "",
          });
        }
      } catch {}

      const jalurParam = currentJalurId ? `?id_jalur=${currentJalurId}` : "";
      const masterRes = await fetch(
        getApiUrl(`/api/v1/master/berkas${jalurParam}`),
      );
      const masterData = await masterRes.json();
      const masterList: MasterBerkas[] = masterData.data || [];
      setMasterBerkas(masterList);

      const userRes = await fetch(getApiUrl("/api/v1/peserta/berkas/dynamic"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const userData = await userRes.json();
      const uploadedList: PesertaBerkas[] = userData.data || [];

      const initialUserBerkas: Record<number, FileState> = {};
      uploadedList.forEach((ub) => {
        initialUserBerkas[ub.id_berkas] = {
          file: null,
          preview: ub.file_path,
          type: ub.file_path.endsWith(".pdf") ? "pdf" : "image",
          uploaded_path: ub.file_path,
          status: ub.status,
          catatan_admin: ub.catatan_admin || "",
        };
      });
      setUserBerkas(initialUserBerkas);
    } catch (error) {
      console.error("Error loading berkas data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveKondisiKhusus = async () => {
    if (!participantProfile) {
      toast.error("Data peserta belum dimuat");
      return;
    }

    if (
      !participantProfile.nama_lengkap ||
      !participantProfile.tempat_lahir ||
      !participantProfile.tanggal_lahir ||
      !participantProfile.jenis_kelamin ||
      !participantProfile.idagama
    ) {
      toast.error("Data diri belum lengkap untuk menyimpan kondisi khusus");
      return;
    }

    if (kondisiKhusus.kurang_mampu === 1 && !kondisiKhusus.desil) {
      toast.error("Pilih desil DTSEN terlebih dahulu untuk jalur afirmasi");
      return;
    }

    setSavingKondisiKhusus(true);
    try {
      const submitData = {
        ...participantProfile,
        tanggal_lahir: normalizeDateForSubmit(participantProfile.tanggal_lahir),
        kurang_mampu: kondisiKhusus.kurang_mampu,
        desil: kondisiKhusus.desil,
        khusus: kondisiKhusus.khusus,
        keterangan_khusus:
          kondisiKhusus.khusus === 1
            ? kondisiKhusus.keterangan_khusus.trim() || undefined
            : undefined,
      };

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/data-diri`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(submitData),
        },
      );

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result?.message || "Gagal menyimpan kondisi khusus");
      }

      toast.success("Kondisi khusus berhasil disimpan");
      setParticipantProfile((current) =>
        current
          ? {
              ...current,
              kurang_mampu: kondisiKhusus.kurang_mampu,
              desil: kondisiKhusus.desil,
              khusus: kondisiKhusus.khusus,
              keterangan_khusus:
                kondisiKhusus.khusus === 1
                  ? kondisiKhusus.keterangan_khusus.trim()
                  : null,
            }
          : current,
      );
    } catch (error) {
      console.error("Error saving kondisi khusus:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan kondisi khusus",
      );
    } finally {
      setSavingKondisiKhusus(false);
    }
  };

  const handleFileChange =
    (id: number, settings: MasterBerkas) =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (file.size > settings.max_size_kb * 1024) {
        toast.error(
          `File ${settings.nama_berkas} terlalu besar. Maksimal ${settings.max_size_kb}KB.`,
        );
        return;
      }

      setUploadingField(id);
      const formData = new FormData();
      formData.append("id_berkas", id.toString());
      formData.append("file", file);

      try {
        const res = await fetch(getApiUrl("/api/v1/peserta/berkas/dynamic"), {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });

        const result = await res.json();
        if (res.ok) {
          const isImage = file.type.startsWith("image/");
          const previousState = userBerkas[id];
          const nextUserBerkas: Record<number, FileState> = {
            ...userBerkas,
            [id]: {
              file: null,
              preview: result.data.file_path as string,
              type: isImage ? "image" : "pdf",
              uploaded_path: result.data.file_path as string,
              status: "PENDING",
              catatan_admin: previousState?.catatan_admin || "",
            },
          };
          const requiredRemaining = masterBerkas.filter((berkas) => {
            if (!isRequiredForParticipant(berkas)) return false;
            return !isSatisfiedDoc(nextUserBerkas[berkas.id]);
          }).length;
          const requiredUploaded = masterBerkas.filter((berkas) => {
            return (
              isRequiredForParticipant(berkas) &&
              isSatisfiedDoc(nextUserBerkas[berkas.id])
            );
          }).length;
          const totalUploaded = Object.values(nextUserBerkas).filter(
            (doc) => doc.uploaded_path,
          ).length;
          const totalRequired = masterBerkas.filter((berkas) =>
            isRequiredForParticipant(berkas),
          ).length;
          const stillHasRejectedDocs = Object.values(nextUserBerkas).some(
            (doc) => isRejectedStatus(doc.status),
          );
          const stillHasPendingReverificationDocs = Object.values(
            nextUserBerkas,
          ).some((doc) => isPendingReverification(doc));
          setUploadSummary({
            namaBerkas: settings.nama_berkas,
            totalUploaded,
            totalRequired,
            requiredRemaining,
          });

          setUserBerkas(nextUserBerkas);

          toast.success(`✅ ${settings.nama_berkas} berhasil diupload!`, {
            duration: 4000,
          });

          const missingBerkas = masterBerkas
            .filter((berkas) => isRequiredForParticipant(berkas))
            .filter((berkas) => !isSatisfiedDoc(nextUserBerkas[berkas.id]))
            .map((berkas) => berkas.nama_berkas);

          if (
            requiredRemaining <= 0 &&
            !stillHasRejectedDocs &&
            !stillHasPendingReverificationDocs
          ) {
            setTimeout(() => {
              toast.info(
                `Semua berkas wajib sudah lengkap. Kamu akan diarahkan ke langkah berikutnya.`,
                { duration: 7000 },
              );
            }, 900);
            setTimeout(async () => {
              try {
                const res = await fetch(
                  `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/status`,
                  { headers: { Authorization: `Bearer ${token}` } },
                );
                if (res.ok) {
                  const result = await res.json();
                  router.push("/dashboard/perwalian");
                } else {
                  router.push("/dashboard/perwalian");
                }
              } catch {
                router.push("/dashboard/perwalian");
              }
            }, 1800);
          } else if (
            stillHasRejectedDocs ||
            stillHasPendingReverificationDocs
          ) {
            setTimeout(() => {
              toast.info(
                `Masih ada berkas yang perlu verifikasi ulang. Tunggu operator memeriksa dokumen yang baru diunggah sebelum lanjut ke konfirmasi.`,
                { duration: 7000 },
              );
            }, 900);
          } else {
            setTimeout(() => {
              toast.info(
                `Masih ada ${requiredRemaining} berkas wajib yang belum diunggah.`,
                { duration: 7000 },
              );
            }, 900);
            if (missingBerkas.length > 0) {
              setTimeout(() => {
                toast.info(
                  `Berkas yang belum diunggah:\n${missingBerkas.join("\n")}`,
                  { duration: 7000 },
                );
              }, 1500);
            }
          }

          setTimeout(() => {
            toast.info(
              `Ringkasan berkas: ${totalUploaded} berkas tersimpan, ${requiredUploaded}/${totalRequired} berkas wajib lengkap.`,
              { duration: 7000 },
            );
          }, 500);
        } else {
          toast.error(result.message || "Gagal upload");
        }
      } catch (error) {
        toast.error("Terjadi kesalahan saat upload");
      } finally {
        setUploadingField(null);
      }
    };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
        <p className="text-slate-500 font-medium">
          Memuat persyaratan berkas...
        </p>
      </div>
    );
  }

  const requiredBerkas = masterBerkas.filter((b) =>
    isRequiredForParticipant(b),
  );
  const optionalBerkas = masterBerkas.filter(
    (b) => !isRequiredForParticipant(b),
  );

  const uploadedCount = masterBerkas.filter(
    (b) => userBerkas[b.id]?.uploaded_path,
  ).length;
  const totalCount = masterBerkas.length;
  const requiredUploadedCount = requiredBerkas.filter((b) =>
    isSatisfiedDoc(userBerkas[b.id]),
  ).length;
  const requiredTotalCount = requiredBerkas.length;
  const isAllRequiredUploaded = requiredUploadedCount === requiredTotalCount;
  const hasRejectedDocs = Object.values(userBerkas).some((doc) =>
    isRejectedStatus(doc.status),
  );
  const hasPendingReverificationDocs = Object.values(userBerkas).some((doc) =>
    isPendingReverification(doc),
  );
  const requiredProgressPercent =
    requiredTotalCount > 0
      ? (requiredUploadedCount / requiredTotalCount) * 100
      : 0;

  // Guard: jika jalur belum dipilih, tampilkan peringatan
  if (!loading && idJalur === null) {
    return (
      <div className="max-w-4xl mx-auto py-16 px-4 text-center">
        <div className="bg-amber-50 border-2 border-amber-200 rounded-3xl p-12">
          <GraduationCap className="h-16 w-16 text-amber-400 mx-auto mb-5" />
          <h2 className="text-2xl font-black text-slate-800 mb-3">
            Pilih Jalur Dulu
          </h2>
          <p className="text-slate-600 mb-6 max-w-md mx-auto">
            Kamu belum memilih jalur pendaftaran. Berkas yang perlu diunggah
            berbeda-beda tergantung jalur yang dipilih.
          </p>
          <Link
            href="/dashboard/jalur"
            className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold px-6 py-3 rounded-xl transition-colors shadow-lg shadow-amber-200"
          >
            Pilih Jalur Sekarang →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12 px-4 sm:px-0">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-indigo-700 via-blue-600 to-cyan-500 p-8 text-white shadow-2xl shadow-blue-900/20">
        <div className="relative z-10 flex flex-col md:flex-row justify-between gap-8">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 bg-white/20 rounded-2xl backdrop-blur-md shadow-inner">
                <FileText className="h-7 w-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-black tracking-tight leading-none">
                  Berkas Pendaftaran
                </h1>
                <div className="flex items-center gap-2 mt-2">
                  <Badge className="bg-emerald-400 text-emerald-950 hover:bg-emerald-400 border-none text-[9px] font-black uppercase tracking-widest px-2 py-0.5">
                    Secure v1.3
                  </Badge>
                  <span className="text-[10px] text-blue-100 font-medium opacity-80">
                    AES-256 Encrypted
                  </span>
                </div>
                {jalurNama && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="bg-white/20 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                      Jalur: {jalurNama}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <p className="text-blue-50 text-sm leading-relaxed max-w-md opacity-90 italic">
              Lengkapi seluruh dokumen persyaratan untuk melanjutkan proses
              pendaftaran. Data Anda tersimpan secara aman di server terenkripsi
              kami.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Badge className="bg-white/15 text-white border-white/20 text-[10px] font-bold">
                {requiredUploadedCount} / {requiredTotalCount} berkas wajib
                lengkap
              </Badge>
              <Badge className="bg-emerald-400/15 text-emerald-100 border-emerald-300/20 text-[10px] font-bold">
                {totalCount > 0
                  ? `${uploadedCount} total berkas tersimpan`
                  : "Belum ada berkas"}
              </Badge>
            </div>
          </div>

          <div className="flex flex-col justify-center items-center md:items-end gap-2">
            <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 border border-white/20 shadow-2xl flex flex-col items-center min-w-[180px]">
              <div className="relative h-20 w-20 mb-3">
                <svg className="h-full w-full" viewBox="0 0 36 36">
                  <path
                    className="stroke-white/20"
                    strokeWidth="3"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="stroke-emerald-400 transition-all duration-1000 ease-out"
                    strokeWidth="3"
                    strokeDasharray={`${requiredProgressPercent}, 100`}
                    strokeLinecap="round"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-black leading-none">
                    {requiredUploadedCount}
                  </span>
                  <span className="text-[9px] font-bold opacity-60 uppercase">
                    WAJIB
                  </span>
                </div>
              </div>
              <div className="text-center">
                <p className="text-[10px] font-black uppercase tracking-wider text-blue-100">
                  Progres Berkas Wajib
                </p>
                {isAllRequiredUploaded ? (
                  <span className="text-[10px] font-bold text-emerald-300 flex items-center gap-1 justify-center mt-1">
                    <CheckCircle2 className="h-3 w-3" /> Wajib Terpenuhi
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1 justify-center mt-1">
                    <AlertCircle className="h-3 w-3" />{" "}
                    {requiredTotalCount - requiredUploadedCount} Wajib Belum
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-white/5 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -top-12 -right-12 w-64 h-64 bg-cyan-400/10 rounded-full blur-3xl"></div>
      </div>

      {isJalurAfirmasi && (
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Kondisi Khusus
                </h3>
                <p className="text-sm text-slate-500">
                  Hanya untuk jalur Afirmasi.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <label className="flex items-start gap-4 rounded-2xl border border-slate-200 p-4 transition-colors hover:bg-slate-50">
              <input
                type="checkbox"
                checked={kondisiKhusus.kurang_mampu === 1}
                onChange={(e) =>
                  setKondisiKhusus((current) => ({
                    ...current,
                    kurang_mampu: e.target.checked ? 1 : 0,
                  }))
                }
                className="mt-1 h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="block font-semibold text-slate-800">
                  Keluarga Kurang Mampu
                </span>
                <span className="text-sm text-slate-500">
                  Centang jika peserta berasal dari keluarga kurang mampu.
                </span>
              </div>
            </label>

            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <label className="text-sm font-semibold text-slate-700">
                Desil DTSEN
              </label>
              <select
                value={kondisiKhusus.desil}
                onChange={(e) =>
                  setKondisiKhusus((current) => ({
                    ...current,
                    desil: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              >
                <option value={0}>-- Pilih Desil --</option>
                <option value={1}>Desil 1</option>
                <option value={2}>Desil 2</option>
                <option value={3}>Desil 3</option>
                <option value={4}>Desil 4</option>
                <option value={5}>Desil 5</option>
              </select>
              <p className="text-xs text-slate-500">
                Pilih desil DTSEN dari Dinas Sosial. Yang diakui: 1 sampai 5.
              </p>
            </div>

            <label className="flex items-start gap-4 rounded-2xl border border-slate-200 p-4 transition-colors hover:bg-slate-50">
              <input
                type="checkbox"
                checked={kondisiKhusus.khusus === 1}
                onChange={(e) =>
                  setKondisiKhusus((current) => ({
                    ...current,
                    khusus: e.target.checked ? 1 : 0,
                    keterangan_khusus: e.target.checked
                      ? current.keterangan_khusus
                      : "",
                  }))
                }
                className="mt-1 h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="block font-semibold text-slate-800">
                  Berkebutuhan Khusus
                </span>
                <span className="text-sm text-slate-500">
                  Centang jika peserta memiliki kebutuhan khusus tertentu.
                </span>
              </div>
            </label>

            {kondisiKhusus.khusus === 1 && (
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <label className="text-sm font-semibold text-slate-700">
                  Keterangan Khusus
                </label>
                <textarea
                  value={kondisiKhusus.keterangan_khusus}
                  onChange={(e) =>
                    setKondisiKhusus((current) => ({
                      ...current,
                      keterangan_khusus: e.target.value,
                    }))
                  }
                  rows={3}
                  placeholder="Jelaskan kebutuhan khusus yang dimiliki..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blue-50 px-4 py-3">
              <p className="text-sm text-blue-900">
                Setelah disimpan, data ini ikut dipakai untuk menyesuaikan
                dokumen berkas.
              </p>
              <button
                type="button"
                onClick={handleSaveKondisiKhusus}
                disabled={savingKondisiKhusus || !participantProfile}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-colors",
                  savingKondisiKhusus || !participantProfile
                    ? "cursor-not-allowed bg-slate-200 text-slate-500"
                    : "bg-blue-600 text-white hover:bg-blue-700",
                )}
              >
                {savingKondisiKhusus ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Simpan Kondisi Khusus
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {uploadSummary && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-blue-900 shadow-sm">
          <p className="text-sm font-bold">
            {uploadSummary.namaBerkas} sudah tersimpan.
          </p>
          <p className="mt-1 text-xs text-blue-700">
            Total berkas tersimpan: {uploadSummary.totalUploaded}. Berkas wajib
            lengkap:{" "}
            {uploadSummary.totalRequired - uploadSummary.requiredRemaining}/
            {uploadSummary.totalRequired}.
          </p>
        </div>
      )}

      {!isAllRequiredUploaded && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-2xl p-4 flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center">
            <AlertCircle className="h-6 w-6 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-amber-900 dark:text-amber-100">
              Langkah Penting: Dokumen Wajib
            </h4>
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Harap unggah seluruh dokumen berlabel{" "}
              <span className="font-bold">WAJIB</span> untuk dapat memverifikasi
              pendaftaran Anda.
            </p>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {requiredBerkas.length > 0 && (
          <>
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-2 px-2">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">
                  Dokumen Utama & Wajib
                </span>
                <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1"></div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-bold border-slate-300 text-slate-500"
                >
                  {requiredUploadedCount}/{requiredTotalCount}
                </Badge>
              </div>
            </div>
            {requiredBerkas.map((b) => (
              <BerkasItem
                key={b.id}
                item={b}
                isRequired={true}
                state={userBerkas[b.id]}
                isUploading={uploadingField === b.id}
                canReplace={isRejectedStatus(userBerkas[b.id]?.status)}
                onFileChange={handleFileChange(b.id, b)}
              />
            ))}
          </>
        )}

        {optionalBerkas.length > 0 && (
          <>
            <div className="md:col-span-2 mt-6">
              <div className="flex items-center gap-3 mb-2 px-2">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">
                  Dokumen Pendukung (Opsional)
                </span>
                <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1"></div>
              </div>
            </div>
            {optionalBerkas.map((b) => (
              <BerkasItem
                key={b.id}
                item={b}
                isRequired={false}
                state={userBerkas[b.id]}
                isUploading={uploadingField === b.id}
                canReplace={isRejectedStatus(userBerkas[b.id]?.status)}
                onFileChange={handleFileChange(b.id, b)}
              />
            ))}
          </>
        )}
      </div>

      <footer className="relative overflow-hidden bg-white dark:bg-slate-950 p-6 rounded-[2rem] border border-slate-300 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none">
        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/30 shadow-inner group">
              <ShieldCheck className="h-10 w-10 text-emerald-500 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                Server Terenkripsi & Terlindungi
                <Badge className="bg-emerald-500/10 text-emerald-600 border-none text-[9px] uppercase font-black tracking-widest px-2">
                  Secure SSL
                </Badge>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed max-w-sm mt-1">
                Data Anda dienkripsi dengan standar industri militer{" "}
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  AES-256
                </span>
                . Kerahasiaan dokumen Anda adalah prioritas utama kami.
              </p>
            </div>
          </div>
          <button
            onClick={async () => {
              if (!isAllRequiredUploaded || hasPendingReverificationDocs) {
                toast.warning(
                  hasPendingReverificationDocs
                    ? "Masih ada dokumen yang menunggu verifikasi ulang."
                    : "Beberapa dokumen wajib belum diunggah. Pastikan Anda melengkapinya segera.",
                );
                return;
              }
              try {
                const res = await fetch(
                  `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/status`,
                  { headers: { Authorization: `Bearer ${token}` } },
                );
                if (res.ok) {
                  const result = await res.json();
                  router.push("/dashboard/perwalian");
                } else {
                  router.push("/dashboard/perwalian");
                }
              } catch {
                router.push("/dashboard/perwalian");
              }
            }}
            className={cn(
              "w-full sm:w-auto px-12 py-4 rounded-2xl text-sm font-black transition-all duration-300 shadow-lg hover:-translate-y-1 active:scale-95 uppercase tracking-wider",
              isAllRequiredUploaded
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-blue-500/20"
                : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed sm:cursor-pointer sm:bg-slate-800 sm:text-white",
            )}
          >
            Lanjut ke Konfirmasi
          </button>
        </div>
        <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/5 blur-[80px] rounded-full"></div>
      </footer>
    </div>
  );
}

function BerkasItem({
  item,
  isRequired,
  state,
  isUploading,
  canReplace,
  onFileChange,
}: {
  item: MasterBerkas;
  isRequired: boolean;
  state?: FileState;
  isUploading: boolean;
  canReplace: boolean;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const docState: Partial<FileState> = state ?? {};
  const hasUploadedFile = Boolean(docState.uploaded_path);
  const canUpload = !hasUploadedFile || canReplace;
  const normalizedStatus = (docState.status || "").toUpperCase();
  const isVerified =
    normalizedStatus === "VERIFIED" ||
    normalizedStatus === "TERVERIFIKASI" ||
    normalizedStatus === "DITERIMA" ||
    normalizedStatus === "APPROVED";
  const isRejected = isRejectedStatus(docState.status);
  const progressValue = isUploading
    ? 65
    : isPendingReverification(docState)
      ? 75
      : hasUploadedFile
        ? 100
        : 0;
  const progressIndicatorClass = isVerified
    ? "bg-emerald-500"
    : isRejected
      ? "bg-rose-500"
      : hasUploadedFile
        ? "bg-blue-500"
        : "bg-slate-300";
  const progressLabel = isUploading
    ? "Sedang mengupload..."
    : isVerified
      ? "Terverifikasi"
      : isRejected
        ? "Perlu upload ulang"
        : isPendingReverification(docState)
          ? "Menunggu verifikasi ulang"
          : hasUploadedFile
            ? "Sudah diunggah"
            : "Belum diunggah";

  return (
    <div className="bg-white dark:bg-slate-950 rounded-2xl p-5 border border-slate-300 dark:border-slate-800 shadow-sm relative overflow-hidden group">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            {item.nama_berkas}
            {isRequired && (
              <span className="text-[10px] text-red-500 px-1.5 py-0.5 bg-red-50 dark:bg-red-900/20 rounded-full font-bold">
                WAJIB
              </span>
            )}
            {docState.uploaded_path && (
              <span className="text-[10px] text-emerald-700 px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 rounded-full font-bold">
                BERKAS ADA
              </span>
            )}
          </h4>
          <p className="text-[10px] text-slate-500 mt-0.5">
            {item.keterangan ||
              `Format: ${item.tipe_allowed} (Max ${item.max_size_kb}KB)`}
          </p>
          {docState.uploaded_path && (
            <p className="text-[10px] text-emerald-600 mt-1 font-medium">
              Sudah ada 1 berkas tersimpan untuk dokumen ini.
            </p>
          )}
        </div>
        {docState.status && (
          <div
            className={cn(
              "px-2 py-0.5 rounded text-[10px] font-bold",
              docState.status === "VERIFIED"
                ? "bg-emerald-100 text-emerald-700"
                : docState.status === "REJECTED"
                  ? "bg-red-100 text-red-700"
                  : "bg-blue-100 text-blue-700",
            )}
          >
            {docState.status}
          </div>
        )}
      </div>

      <div className="mb-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
          <span>Progress Upload</span>
          <span
            className={cn(
              isVerified
                ? "text-emerald-600"
                : isRejected
                  ? "text-rose-600"
                  : isUploading
                    ? "text-blue-600"
                    : "text-slate-500",
            )}
          >
            {progressLabel}
          </span>
        </div>
        <Progress
          value={progressValue}
          className="h-2 bg-slate-200"
          indicatorClassName={progressIndicatorClass}
        />
      </div>

      {docState.status === "REJECTED" && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
          <div className="text-[11px] font-black uppercase tracking-widest text-red-600 mb-1">
            Dokumen Ditolak
          </div>
          <p className="text-sm font-semibold">
            {docState.catatan_admin?.trim()
              ? docState.catatan_admin
              : "Dokumen ditolak oleh verifikator. Silakan unggah ulang berkas yang sesuai."}
          </p>
          <p className="mt-1 text-xs text-red-700">
            Klik upload ulang pada dokumen ini untuk mengganti file yang
            ditolak.
          </p>
        </div>
      )}

      {isPendingReverification(docState) && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <div className="text-[11px] font-black uppercase tracking-widest text-amber-600 mb-1">
            Menunggu Verifikasi Ulang
          </div>
          <p className="text-sm font-semibold">
            File baru sudah terkirim dan sedang menunggu operator sekolah
            memeriksa ulang berkas ini.
          </p>
        </div>
      )}

      {hasUploadedFile ? (
        <div className="relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/50">
          {docState.type === "image" ? (
            <div className="aspect-video w-full relative">
              <img
                src={docState.uploaded_path}
                alt="Berkas"
                className="w-full h-full object-cover"
              />
              {canUpload && (
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                  <label className="cursor-pointer bg-white/90 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-800 shadow-lg">
                    Ganti File
                    <input
                      type="file"
                      className="hidden"
                      accept={item.tipe_allowed}
                      onChange={onFileChange}
                      disabled={isUploading}
                    />
                  </label>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-red-100/50 text-red-600 flex items-center justify-center">
                  <FileIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    PDF Terunggah
                  </p>
                  <a
                    href={docState.uploaded_path}
                    target="_blank"
                    className="text-[10px] text-blue-500 hover:underline"
                  >
                    Lihat Dokumen
                  </a>
                </div>
              </div>
              {canUpload ? (
                <label className="cursor-pointer bg-slate-100 dark:bg-slate-800 p-2 rounded-lg hover:bg-slate-200 transition-colors">
                  <UploadCloud className="h-4 w-4 text-slate-500" />
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf"
                    onChange={onFileChange}
                    disabled={isUploading}
                  />
                </label>
              ) : (
                <div className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2 text-[10px] font-bold text-slate-500">
                  Terkunci
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <label className="block w-full cursor-pointer">
          <input
            type="file"
            className="hidden"
            accept={item.tipe_allowed
              .split(",")
              .map((ext) => `.${ext.trim()}`)
              .join(",")}
            onChange={onFileChange}
            disabled={isUploading}
          />
          <div
            className={cn(
              "w-full border-2 border-dashed border-slate-300 dark:border-slate-800 rounded-xl p-6 flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-blue-500 hover:border-blue-300 hover:bg-blue-50/50 transition-all",
              isUploading && "animate-pulse bg-slate-100",
            )}
          >
            {isUploading ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <UploadCloud className="h-6 w-6" />
            )}
            <span className="text-xs font-bold">
              {isUploading ? "Mengupload..." : "Upload File"}
            </span>
          </div>
        </label>
      )}
      {!canUpload && hasUploadedFile && (
        <p className="mt-3 text-xs font-medium text-slate-500">
          {isPendingReverification(docState)
            ? "Dokumen ini sedang menunggu verifikasi ulang dari operator sekolah."
            : "Dokumen ini sudah diverifikasi. Hanya dokumen yang ditolak yang bisa diunggah ulang."}
        </p>
      )}
    </div>
  );
}

function isRequiredForParticipant(item: MasterBerkas): boolean {
  return item.is_required;
}

function toFlagNumber(value: unknown): number {
  return value === true || value === 1 ? 1 : 0;
}

function normalizeDateForSubmit(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return `${parsed.toISOString().split("T")[0]}T00:00:00Z`;
}
