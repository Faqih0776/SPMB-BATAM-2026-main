"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getRegistrationStepState } from "@/lib/registration-steps";
import { buildPrestasiSummaryRows, calculatePrestasiTotal, isSelectionEnabled } from "@/lib/prestasi-summary";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CheckCircle2,
  FileCheck,
  AlertCircle,
  Loader2,
  CheckSquare,
  Lock,
  User,
  School,
  Users,
  FileText,
  MapPin,
  GraduationCap,
  Trophy,
  Home,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

export default function KonfirmasiPage() {
  const { token, isAuthenticated } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [pesertaInfo, setPesertaInfo] = useState<any>(null);
  const [statusInfo, setStatusInfo] = useState<any>(null);
  const [prestasiInfo, setPrestasiInfo] = useState<any>(null);
  const [prestasiNilai, setPrestasiNilai] = useState<any[]>([]);
  const [berkasList, setBerkasList] = useState<any[]>([]);
  const [agamas, setAgamas] = useState<any[]>([]);
  const [kelurahans, setKelurahans] = useState<any[]>([]);
  const [pekerjaans, setPekerjaans] = useState<any[]>([]);
  const [agreed, setAgreed] = useState(false);
  const router = useRouter();

  const pickFirst = (...values: any[]) => {
    for (const value of values) {
      if (value !== null && value !== undefined && value !== "") {
        return value;
      }
    }
    return "";
  };

  const getDocField = (doc: any, ...keys: string[]) => {
    for (const key of keys) {
      const value = doc?.[key];
      if (value !== null && value !== undefined && value !== "") {
        return value;
      }
    }
    return "";
  };

  const isMeaningfulValue = (value: any) => {
    if (value === null || value === undefined) return false;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed === "") return false;
      if (trimmed === "0000-00-00 00:00:00") return false;
      return true;
    }
    return true;
  };

  const pickFirstDate = (...values: any[]) => {
    for (const value of values) {
      if (!isMeaningfulValue(value)) continue;
      if (String(value).trim() === "0000-00-00 00:00:00") continue;
      return value;
    }
    return "";
  };

  const normalizePrestasiSource = (source: any) => {
    if (Array.isArray(source)) {
      return {
        prestasi_items: source,
        prestasi_doc_statuses: source,
      };
    }

    const data = source?.data;
    if (Array.isArray(data)) {
      return {
        prestasi_items: data,
        prestasi_doc_statuses: data,
      };
    }

    return source || {};
  };

  const mergePrestasiDocuments = (...sources: any[]) => {
    const itemsByClient = new Map<string, any>();

    sources.forEach((source) => {
      const normalized = normalizePrestasiSource(source);
      const items = Array.isArray(normalized?.prestasi_items)
        ? normalized.prestasi_items
        : [];
      items.forEach((item: any, index: number) => {
        const clientId = item.client_id || `item-${index}`;
        const prev = itemsByClient.get(clientId) || {};
        const merged: any = { ...prev };
        Object.entries(item || {}).forEach(([key, value]) => {
          if (isMeaningfulValue(value)) {
            merged[key] = value;
          }
        });
        merged.client_id = clientId;
        merged.nama = pickFirst(
          merged.nama,
          merged.item_name,
          merged.original_filename,
          prev.nama,
          "Dokumen Prestasi",
        );
        itemsByClient.set(clientId, merged);
      });
    });

    sources.forEach((source) => {
      const normalized = normalizePrestasiSource(source);
      const docs = Array.isArray(normalized?.prestasi_doc_statuses)
        ? normalized.prestasi_doc_statuses
        : [];
      docs.forEach((doc: any, index: number) => {
        const clientId = doc.client_id || `doc-${doc.id || index}`;
        const prev = itemsByClient.get(clientId) || {};
        const merged: any = { ...prev };
        Object.entries(doc || {}).forEach(([key, value]) => {
          if (isMeaningfulValue(value)) {
            merged[key] = value;
          }
        });
        merged.client_id = clientId;
        merged.nama = pickFirst(
          merged.nama,
          merged.item_name,
          merged.original_filename,
          prev.nama,
          "Dokumen Prestasi",
        );
        itemsByClient.set(clientId, merged);
      });
    });

    return Array.from(itemsByClient.values());
  };

  const normalizeText = (value: any) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "");

  const computePrestasiDocValue = (doc: any) => {
    const nilai = Number(
      pickFirst(
        getDocField(doc, "nilai", "value", "sekolah_selected_value"),
        0,
      ),
    );
    if (Number.isFinite(nilai) && nilai > 0) return nilai;

    const kategoriTka = String(
      pickFirst(getDocField(doc, "kategori_tka", "kategoriTka"), ""),
    ).toLowerCase();
    if (kategoriTka.includes("istimewa")) return 70;
    if (kategoriTka.includes("baik")) return 60;

    const jenisPrestasi = String(
      pickFirst(getDocField(doc, "jenis_prestasi", "jenisPrestasi"), ""),
    ).toLowerCase();
    const tingkatPrestasi = String(
      pickFirst(getDocField(doc, "tingkat_prestasi", "tingkatPrestasi"), ""),
    ).toLowerCase();
    const jenisJuara = String(
      pickFirst(getDocField(doc, "jenis_juara", "jenisJuara"), ""),
    )
      .toLowerCase()
      .replace(/\s+/g, "_");
    const kategoriPrestasi = String(
      pickFirst(getDocField(doc, "kategori_prestasi", "kategoriPrestasi"), ""),
    ).toLowerCase();

    if (!tingkatPrestasi || !jenisJuara) return 0;

    const isNonAcademic = jenisPrestasi.includes("non");
    const isInternasional = tingkatPrestasi.includes("internasional");
    const isNasional = tingkatPrestasi.includes("nasional");
    const isProvinsi = tingkatPrestasi.includes("provinsi");
    const isRegional = tingkatPrestasi.includes("regional");
    const isKota =
      tingkatPrestasi.includes("kota") || tingkatPrestasi.includes("kabupaten");
    const isBeregu = kategoriPrestasi.includes("beregu");
    const isMassal =
      kategoriPrestasi.includes("masal") || kategoriPrestasi.includes("massal");

    const scoreTable = {
      international: {
        juara_1: { perorangan: 100, beregu: 95, masal: 90 },
        juara_2: { perorangan: 95, beregu: 90, masal: 85 },
        juara_3: { perorangan: 90, beregu: 85, masal: 80 },
      },
      nasional: {
        juara_1: { perorangan: 85, beregu: 80, masal: 75 },
        juara_2: { perorangan: 80, beregu: 75, masal: 70 },
        juara_3: { perorangan: 75, beregu: 70, masal: 65 },
      },
      regional: {
        juara_1: { perorangan: 70, beregu: 65, masal: 60 },
        juara_2: { perorangan: 65, beregu: 60, masal: 55 },
        juara_3: { perorangan: 60, beregu: 55, masal: 50 },
      },
      provinsi: {
        juara_1: { perorangan: 55, beregu: 50, masal: 45 },
        juara_2: { perorangan: 50, beregu: 45, masal: 40 },
        juara_3: { perorangan: 45, beregu: 40, masal: 35 },
      },
      kota: {
        juara_1: { perorangan: 40, beregu: 35, masal: 30 },
        juara_2: { perorangan: 35, beregu: 30, masal: 25 },
        juara_3: { perorangan: 30, beregu: 25, masal: 20 },
      },
    } as const;

    const table = isNonAcademic
      ? {
          international: {
            juara_1: { perorangan: 85, beregu: 80, masal: 75 },
            juara_2: { perorangan: 80, beregu: 75, masal: 70 },
            juara_3: { perorangan: 75, beregu: 70, masal: 65 },
          },
          nasional: {
            juara_1: { perorangan: 70, beregu: 65, masal: 60 },
            juara_2: { perorangan: 65, beregu: 60, masal: 55 },
            juara_3: { perorangan: 60, beregu: 55, masal: 50 },
          },
          regional: scoreTable.regional,
          provinsi: scoreTable.provinsi,
          kota: scoreTable.kota,
        }
      : scoreTable;

    const levelKey = isInternasional
      ? "international"
      : isNasional
        ? "nasional"
        : isProvinsi
          ? "provinsi"
          : isRegional
            ? "regional"
            : isKota
              ? "kota"
              : "";
    if (!levelKey) return 0;

    const juaraKey = jenisJuara.includes("1")
      ? "juara_1"
      : jenisJuara.includes("2")
        ? "juara_2"
        : jenisJuara.includes("3")
          ? "juara_3"
          : "";
    if (!juaraKey) return 0;

    const sizeKey = isBeregu ? "beregu" : isMassal ? "masal" : "perorangan";
    const byLevel = (table as any)[levelKey];
    return Number(byLevel?.[juaraKey]?.[sizeKey] || 0);
  };

  const buildNilaiMap = (...sources: any[]) => {
    const nilaiMap = new Map<string, any>();

    sources.forEach((source) => {
      const normalized = normalizePrestasiSource(source);
      const nilaiList = Array.isArray(normalized?.prestasi_nilai)
        ? normalized.prestasi_nilai
        : [];
      nilaiList.forEach((entry: any, index: number) => {
        [
          entry.parameter_nilai,
          entry.keterangan,
          entry.nama,
          entry.section,
          entry.jenis_prestasi,
          entry.group_key,
          entry.id,
          index,
        ]
          .map(normalizeText)
          .filter(Boolean)
          .forEach((key) => {
            if (!nilaiMap.has(key)) {
              nilaiMap.set(key, entry);
            }
          });
      });
    });

    return nilaiMap;
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!token) return;

      try {
        setIsFetching(true);
        const [
          statusRes,
          profileRes,
          prestasiRes,
          nilaiRes,
          berkasRes,
          agamaRes,
          kelurahanRes,
          pekerjaanRes,
        ] = await Promise.all([
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/status`,
            { headers: { Authorization: `Bearer ${token}` } },
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/profile`,
            { headers: { Authorization: `Bearer ${token}` } },
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/prestasi/docs`,
            { headers: { Authorization: `Bearer ${token}` } },
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/prestasi/nilai`,
            { headers: { Authorization: `Bearer ${token}` } },
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/berkas/dynamic`,
            { headers: { Authorization: `Bearer ${token}` } },
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/info/agama`,
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/info/kelurahan`,
          ),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/info/pekerjaan`,
          ),
        ]);

        let statusData: any = null;
        let profileData: any = null;

        if (statusRes.ok) {
          const sd = await statusRes.json();
          statusData = sd.data;
          setStatusInfo(statusData);

          const stepState = getRegistrationStepState(statusData);
          if (stepState.konfirmasiDone) {
            router.replace("/dashboard/status");
            return;
          }
        }

        if (profileRes.ok) {
          const pd = await profileRes.json();
          profileData = pd.data;
        }

        if (prestasiRes.ok) {
          const pr = await prestasiRes.json();
          setPrestasiInfo(pr.data || null);
        }

        if (nilaiRes.ok) {
          const nr = await nilaiRes.json();
          setPrestasiNilai(Array.isArray(nr.data) ? nr.data : []);
        }

        if (profileData || statusData) {
          setPesertaInfo({
            ...(profileData || {}),
            ...(statusData || {}),
            nama_lengkap: pickFirst(
              profileData?.nama_lengkap,
              statusData?.nama_lengkap,
            ),
            nama_jalur: pickFirst(
              statusData?.nama_jalur,
              profileData?.nama_jalur,
            ),
            nama_sekolah1: pickFirst(
              statusData?.nama_sekolah1,
              profileData?.nama_sekolah1,
            ),
            nama_sekolah2: pickFirst(
              statusData?.nama_sekolah2,
              profileData?.nama_sekolah2,
            ),
            no_pendaftaran: pickFirst(
              statusData?.no_pendaftaran,
              profileData?.no_pendaftaran,
            ),
          });
        }

        if (berkasRes.ok) {
          const bd = await berkasRes.json();
          setBerkasList(bd.data || []);
        }

        if (agamaRes.ok) {
          const ad = await agamaRes.json();
          setAgamas(ad.data || []);
        }

        if (kelurahanRes.ok) {
          const kd = await kelurahanRes.json();
          setKelurahans(kd.data || []);
        }

        if (pekerjaanRes.ok) {
          const pd = await pekerjaanRes.json();
          setPekerjaans(pd.data || []);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
        toast.error("Gagal memuat data ringkasan");
      } finally {
        setIsFetching(false);
      }
    };

    if (isAuthenticated && token) {
      fetchData();
    }
  }, [isAuthenticated, token, router]);

  const handleKonfirmasi = async () => {
    const currentStepState = getRegistrationStepState(
      statusInfo || pesertaInfo,
    );

    if (!currentStepState.konfirmasiOpen) {
      toast.error("Masih ada tahapan pendaftaran yang belum lengkap.");
      return;
    }

    if (!agreed) {
      toast.error("Harap centang persetujuan kebenaran data");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/konfirmasi`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const result = await response.json();

      if (response.ok) {
        toast.success("Pendaftaran berhasil dikonfirmasi!");
        // Wait a moment then refresh to get updated status
        setTimeout(() => {
          window.location.href = "/dashboard/status";
        }, 1500);
      } else {
        throw new Error(result.message || "Gagal mengkonfirmasi pendaftaran");
      }
    } catch (error: any) {
      toast.error(error.message || "Terjadi kesalahan. Coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          <p className="text-slate-500 animate-pulse font-bold uppercase tracking-widest text-[10px]">
            Menyiapkan Ringkasan Data...
          </p>
        </div>
      </div>
    );
  }

  const SummarySection = ({ icon: Icon, title, children }: any) => (
    <div className="bg-white dark:bg-slate-900 rounded-[24px] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 flex items-center gap-3">
        <Icon className="h-5 w-5 text-blue-600" />
        <h3 className="text-sm font-black uppercase tracking-widest text-slate-800 dark:text-white">
          {title}
        </h3>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );

  const DataItem = ({
    label,
    value,
  }: {
    label: string;
    value: string | React.ReactNode;
  }) => (
    <div className="space-y-1">
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
        {label}
      </span>
      <div className="font-bold text-slate-800 dark:text-slate-200">
        {value || "-"}
      </div>
    </div>
  );

  const formatDate = (value?: string) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const getAgamaName = (id?: number | string) => {
    const numericId = Number(id);
    const found = agamas.find((item) => Number(item.idagama) === numericId);
    return found?.nama_agama || pickFirst(id, "-");
  };

  const getKelurahanInfo = (id?: number | string) => {
    const numericId = Number(id);
    const found = kelurahans.find(
      (item) => Number(item.idkelurahan) === numericId,
    );
    return {
      namaKelurahan: found?.namekelurahan || pickFirst(id, "-"),
      namaKecamatan: found?.nama_kecamatan || "-",
    };
  };

  const getPekerjaanName = (id?: number | string) => {
    const numericId = Number(id);
    const found = pekerjaans.find(
      (item) => Number(item.idpekerjaan) === numericId,
    );
    return found?.nama_pekerjaan || pickFirst(id, "-");
  };

  const kelurahanInfo = getKelurahanInfo(pesertaInfo?.idkelurahan);
  const jalurName = pickFirst(pesertaInfo?.nama_jalur, statusInfo?.nama_jalur);
  const isJalurPrestasi = /prestasi|akademik/i.test(String(jalurName || ""));
  const isJalurAfirmasi = /afirmasi/i.test(String(jalurName || ""));
  const currentStepState = getRegistrationStepState(statusInfo || pesertaInfo);
  const prestasiDokumen = mergePrestasiDocuments(statusInfo, prestasiInfo);
  const prestasiNilaiMap = buildNilaiMap(
    statusInfo,
    prestasiInfo,
    prestasiNilai,
  );

  // Build prestasi summary rows untuk kalkulasi nilai yang benar
  const prestasiSummaryRows = buildPrestasiSummaryRows({
    academic_selected: statusInfo?.academic_selected,
    non_academic_selected: statusInfo?.non_academic_selected,
    tka_selected: statusInfo?.tka_selected,
    osis_selected: statusInfo?.osis_selected,
    pramuka_selected: statusInfo?.pramuka_selected,
    nilai_rapor_avg: statusInfo?.nilai_rapor_avg,
    rapor_band: statusInfo?.rapor_band,
    skor_akademik: statusInfo?.skor_akademik,
    skor_non_akademik: statusInfo?.skor_non_akademik,
    skor_tka: statusInfo?.skor_tka,
    skor_osis: statusInfo?.skor_osis,
    skor_pramuka: statusInfo?.skor_pramuka,
    total_skor_prestasi: statusInfo?.total_skor_prestasi,
    jenis_prestasi: statusInfo?.jenis_prestasi,
    tingkat_prestasi: statusInfo?.tingkat_prestasi,
    jenis_juara: statusInfo?.jenis_juara,
    kategori_prestasi: statusInfo?.kategori_prestasi,
    kategori_tka: statusInfo?.kategori_tka,
    prestasi_items: prestasiDokumen,
  });

  // Extract nilai dari summary rows
  const visibleSummaryRows = prestasiSummaryRows.filter(r => r.isSelected);
  const raporRow = visibleSummaryRows.find(r => r.kind === "rapor");
  const tkaRow = visibleSummaryRows.find(r => r.kind === "tka");
  const osisRow = visibleSummaryRows.find(r => r.kind === "osis");
  const pramukaRow = visibleSummaryRows.find(r => r.kind === "pramuka");
  const nonAcademicRows = visibleSummaryRows.filter(r => r.kind === "non_academic" || r.kind === "other");
  const totalSkorFromSummary = calculatePrestasiTotal(visibleSummaryRows);

  // Hitung skor akademik (hanya rapor) dan skor non-akademik (OSIS + Pramuka + docs)
  const skorAkademikFromSummary = Number(raporRow?.value || 0);
  const skorNonAkademikFromSummary =
    (Number(osisRow?.value || 0)) +
    (Number(pramukaRow?.value || 0)) +
    nonAcademicRows.reduce((sum, r) => sum + Number(r.value || 0), 0);

  const statusCatatanPrestasi = pickFirst(
    statusInfo?.catatan_berkas,
    statusInfo?.catatanBerkas,
    "",
  );
  const incompleteSteps = [
    !currentStepState.dataDiriDone ? "Data Diri" : null,
    !currentStepState.jalurDone ? "Pilih Jalur" : null,
    !currentStepState.sekolahDone ? "Pilih Sekolah" : null,
  ].filter(Boolean) as string[];

  const formatCoordinate = (value?: number | string) => {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return "-";
    return numericValue.toFixed(6);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 pb-12 px-4 sm:px-0">
      {/* Header Section */}
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-800 p-8 sm:p-10 text-white shadow-2xl shadow-blue-900/20">
        <div className="relative z-10">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-xl border border-white/30 shadow-inner">
              <CheckSquare className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight leading-none uppercase italic">
                Finalisasi Data
              </h1>
              <p className="text-blue-100 mt-2 font-medium">
                Langkah Terakhir: Periksa kembali seluruh data Anda sebelum
                dikirim.
              </p>
            </div>
          </div>
        </div>
        <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-white/10 rounded-full blur-[100px]" />
      </div>

      <div className="bg-amber-50 border-2 border-dashed border-amber-200 rounded-3xl p-6 flex items-start gap-5">
        <div className="h-12 w-12 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
          <AlertCircle className="w-6 h-6 text-amber-600" />
        </div>
        <div>
          <h4 className="font-black text-amber-900 uppercase tracking-tight">
            Perhatian Penting
          </h4>
          <p className="text-sm text-amber-800 mt-1 leading-relaxed font-medium">
            Data yang telah dikonfirmasi akan{" "}
            <strong className="text-amber-950 underline decoration-amber-500 decoration-2">
              Terkunci (Final)
            </strong>
            . Anda tidak dapat melakukan perubahan kembali. Pastikan NISN, NIK,
            dan Titik Koordinat Rumah sudah benar sesuai dokumen asli.
          </p>
        </div>
      </div>

      {!currentStepState.konfirmasiOpen && (
        <div className="bg-red-50 border-2 border-dashed border-red-200 rounded-3xl p-6 flex items-start gap-5">
          <div className="h-12 w-12 rounded-2xl bg-red-100 flex items-center justify-center shrink-0">
            <AlertCircle className="w-6 h-6 text-red-600" />
          </div>
          <div>
            <h4 className="font-black text-red-900 uppercase tracking-tight">
              Konfirmasi Belum Bisa Dilanjutkan
            </h4>
            <p className="text-sm text-red-800 mt-1 leading-relaxed font-medium">
              Tahapan berikut masih belum lengkap:{" "}
              <strong>
                {incompleteSteps.join(", ") || "Lengkapi data pendaftaran"}
              </strong>
              .
            </p>
          </div>
        </div>
      )}

      {pesertaInfo && (
        <div className="space-y-6">
          {/* Data Diri */}
          <SummarySection icon={User} title="Step 1 · Informasi Peserta">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <DataItem label="Nama Lengkap" value={pesertaInfo.nama_lengkap} />
              <DataItem label="NIK" value={pesertaInfo.nik} />
              <DataItem label="NISN" value={pesertaInfo.nisn} />
              <DataItem
                label="Tempat, Tgl Lahir"
                value={`${pickFirst(pesertaInfo.tempat_lahir, "-")}, ${formatDate(pesertaInfo.tanggal_lahir)}`}
              />
              <DataItem
                label="Jenis Kelamin"
                value={
                  pesertaInfo.jenis_kelamin === "L" ? "Laki-laki" : "Perempuan"
                }
              />
              <DataItem
                label="Agama"
                value={pickFirst(
                  pesertaInfo.nama_agama,
                  getAgamaName(pesertaInfo.idagama),
                )}
              />
              <div className="sm:col-span-2">
                <DataItem label="Alamat Sesuai KK" value={pesertaInfo.alamat} />
              </div>
              <DataItem
                label="Kelurahan"
                value={pickFirst(
                  pesertaInfo.nama_kelurahan,
                  kelurahanInfo.namaKelurahan,
                  pesertaInfo.idkelurahan,
                )}
              />
              <DataItem
                label="Kecamatan"
                value={pickFirst(
                  pesertaInfo.nama_kecamatan,
                  pesertaInfo.kecamatan,
                  kelurahanInfo.namaKecamatan,
                )}
              />
            </div>
          </SummarySection>

          {/* Jalur & Sekolah */}
          <SummarySection icon={School} title="Step 2-3 · Jalur & Sekolah">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="sm:col-span-2 bg-blue-50 dark:bg-blue-900/20 p-4 rounded-2xl border border-blue-100 dark:border-blue-800 flex items-center gap-4">
                <GraduationCap className="h-8 w-8 text-blue-600" />
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-blue-400 block">
                    Jalur Pendaftaran
                  </span>
                  <div className="text-lg font-black text-blue-800 dark:text-blue-300 uppercase italic leading-none">
                    {pickFirst(pesertaInfo.nama_jalur, "Belum Memilih")}
                  </div>
                </div>
              </div>
              <DataItem
                label="Sekolah Pilihan 1"
                value={pickFirst(
                  pesertaInfo.nama_sekolah1,
                  pesertaInfo.idsekolah1,
                )}
              />
              <DataItem
                label="Sekolah Pilihan 2"
                value={pickFirst(
                  pesertaInfo.nama_sekolah2,
                  pesertaInfo.idsekolah2,
                  "-",
                )}
              />
            </div>
          </SummarySection>

          {isJalurPrestasi && (
            <SummarySection icon={Trophy} title="Step 2B · Rincian Prestasi">
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <DataItem
                    label="Rata-rata Rapor"
                    value={
                      statusInfo?.nilai_rapor_avg != null
                        ? Number(statusInfo.nilai_rapor_avg).toFixed(2)
                        : "-"
                    }
                  />
                  <DataItem
                    label="Total Skor Prestasi"
                    value={Number(totalSkorFromSummary).toFixed(2)}
                  />
                  <DataItem
                    label="Skor Akademik"
                    value={Number(skorAkademikFromSummary).toFixed(2)}
                  />
                  <DataItem
                    label="Skor Non Akademik"
                    value={Number(skorNonAkademikFromSummary).toFixed(2)}
                  />
                  <DataItem
                    label="Skor TKA"
                    value={Number(tkaRow?.value || 0).toFixed(2)}
                  />
                  <DataItem
                    label="Jenis / Kategori"
                    value={pickFirst(
                      statusInfo?.jenis_prestasi,
                      statusInfo?.kategori_prestasi,
                      "-",
                    )}
                  />
                </div>

                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                        Dokumen yang diunggah
                      </p>
                      <h4 className="text-sm font-bold text-slate-900">
                        Daftar file prestasi
                      </h4>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-700 border border-emerald-200">
                      {prestasiDokumen.length} File
                    </span>
                  </div>
                  {prestasiDokumen.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {prestasiDokumen.map((doc: any, index: number) => {
                        const rawStatus = String(
                          doc.status ||
                            (doc.super_admin_verified ||
                            doc.sekolah_verified ||
                            doc.dinas_verified
                              ? "VERIFIED"
                              : doc.catatan
                                ? "REJECTED"
                                : "PENDING"),
                        ).toUpperCase();
                        const statusLabel =
                          rawStatus === "VERIFIED"
                            ? "Terverifikasi"
                            : rawStatus === "REJECTED"
                              ? "Ditolak"
                              : "Menunggu";
                        const statusClass =
                          rawStatus === "VERIFIED"
                            ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                            : rawStatus === "REJECTED"
                              ? "bg-red-100 text-red-700 border-red-200"
                              : "bg-amber-100 text-amber-700 border-amber-200";
                        const docName = pickFirst(
                          getDocField(doc, "nama", "item_name"),
                          getDocField(doc, "original_filename", "fileName"),
                          getDocField(doc, "file_name"),
                          `Dokumen ${index + 1}`,
                        );
                        const docSection = pickFirst(
                          getDocField(doc, "section"),
                          "Prestasi",
                        );
                        const fileUrl = pickFirst(
                          getDocField(doc, "file_url", "fileUrl"),
                          "",
                        );
                        const fileName = pickFirst(
                          getDocField(
                            doc,
                            "original_filename",
                            "originalFilename",
                          ),
                          getDocField(doc, "file_name", "fileName"),
                          fileUrl ? fileUrl.split("/").pop() : "",
                          "-",
                        );
                        const hasUploadedFile =
                          Boolean(fileUrl) ||
                          (fileName !== "-" && String(fileName).trim() !== "");
                        const uploadedAt = pickFirst(
                          pickFirstDate(
                            getDocField(doc, "uploaded_at", "uploadedAt"),
                          ),
                          pickFirstDate(
                            getDocField(doc, "updated_at", "updatedAt"),
                          ),
                          pickFirstDate(
                            getDocField(doc, "created_at", "createdAt"),
                          ),
                          "",
                        );
                        const noteText = pickFirst(
                          getDocField(doc, "catatan"),
                          getDocField(doc, "sekolah_notes"),
                          getDocField(doc, "dinas_notes"),
                          getDocField(doc, "super_admin_notes"),
                          getDocField(doc, "catatan_berkas"),
                          statusCatatanPrestasi,
                          "-",
                        );
                        const nilaiText = getDocField(
                          doc,
                          "nilai",
                          "value",
                          "sekolah_selected_value",
                          "sekolahSelectedValue",
                        );
                        const jenisText = pickFirst(
                          getDocField(doc, "jenis_prestasi", "jenisPrestasi"),
                          "-",
                        );
                        const tingkatText = pickFirst(
                          getDocField(
                            doc,
                            "tingkat_prestasi",
                            "tingkatPrestasi",
                          ),
                          getDocField(doc, "kategori_tka", "kategoriTka"),
                          "-",
                        );
                        const juaraText = pickFirst(
                          getDocField(doc, "jenis_juara", "jenisJuara"),
                          getDocField(doc, "kategori_sertifikat"),
                          "-",
                        );
                        const kategoriText = pickFirst(
                          getDocField(
                            doc,
                            "kategori_prestasi",
                            "kategoriPrestasi",
                          ),
                          getDocField(doc, "kategori_tka", "kategoriTka"),
                          "-",
                        );
                        const nilaiKeyCandidates = [
                          doc.client_id,
                          doc.id,
                          doc.item_name,
                          doc.nama,
                          doc.section,
                          doc.jenis_prestasi,
                          doc.tingkat_prestasi,
                          doc.jenis_juara,
                          doc.kategori_prestasi,
                          doc.kategori_tka,
                        ]
                          .map(normalizeText)
                          .filter(Boolean);
                        const nilaiFromTable = nilaiKeyCandidates
                          .map((key) => prestasiNilaiMap.get(key))
                          .find(Boolean);
                        const nilaiTableText = pickFirst(
                          getDocField(nilaiFromTable, "nilai"),
                          getDocField(nilaiFromTable, "selected_value"),
                          "",
                        );
                        const nilaiComputed = computePrestasiDocValue(doc);

                        return (
                          <div
                            key={`${doc.client_id || doc.id || index}-${index}`}
                            className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                  {docSection}
                                </p>
                                <p className="mt-1 font-semibold text-slate-900">
                                  {docName}
                                </p>
                              </div>
                              <span
                                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest ${statusClass}`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                            <div className="mt-3 grid gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-600">
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Nama Item
                                  </span>
                                  <p className="mt-1 font-semibold text-slate-800">
                                    {pickFirst(doc.item_name, doc.nama, "-")}
                                  </p>
                                </div>
                                <div>
                                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Nilai
                                  </span>
                                  <p className="mt-1 font-semibold text-slate-800">
                                    {nilaiTableText !== ""
                                      ? Number(nilaiTableText).toFixed(2)
                                      : nilaiText !== ""
                                        ? Number(nilaiText).toFixed(2)
                                        : nilaiComputed > 0
                                          ? Number(nilaiComputed).toFixed(2)
                                          : "-"}
                                  </p>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    File
                                  </span>
                                  {fileUrl ? (
                                    <a
                                      href={fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="mt-1 block font-semibold text-blue-600 hover:underline break-all"
                                    >
                                      {fileName}
                                    </a>
                                  ) : (
                                    <p className="mt-1 font-semibold text-slate-800 break-all">
                                      {fileName}
                                    </p>
                                  )}
                                </div>
                                <div>
                                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Upload
                                  </span>
                                  <p className="mt-1 font-semibold text-slate-800">
                                    {uploadedAt
                                      ? formatDate(uploadedAt)
                                      : hasUploadedFile
                                        ? "Sudah diunggah"
                                        : "-"}
                                  </p>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Jenis
                                  </span>
                                  <p className="mt-1 font-semibold text-slate-800">
                                    {jenisText}
                                  </p>
                                </div>
                                <div>
                                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Tingkat / Juara
                                  </span>
                                  <p className="mt-1 font-semibold text-slate-800">
                                    {pickFirst(tingkatText, juaraText, "-")}
                                  </p>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Kategori
                                  </span>
                                  <p className="mt-1 font-semibold text-slate-800">
                                    {kategoriText}
                                  </p>
                                </div>
                                <div>
                                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Catatan
                                  </span>
                                  <p className="mt-1 font-semibold text-slate-800">
                                    {noteText !== "-"
                                      ? noteText
                                      : "Belum ada catatan"}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 italic">
                      Belum ada dokumen prestasi yang diunggah.
                    </p>
                  )}
                </div>
              </div>
            </SummarySection>
          )}

          {isJalurAfirmasi && (
            <SummarySection icon={Home} title="Step 2B · Rincian Afirmasi">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <DataItem
                  label="Keluarga Kurang Mampu"
                  value={pesertaInfo?.kurang_mampu ? "Ya" : "Tidak"}
                />
                <DataItem
                  label="Desil DTSEN"
                  value={pickFirst(pesertaInfo?.desil, "-")}
                />
                <DataItem
                  label="Berkebutuhan Khusus"
                  value={pesertaInfo?.khusus ? "Ya" : "Tidak"}
                />
                <div className="sm:col-span-2">
                  <DataItem
                    label="Keterangan Khusus"
                    value={pickFirst(pesertaInfo?.keterangan_khusus, "-")}
                  />
                </div>
              </div>
            </SummarySection>
          )}

          {/* Orang Tua */}
          <SummarySection icon={Users} title="Step 4 · Data Orang Tua / Wali">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-8">
              <div className="space-y-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-300 border-b pb-1">
                  Data Ayah
                </div>
                <DataItem label="Nama Ayah" value={pesertaInfo.nama_ayah} />
                <DataItem
                  label="Status Ayah"
                  value={pickFirst(pesertaInfo.status_ayah, "-")}
                />
                <DataItem label="NIK Ayah" value={pesertaInfo.nik_ayah} />
                <DataItem
                  label="Pekerjaan"
                  value={pickFirst(
                    pesertaInfo.pekerjaan_ayah_nama,
                    getPekerjaanName(pesertaInfo.pekerjaan_ayah),
                    pesertaInfo.pekerjaan_ayah,
                  )}
                />
              </div>
              <div className="space-y-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-300 border-b pb-1">
                  Data Ibu
                </div>
                <DataItem label="Nama Ibu" value={pesertaInfo.nama_ibu} />
                <DataItem
                  label="Status Ibu"
                  value={pickFirst(pesertaInfo.status_ibu, "-")}
                />
                <DataItem label="NIK Ibu" value={pesertaInfo.nik_ibu} />
                <DataItem
                  label="Pekerjaan"
                  value={pickFirst(
                    pesertaInfo.pekerjaan_ibu_nama,
                    getPekerjaanName(pesertaInfo.pekerjaan_ibu),
                    pesertaInfo.pekerjaan_ibu,
                  )}
                />
              </div>
              <div className="sm:col-span-2">
                <DataItem
                  label="No. HP Aktif (WhatsApp)"
                  value={pesertaInfo.no_hp}
                />
              </div>
            </div>
          </SummarySection>

          {/* Berkas */}
          <SummarySection icon={FileText} title="Step 5 · Dokumen Persyaratan">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {berkasList.length > 0 ? (
                berkasList.map((berkas: any) => (
                  <div
                    key={berkas.id}
                    className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800"
                  >
                    <div className="h-10 w-10 rounded-lg bg-white dark:bg-slate-800 flex items-center justify-center text-emerald-600 shadow-sm border border-slate-100 dark:border-slate-700">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 leading-none mb-1">
                        {berkas.master_berkas?.nama_berkas}
                      </p>
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">
                        Terunggah
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500 italic">
                  Tidak ada berkas yang ditemukan.
                </p>
              )}
            </div>
          </SummarySection>

          {/* Lokasi */}
          <SummarySection icon={MapPin} title="Titik Lokasi Rumah">
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 border rounded-2xl flex items-center gap-6">
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase text-slate-400">
                    Latitude
                  </span>
                  <code className="text-xs font-bold text-blue-600">
                    {formatCoordinate(pesertaInfo.lat)}
                  </code>
                </div>
                <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase text-slate-400">
                    Longitude
                  </span>
                  <code className="text-xs font-bold text-blue-600">
                    {formatCoordinate(pesertaInfo.long)}
                  </code>
                </div>
                {pesertaInfo.lat && pesertaInfo.long && (
                  <a
                    href={`https://www.google.com/maps?q=${pesertaInfo.lat},${pesertaInfo.long}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-1"
                  >
                    🗺️ Buka Maps
                  </a>
                )}
              </div>
              {pesertaInfo.lat && pesertaInfo.long && (
                <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
                  <iframe
                    title="Lokasi Rumah"
                    width="100%"
                    height="220"
                    style={{ border: 0 }}
                    loading="lazy"
                    allowFullScreen
                    src={`https://maps.google.com/maps?q=${pesertaInfo.lat},${pesertaInfo.long}&z=16&output=embed`}
                  />
                </div>
              )}
              <p className="text-[10px] text-slate-400 italic italic">
                Koordinat GPS telah disimpan untuk penentuan zonasi pendaftaran.
              </p>
            </div>
          </SummarySection>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-emerald-100 dark:border-emerald-900/30 shadow-xl p-8 sm:p-10 text-center space-y-6">
        <div className="mx-auto h-16 w-16 bg-emerald-100 dark:bg-emerald-900/20 rounded-3xl flex items-center justify-center text-emerald-600 mb-2">
          <ShieldCheck className="h-8 w-8" />
        </div>
        <div className="max-w-md mx-auto">
          <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight leading-none mb-2 italic">
            Pernyataan Kebenaran Data
          </h3>
          <p className="text-sm text-slate-500 leading-relaxed font-medium">
            Saya bertanggung jawab penuh atas keabsahan seluruh data di atas.
            Jika ditemukan ketidaksesuaian, saya bersedia menerima sanksi sesuai
            aturan yang berlaku.
          </p>
        </div>

        <label className="inline-flex items-center gap-4 cursor-pointer group bg-slate-50 dark:bg-slate-800/50 px-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 transition-all hover:border-emerald-500">
          <Checkbox
            id="agreement"
            checked={agreed}
            onCheckedChange={(checked) => setAgreed(checked as boolean)}
            className="w-6 h-6 border-2 rounded-lg text-emerald-600 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
          />
          <span className="font-black text-slate-800 dark:text-white text-sm uppercase tracking-wider">
            SAYA YAKIN DATA DI ATAS BENAR
          </span>
        </label>
      </div>

      <div className="flex flex-col-reverse sm:flex-row gap-4 pt-4">
        <button
          type="button"
          onClick={() => router.back()}
          disabled={isLoading}
          className="w-full sm:w-1/3 py-5 text-sm font-black uppercase tracking-widest text-slate-500 bg-white border-2 border-slate-100 hover:bg-slate-50 rounded-2xl transition-all shadow-sm"
        >
          Kembali Periksa
        </button>
        <button
          onClick={handleKonfirmasi}
          disabled={isLoading || !agreed || !currentStepState.konfirmasiOpen}
          className="flex-1 py-5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 disabled:grayscale text-white font-black uppercase tracking-widest rounded-2xl transition-all shadow-xl shadow-emerald-600/30 flex items-center justify-center gap-3"
        >
          {isLoading ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <Lock className="w-6 h-6" />
          )}
          <span>Kirim & Kunci Pendaftaran</span>
        </button>
      </div>
    </div>
  );
}

function ShieldCheck(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
