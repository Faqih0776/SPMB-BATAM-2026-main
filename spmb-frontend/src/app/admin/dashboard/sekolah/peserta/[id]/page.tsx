"use client";

import { useEffect, useState, use, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TicketModal } from "@/components/admin/ticket-modal";
import { CreateTicketModal } from "@/components/admin/create-ticket-modal";
import { DataTable } from "@/components/data-table/data-table";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { toast } from "sonner";
import {
  User,
  MapPin,
  Phone,
  Mail,
  Calendar,
  ArrowLeft,
  FileText,
  BadgeCheck,
  ShieldAlert,
  Clock,
  School,
  IdCard,
  Building,
  GraduationCap,
  Users,
  CheckCircle2,
  XCircle,
  Eye,
  ArrowRight,
  Info,
  History,
  AlertCircle,
  Stethoscope,
  Briefcase,
  Map as MapIcon,
  Search,
  MessageSquare,
  Pencil,
  Sparkles,
  ExternalLink,
  Compass,
  Navigation,
  ChevronRight,
  ChevronLeft,
  Shield,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { GoogleMap } from "@/components/google-map";
import PrestasiInputDisplay from "@/components/admin/PrestasiInputDisplay";

export const dynamic = "force-dynamic";

interface ParticipantDetail {
  id: number;
  idps: number;
  no_pendaftaran: string;
  nama: string;
  nama_panggilan?: string;
  nik: string;
  nisn: string;
  email?: string;
  foto?: string;
  jenis_kelamin: string;
  gender_confirm?: number;
  age_special_case?: number;
  tempat_lahir: string;
  tanggal_lahir: string;
  agama: string;
  alamat: string;
  jalur: string;
  sekolah_pilihan1: string;
  sekolah_pilihan2: string;
  sekolah_pilihan3: string;
  idsekolah1?: number;
  idsekolah2?: number;
  idsekolah3?: number;
  idagama?: number;
  idkelurahan?: number;
  idjalur?: number;
  idtransportasi?: number;
  status_berkas: string | null;
  catatan_berkas: string | null;
  created_at: string;
  updated_at?: string;
  verified_by?: string;
  kelurahan: string;
  kecamatan: string;
  asal_sekolah: string;
  nama_ayah: string;
  nik_ayah: string;
  status_ayah: string;
  pekerjaan_ayah: string;
  pendidikan_ayah: string;
  no_hp_ayah: string;
  alamat_ayah: string;
  nama_ibu: string;
  nik_ibu: string;
  status_ibu: string;
  pekerjaan_ibu: string;
  pendidikan_ibu: string;
  no_hp_ibu: string;
  alamat_ibu: string;
  no_hp: string;
  alamat_no_hp: string; // Hubungan kontak darurat
  kip: string;
  pkh: string;
  kurang_mampu: number;
  desil?: number;
  transportasi: string;
  khusus: number;
  keterangan_khusus: string;
  lat: number;
  long: number;
  berasal_dari_tk: boolean;
  asal_tk: string;
  kota?: string;
  provinsi?: string;
  jarak_km?: number;
  jarak_display?: string;
  complete_datadiri?: number;
  complete_perwalian?: number;
  complete_berkas?: number;
  status_biodata?: string;
  alasan_biodata?: string | null;
  status_orang_tua?: string;
  alasan_orang_tua?: string | null;
  status_alamat?: string;
  alasan_alamat?: string | null;
  nilai_rapor_avg?: number;
  skor_akademik?: number;
  skor_non_akademik?: number;
  skor_tka?: number;
  total_skor_prestasi?: number;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  jenis_prestasi?: string;
  kategori_prestasi?: string;
  kategori_tka?: string;

  // Berkas URLs
  kk_url?: string;
  akte_url?: string;
  kip_url?: string;
  pkh_url?: string;
  kurang_mampu_url?: string;
  raport_url?: string;
  skl_url?: string;
  sertifikat_prestasi_url?: string;
  berkas?: Array<{
    id: number;
    file_path: string;
    status: string;
    catatan_admin?: string;
    master_berkas?: {
      nama_berkas: string;
    };
    ai_verification?: {
      id: number;
      extracted_name?: string;
      extracted_nik?: string;
      extracted_nisn?: string;
      confidence?: number;
      ocr_result?: string;
      status: string;
    };
  }>;
  school_lat?: number;
  school_long?: number;
}

function normalizeText(value?: string | null): string {
  return (value || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function noteMatchesDocument(note: string, title: string): boolean {
  const normalizedNote = normalizeText(note);
  const normalizedTitle = normalizeText(title);
  if (!normalizedNote || !normalizedTitle) return false;

  const aliases: Record<string, string[]> = {
    "kartu keluarga": ["kartu keluarga", "kk"],
    "akte kelahiran": ["akte kelahiran", "akte"],
    raport: ["raport", "rapor"],
    skl: ["skl", "surat keterangan lulus"],
    "surat pernyataan": ["surat pernyataan"],
    "dtsen dinsos/kartu disabilitas": ["dtsen", "dinsos", "kartu disabilitas"],
    ktp: ["ktp", "kartu tanda penduduk"],
  };

  const matchedAliases = aliases[normalizedTitle] || [normalizedTitle];
  return matchedAliases.some((alias) => normalizedNote.includes(alias));
}

function getDocumentNote(
  doc: { title: string; catatan_admin?: string },
  participantNote?: string | null,
): string {
  const perDocNote = (doc.catatan_admin || "").trim();
  if (perDocNote) return perDocNote;
  const fallbackNote = (participantNote || "").trim();
  if (!fallbackNote) return "";
  return noteMatchesDocument(fallbackNote, doc.title) ? fallbackNote : "";
}

// Helper Components
function LogEntry({
  icon: Icon,
  color,
  label,
  value,
  isBold,
}: {
  icon: any;
  color: string;
  label: string;
  value: string;
  isBold?: boolean;
}) {
  const colorMap: any = {
    blue: "bg-blue-600",
    emerald: "bg-emerald-600",
    indigo: "bg-indigo-600",
    slate: "bg-slate-600",
  };
  return (
    <div className="flex items-start gap-4">
      <div
        className={cn(
          "h-2 w-2 rounded-full mt-1.5 shrink-0",
          colorMap[color] || "bg-slate-400",
        )}
      />
      <div className="min-w-0">
        <p className="text-xs font-bold text-slate-400 uppercase  leading-none mb-1">
          {label}
        </p>
        <p
          className={cn(
            "text-xs font-medium text-slate-600 truncate",
            isBold && "font-bold text-slate-900",
          )}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function AIField({
  label,
  value,
  match,
}: {
  label: string;
  value?: string;
  match?: string;
}) {
  const isMatch =
    value && match && value.toLowerCase().includes(match.toLowerCase());
  return (
    <div className="space-y-2">
      <p className="text-xs font-bold text-slate-400 uppercase ">{label}</p>
      <div
        className={cn(
          "p-4 rounded-2xl border flex items-center justify-between gap-4 transition-all",
          isMatch
            ? "bg-emerald-50/50 border-emerald-100"
            : "bg-slate-50 border-slate-100",
        )}
      >
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "text-xs font-bold truncate",
              isMatch ? "text-emerald-700" : "text-slate-800",
            )}
          >
            {value || "Tidak Terdeteksi"}
          </p>
          {match && (
            <p className="text-xs text-slate-400 mt-1 uppercase font-bold tracking-tighter italic">
              Data Profil: {match}
            </p>
          )}
        </div>
        {isMatch ? (
          <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-200">
            <CheckCircle2 size={14} />
          </div>
        ) : (
          <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-400 flex items-center justify-center">
            <XCircle size={14} />
          </div>
        )}
      </div>
    </div>
  );
}

function InfoItem({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon?: any;
}) {
  return (
    <div className="flex items-start gap-4 sm:gap-5 group min-w-0">
      {Icon && (
        <div className="h-12 w-12 rounded-2xl bg-white border border-slate-100 text-slate-400 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white group-hover:shadow-sm group-hover:shadow-blue-200 transition-all">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <div className="space-y-1 min-w-0">
        <p className="text-xs font-bold text-slate-400 uppercase  leading-none mb-1">
          {label}
        </p>
        <p className="text-base font-bold text-slate-900 leading-tight tracking-tight break-words">
          {value}
        </p>
      </div>
    </div>
  );
}

type DocumentPreviewItem = {
  id: string | number;
  title: string;
  url: string;
  status?: string | null;
  catatan_admin?: string;
  ai_verification?: {
    id: number;
    extracted_name?: string;
    extracted_nik?: string;
    extracted_nisn?: string;
    confidence?: number;
    ocr_result?: string;
    status: string;
  };
};

export default function ParticipantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { token, admin } = useAdminAuth();

  const [participant, setParticipant] = useState<ParticipantDetail | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [catatan, setCatatan] = useState("");
  const [activeTab, setActiveTab] = useState("biodata");
  const [activeBerkas, setActiveBerkas] = useState<any>(null); // New state for preview
  const [docZoom, setDocZoom] = useState(1);
  const [docRotation, setDocRotation] = useState(0);
  const [isCreateTicketOpen, setIsCreateTicketOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]); // New state for audit logs
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [docLoadingMap, setDocLoadingMap] = useState<Record<string, boolean>>(
    {},
  );
  const [granularDialog, setGranularDialog] = useState<{
    category: "biodata" | "orang_tua" | "alamat";
    status: "VERIFIED" | "REJECTED";
  } | null>(null);
  const [granularReason, setGranularReason] = useState("");
  const [isGranularProcessing, setIsGranularProcessing] = useState(false);
  const [rejectDialog, setRejectDialog] = useState<{
    open: boolean;
    doc: DocumentPreviewItem | null;
    note: string;
  }>({
    open: false,
    doc: null,
    note: "",
  });
  const isJalurPrestasi =
    /prestasi|akademik/i.test(participant?.jalur || "") ||
    (participant?.total_skor_prestasi ?? 0) > 0 ||
    (participant?.skor_akademik ?? 0) > 0 ||
    (participant?.skor_non_akademik ?? 0) > 0 ||
    (participant?.skor_tka ?? 0) > 0 ||
    !!participant?.jenis_prestasi ||
    !!participant?.tingkat_prestasi ||
    !!participant?.kategori_prestasi;

  const fetchDetail = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/sekolah/peserta/${id}`),
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (res.ok) {
        const json = await res.json();
        setParticipant(json.data);
        setCatatan(json.data.catatan_berkas || "");
      } else {
        toast.error("Gagal mengambil detail peserta");
      }
    } catch {
      toast.error("Terjadi kesalahan sistem");
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  const fetchLogs = useCallback(async () => {
    if (!token || !id) return;
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/sekolah/peserta/${id}/logs`),
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (res.ok) {
        const json = await res.json();
        setAuditLogs(json.data || []);
      }
    } catch (err) {
      console.error("Gagal mengambil log:", err);
    }
  }, [token, id]);

  const handleUpdateGranularStatus = async () => {
    if (!participant || !granularDialog || !token) return;

    if (granularDialog.status === "REJECTED" && !granularReason.trim()) {
      toast.warning("Catatan wajib diisi untuk penolakan bagian");
      return;
    }

    setIsGranularProcessing(true);
    try {
      const res = await fetch(
        getApiUrl(
          `/api/v1/admin/sekolah/peserta/${participant.idps}/status-bagian`,
        ),
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            category: granularDialog.category,
            status: granularDialog.status,
            reason: granularReason,
          }),
        },
      );

      const data = await res.json().catch(() => null);
      if (res.ok && data?.status) {
        toast.success(`Status ${granularDialog.category} berhasil diperbarui`);
        setGranularDialog(null);
        setGranularReason("");
        fetchDetail();
      } else {
        toast.error(data?.message || "Gagal memperbarui status");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan saat menghubungi server");
    } finally {
      setIsGranularProcessing(false);
    }
  };

  const granularReasonPresets = (() => {
    switch (granularDialog?.category) {
      case "biodata":
        return [
          "Tempat, tanggal lahir tidak sesuai dokumen.",
          "Nama lengkap atau nama panggilan tidak sesuai.",
          "NIK / NISN tidak sesuai.",
          "Asal sekolah tidak sesuai.",
          "Alamat domisili tidak sesuai.",
          "Data identitas belum lengkap.",
        ];
      case "orang_tua":
        return [
          "Nama ayah / ibu tidak sesuai.",
          "NIK orang tua tidak sesuai.",
          "Pekerjaan orang tua tidak sesuai.",
          "Data wali / orang tua belum lengkap.",
          "Dokumen pendukung orang tua belum sesuai.",
        ];
      case "alamat":
        return [
          "Kelurahan / kecamatan tidak sesuai.",
          "Alamat lengkap tidak sesuai dokumen.",
          "Koordinat / jarak tempat tinggal tidak sesuai.",
          "Status domisili perlu diperbaiki.",
          "Alamat masih belum lengkap.",
        ];
      default:
        return [];
    }
  })();

  useEffect(() => {
    fetchDetail();
    fetchLogs();
  }, [fetchDetail, fetchLogs]);

  useEffect(() => {
    let objectUrl: string | null = null;

    const cleanup = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };

    if (!activeBerkas) {
      setPdfPreviewUrl(null);
      return cleanup;
    }

    const rawUrl = activeBerkas.url || activeBerkas.file_path || "";
    const isPdf = rawUrl.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setPdfPreviewUrl(null);
      return cleanup;
    }

    const sourceUrl =
      activeBerkas.id && typeof activeBerkas.id === "number"
        ? getApiUrl(
            `/api/v1/admin/berkas/view/${activeBerkas.id}?token=${token}`,
          )
        : rawUrl.startsWith("http")
          ? rawUrl
          : getApiUrl(`/${rawUrl}`);

    const controller = new AbortController();

    const loadPdf = async () => {
      try {
        const res = await fetch(sourceUrl, {
          signal: controller.signal,
          headers:
            activeBerkas.id && typeof activeBerkas.id === "number"
              ? { Authorization: `Bearer ${token}` }
              : undefined,
        });

        if (!res.ok) {
          throw new Error(`Failed to load PDF preview: ${res.status}`);
        }

        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        setPdfPreviewUrl(objectUrl);
      } catch (error) {
        if ((error as any)?.name !== "AbortError") {
          console.warn("Gagal memuat preview PDF:", error);
          setPdfPreviewUrl(null);
        }
      }
    };

    loadPdf();

    return () => {
      controller.abort();
      cleanup();
    };
  }, [activeBerkas, token]);

  const handleVerify = async (status: string) => {
    if (!participant) return;
    if (status === "DITOLAK" && !catatan) {
      toast.warning("Catatan wajib diisi untuk penolakan");
      return;
    }

    if (!confirm(`Konfirmasi perubahan status menjadi ${status}?`)) return;

    setVerifying(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/sekolah/peserta/${id}/verify`),
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status, catatan }),
        },
      );
      if (res.ok) {
        toast.success(`Status peserta berhasil diperbarui ke ${status}`);
        fetchDetail();
      } else {
        const d = await res.json();
        toast.error(d.message || "Gagal memperbarui status");
      }
    } catch {
      toast.error("Gagal menghubungi server");
    } finally {
      setVerifying(false);
    }
  };

  const openRejectDialog = (doc: DocumentPreviewItem) => {
    setRejectDialog({
      open: true,
      doc,
      note: doc.catatan_admin || "",
    });
  };

  const closeRejectDialog = () => {
    setRejectDialog({
      open: false,
      doc: null,
      note: "",
    });
  };

  const handleDocumentStatus = async (
    doc: DocumentPreviewItem,
    status: "VERIFIED" | "REJECTED",
    noteOverride?: string,
  ) => {
    if (typeof doc.id !== "number") {
      toast.error("Dokumen ini tidak memiliki ID");
      return;
    }

    const note =
      status === "REJECTED" ? (noteOverride ?? rejectDialog.note).trim() : "";

    if (status === "REJECTED" && !note) {
      toast.warning("Catatan wajib diisi untuk penolakan dokumen");
      return;
    }

    const key = String(doc.id);
    setDocLoadingMap((prev) => ({ ...prev, [key]: true }));

    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/sekolah/peserta/${id}/berkas/${doc.id}`),
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status,
            catatan_admin: note,
          }),
        },
      );

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.status) {
        throw new Error(json?.message || "Gagal memperbarui status dokumen");
      }

      toast.success(`Status dokumen ${doc.title} berhasil diperbarui`);
      await fetchDetail();
      await fetchLogs();
      if (rejectDialog.open) {
        closeRejectDialog();
      }
    } catch (error: any) {
      toast.error(error?.message || "Gagal memperbarui dokumen");
    } finally {
      setDocLoadingMap((prev) => ({ ...prev, [key]: false }));
    }
  };

  if (loading) {
    return (
      <AdminLayout title="Detail Peserta" description="Memuat data...">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <div className="h-12 w-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 font-bold uppercase  text-xs">
            Menyinkronkan Data...
          </p>
        </div>
      </AdminLayout>
    );
  }

  if (!participant) {
    return (
      <AdminLayout title="Error" description="Data tidak ditemukan">
        <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-300">
          <ShieldAlert className="h-20 w-20 text-slate-200 mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-slate-900">
            Peserta Tidak Ditemukan
          </h2>
          <Button onClick={() => router.back()} className="mt-6 rounded-xl">
            Kembali
          </Button>
        </div>
      </AdminLayout>
    );
  }

  const getStatusInfo = (status: string | null) => {
    const s = status?.toUpperCase() || "PENDING";
    const map: any = {
      DITERIMA: {
        label: "Diterima",
        cls: "bg-emerald-500 shadow-emerald-100",
        icon: <CheckCircle2 className="w-4 h-4" />,
      },
      APPROVED: {
        label: "Terverifikasi",
        cls: "bg-blue-600 shadow-blue-100",
        icon: <BadgeCheck className="w-4 h-4" />,
      },
      TERVERIFIKASI: {
        label: "Terverifikasi",
        cls: "bg-blue-600 shadow-blue-100",
        icon: <BadgeCheck className="w-4 h-4" />,
      },
      DITOLAK: {
        label: "Ditolak",
        cls: "bg-rose-500 shadow-rose-100",
        icon: <XCircle className="w-4 h-4" />,
      },
      REVISI: {
        label: "Perlu Perbaikan",
        cls: "bg-amber-500 shadow-amber-100",
        icon: <AlertCircle className="w-4 h-4" />,
      },
      PENDING: {
        label: "Menunggu Verifikasi",
        cls: "bg-amber-500 shadow-amber-100",
        icon: <Clock className="h-4 w-4" />,
      },
    };
    return map[s] || map["PENDING"];
  };

  const statusInfo = getStatusInfo(participant.status_berkas);
  const normalizedStatus = (participant.status_berkas || "").toUpperCase();
  const adminRole = String(admin?.role || "").toLowerCase();
  const isKepalaSekolah = adminRole === "kepala_sekolah";
  const canEditParticipant =
    adminRole === "sekolah" || adminRole === "kepala_sekolah";
  const isFinalDecision = ["DITOLAK", "DITERIMA"].includes(normalizedStatus);
  const isVerifiedStage = ["TERVERIFIKASI", "APPROVED"].includes(
    normalizedStatus,
  );
  const showInitialActions = !isFinalDecision;
  const showApprovalAction =
    !isFinalDecision && (normalizedStatus === "PENDING" || isKepalaSekolah);
  const editableDocStatuses = new Set(["PENDING", "REVISI"]);
  return (
    <>
      <AdminLayout
        title="Profil Peserta"
        description={`Manajemen pendaftaran & verifikasi berkas`}
      >
        <div className="space-y-8 sm:space-y-10 pb-20 max-w-[1600px] mx-auto w-full min-w-0 overflow-x-hidden">
          {/* Navigation Breadcrumb-like Status Bar */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-[10px] sm:text-xs font-bold uppercase text-slate-400 mb-2">
            <Link
              href="/admin/dashboard/sekolah/peserta"
              className="hover:text-blue-600 transition-colors"
            >
              Data Peserta
            </Link>
            <ChevronRight size={10} className="sm:size-3" />
            <span className="text-slate-900 truncate max-w-[150px] sm:max-w-none">
              Detail Profil
            </span>
            <div className="hidden sm:block flex-1 h-px bg-slate-200 ml-4"></div>
          </div>

          {/* Centered Premium Header */}
          <div className="relative bg-white rounded-2xl sm:rounded-xl border border-slate-200 shadow-sm shadow-slate-200/50 overflow-hidden pt-12 sm:pt-16 pb-8 sm:pb-12 px-4 sm:px-8 flex flex-col items-center text-center">
            {/* Decorative Background Elements */}
            <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-slate-50 to-transparent"></div>
            <div className="absolute -top-24 -left-24 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl"></div>
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-purple-500/5 rounded-full blur-3xl"></div>

            {/* Status Badge & Actions - Adaptive Positioning */}
            <div className="static sm:absolute sm:top-8 sm:right-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6 sm:mb-0 w-full sm:w-auto">
              {canEditParticipant && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    router.push(`/admin/dashboard/sekolah/peserta/${id}/edit`)
                  }
                  className="h-9 sm:h-10 rounded-xl sm:rounded-2xl font-bold gap-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-sm w-full sm:w-auto text-[10px] sm:text-xs"
                >
                  <Pencil className="h-3 w-3 sm:h-4 sm:w-4 text-emerald-500" />
                  Edit Data
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCreateTicketOpen(true)}
                className="h-9 sm:h-10 rounded-xl sm:rounded-2xl font-bold gap-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-sm w-full sm:w-auto text-[10px] sm:text-xs"
              >
                <MessageSquare className="h-3 w-3 sm:h-4 sm:w-4 text-orange-500" />
                Buat Pengaduan
              </Button>
              <Badge
                className={cn(
                  "px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-bold uppercase gap-2 shadow-sm border-0 w-full sm:w-auto justify-center",
                  statusInfo.cls,
                )}
              >
                {statusInfo.icon} {statusInfo.label}
              </Badge>
            </div>

            {/* Profile Image */}
            <div className="relative z-10 mb-6 sm:mb-8">
              <div className="h-32 w-32 sm:h-40 sm:w-40 rounded-xl bg-white p-1.5 sm:p-2 border border-slate-100 shadow-sm relative">
                <div className="w-full h-full rounded-xl bg-slate-100 flex items-center justify-center text-slate-300 overflow-hidden">
                  {participant.foto ? (
                    <img
                      src={getApiUrl(participant.foto)}
                      alt={participant.nama}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={60} className="sm:size-[80px]" />
                  )}
                </div>
                {/* Secondary Status Indicator */}
                <div className="absolute -bottom-1.5 -right-1.5 sm:-bottom-2 sm:-right-2 h-8 w-8 sm:h-10 sm:w-10 rounded-xl sm:rounded-2xl bg-white border border-slate-100 shadow-lg flex items-center justify-center">
                  <div
                    className={cn(
                      "h-4 w-4 sm:h-5 sm:w-5 rounded-full",
                      statusInfo.cls.split(" ")[0],
                    )}
                  ></div>
                </div>
              </div>
            </div>

            {/* Name & ID */}
            <div className="relative z-10 space-y-3 sm:space-y-4 max-w-2xl w-full">
              <div className="px-2">
                <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-tight mb-2 uppercase">
                  {participant.nama}
                </h1>
                <div className="inline-flex items-center gap-2 sm:gap-3 bg-slate-900 text-white px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl shadow-sm shadow-slate-900/20">
                  <span className="material-symbols-outlined text-sm sm:text-lg text-blue-400">
                    fingerprint
                  </span>
                  <span className="text-[10px] sm:text-sm font-bold tracking-widest">
                    {participant.no_pendaftaran}
                  </span>
                </div>
              </div>

              {/* Sub-details (NISN, NIK) */}
              <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-6 text-[10px] sm:text-sm font-bold text-slate-500 mt-4 sm:mt-6 px-4">
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                  <IdCard className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-500" />
                  <span className="text-slate-400 font-medium">NISN:</span>
                  <span className="text-slate-700">
                    {participant.nisn || "-"}
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                  <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-500" />
                  <span className="text-slate-400 font-medium">NIK:</span>
                  <span className="text-slate-700">{participant.nik}</span>
                </div>
              </div>

              {/* School Choices Cards */}
              <div className="grid grid-cols-1 gap-3 sm:gap-4 mt-6 sm:mt-8 px-4">
                <div className="bg-white border border-blue-500/20 p-4 sm:p-5 rounded-xl flex flex-row sm:flex-col items-center gap-3 sm:gap-2 hover:border-blue-500 transition-colors group">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                    <School className="w-5 h-5" />
                  </div>
                  <div className="text-left sm:text-center min-w-0">
                    <p className="text-[8px] sm:text-xs font-black text-blue-600 uppercase tracking-widest">
                      Pilihan Pertama
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-slate-800 leading-tight truncate">
                      {participant.sekolah_pilihan1}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Stats Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-6">
            <Card className="rounded-xl border border-slate-300 bg-white p-3 sm:p-6 flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 sm:gap-5 shadow-sm shadow-slate-200/30">
              <div className="h-10 w-10 sm:h-16 sm:w-16 rounded-xl sm:rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-200 shrink-0">
                <Compass className="size-5 sm:size-8" />
              </div>
              <div className="min-w-0">
                <p className="text-[8px] sm:text-xs font-black uppercase text-slate-400 mb-1 sm:mb-2">
                  Jalur
                </p>
                <p className="text-xs sm:text-xl font-black text-slate-900 tracking-tight truncate">
                  {participant.jalur}
                </p>
              </div>
            </Card>

            <Card className="rounded-xl border border-slate-300 bg-white p-3 sm:p-6 flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 sm:gap-5 shadow-sm shadow-slate-200/30">
              <div className="h-10 w-10 sm:h-16 sm:w-16 rounded-xl sm:rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-200 shrink-0">
                <Navigation className="size-5 sm:size-8" />
              </div>
              <div className="min-w-0">
                <p className="text-[8px] sm:text-xs font-black uppercase text-slate-400 mb-1 sm:mb-2">
                  Jarak
                </p>
                <p className="text-xs sm:text-xl font-black text-slate-900 tracking-tight truncate">
                  {participant.jarak_display || "0.00 Km"}
                </p>
              </div>
            </Card>

            <Card className="rounded-xl border border-slate-300 bg-white p-3 sm:p-6 flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 sm:gap-5 shadow-sm shadow-slate-200/30">
              <div className="h-10 w-10 sm:h-16 sm:w-16 rounded-xl sm:rounded-2xl bg-purple-600 flex items-center justify-center text-white shadow-lg shadow-purple-200 shrink-0">
                <MapPin className="size-5 sm:size-8" />
              </div>
              <div className="min-w-0">
                <p className="text-[8px] sm:text-xs font-black uppercase text-slate-400 mb-1 sm:mb-2">
                  Wilayah
                </p>
                <p className="text-[10px] sm:text-sm font-black text-slate-900 leading-tight">
                  {participant.kelurahan} / {participant.kecamatan}
                </p>
              </div>
            </Card>

            <Card className="rounded-xl border border-slate-300 bg-white p-3 sm:p-6 flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 sm:gap-5 shadow-sm shadow-slate-200/30 col-span-2 sm:col-span-1">
              <div className="h-10 w-10 sm:h-16 sm:w-16 rounded-xl sm:rounded-2xl bg-amber-500 flex items-center justify-center text-white shadow-lg shadow-amber-200 shrink-0">
                <BadgeCheck className="size-5 sm:size-8" />
              </div>
              <div className="flex-1 w-full">
                <p className="text-[8px] sm:text-xs font-black uppercase text-slate-400 mb-1 sm:mb-2">
                  Kelengkapan
                </p>
                <div className="flex items-center gap-1 mt-1">
                  <div
                    className={cn(
                      "h-1 flex-1 rounded-full",
                      participant.complete_datadiri
                        ? "bg-amber-500"
                        : "bg-slate-100",
                    )}
                  />
                  <div
                    className={cn(
                      "h-1 flex-1 rounded-full",
                      participant.complete_perwalian
                        ? "bg-amber-500"
                        : "bg-slate-100",
                    )}
                  />
                  <div
                    className={cn(
                      "h-1 flex-1 rounded-full",
                      participant.complete_berkas
                        ? "bg-amber-500"
                        : "bg-slate-100",
                    )}
                  />
                </div>
                <p className="text-[8px] sm:text-[10px] font-black text-slate-400 mt-1.5 uppercase tracking-tighter">
                  {Math.round(
                    (((participant.complete_datadiri || 0) +
                      (participant.complete_perwalian || 0) +
                      (participant.complete_berkas || 0)) /
                      3) *
                      100,
                  )}
                  % Selesai
                </p>
              </div>
            </Card>
          </div>

          {/* Granular verification */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              {
                key: "biodata" as const,
                title: "Data Diri",
                status: participant.status_biodata || "PENDING",
                note: participant.alasan_biodata,
                tone: "blue",
              },
              {
                key: "orang_tua" as const,
                title: "Orang Tua",
                status: participant.status_orang_tua || "PENDING",
                note: participant.alasan_orang_tua,
                tone: "rose",
              },
              {
                key: "alamat" as const,
                title: "Alamat",
                status: participant.status_alamat || "PENDING",
                note: participant.alasan_alamat,
                tone: "emerald",
              },
            ].map((section) => {
              const normalized = String(
                section.status || "PENDING",
              ).toUpperCase();
              const isVerified = [
                "VERIFIED",
                "DITERIMA",
                "APPROVED",
                "TERVERIFIKASI",
              ].includes(normalized);
              const isRejected = ["REJECTED", "DITOLAK"].includes(normalized);
              const badgeClass = isVerified
                ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                : isRejected
                  ? "bg-rose-100 text-rose-700 border-rose-200"
                  : "bg-amber-100 text-amber-700 border-amber-200";
              return (
                <Card
                  key={section.key}
                  className="rounded-2xl border-slate-200 bg-white shadow-sm"
                >
                  <CardContent className="p-4 sm:p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                          Verifikasi Bagian
                        </p>
                        <h3 className="mt-1 text-base font-black text-slate-900">
                          {section.title}
                        </h3>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-full px-3 py-1 text-[10px] font-black uppercase",
                          badgeClass,
                        )}
                      >
                        {isVerified
                          ? "Terverifikasi"
                          : isRejected
                            ? "Ditolak"
                            : "PENDING"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {section.note?.trim()
                        ? section.note
                        : "Belum ada catatan untuk bagian ini."}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => {
                          setGranularDialog({
                            category: section.key,
                            status: "VERIFIED",
                          });
                          setGranularReason(section.note || "");
                        }}
                      >
                        Verifikasi
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50"
                        onClick={() => {
                          setGranularDialog({
                            category: section.key,
                            status: "REJECTED",
                          });
                          setGranularReason(section.note || "");
                        }}
                      >
                        Tolak
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10">
            {/* Main Info Tabs */}
            <div className="lg:col-span-12 space-y-6 sm:space-y-10 order-2 lg:order-1">
              <Tabs
                value={activeTab}
                onValueChange={setActiveTab}
                className="space-y-6 sm:space-y-8"
              >
                <div className="bg-slate-100/50 p-1 rounded-lg border border-slate-200 w-full overflow-x-auto no-scrollbar backdrop-blur-md">
                  <TabsList className="bg-transparent h-auto p-0 flex min-w-max">
                    <TabsTrigger
                      value="biodata"
                      className="rounded-lg px-4 sm:px-8 py-2.5 sm:py-3 font-black text-[10px] sm:text-xs uppercase data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-blue-200 transition-all text-slate-500"
                    >
                      <User size={12} className="mr-1.5 sm:mr-2" /> Biodata
                    </TabsTrigger>
                    <TabsTrigger
                      value="keluarga"
                      className="rounded-lg px-4 sm:px-8 py-2.5 sm:py-3 font-black text-[10px] sm:text-xs uppercase data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-blue-200 transition-all text-slate-500"
                    >
                      <Users size={12} className="mr-1.5 sm:mr-2" /> Keluarga
                    </TabsTrigger>
                    <TabsTrigger
                      value="pendidikan"
                      className="rounded-lg px-4 sm:px-8 py-2.5 sm:py-3 font-black text-[10px] sm:text-xs uppercase data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-blue-200 transition-all text-slate-500"
                    >
                      <GraduationCap size={12} className="mr-1.5 sm:mr-2" />{" "}
                      Akademik
                    </TabsTrigger>
                    {isJalurPrestasi && (
                      <TabsTrigger
                        value="prestasi"
                        className="rounded-lg px-4 sm:px-8 py-2.5 sm:py-3 font-black text-[10px] sm:text-xs uppercase data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-blue-200 transition-all text-slate-500"
                      >
                        <Trophy size={12} className="mr-1.5 sm:mr-2" /> Prestasi
                      </TabsTrigger>
                    )}
                    <TabsTrigger
                      value="dokumen"
                      className="rounded-lg px-4 sm:px-8 py-2.5 sm:py-3 font-black text-[10px] sm:text-xs uppercase data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-blue-200 transition-all text-slate-500"
                    >
                      <FileText size={12} className="mr-1.5 sm:mr-2" /> Dokumen
                    </TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent
                  value="biodata"
                  className="space-y-6 sm:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500"
                >
                  <Card className="rounded-2xl border-slate-200 shadow-sm overflow-hidden">
                    <CardHeader className="bg-white border-b border-slate-100 p-4 sm:p-6">
                      <CardTitle className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-3 sm:gap-4 text-slate-900">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-200 shrink-0">
                          <User className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        Informasi Identitas
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 sm:p-10">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10">
                        <div className="space-y-5 sm:space-y-6">
                          <InfoItem
                            label="Tempat, Tanggal Lahir"
                            value={`${participant.tempat_lahir}, ${participant.tanggal_lahir}`}
                            icon={Calendar}
                          />
                          <InfoItem
                            label="Jenis Kelamin"
                            value={
                              participant.jenis_kelamin === "L"
                                ? "Laki-laki"
                                : "Perempuan"
                            }
                            icon={Users}
                          />
                          {participant.nama_panggilan && (
                            <InfoItem
                              label="Nama Panggilan"
                              value={participant.nama_panggilan}
                              icon={User}
                            />
                          )}
                          <InfoItem
                            label="Agama"
                            value={participant.agama || "-"}
                            icon={Shield}
                          />
                          <InfoItem
                            label="No. HP"
                            value={participant.no_hp || "-"}
                            icon={Phone}
                          />
                          {participant.age_special_case === 1 && (
                            <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-amber-50 border border-amber-100 flex items-center gap-3">
                              <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500" />
                              <span className="text-[10px] sm:text-xs font-black text-amber-700 uppercase tracking-tight">
                                Kasus Usia Khusus
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="space-y-5 sm:space-y-6">
                          <InfoItem
                            label="Kelurahan"
                            value={participant.kelurahan || "-"}
                            icon={Building}
                          />
                          <InfoItem
                            label="Kecamatan"
                            value={participant.kecamatan || "-"}
                            icon={MapPin}
                          />
                          <InfoItem
                            label="Alamat Lengkap"
                            value={participant.alamat || "-"}
                            icon={MapIcon}
                          />
                          {participant.kota && (
                            <InfoItem
                              label="Kota / Kab."
                              value={participant.kota}
                              icon={MapPin}
                            />
                          )}
                        </div>
                      </div>

                      {/* Map Position */}
                      {participant.lat !== 0 && (
                        <div className="mt-8 sm:mt-12 space-y-4 sm:space-y-6 pt-6 sm:pt-10 border-t border-slate-100">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <Label className="text-[10px] sm:text-xs font-black text-slate-900 uppercase">
                              Verifikasi Geografis (Radius Zonasi)
                            </Label>
                            <Badge
                              variant="outline"
                              className="rounded-lg border-blue-200 text-blue-600 bg-blue-50 font-black px-2 py-0.5 text-[10px]"
                            >
                              LOKASI TERVERIFIKASI
                            </Badge>
                          </div>
                          <div className="h-[300px] sm:h-[400px] w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm relative">
                            <GoogleMap
                              lat={participant.lat}
                              lng={participant.long}
                              destLat={participant.school_lat}
                              destLng={participant.school_long}
                              showPolyline={true}
                              zoom={15}
                              markerTitle={participant.nama}
                            />
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
                <TabsContent
                  value="keluarga"
                  className="space-y-6 sm:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10">
                    <Card className="rounded-2xl border border-slate-300 shadow-sm overflow-hidden bg-white">
                      <CardHeader className="bg-white border-b border-slate-100 p-4 sm:p-5">
                        <CardTitle className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-3 sm:gap-4 text-slate-900">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-200 shrink-0">
                            <User className="w-5 h-5 sm:w-6 sm:h-6" />
                          </div>
                          Data Ayah
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5 sm:p-10 space-y-5 sm:space-y-6">
                        <InfoItem
                          label="Nama Lengkap"
                          value={participant.nama_ayah || "-"}
                        />
                        <InfoItem
                          label="Status"
                          value={participant.status_ayah || "-"}
                        />
                        <InfoItem
                          label="NIK"
                          value={participant.nik_ayah || "-"}
                        />
                        <InfoItem
                          label="Pekerjaan"
                          value={participant.pekerjaan_ayah || "-"}
                        />
                        <InfoItem
                          label="Pendidikan"
                          value={participant.pendidikan_ayah || "-"}
                        />
                        <InfoItem
                          label="Kontak"
                          value={participant.no_hp_ayah || "-"}
                          icon={Phone}
                        />
                        <InfoItem
                          label="Alamat"
                          value={participant.alamat_ayah || "-"}
                          icon={MapPin}
                        />
                      </CardContent>
                    </Card>

                    <Card className="rounded-2xl border border-slate-300 shadow-sm overflow-hidden bg-white">
                      <CardHeader className="bg-white border-b border-slate-100 p-4 sm:p-5">
                        <CardTitle className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-3 sm:gap-4 text-slate-900">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-rose-600 flex items-center justify-center text-white shadow-lg shadow-rose-200 shrink-0">
                            <User className="w-5 h-5 sm:w-6 sm:h-6" />
                          </div>
                          Data Ibu
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5 sm:p-10 space-y-5 sm:space-y-6">
                        <InfoItem
                          label="Nama Lengkap"
                          value={participant.nama_ibu || "-"}
                        />
                        <InfoItem
                          label="Status"
                          value={participant.status_ibu || "-"}
                        />
                        <InfoItem
                          label="NIK"
                          value={participant.nik_ibu || "-"}
                        />
                        <InfoItem
                          label="Pekerjaan"
                          value={participant.pekerjaan_ibu || "-"}
                        />
                        <InfoItem
                          label="Pendidikan"
                          value={participant.pendidikan_ibu || "-"}
                        />
                        <InfoItem
                          label="Kontak"
                          value={participant.no_hp_ibu || "-"}
                          icon={Phone}
                        />
                        <InfoItem
                          label="Alamat"
                          value={participant.alamat_ibu || "-"}
                          icon={MapPin}
                        />
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent
                  value="pendidikan"
                  className="space-y-6 sm:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500"
                >
                  <Card className="rounded-2xl border border-slate-300 shadow-sm overflow-hidden bg-white">
                    <CardHeader className="bg-white border-b border-slate-100 p-4 sm:p-5">
                      <CardTitle className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-3 sm:gap-4 text-slate-900">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-purple-600 flex items-center justify-center text-white shadow-lg shadow-purple-200 shrink-0">
                          <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        Riwayat Akademik
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5 sm:p-10">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10">
                        <div className="space-y-5 sm:space-y-6">
                          <InfoItem
                            label="Asal Sekolah"
                            value={participant.asal_sekolah || "-"}
                            icon={School}
                          />
                          <InfoItem
                            label="Berasal Dari TK"
                            value={participant.berasal_dari_tk ? "Ya" : "Tidak"}
                            icon={GraduationCap}
                          />
                          {participant.berasal_dari_tk && (
                            <InfoItem
                              label="Nama TK"
                              value={participant.asal_tk || "-"}
                              icon={Building}
                            />
                          )}
                          <InfoItem
                            label="Kota / Kab. Sekolah"
                            value={participant.kota || "-"}
                            icon={MapPin}
                          />
                        </div>
                        <div className="space-y-5 sm:space-y-6">
                          <InfoItem
                            label="Transportasi"
                            value={participant.transportasi || "-"}
                            icon={Briefcase}
                          />
                          <InfoItem
                            label="Kebutuhan Khusus"
                            value={participant.khusus === 1 ? "Ya" : "Tidak"}
                            icon={Stethoscope}
                          />
                          {participant.khusus === 1 && (
                            <InfoItem
                              label="Keterangan Khusus"
                              value={participant.keterangan_khusus || "-"}
                            />
                          )}
                          <div className="space-y-3">
                            <p className="text-[10px] sm:text-xs font-black uppercase text-slate-400">
                              Bantuan Sosial
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Badge
                                variant={
                                  participant.kurang_mampu
                                    ? "default"
                                    : "outline"
                                }
                                className={cn(
                                  "rounded-lg px-3 py-1.5 text-[10px] font-black uppercase",
                                  participant.kurang_mampu
                                    ? "bg-blue-500"
                                    : "opacity-30",
                                )}
                              >
                                SKTM
                              </Badge>
                              <Badge
                                variant={
                                  participant.desil ? "default" : "outline"
                                }
                                className={cn(
                                  "rounded-lg px-3 py-1.5 text-[10px] font-black uppercase",
                                  participant.desil
                                    ? "bg-violet-500"
                                    : "opacity-30",
                                )}
                              >
                                Desil{" "}
                                {participant.desil
                                  ? `(${participant.desil})`
                                  : ""}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent
                  value="dokumen"
                  className="space-y-6 animate-in fade-in slide-in-from-bottom-2"
                >
                  <Card className="rounded-2xl border-slate-300 shadow-sm overflow-hidden">
                    <CardHeader className="bg-slate-50 border-b border-slate-200 px-4 sm:px-8 py-4 sm:py-6">
                      <CardTitle className="text-base sm:text-lg font-black uppercase tracking-tighter flex items-center gap-3">
                        <FileText className="w-5 h-5 text-blue-600" /> Lampiran
                        Berkas
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 overflow-hidden">
                      <div className="flex flex-col lg:flex-row min-h-[500px] lg:h-[700px]">
                        {/* Sidebar List */}
                        <div className="w-full lg:w-1/3 border-r border-slate-100 overflow-y-auto p-3 sm:p-4 bg-slate-50/50 max-h-[300px] lg:max-h-full">
                          <div className="space-y-2 sm:space-y-3">
                            {/* Combine and Sort documents */}
                            {(
                              [
                                ...(participant.kk_url
                                  ? [
                                      {
                                        title: "Kartu Keluarga",
                                        url: participant.kk_url,
                                        id: "kk",
                                        status: participant.status_berkas,
                                      },
                                    ]
                                  : []),
                                ...(participant.akte_url
                                  ? [
                                      {
                                        title: "Akte Kelahiran",
                                        url: participant.akte_url,
                                        id: "akte",
                                        status: participant.status_berkas,
                                      },
                                    ]
                                  : []),
                                ...(participant.raport_url
                                  ? [
                                      {
                                        title: "Raport",
                                        url: participant.raport_url,
                                        id: "raport",
                                        status: participant.status_berkas,
                                      },
                                    ]
                                  : []),
                                ...(participant.skl_url
                                  ? [
                                      {
                                        title: "SKL",
                                        url: participant.skl_url,
                                        id: "skl",
                                        status: participant.status_berkas,
                                      },
                                    ]
                                  : []),
                                ...(participant.berkas || []).map((b) => ({
                                  id: b.id,
                                  title:
                                    b.master_berkas?.nama_berkas || "Dokumen",
                                  url: b.file_path,
                                  status: b.status,
                                  catatan_admin: b.catatan_admin,
                                  ai_verification: b.ai_verification,
                                })),
                              ] as DocumentPreviewItem[]
                            ).map((d, idx) => {
                              const s = (d.status || "PENDING").toUpperCase();
                              const isVerified = [
                                "DITERIMA",
                                "APPROVED",
                                "VERIFIED",
                                "TERVERIFIKASI",
                              ].includes(s);
                              const isRejected = [
                                "DITOLAK",
                                "REJECTED",
                              ].includes(s);
                              const isRevision = s === "REVISI";
                              const canProcessDoc = typeof d.id === "number";

                              return (
                                <div
                                  key={d.id || idx}
                                  onClick={() => {
                                    setActiveBerkas(d);
                                    setDocZoom(1);
                                    setDocRotation(0);
                                  }}
                                  className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                                    activeBerkas?.id === d.id
                                      ? "bg-blue-50 border-blue-300 text-slate-800 shadow-sm"
                                      : "bg-white border-slate-200 hover:border-blue-300 text-slate-700"
                                  }`}
                                >
                                  <div
                                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                                      activeBerkas?.id === d.id
                                        ? "bg-blue-100 text-blue-700"
                                        : "bg-blue-50 text-blue-600"
                                    }`}
                                  >
                                    <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
                                  </div>
                                  <div className="flex-1 overflow-hidden">
                                    <p className="font-black text-xs sm:text-sm truncate uppercase tracking-tight">
                                      {d.title}
                                    </p>
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase ${
                                          activeBerkas?.id === d.id
                                            ? "bg-blue-100 text-blue-700"
                                            : isVerified
                                              ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                                              : isRejected
                                                ? "bg-rose-50 text-rose-600 border border-rose-100"
                                                : isRevision
                                                  ? "bg-amber-50 text-amber-600 border border-amber-100"
                                                  : "bg-blue-50 text-blue-600"
                                        }`}
                                      >
                                        {s}
                                      </span>
                                      {!editableDocStatuses.has(s) && (
                                        <span className="px-2 py-0.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase bg-slate-100 text-slate-500 border border-slate-200">
                                          Terkunci
                                        </span>
                                      )}
                                      {d.catatan_admin && (
                                        <span className="px-2 py-0.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase bg-rose-50 text-rose-600 border border-rose-100">
                                          Ada Catatan
                                        </span>
                                      )}
                                    </div>
                                    {d.catatan_admin && (
                                      <p className="text-[10px] sm:text-xs text-rose-600 font-medium mt-1 line-clamp-2">
                                        {d.catatan_admin}
                                      </p>
                                    )}
                                    {canProcessDoc && (
                                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {editableDocStatuses.has(s) ? (
                                          <>
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="outline"
                                              disabled={
                                                !!docLoadingMap[String(d.id)]
                                              }
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                void handleDocumentStatus(
                                                  d,
                                                  "VERIFIED",
                                                );
                                              }}
                                              className={`h-9 sm:h-8 w-full rounded-full px-3 text-[10px] font-black uppercase tracking-widest ${
                                                activeBerkas?.id === d.id
                                                  ? "border-emerald-200 bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                                                  : "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
                                              }`}
                                            >
                                              Terima
                                            </Button>
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="outline"
                                              disabled={
                                                !!docLoadingMap[String(d.id)]
                                              }
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                openRejectDialog(d);
                                              }}
                                              className={`h-9 sm:h-8 w-full rounded-full px-3 text-[10px] font-black uppercase tracking-widest ${
                                                activeBerkas?.id === d.id
                                                  ? "border-rose-200 bg-rose-600 text-white hover:bg-rose-700 shadow-sm"
                                                  : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                                              }`}
                                            >
                                              Tolak
                                            </Button>
                                          </>
                                        ) : (
                                          <div className="sm:col-span-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 rounded-full px-3 py-2 text-center border border-slate-200">
                                            Tidak bisa diubah sampai diperbarui
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Previewer */}
                        <div className="flex-1 bg-white flex flex-col min-w-0 h-[400px] lg:h-full">
                          {activeBerkas ? (
                            <div className="flex-1 flex flex-col min-h-0">
                              {/* Toolbar */}
                              <div className="p-3 sm:p-4 border-b border-slate-100 flex items-center justify-between bg-white z-10 shadow-sm">
                                <h3 className="font-black text-xs sm:text-sm text-slate-800 truncate pr-4">
                                  {activeBerkas.title}
                                </h3>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => setActiveBerkas(null)}
                                >
                                  <XCircle className="w-4 h-4" />
                                </Button>
                              </div>

                              {getDocumentNote(
                                activeBerkas,
                                participant.catatan_berkas,
                              ) && (
                                <div className="px-3 sm:px-4 pt-3 sm:pt-4">
                                  <div className="rounded-2xl border border-rose-100 bg-rose-50/70 p-3 sm:p-4 text-rose-700">
                                    <p className="text-[10px] sm:text-xs font-black uppercase tracking-widest mb-1">
                                      Catatan Verifikator
                                    </p>
                                    <p className="text-[11px] sm:text-sm font-medium leading-relaxed">
                                      {getDocumentNote(
                                        activeBerkas,
                                        participant.catatan_berkas,
                                      )}
                                    </p>
                                  </div>
                                </div>
                              )}

                              <div className="flex-1 flex flex-col lg:flex-row min-h-0 relative bg-slate-900 overflow-hidden">
                                {/* Floating Toolbar */}
                                {!(activeBerkas.url || activeBerkas.file_path)
                                  ?.toLowerCase()
                                  .endsWith(".pdf") && (
                                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 sm:gap-2 bg-slate-800/90 backdrop-blur p-1.5 sm:p-2 rounded-xl sm:rounded-2xl shadow-2xl z-20">
                                    <button
                                      onClick={() =>
                                        setDocZoom((z) =>
                                          Math.max(0.2, z - 0.25),
                                        )
                                      }
                                      className="p-1.5 sm:p-2 text-white hover:bg-white/20 rounded-lg"
                                    >
                                      <Search className="size-4" />
                                    </button>
                                    <span className="text-white text-[10px] sm:text-xs font-black w-8 sm:w-12 text-center select-none">
                                      {Math.round(docZoom * 100)}%
                                    </span>
                                    <button
                                      onClick={() =>
                                        setDocZoom((z) => Math.min(5, z + 0.25))
                                      }
                                      className="p-1.5 sm:p-2 text-white hover:bg-white/20 rounded-lg"
                                    >
                                      <Sparkles className="size-4" />
                                    </button>
                                  </div>
                                )}

                                {/* Document Viewer */}
                                <div className="flex-1 flex items-center justify-center overflow-auto p-2 sm:p-4 order-2 lg:order-1">
                                  {(activeBerkas.url || activeBerkas.file_path)
                                    ?.toLowerCase()
                                    .endsWith(".pdf") ? (
                                    pdfPreviewUrl ? (
                                      <iframe
                                        src={pdfPreviewUrl}
                                        className="w-full h-full border-0 bg-white"
                                        title="Document Preview"
                                      />
                                    ) : (
                                      <div className="flex h-full w-full items-center justify-center bg-white text-slate-500">
                                        <div className="text-center space-y-2">
                                          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
                                          <p className="text-xs font-bold uppercase tracking-widest">
                                            Memuat PDF...
                                          </p>
                                        </div>
                                      </div>
                                    )
                                  ) : (
                                    <div className="min-w-min min-h-min flex items-center justify-center">
                                      <img
                                        src={
                                          activeBerkas.id &&
                                          typeof activeBerkas.id === "number"
                                            ? getApiUrl(
                                                `/api/v1/admin/berkas/view/${activeBerkas.id}?token=${token}`,
                                              )
                                            : activeBerkas.url?.startsWith(
                                                  "http",
                                                )
                                              ? activeBerkas.url
                                              : getApiUrl(
                                                  `/${activeBerkas.url}`,
                                                )
                                        }
                                        alt="Preview"
                                        style={{
                                          transform: `scale(${docZoom}) rotate(${docRotation}deg)`,
                                          transition: "transform 0.2s ease-out",
                                        }}
                                        className="max-w-full lg:max-w-[80vw] max-h-[70vh] lg:max-h-[80vh] object-contain rounded-xl shadow-2xl"
                                      />
                                    </div>
                                  )}
                                </div>

                                {/* AI Info Pane */}
                                {activeBerkas.ai_verification && (
                                  <div className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-slate-100 overflow-y-auto p-4 sm:p-6 bg-slate-50/30 order-1 lg:order-2">
                                    <h4 className="font-black text-[10px] sm:text-xs uppercase text-blue-600 mb-4 sm:mb-6 flex items-center gap-2">
                                      <Sparkles className="w-4 h-4" /> AI
                                      Analysis
                                    </h4>
                                    <div className="space-y-4 sm:space-y-6">
                                      <AIField
                                        label="Status AI"
                                        value={
                                          activeBerkas.ai_verification
                                            .status === "SUCCESS"
                                            ? "BERHASIL"
                                            : "GAGAL"
                                        }
                                      />
                                      <AIField
                                        label="Nama Terdeteksi"
                                        value={
                                          activeBerkas.ai_verification
                                            .extracted_name
                                        }
                                        match={participant.nama}
                                      />
                                      <AIField
                                        label="NIK Terdeteksi"
                                        value={
                                          activeBerkas.ai_verification
                                            .extracted_nik
                                        }
                                        match={participant.nik}
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-slate-50/30">
                              <p className="text-slate-500 text-[10px] sm:text-sm font-bold uppercase tracking-widest">
                                Pilih dokumen untuk pratinjau
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {isJalurPrestasi && (
                  <TabsContent
                    value="prestasi"
                    className="space-y-6 animate-in fade-in slide-in-from-bottom-2"
                  >
                    <div className="bg-white rounded-xl border border-slate-200 p-6">
                      <PrestasiInputDisplay pesertaId={participant.idps} />
                    </div>
                  </TabsContent>
                )}

              </Tabs>
            </div>

            {/* Right Sidebar removed: actions are handled directly in the document list */}
          </div>
        </div>
      </AdminLayout>

      <Dialog
        open={rejectDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            closeRejectDialog();
          } else {
            setRejectDialog((prev) => ({ ...prev, open }));
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tolak Dokumen</DialogTitle>
            <DialogDescription>
              Tulis catatan penolakan langsung di form ini. Catatan akan
              terlihat di semua dashboard setelah disimpan.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Dokumen
              </p>
              <p className="mt-1 font-bold text-slate-900 break-words">
                {rejectDialog.doc?.title || "-"}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reject-note">Catatan penolakan</Label>
              <Textarea
                id="reject-note"
                value={rejectDialog.note}
                onChange={(e) =>
                  setRejectDialog((prev) => ({ ...prev, note: e.target.value }))
                }
                placeholder="Contoh: ukuran file tidak jelas / dokumen tidak sesuai / mohon unggah ulang"
                className="min-h-[140px]"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={closeRejectDialog}
                className="rounded-xl"
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (!rejectDialog.doc) return;
                  void handleDocumentStatus(
                    rejectDialog.doc,
                    "REJECTED",
                    rejectDialog.note,
                  );
                }}
                disabled={verifying || !rejectDialog.note.trim()}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white"
              >
                Simpan Penolakan
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!granularDialog}
        onOpenChange={(open) => {
          if (!open && !isGranularProcessing) {
            setGranularDialog(null);
            setGranularReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {granularDialog?.status === "VERIFIED"
                ? `Verifikasi Bagian ${granularDialog?.category.replace("_", " ")}`
                : `Tolak Bagian ${granularDialog?.category.replace("_", " ")}`}
            </DialogTitle>
            <DialogDescription>
              {granularDialog?.status === "VERIFIED"
                ? "Pastikan bagian data ini sudah sesuai sebelum disimpan."
                : "Berikan alasan yang jelas saat menolak bagian data ini."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {granularDialog?.status === "REJECTED" &&
              granularReasonPresets.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">
                    Alasan cepat
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {granularReasonPresets.map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full border-slate-200 text-slate-700 hover:bg-slate-50"
                        onClick={() => setGranularReason(preset)}
                      >
                        {preset}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            <div className="space-y-2">
              <Label htmlFor="granular-note">Catatan / alasan</Label>
              <Textarea
                id="granular-note"
                value={granularReason}
                onChange={(e) => setGranularReason(e.target.value)}
                placeholder={
                  granularDialog?.status === "VERIFIED"
                    ? "Opsional: catatan verifikasi"
                    : "Contoh: Tempat, tanggal lahir tidak sesuai dokumen."
                }
                className="min-h-[140px]"
              />
              {granularDialog?.status === "REJECTED" && (
                <p className="text-xs text-slate-500">
                  Pilih alasan cepat atau tulis alasan spesifik. Alasan ini akan
                  tampil ke peserta saat mereka melihat status perbaikan.
                </p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setGranularDialog(null);
                  setGranularReason("");
                }}
                disabled={isGranularProcessing}
                className="rounded-xl"
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleUpdateGranularStatus}
                disabled={isGranularProcessing}
                className={cn(
                  "rounded-xl text-white",
                  granularDialog?.status === "VERIFIED"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700",
                )}
              >
                {isGranularProcessing
                  ? "Menyimpan..."
                  : granularDialog?.status === "VERIFIED"
                    ? "Verifikasi Sekarang"
                    : "Tolak Sekarang"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <CreateTicketModal
        isOpen={isCreateTicketOpen}
        onClose={() => setIsCreateTicketOpen(false)}
        token={token || ""}
        onSuccess={() =>
          toast.success("Tiket pengaduan untuk peserta ini berhasil dibuat")
        }
        initialData={{
          nik: participant?.nik,
          nama: participant?.nama,
          no_hp: participant?.no_hp,
          email: participant?.email,
        }}
      />
    </>
  );
}

function DocCard({
  title,
  url,
  id,
  status,
  catatan,
}: {
  title: string;
  url: string;
  id?: number;
  status?: string;
  catatan?: string;
}) {
  const [preview, setPreview] = useState(false);

  if (!url) {
    return (
      <div className="bg-slate-50/50 p-5 rounded-lg border border-dashed border-slate-200 flex items-center gap-4 opacity-60">
        <div className="h-12 w-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-300 shrink-0">
          <FileText className="w-6 h-6" />
        </div>
        <div>
          <p className="text-xs font-bold text-slate-500 tracking-tight">
            {title}
          </p>
          <p className="text-xs font-bold text-amber-500 uppercase ">
            ⏳ Belum Diunggah
          </p>
        </div>
      </div>
    );
  }

  const isPdf = url?.toLowerCase().endsWith(".pdf");
  const isImage =
    url?.toLowerCase().endsWith(".jpg") ||
    url?.toLowerCase().endsWith(".jpeg") ||
    url?.toLowerCase().endsWith(".png");

  // Use the new proxy endpoint if ID is available, otherwise fallback to direct URL
  const fullUrl = id
    ? getApiUrl(`/admin/berkas/view/${id}`)
    : url?.startsWith("http")
      ? url
      : getApiUrl(url);

  return (
    <>
      {/* Inline Preview Modal */}
      {preview && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreview(false)}
        >
          <div
            className="relative bg-white rounded-lg overflow-hidden shadow-sm w-full max-w-4xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
              <div>
                <p className="font-bold text-slate-900 text-sm">{title}</p>
                <p className="text-xs text-slate-500 uppercase ">
                  {isPdf ? "Dokumen PDF" : "Gambar"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={fullUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 px-3 py-2 rounded-xl hover:bg-blue-50 transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Buka Tab Baru
                </a>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-xl hover:bg-red-50 hover:text-red-600"
                  onClick={() => setPreview(false)}
                >
                  <XCircle className="w-5 h-5" />
                </Button>
              </div>
            </div>
            {/* Modal Content */}
            <div className="flex-1 overflow-auto min-h-0">
              {isPdf ? (
                <iframe
                  src={fullUrl}
                  className="w-full h-full min-h-[70vh]"
                  title={title}
                />
              ) : isImage ? (
                <div className="flex items-center justify-center p-4 bg-slate-100 min-h-[60vh]">
                  <img
                    src={fullUrl}
                    alt={title}
                    className="max-w-full max-h-[70vh] object-contain rounded-xl shadow"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-center min-h-[40vh] text-slate-500">
                  <p>
                    Format tidak dapat ditampilkan.{" "}
                    <a
                      href={fullUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 underline"
                    >
                      Download
                    </a>
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Card */}
      <div
        className="group bg-white p-5 rounded-3xl border border-slate-200 hover:border-blue-400 hover:shadow-sm transition-all duration-300 flex items-center justify-between gap-4 cursor-pointer relative overflow-hidden"
        onClick={() => setPreview(true)}
      >
        <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors duration-300">
            <span className="material-symbols-outlined text-2xl">
              {isPdf ? "description" : "image"}
            </span>
          </div>
          <div>
            <h4 className="font-bold text-slate-800 group-hover:text-blue-700 transition-colors">
              {title}
            </h4>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-xs text-slate-500">
                {isPdf ? "PDF Document" : "Image File"}
              </p>
              {status && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                    status === "VERIFIED"
                      ? "bg-emerald-100 text-emerald-700"
                      : status === "REJECTED"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {status}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl hover:bg-blue-600 hover:text-white"
            onClick={(e) => {
              e.stopPropagation();
              window.open(fullUrl, "_blank");
            }}
          >
            <ExternalLink className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </>
  );
}
