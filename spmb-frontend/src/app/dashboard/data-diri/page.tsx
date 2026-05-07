"use client";

import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { getRegistrationStepState } from "@/lib/registration-steps";
import { GooglePlacesAutocomplete } from "@/components/ui/google-places-autocomplete";
import { GoogleMap } from "@/components/google-map";
import {
  User,
  MapPin,
  Calendar,
  School,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  HeartHandshake,
  Activity,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { FieldErrors } from "react-hook-form";

type AgamaOption = {
  idagama: number;
  nama_agama: string;
};

type KelurahanOption = {

  idkelurahan: number;
  namekelurahan: string;
  idkecamatan?: number;
  nama_kecamatan?: string;
};

const optionalNumberField = z.preprocess((value) => {
  if (
    value === "" ||
    value === null ||
    value === undefined ||
    (typeof value === "number" && Number.isNaN(value))
  ) {
    return undefined;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return value;
}, z.number().optional());

const flagNumberField = z.preprocess((value) => {
  if (value === undefined || value === null || value === "" || value === false) {
    return 0;
  }
  if (value === true) return 1;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return value;
}, z.number().default(0));

const dataDiriSchema = z.object({
  nama_lengkap: z.string().min(1, "Nama lengkap tidak boleh kosong"),
  nisn: z.string().trim().optional().or(z.literal("")),
  tempat_lahir: z.string().min(3, "Tempat lahir minimal 3 karakter"),
  tanggal_lahir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  jenis_kelamin: z.enum(["L", "P"], { errorMap: () => ({ message: "Pilih jenis kelamin" }) }),
  idagama: z.number().min(1, "Pilih agama"),
  alamat: z.string().min(10, "Alamat terlalu pendek"),
  idkelurahan: z.number().min(1, "Pilih kelurahan / desa"),
  lat: optionalNumberField,
  long: optionalNumberField,
  asal_sekolah: z.string().trim().optional().or(z.literal("")),
  berasal_dari_tk: flagNumberField,
  asal_tk: z.string().optional(),
  kota: z.string().min(3, "Kota wajib diisi"),
  provinsi: z.string().min(3, "Provinsi wajib diisi"),
  kurang_mampu: flagNumberField,
  khusus: flagNumberField,
  keterangan_khusus: z.string().optional(),
});

type DataDiriForm = z.infer<typeof dataDiriSchema>;

const toFlagNumber = (value: unknown) => {
  return value === true || value === 1 ? 1 : 0;
};

const toOptionalNumber = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  return undefined;
};

export default function DataDiriPage() {
  const { isAuthenticated, token } = useAuth();
  const [isFetching, setIsFetching] = useState(true);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [nik, setNik] = useState<string>("");
  const [accountInfo, setAccountInfo] = useState<{
    email?: string;
    phone?: string;
  }>({});
  const router = useRouter();
  const [selectedSchool, setSelectedSchool] =
    useState<google.maps.places.PlaceResult | null>(null);
  const [jenjang, setJenjang] = useState<string>("SD");
  const [agamas, setAgamas] = useState<AgamaOption[]>([]);
  const [kelurahans, setKelurahans] = useState<KelurahanOption[]>([]);
  const [selectedKecamatanKey, setSelectedKecamatanKey] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [pendingKelurahanId, setPendingKelurahanId] = useState<number | null>(null);

  const collectErrorMessages = (fieldErrors: FieldErrors<DataDiriForm>) => {
    return Object.values(fieldErrors)
      .map((error) => error?.message)
      .filter((message): message is string => typeof message === "string");
  };

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    setError,
    formState: { errors },
  } = useForm<DataDiriForm>({
    resolver: zodResolver(dataDiriSchema),
    defaultValues: {
      kurang_mampu: 0,
      khusus: 0,
      berasal_dari_tk: 0,
      kota: "Kota Batam",
      provinsi: "Kepulauan Riau",
    },
  });

  // Watch checkboxes for conditional rendering
  const isDariTK = toFlagNumber(watch("berasal_dari_tk")) === 1;
  const selectedKelurahanId = watch("idkelurahan");
  const kecamatanOptions = Array.from(
    new Map(
      kelurahans
        .filter((item) => item.nama_kecamatan)
        .map((item) => [
          String(item.idkecamatan ?? item.nama_kecamatan).toUpperCase(),
          {
            idkecamatan: item.idkecamatan ?? 0,
            nama_kecamatan: (item.nama_kecamatan || "").toUpperCase(),
          },
        ]),
    ).values(),
  );

  // Jika ada existing kelurahan tapi belum select kecamatan, tampilkan semua kelurahan
  // Ini mencegah situation dimana select disabled dan nilai tidak bisa di-submit
  const hasExistingKelurahan = pendingKelurahanId || selectedKelurahanId;

  // Fallback: jika ada kelurahan tapi kecamatan belum di-set, coba ambil dari kelurahan
  let effectiveKecamatanKey = selectedKecamatanKey;
  if (!effectiveKecamatanKey && hasExistingKelurahan && kelurahans.length > 0) {
    const targetId = pendingKelurahanId || selectedKelurahanId;
    const foundKelurahan = kelurahans.find(
      (item) => item.idkelurahan === targetId,
    );
    if (foundKelurahan) {
      effectiveKecamatanKey = String(
        foundKelurahan.idkecamatan ?? foundKelurahan.nama_kecamatan ?? "",
      );
    }
  }

  const filteredKelurahans = effectiveKecamatanKey
    ? kelurahans.filter(
        (item) =>
          String(item.idkecamatan ?? item.nama_kecamatan ?? "").toUpperCase() ===
          effectiveKecamatanKey.toUpperCase(),
      )
    : hasExistingKelurahan
    ? kelurahans
    : [];

  const handleKecamatanChange = (value: string) => {
    setSelectedKecamatanKey(value);
    setValue("idkelurahan", 0 as any);
  };

  // Auto-set kecamatan based on selected kelurahan
  useEffect(() => {
    const targetId = pendingKelurahanId || selectedKelurahanId;
    if (!targetId || targetId === 0) return;
    if (kelurahans.length === 0) return;

    const currentKelurahan = kelurahans.find(
      (item) => item.idkelurahan === targetId,
    );

    if (currentKelurahan) {
      const kecKey = String(
        currentKelurahan.idkecamatan ?? currentKelurahan.nama_kecamatan ?? "",
      );
      if (kecKey !== selectedKecamatanKey) {
        setSelectedKecamatanKey(kecKey);
      }
      // Clear pending jika sudah handle
      if (pendingKelurahanId) {
        setPendingKelurahanId(null);
      }
    }
  }, [kelurahans, selectedKelurahanId, pendingKelurahanId, selectedKecamatanKey]);

  useEffect(() => {
    const fetchMasterData = async () => {
      try {
        const apiBase =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
        const [agamaResponse, kelurahanResponse] = await Promise.all([
          fetch(`${apiBase}/api/v1/info/agama`),
          fetch(`${apiBase}/api/v1/info/kelurahan`),
        ]);

        const [agamaJson, kelurahanJson] = await Promise.all([
          agamaResponse.json(),
          kelurahanResponse.json(),
        ]);

        setAgamas(Array.isArray(agamaJson?.data) ? agamaJson.data : []);
        setKelurahans(
          Array.isArray(kelurahanJson?.data) ? kelurahanJson.data : [],
        );
      } catch (error) {
        console.error("Error fetching master data:", error);
      }
    };

    fetchMasterData();
  }, []);

  // Fetch existing data
  useEffect(() => {
    const fetchData = async () => {
      if (!token) return;

      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [statusResponse, response, meResponse] = await Promise.all([
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/status`,
            {
              headers,
            },
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/profile`,
            {
              headers,
            },
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/me`,
            {
              headers,
            },
          ),
        ]);

        if (statusResponse.ok) {
          const statusResult = await statusResponse.json();
          const stepState = getRegistrationStepState(statusResult?.data);
          if (!stepState.dataDiriOpen) {
            router.replace("/dashboard/data-diri");
            return;
          }
        }

        if (response.ok) {
          const result = await response.json();
          console.log("Fetched profile:", result);
          const data = result.data;

          setNik(data.nik || "");

          // Populate form
          setValue("nama_lengkap", data.nama_lengkap);
          setValue("nisn", data.nisn || "");
          setValue("tempat_lahir", data.tempat_lahir || "");

          if (data.tanggal_lahir) {
            const dateObj = new Date(data.tanggal_lahir);
            if (!isNaN(dateObj.getTime())) {
              const year = dateObj.getUTCFullYear();
              const month = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
              const day = String(dateObj.getUTCDate()).padStart(2, "0");
              const isoDate = `${year}-${month}-${day}`;
              setValue("tanggal_lahir", isoDate);
            }
          }

          // Auto-detect gender from NIK if not set in profile
          let gender = data.jenis_kelamin as "L" | "P";
          if (
            (!gender || gender === (null as any)) &&
            data.nik &&
            data.nik.length >= 8
          ) {
            const genderDigit = parseInt(data.nik.substring(6, 8));
            if (!isNaN(genderDigit)) {
              gender = genderDigit > 40 ? "P" : "L";
            }
          }
          setValue("jenis_kelamin", gender);
          setValue("idagama", data.idagama || 0);
          setValue("alamat", data.alamat || "");
          setValue("asal_sekolah", data.asal_sekolah || "");
          setValue("kurang_mampu", data.kurang_mampu);
          setValue("khusus", data.khusus);
          setValue("keterangan_khusus", data.keterangan_khusus || "");

          if (data.lat) setValue("lat", data.lat);
          if (data.long) setValue("long", data.long);
          if (data.idkelurahan) {
            setValue("idkelurahan", data.idkelurahan);
            setPendingKelurahanId(data.idkelurahan);
            // Defer setting kecamatan until kelurahans are fetched
            // This will be handled by useEffect that watches pendingKelurahanId
          }

          if (data.berasal_dari_tk !== undefined)
            setValue("berasal_dari_tk", data.berasal_dari_tk);
          if (data.asal_tk) setValue("asal_tk", data.asal_tk);
          if (data.kota) setValue("kota", data.kota);
          if (data.provinsi) setValue("provinsi", data.provinsi);

          if (data.jenjang) setJenjang(data.jenjang);
        }

        if (meResponse.ok) {
          const meResult = await meResponse.json();
          const meData = meResult?.data || {};
          setAccountInfo({
            email: meData.email || "",
            phone: meData.phone || "",
          });
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
        setMessage({
          type: "error",
          text: "Gagal memuat data diri. Silakan refresh halaman.",
        });
      } finally {
        setIsFetching(false);
      }
    };

    if (isAuthenticated) {
      fetchData();
    }
  }, [isAuthenticated, token, setValue]);

  const [isLocating, setIsLocating] = useState(false);

  // Helper untuk deteksi GPS
  const handleDetectLocation = () => {
    setIsLocating(true);
    if (!navigator.geolocation) {
      toast.error("Geolocation tidak didukung oleh browser Anda");
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setValue("lat", position.coords.latitude);
        setValue("long", position.coords.longitude);
        toast.success("Lokasi berhasil dideteksi!");
        setIsLocating(false);
      },
      (error) => {
        console.error("GPS Error:", error);
        toast.error("Gagal mendeteksi lokasi. Pastikan izin lokasi aktif.");
        setIsLocating(false);
      },
      { enableHighAccuracy: true },
    );
  };

  const onSubmit = async (data: DataDiriForm) => {
    if (jenjang === "SMP" && (!data.nisn || data.nisn.trim() === "")) {
      setError("nisn", { message: "NISN wajib diisi untuk jenjang SMP" });
      toast.error("NISN wajib diisi untuk pendaftaran SMP");
      return;
    }

    if (
      data.nisn &&
      data.nisn.trim().length > 0 &&
      data.nisn.trim().length !== 10
    ) {
      setError("nisn", { message: "NISN harus berjumlah 10 digit" });
      toast.error("NISN harus berjumlah 10 digit");
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      // Backend expects time.Time (RFC3339)
      const submitData = {
        ...data,
        tanggal_lahir: `${data.tanggal_lahir}T00:00:00Z`,
        nisn: data.nisn?.trim() ? data.nisn.trim() : undefined,
        asal_sekolah: data.asal_sekolah?.trim()
          ? data.asal_sekolah.trim()
          : undefined,
        // idkelurahan harus tetap sebagai number jika ada, jangan convert ke undefined
        idkelurahan: data.idkelurahan && data.idkelurahan > 0 ? data.idkelurahan : undefined,
        lat: toOptionalNumber(data.lat),
        long: toOptionalNumber(data.long),
        berasal_dari_tk: toFlagNumber(data.berasal_dari_tk) === 1,
        asal_tk: data.asal_tk?.trim() ? data.asal_tk.trim() : undefined,
        kota: data.kota?.trim() ? data.kota.trim() : "Kota Batam",
        provinsi: data.provinsi?.trim()
          ? data.provinsi.trim()
          : "Kepulauan Riau",
      };

      console.log("Submitting form data:", submitData);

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

      if (response.ok) {
        toast.success("Berhasil! Data diri Anda telah tersimpan.");
        setMessage({ type: "success", text: "Data diri berhasil disimpan!" });
        // Scroll to top to see message
        window.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(async () => {
          router.push("/dashboard/jalur");
        }, 900);
      } else {
        throw new Error(result.message || "Gagal update data");
      }
    } catch (error: any) {
      console.error("Error:", error);
      toast.error(error.message || "Gagal menyimpan data diri");
      setMessage({
        type: "error",
        text: error.message || "Gagal menyimpan data diri",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
          <p className="text-slate-500 animate-pulse">Memuat data diri...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 pt-6 pb-10">
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-600">Formulir Peserta</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Data Diri Peserta
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              Lengkapi identitas pribadi sesuai Akte Kelahiran atau Kartu Keluarga.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
            <p className="text-xs font-medium text-slate-500">NIK Terdaftar</p>
            <p className="mt-1 font-mono font-bold text-slate-900">{nik || "-"}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="mb-1 text-xs font-medium text-slate-500">
            WhatsApp Akun
          </p>
          <p className="text-base font-semibold text-slate-900">
            {accountInfo.phone || "-"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Terisi otomatis dari data registrasi akun.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="mb-1 text-xs font-medium text-slate-500">
            Email Akun
          </p>
          <p className="text-base font-semibold text-slate-900">
            {accountInfo.email || "-"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Terisi otomatis dari data registrasi akun.
          </p>
        </div>
      </div>

      {message && (
        <div
          className={`flex items-start gap-4 rounded-xl border p-5 ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-200"
              : "bg-red-50 text-red-900 border-red-200"
          }`}
        >
          {message.type === "success" ? (
            <div className="h-10 w-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            </div>
          ) : (
            <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
          )}
          <div className="flex-1">
            <h4 className="font-bold text-lg mb-1">
              {message.type === "success"
                ? "Pembaruan Berhasil"
                : "Pembaruan Gagal"}
            </h4>
            <p className="text-sm opacity-90 leading-relaxed mb-3">
              {message.text}
            </p>

            {message.type === "error" && message.text.includes("admin") && (
              <div className="bg-white/50 rounded-xl p-4 border border-red-200 mt-2">
                <p className="text-sm font-semibold text-red-800 flex items-center gap-2">
                  <Activity className="h-4 w-4" />
                  Butuh Bantuan?
                </p>
                <p className="text-xs text-red-700 mt-1">
                  Jika NIK dan Tanggal Lahir Anda memang sudah benar namun
                  sistem menolak, hubungi Panitia Pusat/Superadmin untuk
                  pendaftaran manual.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {Object.keys(errors).length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
          <h4 className="text-base font-bold">
            Field Yang Masih Perlu Diperiksa
          </h4>
          <ul className="mt-3 list-disc pl-5 text-sm leading-6">
            {collectErrorMessages(errors).map((errorMessage) => (
              <li key={errorMessage}>{errorMessage}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-2 flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <AlertCircle className="h-4 w-4" />
        </div>
        <p className="text-sm leading-relaxed">
          Pastikan data yang Anda masukkan sesuai dengan{" "}
          <strong>KTP atau Kartu Keluarga (KK)</strong>. Data yang tidak valid
          dapat menyebabkan pembatalan pendaftaran.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit, (formErrors) => {
          console.error("Data diri validation errors:", formErrors);
          const errorMessages = collectErrorMessages(formErrors);
          toast.error("Form belum lengkap atau ada field yang belum valid.");
          setMessage({
            type: "error",
            text:
              errorMessages.length > 0
                ? `Form belum valid: ${errorMessages.join(", ")}`
                : "Form belum lengkap atau ada field yang belum valid. Periksa kembali data yang ditandai.",
          });
          window.scrollTo({ top: 0, behavior: "smooth" });
        })}
        className="space-y-5"
      >
        {/* Identitas Utama Card */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-3 border-b border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Identitas Utama
              </h3>
              <p className="text-sm text-slate-500">
                Informasi dasar sesuai dokumen kependudukan
              </p>
            </div>
          </div>

          <div className="grid gap-5 p-5 md:grid-cols-2">
            {/* NIK Display */}
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                NIK Peserta (Terdaftar)
              </label>
              <div className="relative">
                <input
                  value={nik}
                  readOnly
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 cursor-not-allowed font-mono"
                  placeholder="NIK tidak ditemukan"
                />
                <CreditCard className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              </div>
              <p className="text-[10px] text-slate-400 italic">
                NIK tidak dapat diubah. Jika ada kesalahan, hubungi panitia.
              </p>
            </div>

            {/* Nama Lengkap */}
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Nama Lengkap <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  {...register("nama_lengkap")}
                  className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Masukkan Nama Lengkap Sesuai Akta"
                />
                <User className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              </div>
              {errors.nama_lengkap && (
                <p className="text-sm text-red-500">
                  {errors.nama_lengkap.message}
                </p>
              )}
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                NISN{" "}
                {jenjang === "SMP" ? (
                  <span className="text-red-500">*</span>
                ) : (
                  <span className="text-slate-400">(Opsional)</span>
                )}
              </label>
              <div className="relative">
                <input
                  {...register("nisn")}
                  inputMode="numeric"
                  className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="10 digit NISN"
                />
                <CreditCard className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              </div>
              {errors.nisn && (
                <p className="text-sm text-red-500">{errors.nisn.message}</p>
              )}
            </div>

            {/* Tempat Lahir */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Tempat Lahir (Sesuai KTP/KK){" "}
                <span className="text-red-500">* (Wajib)</span>
              </label>
              <div className="relative">
                <input
                  {...register("tempat_lahir")}
                  className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Masukkan Tempat Lahir Sesuai KTP/KK"
                />
                <MapPin className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              </div>
              {errors.tempat_lahir && (
                <p className="text-sm text-red-500">
                  {errors.tempat_lahir.message}
                </p>
              )}
            </div>

            {/* Tanggal Lahir */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Tanggal Lahir (Sesuai KTP/KK){" "}
                <span className="text-red-500">* (Wajib)</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  {...register("tanggal_lahir")}
                  className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
                <Calendar className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              </div>
              {errors.tanggal_lahir && (
                <p className="text-sm text-red-500">
                  {errors.tanggal_lahir.message}
                </p>
              )}
            </div>

            {/* Jenis Kelamin */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Jenis Kelamin <span className="text-red-500">*</span>
                </label>
                {nik && nik.length >= 8 && (
                  <button
                    type="button"
                    onClick={() => {
                      const genderDigit = parseInt(nik.substring(6, 8));
                      if (!isNaN(genderDigit)) {
                        const detected = genderDigit > 40 ? "P" : "L";
                        setValue("jenis_kelamin", detected);
                        toast.info(
                          `Jenis kelamin dideteksi: ${detected === "P" ? "Perempuan" : "Laki-laki"}`,
                        );
                      }
                    }}
                    className="text-[10px] font-black uppercase text-blue-600 hover:text-blue-700 bg-blue-50 px-2 py-1 rounded-lg transition-colors"
                  >
                    Deteksi dari NIK
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <label
                  className={`cursor-pointer border rounded-xl p-3 flex items-center justify-center gap-2 transition-all ${watch("jenis_kelamin") === "L" ? "bg-blue-50 border-blue-200 text-blue-700" : "border-slate-300 hover:bg-slate-100"}`}
                >
                  <input
                    type="radio"
                    value="L"
                    {...register("jenis_kelamin")}
                    className="hidden"
                  />
                  <span className="font-medium">Laki-laki</span>
                </label>
                <label
                  className={`cursor-pointer border rounded-xl p-3 flex items-center justify-center gap-2 transition-all ${watch("jenis_kelamin") === "P" ? "bg-pink-50 border-pink-200 text-pink-700" : "border-slate-300 hover:bg-slate-100"}`}
                >
                  <input
                    type="radio"
                    value="P"
                    {...register("jenis_kelamin")}
                    className="hidden"
                  />
                  <span className="font-medium">Perempuan</span>
                </label>
              </div>
              {errors.jenis_kelamin && (
                <p className="text-sm text-red-500">
                  {errors.jenis_kelamin.message}
                </p>
              )}
            </div>

            {/* Agama */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Agama <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  {...register("idagama", { valueAsNumber: true })}
                  className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none transition-all"
                >
                  <option value="0">Pilih Agama</option>
                  {agamas.length > 0 ? (
                    agamas.map((agama) => (
                      <option key={agama.idagama} value={agama.idagama}>
                        {agama.nama_agama}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="1">Islam</option>
                      <option value="2">Kristen</option>
                      <option value="3">Katolik</option>
                      <option value="4">Hindu</option>
                      <option value="5">Buddha</option>
                      <option value="6">Konghucu</option>
                      <option value="7">Lainnya</option>
                    </>
                  )}
                </select>
                <HeartHandshake className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              </div>
              {errors.idagama && (
                <p className="text-sm text-red-500">{errors.idagama.message}</p>
              )}
            </div>
            {/* Alamat Lengkap */}
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Alamat Lengkap (Sesuai KK){" "}
                <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <textarea
                  {...register("alamat")}
                  rows={3}
                  className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                  placeholder="Jalan, RT/RW, Nomor Rumah..."
                />
                <MapPin className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              </div>
              {errors.alamat && (
                <p className="text-sm text-red-500">{errors.alamat.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Kota/Kabupaten <span className="text-red-500">*</span>
              </label>
              <input
                {...register("kota")}
                className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                placeholder="Masukkan kota/kabupaten"
              />
              {errors.kota && (
                <p className="text-sm text-red-500">{errors.kota.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Provinsi <span className="text-red-500">*</span>
              </label>
              <input
                {...register("provinsi")}
                className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                placeholder="Masukkan provinsi"
              />
              {errors.provinsi && (
                <p className="text-sm text-red-500">
                  {errors.provinsi.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Kecamatan
              </label>
              <select
                value={selectedKecamatanKey}
                onChange={(e) => handleKecamatanChange(e.target.value)}
                className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="">Pilih kecamatan</option>
                {kecamatanOptions.map((kecamatan) => (
                  <option
                    key={String(
                      kecamatan.idkecamatan || kecamatan.nama_kecamatan,
                    )}
                    value={String(
                      kecamatan.idkecamatan || kecamatan.nama_kecamatan,
                    )}
                  >
                    {kecamatan.nama_kecamatan}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Kelurahan / Desa <span className="text-red-500">*</span>
              </label>
              <select
                {...register("idkelurahan", { valueAsNumber: true })}
                disabled={!selectedKecamatanKey}
                className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all disabled:opacity-60"
              >
                <option value="">
                  {selectedKecamatanKey
                    ? "Pilih kelurahan / desa"
                    : hasExistingKelurahan
                    ? "Pilih dari daftar"
                    : "Pilih kecamatan terlebih dahulu"}
                </option>
                {filteredKelurahans.map((kelurahan) => (
                  <option
                    key={kelurahan.idkelurahan}
                    value={kelurahan.idkelurahan}
                  >
                    {kelurahan.namekelurahan}
                  </option>
                ))}
              </select>
              {errors.idkelurahan && (
                <p className="text-sm text-red-500">
                  {errors.idkelurahan.message}
                </p>
              )}
            </div>

            {/* Titik Koordinat Rumah (Poin 17) */}
            <div className="space-y-4 md:col-span-2 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-blue-600" />
                    Titik Koordinat Tempat Tinggal{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <p className="text-xs text-slate-500">
                    Tentukan lokasi rumah Anda di peta untuk verifikasi alamat
                    dan referensi cakupan kelurahan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={isLocating}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-xl text-sm font-semibold transition-all shrink-0 border border-blue-100"
                >
                  {isLocating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Activity className="h-4 w-4" />
                  )}
                  Deteksi Lokasi GPS
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    {...register("lat", { valueAsNumber: true })}
                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm"
                    readOnly
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    {...register("long", { valueAsNumber: true })}
                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm"
                    readOnly
                  />
                </div>
              </div>

              <div className="h-[400px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 relative group">
                <GoogleMap
                  lat={watch("lat") || 1.1285} // Default Batam
                  lng={watch("long") || 104.0531}
                  zoom={16}
                  markerTitle="Lokasi Rumah Saya"
                  draggable={true}
                  onDragEnd={(newLat, newLng) => {
                    setValue("lat", newLat);
                    setValue("long", newLng);
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Asal Sekolah Card */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-3 border-b border-slate-200 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <School className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Asal Sekolah
              </h3>
              <p className="text-sm text-slate-500">
                Sekolah sebelumnya (SD/SMP)
              </p>
            </div>
          </div>

          <div className="space-y-5 p-5">
            {/* Alamat Lengkap - DIPINDAH ke atas */}

            {/* Asal Sekolah */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Asal Sekolah <span className="text-slate-400">(Opsional)</span>
              </label>
              <div className="relative">
                <Controller
                  control={control}
                  name="asal_sekolah"
                  render={({ field: { onChange, value } }) => (
                    <GooglePlacesAutocomplete
                      value={value}
                      onChange={onChange}
                      onPlaceSelect={(place) => {
                        setSelectedSchool(place);
                        // FIX: Jangan timpa lat/long rumah siswa!
                      }}
                      placeholder="Nama Sekolah Asal"
                      className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    />
                  )}
                />
                <School className="absolute left-3 top-3.5 h-5 w-5 text-slate-400 pointer-events-none" />
              </div>
              {errors.asal_sekolah && (
                <p className="text-sm text-red-500">
                  {errors.asal_sekolah.message}
                </p>
              )}

              {/* Map Sekolah Asal (Static) */}
              {selectedSchool?.geometry?.location && (
                <div className="mt-4 border rounded-xl p-4 bg-slate-100 dark:bg-slate-900/50">
                  <h4 className="font-semibold mb-2 flex items-center gap-2 text-emerald-700">
                    <MapPin className="h-4 w-4" />
                    Lokasi Sekolah Asal
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
                    {selectedSchool?.formatted_address}
                  </p>
                  <div className="h-[200px] rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700">
                    <GoogleMap
                      lat={selectedSchool?.geometry?.location?.lat() || 0}
                      lng={selectedSchool?.geometry?.location?.lng() || 0}
                      zoom={15}
                      markerTitle={selectedSchool?.name || "Sekolah Asal"}
                      mapTypeId="roadmap"
                      draggable={false}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Pendidikan TK (Poin 14) - Conditional for SD */}
            {jenjang === "SD" && (
              <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-orange-600">
                    <Activity className="h-4 w-4" />
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-white">
                    Pendidikan TK
                  </h4>
                </div>

                <label className="flex items-start gap-4 p-4 border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-all">
                  <input
                    type="checkbox"
                    {...register("berasal_dari_tk", {
                      setValueAs: (v) => (v ? 1 : 0),
                    })}
                    defaultChecked={
                      toFlagNumber(watch("berasal_dari_tk")) === 1
                    }
                    className="mt-1 w-5 h-5 rounded text-orange-600 focus:ring-orange-500 border-gray-300"
                  />
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                      Apakah berasal dari TK?
                    </span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                      Centang jika sebelumnya Ananda menempuh pendidikan di
                      tingkat TK.
                    </span>
                  </div>
                </label>

                {isDariTK && (
                  <div className="pl-9 animate-in fade-in slide-in-from-top-2">
                    <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1 block">
                      Nama Asal TK
                    </label>
                    <input
                      {...register("asal_tk")}
                      className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                      placeholder="Masukkan Nama Lengkap TK Asal..."
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 border-t border-slate-200 pt-5">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg border border-slate-300 px-6 py-3 font-semibold text-slate-600 transition-colors hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 py-3 font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Save className="h-5 w-5" />
                Simpan Data Diri
                {" & "}Lanjut
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
