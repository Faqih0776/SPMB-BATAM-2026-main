"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { cn } from "@/lib/utils";
import { GoogleMap } from "@/components/google-map";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import { normalizePhoneNumber } from "@/lib/utils";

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

function calculateAgeAt(
  birthDate: string,
  cutoffDate?: string,
): { years: number; totalMonths: number } {
  const birth = new Date(birthDate);
  const cutoff = cutoffDate ? new Date(cutoffDate) : new Date();
  let totalMonths =
    (cutoff.getFullYear() - birth.getFullYear()) * 12 +
    (cutoff.getMonth() - birth.getMonth());

  if (cutoff.getDate() < birth.getDate()) {
    totalMonths -= 1;
  }

  if (totalMonths < 0) {
    totalMonths = 0;
  }

  return { years: Math.floor(totalMonths / 12), totalMonths };
}

function getDefaultCutoffDate() {
  return `${new Date().getFullYear()}-07-01`;
}

function formatAgeGap(totalMonths: number, targetMonths: number) {
  const diff = Math.abs(targetMonths - totalMonths);
  const years = Math.floor(diff / 12);
  const months = diff % 12;
  const parts = [];
  if (years > 0) parts.push(`${years} tahun`);
  if (months > 0) parts.push(`${months} bulan`);
  if (parts.length === 0) return "0 bulan";
  return parts.join(" ");
}

function RegisterContent() {
  const router = useRouter();
  const { register, isAuthenticated, user: authUser } = useAuth();
  const { settings } = useSystemSettings();

  const [captchaData, setCaptchaData] = useState<{
    id: string;
    image: string;
  } | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaLoading, setCaptchaLoading] = useState(false);

  const [formData, setFormData] = useState({
    nik: "",
    password: "",
    confirmPassword: "",
    jenjang: "SD" as "SD" | "SMP",
    nama_lengkap: "",
    nama_panggilan: "",
    tanggal_lahir: "",
    tempat_lahir: "",
    jenis_kelamin: "" as "" | "L" | "P",
    idagama: "",
    idkelurahan: "",
    email: "",
    phone: "",
    nisn: "",
    alamat: "",
    asal_sekolah: "",
  });

  const [agamas, setAgamas] = useState<AgamaOption[]>([]);
  const [kelurahans, setKelurahans] = useState<KelurahanOption[]>([]);
  const [locationStatus, setLocationStatus] = useState(
    "Mengambil titik lokasi otomatis...",
  );
  const [locationReady, setLocationReady] = useState(false);
  const [coordinates, setCoordinates] = useState<{
    lat?: number;
    long?: number;
  }>({});
  const [selectedKecamatanKey, setSelectedKecamatanKey] = useState("");
  const [error, setError] = useState("");
  const [ageError, setAgeError] = useState("");
  const [ageNotice, setAgeNotice] = useState("");
  const [ageBlocked, setAgeBlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: Form, 2: Confirm, 3: Pending Verification
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const searchParams = useSearchParams();

  // Redirect jika sudah login DAN akun sudah diverifikasi admin
  useEffect(() => {
    const status =
      authUser?.account_verification_status ||
      (authUser?.otp_verified ? "verified" : "pending");
    if (isAuthenticated && status === "verified") {
      router.replace("/dashboard");
    }
  }, [isAuthenticated, authUser, router]);

  // Auto-fill jenjang from URL or localStorage ONLY on mount
  useEffect(() => {
    const jenjangFromUrl = searchParams.get("jenjang");
    if (jenjangFromUrl === "SD" || jenjangFromUrl === "SMP") {
      setFormData((prev) => ({
        ...prev,
        jenjang: jenjangFromUrl as "SD" | "SMP",
      }));
    } else {
      const storedJenjang = localStorage.getItem("selected_school_jenjang");
      if (storedJenjang === "SD" || storedJenjang === "SMP") {
        setFormData((prev) => ({
          ...prev,
          jenjang: storedJenjang as "SD" | "SMP",
        }));
      }
    }
  }, []); // Run once on mount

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
      } catch (err) {
        console.error("Failed to load master data", err);
      }
    };

    fetchMasterData();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setLocationStatus(
        "Browser tidak mendukung GPS otomatis. Anda tetap bisa lanjut daftar.",
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates({
          lat: position.coords.latitude,
          long: position.coords.longitude,
        });
        setLocationReady(true);
        setLocationStatus(
          "Titik lokasi berhasil terisi otomatis dari perangkat.",
        );
      },
      (geoError) => {
        console.error("Geolocation error", geoError);
        setLocationStatus(
          "Titik lokasi otomatis belum tersedia. Izin lokasi bisa diaktifkan nanti tanpa menghambat pendaftaran.",
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  }, []);

  useEffect(() => {
    if (settings?.enable_captcha && step === 1) {
      fetchCaptcha();
    }
  }, [settings?.enable_captcha, step]);

  const fetchCaptcha = async () => {
    setCaptchaLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/info/captcha`,
      );
      const data = await res.json();
      if (data.status) {
        setCaptchaData(data.data);
        setCaptchaAnswer("");
      }
    } catch (err) {
      console.error("Failed to fetch captcha", err);
    } finally {
      setCaptchaLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const kecamatanOptions = Array.from(
    new Map(
      kelurahans
        .filter((item) => item.nama_kecamatan)
        .map((item) => [
          String(item.idkecamatan ?? item.nama_kecamatan),
          {
            idkecamatan: item.idkecamatan ?? 0,
            nama_kecamatan: item.nama_kecamatan || "",
          },
        ]),
    ).values(),
  );

  const selectedKelurahan = kelurahans.find(
    (item) => String(item.idkelurahan) === formData.idkelurahan,
  );

  const filteredKelurahans = selectedKecamatanKey
    ? kelurahans.filter(
        (item) =>
          String(item.idkecamatan ?? item.nama_kecamatan ?? "") ===
          selectedKecamatanKey,
      )
    : [];

  const selectedKecamatanName =
    kecamatanOptions.find(
      (item) =>
        String(item.idkecamatan ?? item.nama_kecamatan) ===
        selectedKecamatanKey,
    )?.nama_kecamatan || "";

  const handleKecamatanChange = (value: string) => {
    setSelectedKecamatanKey(value);
    setFormData((prev) => ({
      ...prev,
      idkelurahan: "",
    }));
  };

  useEffect(() => {
    if (!formData.idkelurahan) return;

    const currentKelurahan = kelurahans.find(
      (item) => String(item.idkelurahan) === formData.idkelurahan,
    );

    if (currentKelurahan) {
      setSelectedKecamatanKey(
        String(
          currentKelurahan.idkecamatan ?? currentKelurahan.nama_kecamatan ?? "",
        ),
      );
    }
  }, [formData.idkelurahan, kelurahans]);

  const handleCoordinateInput = (name: "lat" | "long", value: string) => {
    const parsed = Number(value);
    setCoordinates((prev) => ({
      ...prev,
      [name]: Number.isFinite(parsed) ? parsed : undefined,
    }));
  };

  const validateForm = (): boolean => {
    setAgeNotice("");
    setAgeError("");
    setAgeBlocked(false);

    if (formData.nik.length !== 16) {
      setError("NIK harus 16 digit");
      return false;
    }

    if (formData.password.length < 8) {
      setError("Password minimal 8 karakter");
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Password tidak cocok");
      return false;
    }

    if (!formData.tanggal_lahir) {
      setError("Tanggal lahir harus diisi");
      return false;
    }

    const ageValidationEnabled = settings?.age_validation_enabled ?? true;
    if (ageValidationEnabled) {
      const cutoffDate =
        settings?.registration_cutoff_date || getDefaultCutoffDate();
      const sdMinAge = settings?.sd_min_age_years ?? 6;
      const smpMaxAge = settings?.smp_max_age_years ?? 15;
      const { years, totalMonths } = calculateAgeAt(
        formData.tanggal_lahir,
        cutoffDate,
      );

      if (formData.jenjang === "SD") {
        const minMonths = sdMinAge * 12;
        if (totalMonths < minMonths) {
          const remaining = formatAgeGap(totalMonths, minMonths);
          const yearLabel = cutoffDate.split("-")[0];
          const message =
            `Usia peserta harus minimal ${sdMinAge} tahun per 1 Juli ${yearLabel}. ` +
            `Saat ini usia peserta ${years} tahun ${totalMonths % 12} bulan, kurang sekitar ${remaining}. ` +
            "Untuk pendaftaran di bawah usia minimum, silakan hubungi Dinas Pendidikan setempat.";
          setAgeError(message);
          setAgeBlocked(true);
          toast.error(message);
          return false;
        }
        if (years === sdMinAge - 1 && totalMonths >= (sdMinAge - 1) * 12 + 6) {
          setAgeNotice(
            "⚠️ Kasus Khusus: Usia mendekati batas minimum SD. Silakan siapkan surat rekomendasi jika diminta oleh sekolah atau Dinas Pendidikan.",
          );
          toast.info(
            "Usia mendekati batas minimum SD. Jika diminta, siapkan surat rekomendasi dari sekolah atau Dinas Pendidikan.",
          );
        }
      }

      if (formData.jenjang === "SMP") {
        const maxMonths = smpMaxAge * 12;
        if (totalMonths > maxMonths) {
          const excess = formatAgeGap(totalMonths, maxMonths);
          const yearLabel = cutoffDate.split("-")[0];
          const message =
            `Usia maksimal untuk SMP adalah ${smpMaxAge} tahun per 1 Juli ${yearLabel}. ` +
            `Saat ini usia peserta ${years} tahun ${totalMonths % 12} bulan, melebihi batas sekitar ${excess}. ` +
            "Pendaftaran tidak dapat dilanjutkan. Silakan hubungi Dinas Pendidikan setempat.";
          setAgeError(message);
          setAgeBlocked(true);
          toast.error(message);
          return false;
        }
      }
    }

    if (!formData.nama_lengkap) {
      setError("Nama lengkap harus diisi");
      return false;
    }

    if (!formData.nama_panggilan) {
      setError("Nama panggilan harus diisi");
      return false;
    }

    if (!formData.tempat_lahir) {
      setError("Tempat lahir harus diisi");
      return false;
    }

    if (!formData.jenis_kelamin) {
      setError("Jenis kelamin harus dipilih");
      return false;
    }

    if (!formData.idagama) {
      setError("Agama harus dipilih");
      return false;
    }

    if (!formData.idkelurahan) {
      setError("Kelurahan atau desa harus dipilih");
      return false;
    }

    if (!formData.alamat.trim()) {
      setError("Alamat lengkap harus diisi");
      return false;
    }

    if (!formData.phone) {
      setError("Nomor HP harus diisi");
      return false;
    }

    if (!formData.email.trim()) {
      setError("Email harus diisi");
      return false;
    }

    if (!/\S+@\S+\.\S+/.test(formData.email)) {
      setError("Format email tidak valid");
      return false;
    }

    if (
      formData.jenjang === "SMP" &&
      (!formData.nisn || !formData.nisn.trim())
    ) {
      setError("NISN wajib diisi untuk pendaftar SMP");
      return false;
    }

    return true;
  };


  const handleNextStep = async () => {
    if (step === 1) {
      if (!validateForm()) return;

      // Normalize phone number here
      const normalizedPhone = normalizePhoneNumber(formData.phone);
      if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
        setError("Format nomor WhatsApp tidak valid (gunakan format 08xx atau 62 8xx)");
        return;
      }
      setFormData((prev) => ({ ...prev, phone: normalizedPhone }));

      // Verify CAPTCHA here
      if (settings?.enable_captcha) {
        if (!captchaAnswer) {
          setError("Silakan isi kode captcha");
          return;
        }

        setLoading(true);
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/info/captcha/verify`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: captchaData?.id,
                answer: captchaAnswer,
              }),
            },
          );

          const data = await res.json();
          if (!data.status) {
            setError(data.message || "Kode captcha tidak valid");
            fetchCaptcha();
            setLoading(false);
            return;
          }
        } catch (err) {
          console.error("Captcha verification error", err);
          setError("Gagal memverifikasi captcha");
          setLoading(false);
          return;
        } finally {
          setLoading(false);
        }
      }

      setError("");
      setStep(2);
    } else if (step === 2) {
      if (ageError) {
        toast.error(ageError);
        return;
      }
      if (ageNotice) {
        toast.info(
          "Pendaftaran membutuhkan persetujuan tambahan. Silakan hubungi Dinas Pendidikan setempat jika diminta.",
        );
      }
      handleRegister();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleRegister = async () => {
    setLoading(true);
    setError("");

    try {
      await register({
        nik: formData.nik,
        password: formData.password,
        jenjang: formData.jenjang,
        nama_lengkap: formData.nama_lengkap,
        nama_panggilan: formData.nama_panggilan,
        tanggal_lahir: formData.tanggal_lahir,
        tempat_lahir: formData.tempat_lahir,
        jenis_kelamin: formData.jenis_kelamin || undefined,
        idagama: formData.idagama ? Number(formData.idagama) : undefined,
        idkelurahan: formData.idkelurahan
          ? Number(formData.idkelurahan)
          : undefined,
        alamat: formData.alamat || undefined,
        asal_sekolah: formData.asal_sekolah || undefined,
        lat: coordinates.lat,
        long: coordinates.long,
        phone: formData.phone,
        email: formData.email,
        nisn: formData.nisn || undefined,
        captcha_id: captchaData?.id,
        captcha_answer: captchaAnswer,
      });

      toast.success("Akun berhasil dibuat. Menunggu verifikasi admin.");
      router.replace("/auth/login?registered=1");
    } catch (err: any) {
      if (settings?.enable_captcha) fetchCaptcha();
      const msg =
        err.response?.data?.message || err.message || "Registrasi gagal";
      setError(msg);
      toast.error(msg);
      setStep(1);
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { title: "Data Pendaftar", icon: "person" },
    { title: "Konfirmasi", icon: "verified" },
    { title: "Selesai", icon: "check_circle" },
  ];

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex items-center justify-center py-12 px-4 selection:bg-primary/20">
      <div className="max-w-2xl w-full">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            SPMB
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">
            Sistem Penerimaan Murid Baru Kota Batam
          </p>
        </div>

        {/* Form Container */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl shadow-slate-200/50 dark:shadow-none border border-slate-300 dark:border-slate-800 p-8 md:p-10 relative overflow-hidden">
          {/* Registration Closed State */}
          {settings && !settings.registration_open && (
            <div className="absolute inset-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center animate-in fade-in zoom-in duration-500">
              <div className="w-24 h-24 bg-rose-500/10 rounded-[2.5rem] flex items-center justify-center mb-8 rotate-12">
                <span className="material-symbols-outlined text-rose-500 text-[48px] -rotate-12">
                  lock_clock
                </span>
              </div>
              <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight mb-4">
                Pendaftaran Ditutup
              </h2>
              <p className="text-slate-500 dark:text-slate-400 max-w-sm mb-10 leading-relaxed">
                Maaf, saat ini periode pendaftaran murid baru telah berakhir
                atau sedang ditutup sementara oleh pihak diknas demi
                pemeliharaan data.
              </p>
              <div className="flex flex-col w-full max-w-xs gap-4">
                <Link
                  href="/"
                  className="w-full py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black uppercase tracking-widest rounded-2xl hover:opacity-90 transition-all flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    home
                  </span>
                  Kembali ke Beranda
                </Link>
                <Link
                  href="/pengaduan"
                  className="w-full py-4 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 font-bold uppercase tracking-widest rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    support_agent
                  </span>
                  Hubungi Bantuan
                </Link>
              </div>
            </div>
          )}
          {/* Enhanced Stepper */}
          <div className="hidden md:flex justify-between mb-12 relative">
            {/* Progress Line */}
            <div className="absolute top-5 left-0 right-0 h-0.5 bg-slate-100 dark:bg-slate-800 -z-0" />
            <div
              className="absolute top-5 left-0 h-0.5 bg-primary transition-all duration-500 -z-0"
              style={{ width: `${((step - 1) / (steps.length - 1)) * 100}%` }}
            />

            {steps.map((s, i) => {
              const isActive = step === i + 1;
              const isCompleted = step > i + 1;
              return (
                <div
                  key={i}
                  className="flex flex-col items-center gap-3 relative z-10 w-20"
                >
                  <div
                    className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 border-2",
                      isActive
                        ? "bg-primary border-primary text-white shadow-lg shadow-primary/30 scale-110"
                        : isCompleted
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-800 text-slate-400",
                    )}
                  >
                    {isCompleted ? (
                      <span className="material-symbols-outlined text-[20px]">
                        check
                      </span>
                    ) : (
                      <span className="text-sm font-bold">{i + 1}</span>
                    )}
                  </div>
                  <span
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-wider text-center",
                      isActive ? "text-primary" : "text-slate-400",
                    )}
                  >
                    {s.title}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Mobile Stepper Summary */}
          <div className="md:hidden flex items-center justify-between mb-8 px-4 py-3 bg-slate-100 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold uppercase text-slate-400">
                Langkah {step} dari {steps.length}
              </span>
              <span className="text-lg font-black text-slate-900 dark:text-white uppercase">
                {steps[step - 1].title}
              </span>
            </div>
            <div className="w-12 h-12 rounded-full border-4 border-slate-100 dark:border-slate-700 relative flex items-center justify-center">
              <svg className="w-full h-full -rotate-90">
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  fill="transparent"
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-primary transition-all duration-500"
                  strokeDasharray={126}
                  strokeDashoffset={126 - (126 * step) / steps.length}
                />
              </svg>
              <span className="absolute text-xs font-black">{step}</span>
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-rose-50 dark:bg-rose-900/10 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 rounded-2xl text-sm font-medium flex gap-3 animate-in fade-in slide-in-from-top-2">
              <span className="material-symbols-outlined text-[18px]">
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: FORM */}
          {step === 1 && (
            <div className="space-y-6 animate-in fade-in duration-500">
              <div className="grid md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    NIK (16 Digit) *
                  </label>
                  <input
                    name="nik"
                    value={formData.nik}
                    onChange={handleChange}
                    maxLength={16}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all font-mono"
                    placeholder="Contoh: 217101..."
                  />

                  <p className="mt-3 text-[11px] text-slate-500">
                    Jenis kelamin dipilih manual di field bawah. Kami tidak lagi menampilkan deteksi otomatis dari NIK.
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Jenjang Sekolah *
                  </label>
                  <select
                    name="jenjang"
                    value={formData.jenjang}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                  >
                    <option value="SD">SD (Sekolah Dasar)</option>
                    <option value="SMP">SMP (Sekolah Menengah Pertama)</option>
                  </select>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Nama Lengkap (Sesuai Akte) *
                  </label>
                  <input
                    name="nama_lengkap"
                    value={formData.nama_lengkap}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all uppercase"
                    placeholder="Budi Setiawan"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Nama Panggilan *
                  </label>
                  <input
                    name="nama_panggilan"
                    value={formData.nama_panggilan}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                    placeholder="Budi"
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      value={formData.password}
                      onChange={handleChange}
                      className="w-full px-5 py-4 pr-12 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                      placeholder="Min 8 karakter"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Konfirmasi Password *
                  </label>
                  <div className="relative">
                    <input
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      className="w-full px-5 py-4 pr-12 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                      placeholder="Ulangi password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Tempat Lahir *
                  </label>
                  <input
                    name="tempat_lahir"
                    value={formData.tempat_lahir}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                    placeholder="Batam"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Tanggal Lahir *
                  </label>
                  <input
                    name="tanggal_lahir"
                    type="date"
                    value={formData.tanggal_lahir}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className={cn("text-xs font-bold uppercase ml-1", formData.jenjang === "SMP" ? "text-red-500" : "text-slate-500")}>
                    NISN {formData.jenjang === "SMP" ? "(Wajib untuk SMP) *" : "(Opsional)"}
                  </label>
                  <input
                    name="nisn"
                    value={formData.nisn}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all font-mono"
                    placeholder="10 digit NISN"
                  />
                </div>
              </div>

              {ageError && (
                <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-rose-600 flex-shrink-0">
                      error
                    </span>
                    <div className="space-y-1">
                      <p className="text-xs font-black uppercase tracking-wider text-rose-700">
                        Pendaftaran Ditolak
                      </p>
                      <p>{ageError}</p>
                    </div>
                  </div>
                </div>
              )}

              {!ageError && ageNotice && (
                <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-5 text-sm text-amber-900">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-amber-600 flex-shrink-0">
                      warning
                    </span>
                    <div className="space-y-1">
                      <p className="text-xs font-black uppercase tracking-wider text-amber-700">
                        Kasus Khusus - Persetujuan Diperlukan
                      </p>
                      <p>{ageNotice}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Jenis Kelamin *
                  </label>
                  <select
                    name="jenis_kelamin"
                    value={formData.jenis_kelamin}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                  >
                    <option value="">Pilih jenis kelamin</option>
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                  <p className="text-[11px] text-slate-500 ml-1">
                    Pilih sekali saja sesuai data akta.
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Agama *
                  </label>
                  <select
                    name="idagama"
                    value={formData.idagama}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                  >
                    <option value="">Pilih agama</option>
                    {agamas.map((agama) => (
                      <option key={agama.idagama} value={agama.idagama}>
                        {agama.nama_agama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Kecamatan *
                  </label>
                  <select
                    value={selectedKecamatanKey}
                    onChange={(e) => handleKecamatanChange(e.target.value)}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                  >
                    <option value="">Pilih kecamatan</option>
                    {kecamatanOptions.map((kecamatan) => (
                      <option
                        key={`${kecamatan.idkecamatan}-${kecamatan.nama_kecamatan}`}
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
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Kelurahan / Desa *
                  </label>
                  <select
                    name="idkelurahan"
                    value={formData.idkelurahan}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                    disabled={!selectedKecamatanKey}
                  >
                    <option value="">
                      {selectedKecamatanKey
                        ? "Pilih kelurahan / desa"
                        : "Pilih kecamatan lebih dulu"}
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
                </div>
              </div>

              <div className="rounded-3xl border border-emerald-100 bg-emerald-50/80 p-5 text-sm text-emerald-900">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-emerald-600">
                    my_location
                  </span>
                  <div className="space-y-2">
                    <p className="text-xs font-black uppercase tracking-wider text-emerald-700">
                      Titik Lokasi Otomatis
                    </p>
                    <p>{locationStatus}</p>
                    {locationReady && coordinates.lat && coordinates.long && (
                      <p className="font-mono text-xs text-emerald-700">
                        {coordinates.lat.toFixed(6)},{" "}
                        {coordinates.long.toFixed(6)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={coordinates.lat ?? ""}
                    onChange={(e) =>
                      handleCoordinateInput("lat", e.target.value)
                    }
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                    placeholder="1.128500"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={coordinates.long ?? ""}
                    onChange={(e) =>
                      handleCoordinateInput("long", e.target.value)
                    }
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                    placeholder="104.053100"
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-5 py-4">
                  <p className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Peta Titik Rumah
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Pin akan terisi otomatis saat lokasi tersedia. Anda bisa
                    geser pin atau isi koordinat manual.
                  </p>
                </div>
                <div className="h-[320px]">
                  <GoogleMap
                    lat={coordinates.lat ?? 1.1285}
                    lng={coordinates.long ?? 104.0531}
                    zoom={16}
                    markerTitle="Lokasi Rumah Pendaftar"
                    draggable={true}
                    onDragEnd={(newLat, newLng) => {
                      setCoordinates({ lat: newLat, long: newLng });
                      setLocationReady(true);
                      setLocationStatus(
                        "Titik lokasi diperbarui manual dari peta.",
                      );
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                  Alamat Lengkap *
                </label>
                <textarea
                  name="alamat"
                  value={formData.alamat}
                  onChange={handleChange}
                  rows={4}
                  className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all resize-none"
                  placeholder="Jalan, nomor rumah, RT/RW, dan detail alamat"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                  Asal Sekolah (Opsional)
                </label>
                <input
                  name="asal_sekolah"
                  value={formData.asal_sekolah}
                  onChange={handleChange}
                  className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                  placeholder="Boleh dikosongkan"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Email Aktif *
                  </label>
                  <input
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                    placeholder="nama@email.com"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-slate-500 ml-1">
                    Nomor WhatsApp *
                  </label>
                  <input
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-primary transition-all"
                    placeholder="08123xxxxxxx"
                  />
                </div>
              </div>

              {settings?.enable_captcha && (
                <div className="bg-slate-100 dark:bg-slate-800/50 p-6 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-bold uppercase text-slate-500">
                      Security Check
                    </span>
                    <button
                      onClick={fetchCaptcha}
                      className="text-xs text-primary font-bold flex items-center gap-1"
                    >
                      <span
                        className={cn(
                          "material-symbols-outlined text-[16px]",
                          captchaLoading && "animate-spin",
                        )}
                      >
                        refresh
                      </span>
                    </button>
                  </div>
                  <div className="flex gap-4">
                    <div
                      className="flex-1 bg-white dark:bg-slate-900 h-14 rounded-2xl border border-slate-300 dark:border-slate-800 flex items-center justify-center p-2 cursor-pointer"
                      onClick={fetchCaptcha}
                    >
                      {captchaData ? (
                        <img
                          src={captchaData.image}
                          alt="captcha"
                          className="h-full object-contain brightness-90 grayscale"
                        />
                      ) : (
                        <div className="animate-pulse bg-slate-100 dark:bg-slate-800 w-full h-full rounded-lg" />
                      )}
                    </div>
                    <input
                      value={captchaAnswer}
                      onChange={(e) => setCaptchaAnswer(e.target.value)}
                      className="flex-1 px-5 py-4 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl focus:ring-2 focus:ring-primary text-center font-bold tracking-[0.3em]"
                      placeholder="?"
                    />
                  </div>
                </div>
              )}

              <button
                onClick={handleNextStep}
                disabled={ageBlocked || loading}
                className={cn(
                  "w-full py-5 text-lg font-black uppercase tracking-widest rounded-3xl transition-all active:scale-[0.98]",
                  ageBlocked || loading
                    ? "bg-slate-300 text-slate-500 cursor-not-allowed shadow-none"
                    : "bg-primary text-white hover:bg-primary/90 shadow-xl shadow-primary/20"
                )}
              >
                {ageBlocked ? "Pendaftaran Ditolak" : "Lanjutkan"}
              </button>
            </div>
          )}

          {/* STEP 2: CONFIRMATION */}
          {step === 2 && (
            <div className="space-y-8 animate-in fade-in duration-500 slide-in-from-right-10">
              {ageError && (
                <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-rose-600 flex-shrink-0">
                      error
                    </span>
                    <div className="space-y-1">
                      <p className="text-xs font-black uppercase tracking-wider text-rose-700">
                        Pendaftaran Ditolak
                      </p>
                      <p>{ageError}</p>
                    </div>
                  </div>
                </div>
              )}

              {!ageError && ageNotice && (
                <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-5 text-sm text-amber-900">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-amber-600 flex-shrink-0">
                      warning
                    </span>
                    <div className="space-y-1">
                      <p className="text-xs font-black uppercase tracking-wider text-amber-700">
                        Kasus Khusus - Persetujuan Diperlukan
                      </p>
                      <p>{ageNotice}</p>
                    </div>
                  </div>
                </div>
              )}
              <div className="p-8 bg-slate-100 dark:bg-slate-800/30 rounded-3xl border border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6">
                  Informasi Pendaftaran
                </h3>
                <div className="grid gap-6">
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500">Jenjang</span>
                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-black",
                        formData.jenjang === "SD"
                          ? "bg-rose-500 text-white"
                          : "bg-sky-500 text-white",
                      )}
                    >
                      {formData.jenjang}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Nama Lengkap</span>
                    <span className="font-bold text-slate-900 dark:text-white uppercase">
                      {formData.nama_lengkap}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Nama Panggilan</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formData.nama_panggilan}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">NIK</span>
                    <span className="font-mono text-slate-900 dark:text-white tracking-widest">
                      {formData.nik}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">
                      Tempat, Tanggal Lahir
                    </span>
                    <span className="font-bold text-right text-slate-900 dark:text-white">
                      {formData.tempat_lahir}, {formData.tanggal_lahir}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Jenis Kelamin</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formData.jenis_kelamin === "L"
                        ? "Laki-laki"
                        : formData.jenis_kelamin === "P"
                          ? "Perempuan"
                          : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Agama</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {agamas.find(
                        (agama) => String(agama.idagama) === formData.idagama,
                      )?.nama_agama || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Kecamatan</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {selectedKecamatanName || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Kelurahan / Desa</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {selectedKelurahan?.namekelurahan || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Nomor WhatsApp</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formData.phone}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Email</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formData.email}
                    </span>
                  </div>
                  <div className="flex justify-between items-start py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                    <span className="text-slate-500">Alamat Lengkap</span>
                    <span className="max-w-[60%] text-right font-bold text-slate-900 dark:text-white">
                      {formData.alamat}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 text-sm">
                    <span className="text-slate-500">Lokasi Otomatis</span>
                    <span className="font-bold text-right text-slate-900 dark:text-white">
                      {locationReady && coordinates.lat && coordinates.long
                        ? `${coordinates.lat.toFixed(5)}, ${coordinates.long.toFixed(5)}`
                        : "Belum tersedia"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div className="text-left bg-blue-50 dark:bg-blue-900/10 p-6 rounded-2xl border border-blue-100 dark:border-blue-900/30 mb-2 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">
                        NIK
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formData.nik}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">
                        Nama Lengkap
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formData.nama_lengkap}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">
                        Tempat, Tgl Lahir
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formData.tempat_lahir}, {formData.tanggal_lahir}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">
                        Jenis Kelamin
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formData.jenis_kelamin === "L"
                          ? "Laki-laki"
                          : "Perempuan"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">
                        Jenjang Tujuan
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formData.jenjang}
                      </span>
                    </div>
                    {formData.jenjang === "SMP" && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">
                          NISN
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formData.nisn || "-"}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="pt-4 border-t border-blue-200/50 dark:border-blue-800/50">
                    <span className="block text-[10px] uppercase font-bold text-slate-400">
                      Alamat Pendaftar
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formData.alamat}
                      {formData.idkelurahan &&
                      kelurahans.find(
                        (k) =>
                          k.idkelurahan.toString() ===
                          formData.idkelurahan.toString(),
                      )?.namekelurahan
                        ? `, ${kelurahans.find((k) => k.idkelurahan.toString() === formData.idkelurahan.toString())?.namekelurahan}`
                        : ""}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-4 mt-2">
                  <button
                    onClick={() => setStep(1)}
                    className="flex-1 py-4 sm:py-5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold rounded-2xl hover:bg-slate-200 transition-all"
                  >
                    Ubah Data
                  </button>
                  <button
                    onClick={handleNextStep}
                    disabled={loading}
                    className="flex-[2] py-4 sm:py-5 bg-primary text-white font-black uppercase tracking-widest rounded-2xl hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <span className="material-symbols-outlined animate-spin text-[20px]">
                          refresh
                        </span>
                        Memproses...
                      </>
                    ) : (
                      "Konfirmasi Pendaftaran"
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-center text-slate-400 leading-relaxed mt-4">
                  Data yang sudah dikonfirmasi tidak dapat diubah kembali.
                  Pastikan semua data telah sesuai dengan dokumen asli Anda.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: ACCOUNT VERIFICATION */}
          {step === 3 && (
            <div className="space-y-8 animate-in fade-in duration-500 slide-in-from-right-10">
              <div className="text-center">
                <div className="w-24 h-24 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="material-symbols-outlined text-emerald-500 text-[48px]">
                    check_circle
                  </span>
                </div>
                <h3 className="text-3xl font-black text-slate-900 dark:text-white mb-2 uppercase tracking-tight">
                  Pendaftaran Berhasil
                </h3>
                <p className="text-slate-500 text-sm">
                  Data pendaftaran awal Anda telah berhasil disimpan di sistem.
                </p>
              </div>

              <div className="p-8 bg-blue-50 dark:bg-blue-900/10 rounded-3xl border border-blue-100 dark:border-blue-900/30 text-center">
                <div className="mb-4">
                  <span className="text-[10px] font-black tracking-widest uppercase text-slate-400 block mb-1">
                    NIK Pendaftar
                  </span>
                  <span className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                    {formData.nik}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                  Silakan masuk ke Dashboard Peserta menggunakan NIK dan
                  Password yang telah Anda buat untuk melengkapi berkas,
                  menentukan titik kordinat domisili, dan memilih sekolah
                  tujuan.
                </p>
              </div>

              <div className="flex flex-col pt-4">
                <button
                  onClick={() => router.push("/auth/login")}
                  className="w-full py-6 bg-primary text-white font-black uppercase tracking-[0.2em] rounded-[1.5rem] hover:bg-primary/90 transition-all shadow-2xl shadow-primary/30 flex items-center justify-center gap-3 active:scale-[0.98]"
                >
                  <span>Login ke Dashboard</span>
                  <span className="material-symbols-outlined text-[20px]">
                    login
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {step !== 3 && (
          <div className="mt-8 text-center bg-white dark:bg-slate-900 py-4 rounded-2xl border border-slate-100 dark:border-slate-800 mx-10">
            <p className="text-slate-400 text-xs">
              Sudah memiliki akun?{" "}
              <Link
                href="/auth/login"
                className="text-primary font-black uppercase tracking-widest hover:underline"
              >
                Login Sekarang
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}

export const dynamic = "force-dynamic";
