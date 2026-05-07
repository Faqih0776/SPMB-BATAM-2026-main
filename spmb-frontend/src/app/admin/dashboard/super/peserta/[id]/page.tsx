"use client";

import { useEffect, useState, use } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MapPin,
  Phone,
  Mail,
  ArrowLeft,
  Edit,
  FileText,
  BadgeCheck,
  ShieldAlert,
  Clock,
  School,
  IdCard,
  Building2,
  GraduationCap,
  CheckCircle2,
  Trophy,
  Info,
  Users,
  FileSearch,
  Eye,
  Loader2,
  XCircle,
  ExternalLink,
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import PrestasiInputDisplay from "@/components/admin/PrestasiInputDisplay";
import PrestasiDocVerifikasi from "@/components/admin/PrestasiDocVerifikasi";

export const dynamic = "force-dynamic";

interface ParticipantDetail {
  id: number;
  idps: number;
  nama_lengkap: string;
  nik: string;
  no_pendaftaran: string;
  nisn: string;
  no_hp: string;
  email: string;
  alamat: string;
  kecamatan: string;
  jenis_kelamin: string;
  tanggal_lahir: string;
  tempat_lahir: string;
  nama_panggilan?: string;
  idagama?: number;
  agama?: string;
  idkelurahan?: number;
  kelurahan?: string;
  lat?: number;
  long?: number;
  kota?: string;
  provinsi?: string;
  asal_sekolah?: string;
  berasal_dari_tk?: boolean;
  asal_tk?: string;
  gender_confirm?: boolean;
  idsekolah1: number;
  idsekolah2: number;
  idsekolah3: number;
  nama_sekolah1: string;
  nama_sekolah2: string;
  nama_sekolah3: string;
  npsn1: string;
  npsn2: string;
  pilihan1_status?: number;
  pilihan2_status?: number;
  pilihan3_status?: number;
  status_berkas: string;
  catatan_berkas: string;
  complete_datadiri: number;
  complete_perwalian: number;
  complete_berkas: number;
  created_at: string;
  // Accepted school info (dari ps_jalur status_spmb=1)
  sekolah_diterima: string;
  jalur_diterima: string;
  idjalur: number;
  pilihan_diterima: number; // 1, 2, or 3
  // Applied info
  idjalur_applied: number;
  nama_jalur_applied: string;
  jenjang?: string;
  // Parent info
  nama_ayah: string;
  nik_ayah: string;
  no_hp_ayah: string;
  pekerjaan_ayah: string;
  pendidikan_ayah: string;
  alamat_ayah: string;
  nama_ibu: string;
  nik_ibu: string;
  no_hp_ibu: string;
  pekerjaan_ibu: string;
  pendidikan_ibu: string;
  alamat_ibu: string;
  alamat_no_hp: string;
  transportasi?: number;
  transportasi_name?: string;
  kip?: string;
  pkh?: string;
  kurang_mampu?: number;
  desil?: number;
  khusus?: number;
  keterangan_khusus?: string;

  // Jalur Prestasi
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
  raport_url?: string;
  prestasi_items?: any[];

  // Status Verifikasi Bagian
  status_biodata: string;
  alasan_biodata?: string;
  status_orang_tua: string;
  alasan_orang_tua?: string;
  status_alamat: string;
  alasan_alamat?: string;
}

interface MasterBerkas {
  id: number;
  nama_berkas: string;
  kode_berkas: string;
  is_required: boolean;
}

interface PesertaBerkas {
  id: number;
  idps: number;
  id_berkas: number;
  file_path: string;
  status: string;
}

interface BerkasItem {
  master: MasterBerkas;
  uploaded: PesertaBerkas | null;
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-slate-400 text-xs uppercase font-bold mb-1">
      {children}
    </p>
  );
}

function DetailField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: React.ReactNode;
  mono?: boolean;
}) {
  const displayValue =
    value === null || value === undefined || value === "" ? "-" : value;

  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
      <FieldLabel>{label}</FieldLabel>
      <p
        className={[
          "text-slate-800 font-medium break-words",
          mono ? "font-mono text-sm" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {displayValue}
      </p>
    </div>
  );
}

function StatusItem({ label, complete }: { label: string; complete: boolean }) {
  return (
    <div className="flex items-center justify-between p-4 rounded-xl border bg-slate-100">
      <div className="flex items-center">
        {complete ? (
          <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center mr-3">
            <BadgeCheck className="h-5 w-5 text-emerald-600" />
          </div>
        ) : (
          <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center mr-3">
            <Clock className="h-5 w-5 text-slate-400" />
          </div>
        )}
        <span className="font-semibold text-slate-700">{label}</span>
      </div>
      <Badge
        variant={complete ? "default" : "outline"}
        className={complete ? "bg-emerald-500" : "bg-white"}
      >
        {complete ? "Selesai" : "Belum Isi"}
      </Badge>
    </div>
  );
}

export default function ParticipantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { token } = useAdminAuth();
  const [participant, setParticipant] = useState<ParticipantDetail | null>(
    null,
  );
  const [berkasItems, setBerkasItems] = useState<BerkasItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingChoice, setProcessingChoice] = useState<string | null>(null);
  const [choiceDialog, setChoiceDialog] = useState<{
    choice: 1 | 2 | 3;
    action: "accept" | "reject";
  } | null>(null);
  const [choiceNote, setChoiceNote] = useState("");

  // Granular Status States
  const [granularDialog, setGranularDialog] = useState<{
    category: "biodata" | "orang_tua" | "alamat";
    status: "VERIFIED" | "REJECTED" | "PENDING";
  } | null>(null);
  const [granularReason, setGranularReason] = useState("");
  const [isGranularProcessing, setIsGranularProcessing] = useState(false);

  const handleUpdateGranularStatus = async () => {
    if (!granularDialog || !token) return;

    setIsGranularProcessing(true);
    try {
      const res = await fetch(
        getApiUrl(
          `api/v1/admin/dinas/peserta/${participant?.idps}/status-bagian`,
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

      if (res.ok) {
        toast.success(`Status ${granularDialog.category} berhasil diperbarui`);
        setGranularDialog(null);
        setGranularReason("");
        fetchDetail();
      } else {
        const err = await res.json();
        toast.error(err.message || "Gagal memperbarui status");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan saat menghubungi server");
    } finally {
      setIsGranularProcessing(false);
    }
  };

  useEffect(() => {
    if (token && id) fetchDetail();
  }, [token, id]);

  const fetchDetail = async () => {
    try {
      const pesertaRes = await fetch(
        getApiUrl(`api/v1/admin/super/peserta/${id}`),
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      let participantData = null;
      if (pesertaRes.ok) {
        const data = await pesertaRes.json();
        participantData = data.data;
        setParticipant(participantData);
      }

      const berkasRes = await fetch(
        getApiUrl(`api/v1/admin/super/peserta/${id}/berkas`),
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (berkasRes.ok) {
        const berkasData = await berkasRes.json();
        const uploadedList: PesertaBerkas[] = berkasData.data || [];

        const uploadedMap: Record<number, PesertaBerkas> = {};
        uploadedList.forEach((ub) => {
          uploadedMap[ub.id_berkas] = ub;
        });

        // Fetch berkas yang sesuai jalur peserta
        const jalurId = participantData?.idjalur_applied;
        const masterRes = await fetch(
          getApiUrl(
            `/api/v1/master/berkas${jalurId ? `?id_jalur=${jalurId}` : ""}`,
          ),
        );

        if (masterRes.ok) {
          const masterData = await masterRes.json();
          const masterList: MasterBerkas[] = masterData.data || [];

          const merged: BerkasItem[] = masterList.map((master) => ({
            master,
            uploaded: uploadedMap[master.id] || null,
          }));
          setBerkasItems(merged);
        }
      }
    } catch (error) {
      console.error("Error fetching detail:", error);
    } finally {
      setLoading(false);
    }
  };

  const renderGranularStatus = (
    category: "biodata" | "orang_tua" | "alamat",
    currentStatus: string,
    reason?: string,
  ) => {
    const isRejected = currentStatus === "REJECTED";
    const isVerified = currentStatus === "VERIFIED";

    return (
      <div className="flex items-center gap-2 mb-6 p-3 rounded-xl border bg-slate-50/50 shadow-sm">
        <div className="flex flex-col gap-1">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            Status Verifikasi Bagian
          </p>
          <div className="flex items-center gap-2">
            {isVerified ? (
              <Badge className="bg-emerald-600">
                <CheckCircle2 className="w-3 h-3 mr-1" /> Terverifikasi
              </Badge>
            ) : isRejected ? (
              <Badge variant="destructive">
                <XCircle className="w-3 h-3 mr-1" /> Ditolak
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-amber-600 border-amber-200 bg-amber-50"
              >
                <Clock className="w-3 h-3 mr-1" /> Menunggu Verifikasi
              </Badge>
            )}
          </div>
          {isRejected && reason && (
            <p className="text-[11px] text-red-600 font-bold mt-1 bg-white p-1.5 rounded border border-red-100 shadow-sm ring-1 ring-red-50">
              Alasan: {reason}
            </p>
          )}
        </div>

        <div className="flex gap-2 ml-auto">
          {!isVerified && (
            <Button
              size="sm"
              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700"
              onClick={() => {
                setGranularDialog({ category, status: "VERIFIED" });
                setGranularReason("");
              }}
            >
              <BadgeCheck className="w-3.5 h-3.5 mr-1" /> Verifikasi
            </Button>
          )}
          <Button
            size="sm"
            variant={isRejected ? "secondary" : "destructive"}
            className="h-8 text-xs"
            onClick={() => {
              setGranularDialog({ category, status: "REJECTED" });
              setGranularReason(reason || "");
            }}
          >
            <ShieldAlert className="w-3.5 h-3.5 mr-1" />
            {isRejected ? "Ubah Alasan" : "Tolak Bagian Ini"}
          </Button>
        </div>
      </div>
    );
  };

  const getStatusBadge = (status: string) => {
    const s = (status || "").toUpperCase();
    if (s === "DITERIMA")
      return <Badge className="bg-emerald-500 text-white">✅ Diterima</Badge>;
    if (s === "DITOLAK") return <Badge variant="destructive">❌ Ditolak</Badge>;
    return (
      <Badge
        variant="outline"
        className="text-emerald-600 border-emerald-200 bg-emerald-50"
      >
        ⏳ Dalam Verifikasi
      </Badge>
    );
  };

  const getChoiceStatusBadge = (status?: number) => {
    const normalized = Number(status ?? 0);
    if (normalized === 1)
      return <Badge className="bg-emerald-600 text-white">Diterima</Badge>;
    if (normalized === 2) return <Badge variant="destructive">Ditolak</Badge>;
    return (
      <Badge
        variant="outline"
        className="border-blue-200 bg-blue-50 text-blue-700"
      >
        Aktif
      </Badge>
    );
  };

  const formatDate = (value?: string) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    return date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const formatBool = (value?: boolean | number | null) => {
    if (value === true || value === 1) return "Ya";
    if (value === false || value === 0) return "Tidak";
    return "-";
  };

  const formatCoordinate = (value?: number | null) => {
    if (value === null || value === undefined || Number.isNaN(Number(value)))
      return "-";
    return Number(value).toString();
  };

  const isVerified =
    participant?.complete_datadiri === 1 &&
    participant?.complete_perwalian === 1 &&
    participant?.complete_berkas === 1;

  const isDiterima =
    (participant?.status_berkas || "").toUpperCase() === "DITERIMA";
  const isDitolak =
    (participant?.status_berkas || "").toUpperCase() === "DITOLAK";
  const isTerverifikasi =
    (participant?.status_berkas || "").toUpperCase() === "TERVERIFIKASI";
  const canProcess =
    participant && !isDiterima && !isDitolak && !isTerverifikasi;
  const berkasUploaded = participant?.complete_berkas === 1;
  const canProcessChoice = (choice: 1 | 2 | 3) => {
    const status =
      choice === 1
        ? participant?.pilihan1_status
        : choice === 2
          ? participant?.pilihan2_status
          : participant?.pilihan3_status;
    return canProcess && berkasUploaded && Number(status ?? 0) === 0;
  };

  const processSchoolChoice = async (
    choice: 1 | 2 | 3,
    action: "accept" | "reject",
    catatan: string,
  ) => {
    const res = await fetch(getApiUrl("/api/v1/admin/super/bulk-action"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        entity_type: "peserta",
        action: action === "accept" ? "accept_choice" : "reject_choice",
        ids: [participant!.id],
        params: {
          choice,
          catatan,
        },
      }),
    });
    const result = await res.json();
    if (!res.ok || result.status === false) {
      throw new Error(result.message || "Gagal memproses peserta");
    }
    if ((result.data?.affected ?? 0) < 1) {
      throw new Error(
        result.data?.message || "Peserta tidak berhasil diproses",
      );
    }
  };

  const openChoiceDialog = (choice: 1 | 2 | 3, action: "accept" | "reject") => {
    if (!participant || processingChoice) return;
    setChoiceDialog({ choice, action });
    setChoiceNote(
      action === "accept"
        ? "Berkas lengkap dan valid."
        : participant.catatan_berkas || "",
    );
  };

  const submitChoiceAction = async () => {
    if (!participant || !choiceDialog || processingChoice) return;
    const { choice, action } = choiceDialog;

    if (participant.complete_berkas !== 1) {
      toast.error(
        "Peserta belum mengupload dokumen. Keputusan tidak dapat diberikan sebelum semua dokumen diunggah.",
      );
      return;
    }

    const catatan = choiceNote.trim();
    if (!catatan) {
      toast.error(
        action === "reject"
          ? "Alasan penolakan wajib diisi"
          : "Catatan verifikasi wajib diisi",
      );
      return;
    }

    setProcessingChoice(`${action}-${choice}`);
    try {
      await processSchoolChoice(choice, action, catatan);
      toast.success(
        `Pilihan ${choice} berhasil ${action === "accept" ? "diterima" : "ditolak"}`,
      );
      setChoiceDialog(null);
      setChoiceNote("");
      await fetchDetail();
    } catch (error: any) {
      toast.error(error?.message || `Gagal memproses pilihan ${choice}`);
    } finally {
      setProcessingChoice(null);
    }
  };

  if (loading) {
    return (
      <AdminLayout title="Detail Peserta" description="Loading...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  if (!participant) {
    return (
      <AdminLayout title="Detail Peserta" description="Data tidak ditemukan">
        <div className="text-center py-12">
          <ShieldAlert className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold">Peserta tidak ditemukan</h2>
          <Button onClick={() => router.back()} className="mt-4">
            Kembali
          </Button>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Detail Peserta"
      description={`Detail pendaftaran untuk ${participant.nama_lengkap}`}
    >
      <div className="mb-6">
        <Button variant="ghost" onClick={() => router.back()} className="pl-0">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Kembali ke Daftar
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-1 space-y-6">
          {/* Profile card */}
          <div className="bg-white rounded-2xl border p-6 shadow-sm overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4">
              {getStatusBadge(participant.status_berkas)}
            </div>
            <div className="flex flex-col items-center text-center mt-4">
              <div className="h-24 w-24 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-3xl font-bold mb-4 shadow-lg">
                {participant.nama_lengkap.charAt(0).toUpperCase()}
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                {participant.nama_lengkap}
              </h2>
              <p className="text-sm text-slate-500 font-mono mb-4">
                {participant.no_pendaftaran}
              </p>
              <div className="mb-6">
                {isVerified ? (
                  <Badge variant="default" className="bg-blue-600">
                    <BadgeCheck className="w-3 h-3 mr-1" /> Terverifikasi
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="text-emerald-600 border-emerald-200 bg-emerald-50"
                  >
                    <Clock className="w-3 h-3 mr-1" /> Belum Lengkap
                  </Badge>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 w-full">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/admin/dashboard/super/peserta/${id}/edit`}>
                    <Edit className="w-4 h-4 mr-2" /> Edit
                  </Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href={`/admin/dashboard/super/peserta/${id}/berkas`}>
                    <FileText className="w-4 h-4 mr-2" /> Berkas
                  </Link>
                </Button>
              </div>
            </div>
            <div className="mt-8 space-y-3 border-t pt-6">
              <div className="flex items-center text-sm">
                <IdCard className="w-4 h-4 mr-3 text-slate-400 shrink-0" />
                <span className="text-slate-600 font-mono">
                  {participant.nik}
                </span>
              </div>
              <div className="flex items-center text-sm">
                <Phone className="w-4 h-4 mr-3 text-slate-400 shrink-0" />
                <span className="text-slate-600">
                  {participant.no_hp || "-"}
                </span>
              </div>
              <div className="flex items-center text-sm">
                <Mail className="w-4 h-4 mr-3 text-slate-400 shrink-0" />
                <span className="text-slate-600">
                  {participant.email || "-"}
                </span>
              </div>
            </div>
          </div>

          {/* Pusat Prestasi (Dynamic) */}
          {(() => {
            const isJalurPrestasi =
              /prestasi|akademik/i.test(participant?.nama_jalur_applied || "") ||
              (participant?.total_skor_prestasi ?? 0) > 0 ||
              (participant?.skor_akademik ?? 0) > 0 ||
              (participant?.skor_non_akademik ?? 0) > 0 ||
              (participant?.skor_tka ?? 0) > 0 ||
              !!participant?.jenis_prestasi ||
              !!participant?.tingkat_prestasi ||
              !!participant?.kategori_prestasi;
            return isJalurPrestasi ? (
              <>
                <PrestasiInputDisplay pesertaId={participant.idps} />
                <div className="bg-white rounded-2xl border p-6 shadow-sm">
                  <PrestasiDocVerifikasi
                    pesertaId={participant.idps}
                    role="super"
                    readOnly={false}
                  />
                </div>
              </>
            ) : null;
          })()}

          {/* Pilihan Sekolah */}
          <div className="bg-white rounded-2xl border p-6 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <School className="w-5 h-5 text-primary" />
              Pilihan Jalur & Sekolah
            </h3>
            <div className="mb-4 p-3 bg-blue-50 border border-blue-100 rounded-xl">
              <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-1">
                Jalur Pendaftaran
              </p>
              <p className="text-sm font-bold text-blue-900">
                {participant.nama_jalur_applied || "-"}
              </p>
            </div>
            {!berkasUploaded && canProcess && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-700 font-medium mb-3">
                <span className="mt-0.5">⚠️</span>
                <span>
                  Peserta belum mengunggah dokumen. Tombol keputusan akan aktif
                  setelah semua dokumen diunggah.
                </span>
              </div>
            )}
            <div className="space-y-3">
              {/* Pilihan 1 */}
              <div
                className={`p-3 rounded-xl border-2 transition-all ${
                  isDiterima && participant.pilihan_diterima === 1
                    ? "border-emerald-400 bg-emerald-50"
                    : "border-slate-100 bg-slate-100"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold text-slate-400 uppercase">
                    Pilihan 1
                  </p>
                  {getChoiceStatusBadge(participant.pilihan1_status)}
                </div>
                <p className="font-semibold text-slate-800 text-sm">
                  {participant.nama_sekolah1 || "Belum memilih"}
                </p>
                <p className="text-xs text-slate-500 font-mono">
                  {participant.npsn1 || "-"}
                </p>
                {isDiterima && participant.pilihan_diterima === 1 && (
                  <span className="text-xs font-bold text-emerald-600 mt-1 block">
                    ✅ DITERIMA DI SINI
                  </span>
                )}
                {isDiterima && participant.pilihan_diterima === 2 && (
                  <span className="text-xs text-emerald-500 mt-1 block font-medium">
                    ⚠ Kuota penuh
                  </span>
                )}
                {canProcessChoice(1) && participant.nama_sekolah1 && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      className="h-8 bg-emerald-600 hover:bg-emerald-700 text-xs"
                      onClick={() => openChoiceDialog(1, "accept")}
                      disabled={!!processingChoice}
                    >
                      {processingChoice === "accept-1" ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                      )}
                      Terima ke Sekolah
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="h-8 text-xs"
                      onClick={() => openChoiceDialog(1, "reject")}
                      disabled={!!processingChoice}
                    >
                      {processingChoice === "reject-1" ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <XCircle className="w-3 h-3 mr-1" />
                      )}
                      Tolak
                    </Button>
                  </div>
                )}
              </div>
              {/* Pilihan 2 */}
              <div
                className={`p-3 rounded-xl border-2 transition-all ${
                  isDiterima && participant.pilihan_diterima === 2
                    ? "border-emerald-400 bg-emerald-50"
                    : "border-slate-100 bg-slate-100"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold text-slate-400 uppercase">
                    Pilihan 2
                  </p>
                  {getChoiceStatusBadge(participant.pilihan2_status)}
                </div>
                <p className="font-semibold text-slate-800 text-sm">
                  {participant.nama_sekolah2 || "Belum memilih"}
                </p>
                <p className="text-xs text-slate-500 font-mono">
                  {participant.npsn2 || "-"}
                </p>
                {isDiterima && participant.pilihan_diterima === 2 && (
                  <span className="text-xs font-bold text-emerald-600 mt-1 block">
                    ✅ DITERIMA DI SINI
                  </span>
                )}
                {canProcessChoice(2) && participant.nama_sekolah2 && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      className="h-8 bg-emerald-600 hover:bg-emerald-700 text-xs"
                      onClick={() => openChoiceDialog(2, "accept")}
                      disabled={!!processingChoice}
                    >
                      {processingChoice === "accept-2" ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                      )}
                      Terima ke Sekolah
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="h-8 text-xs"
                      onClick={() => openChoiceDialog(2, "reject")}
                      disabled={!!processingChoice}
                    >
                      {processingChoice === "reject-2" ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <XCircle className="w-3 h-3 mr-1" />
                      )}
                      Tolak
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* ACCEPTED SCHOOL BANNER - Shown prominently if DITERIMA */}
            {isDiterima && participant.sekolah_diterima && (
              <div className="overflow-hidden rounded-2xl border-2 border-emerald-400 shadow-lg shadow-emerald-500/10">
                <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-500" />
                <div className="p-5 bg-emerald-50">
                  <p className="text-xs font-black text-emerald-600 uppercase tracking-widest mb-4 flex items-center gap-1.5">
                    <Trophy className="h-4 w-4" /> DITERIMA DI SEKOLAH
                  </p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-emerald-600 font-medium mb-1 flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" /> Sekolah
                      </p>
                      <p className="text-xl font-black text-slate-900">
                        {participant.sekolah_diterima}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-emerald-600 font-medium mb-1 flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5" /> Jalur Masuk
                      </p>
                      <p className="text-base font-bold text-slate-800">
                        {participant.jalur_diterima || "-"}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Pilihan{" "}
                        <strong>{participant.pilihan_diterima || "-"}</strong>
                        {participant.pilihan_diterima > 1 && (
                          <span className="ml-2 text-emerald-600 font-bold">
                            (Kuota pilihan sebelumnya penuh)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Rejection note */}
            {(participant.status_berkas || "").toUpperCase() === "DITOLAK" &&
              participant.catatan_berkas && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
                  <Info className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-red-600 uppercase mb-1">
                      Catatan Penolakan
                    </p>
                    <p className="text-sm text-red-700">
                      {participant.catatan_berkas}
                    </p>
                  </div>
                </div>
              )}

            {/* Personal Info */}
            <div className="bg-white rounded-2xl border shadow-sm">
              <div className="p-5 border-b">
                <h3 className="font-bold text-slate-900">
                  Informasi Pribadi Lengkap
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Data identitas, kontak, domisili, dan kondisi peserta.
                </p>
              </div>
              <div className="p-6 space-y-6">
                {renderGranularStatus(
                  "biodata",
                  participant.status_biodata,
                  participant.alasan_biodata,
                )}
                <div>
                  <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest mb-3">
                    Identitas Utama
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <DetailField
                      label="Nama Lengkap"
                      value={participant.nama_lengkap}
                    />
                    <DetailField
                      label="Nama Panggilan"
                      value={participant.nama_panggilan}
                    />
                    <DetailField label="NIK" value={participant.nik} mono />
                    <DetailField
                      label="No. Pendaftaran"
                      value={participant.no_pendaftaran}
                      mono
                    />
                    <DetailField
                      label="ID Peserta"
                      value={participant.idps || participant.id}
                      mono
                    />
                    <DetailField label="NISN" value={participant.nisn} mono />
                    <DetailField
                      label="Tempat Lahir"
                      value={participant.tempat_lahir}
                    />
                    <DetailField
                      label="Tanggal Lahir"
                      value={formatDate(participant.tanggal_lahir)}
                    />
                    <DetailField
                      label="Jenis Kelamin"
                      value={
                        participant.jenis_kelamin === "L"
                          ? "Laki-laki"
                          : participant.jenis_kelamin === "P"
                            ? "Perempuan"
                            : "-"
                      }
                    />
                    <DetailField
                      label="Agama"
                      value={
                        participant.agama ||
                        (participant.idagama
                          ? `ID ${participant.idagama}`
                          : "-")
                      }
                    />
                    <DetailField
                      label="Jenjang"
                      value={participant.jenjang || "-"}
                    />
                    <DetailField
                      label="Tanggal Daftar"
                      value={formatDate(participant.created_at)}
                    />
                  </div>
                </div>

                <div>
                  {renderGranularStatus(
                    "alamat",
                    participant.status_alamat,
                    participant.alasan_alamat,
                  )}
                  <h4 className="text-xs font-black text-emerald-600 uppercase tracking-widest mb-3">
                    Kontak & Domisili
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <DetailField
                      label="No. WhatsApp / HP"
                      value={participant.no_hp}
                    />
                    <DetailField label="Email" value={participant.email} />
                    <DetailField
                      label="Alamat No. HP"
                      value={participant.alamat_no_hp}
                    />
                    <DetailField
                      label="Provinsi"
                      value={participant.provinsi || "Kepulauan Riau"}
                    />
                    <DetailField
                      label="Kota/Kabupaten"
                      value={participant.kota || "Kota Batam"}
                    />
                    <DetailField
                      label="Kecamatan"
                      value={participant.kecamatan}
                    />
                    <DetailField
                      label="Kelurahan / Desa"
                      value={
                        participant.kelurahan ||
                        (participant.idkelurahan
                          ? `ID ${participant.idkelurahan}`
                          : "-")
                      }
                    />
                    <DetailField
                      label="ID Kelurahan"
                      value={participant.idkelurahan || "-"}
                      mono
                    />
                    <DetailField
                      label="Transportasi"
                      value={
                        participant.transportasi_name ||
                        (participant.transportasi
                          ? `ID ${participant.transportasi}`
                          : "-")
                      }
                    />
                    <DetailField
                      label="Latitude"
                      value={formatCoordinate(participant.lat)}
                      mono
                    />
                    <DetailField
                      label="Longitude"
                      value={formatCoordinate(participant.long)}
                      mono
                    />
                    <DetailField
                      label="Konfirmasi Gender"
                      value={formatBool(participant.gender_confirm)}
                    />
                    <div className="md:col-span-3 rounded-xl border border-slate-100 bg-slate-50 p-4">
                      <FieldLabel>Alamat Lengkap</FieldLabel>
                      <div className="flex items-start">
                        <MapPin className="w-4 h-4 mr-2 text-slate-400 mt-0.5 shrink-0" />
                        <p className="text-slate-800 font-medium leading-relaxed">
                          {participant.alamat || "-"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-black text-amber-600 uppercase tracking-widest mb-3">
                    Pendidikan & Kondisi Khusus
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <DetailField
                      label="Asal Sekolah"
                      value={participant.asal_sekolah}
                    />
                    <DetailField
                      label="Berasal dari TK"
                      value={formatBool(participant.berasal_dari_tk)}
                    />
                    <DetailField label="Asal TK" value={participant.asal_tk} />
                    <DetailField
                      label="Keluarga Kurang Mampu"
                      value={formatBool(participant.kurang_mampu)}
                    />
                    <DetailField
                      label="Desil DTSEN"
                      value={
                        participant.desil ? `Desil ${participant.desil}` : "-"
                      }
                    />
                    <DetailField
                      label="Nomor KIP"
                      value={participant.kip}
                      mono
                    />
                    <DetailField
                      label="Nomor PKH"
                      value={participant.pkh}
                      mono
                    />
                    <DetailField
                      label="Berkebutuhan Khusus"
                      value={formatBool(participant.khusus)}
                    />
                    <div className="md:col-span-2 rounded-xl border border-slate-100 bg-slate-50 p-4">
                      <FieldLabel>Keterangan Khusus</FieldLabel>
                      <p className="text-slate-800 font-medium leading-relaxed">
                        {participant.keterangan_khusus || "-"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Completeness Status */}
            <div className="bg-white rounded-2xl border shadow-sm">
              <div className="p-5 border-b">
                <h3 className="font-bold text-slate-900">
                  Status Kelengkapan Data
                </h3>
              </div>
              <div className="p-6 space-y-4">
                <StatusItem
                  label="Data Diri"
                  complete={participant.complete_datadiri === 1}
                />
                <StatusItem
                  label="Data Perwalian"
                  complete={participant.complete_perwalian === 1}
                />
                <StatusItem
                  label="Upload Berkas"
                  complete={participant.complete_berkas === 1}
                />
              </div>
            </div>

            {/* Parent Information */}
            <div className="bg-white rounded-2xl border shadow-sm">
              <div className="p-5 border-b flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-slate-900">
                  Informasi Orang Tua / Wali
                </h3>
              </div>
              <div className="p-6">
                {renderGranularStatus(
                  "orang_tua",
                  participant.status_orang_tua,
                  participant.alasan_orang_tua,
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Ayah */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-blue-600 uppercase flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-600" />
                      Data Ayah
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <FieldLabel>Nama Ayah</FieldLabel>
                        <p className="text-slate-800 font-medium">
                          {participant.nama_ayah || "-"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>NIK Ayah</FieldLabel>
                        <p className="text-slate-800 font-medium font-mono">
                          {participant.nik_ayah || "-"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>No. HP Ayah</FieldLabel>
                        <p className="text-slate-800 font-medium">
                          {participant.no_hp_ayah || "-"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>Pekerjaan / Pendidikan</FieldLabel>
                        <p className="text-slate-800 font-medium">
                          {participant.pekerjaan_ayah || "-"} /{" "}
                          {participant.pendidikan_ayah || "-"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>Alamat Ayah</FieldLabel>
                        <p className="text-slate-600 text-xs leading-tight">
                          {participant.alamat_ayah || "-"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Ibu */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-pink-600 uppercase flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-pink-600" />
                      Data Ibu
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <FieldLabel>Nama Ibu</FieldLabel>
                        <p className="text-slate-800 font-medium">
                          {participant.nama_ibu || "-"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>NIK Ibu</FieldLabel>
                        <p className="text-slate-800 font-medium font-mono">
                          {participant.nik_ibu || "-"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>No. HP Ibu</FieldLabel>
                        <p className="text-slate-800 font-medium">
                          {participant.no_hp_ibu || "-"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>Pekerjaan / Pendidikan</FieldLabel>
                        <p className="text-slate-800 font-medium">
                          {participant.pekerjaan_ibu || "-"} /{" "}
                          {participant.pendidikan_ibu || "-"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>Alamat Ibu</FieldLabel>
                        <p className="text-slate-600 text-xs leading-tight">
                          {participant.alamat_ibu || "-"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Documents */}
            <div className="bg-white rounded-2xl border shadow-sm">
              <div className="p-5 border-b flex items-center gap-2">
                <FileSearch className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-slate-900">Berkas Unggahan</h3>
              </div>
              <div className="p-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {berkasItems.map((item, idx) => (
                  <div key={idx} className="flex flex-col gap-2">
                    <p
                      className="text-[10px] font-bold text-slate-400 uppercase truncate"
                      title={item.master.nama_berkas}
                    >
                      {item.master.nama_berkas}
                    </p>
                    {item.uploaded?.file_path ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
                        asChild
                      >
                        <a
                          href={item.uploaded.file_path}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Eye className="w-3 h-3 mr-1" /> Lihat
                        </a>
                      </Button>
                    ) : (
                      <div className="h-8 border-2 border-dashed rounded-md flex items-center justify-center text-[10px] text-slate-300">
                        Belum ada
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog
        open={!!choiceDialog}
        onOpenChange={(open) => {
          if (!open && !processingChoice) {
            setChoiceDialog(null);
            setChoiceNote("");
          }
        }}
      >
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {choiceDialog?.action === "accept"
                ? "Terima Pilihan Sekolah"
                : "Tolak Pilihan Sekolah"}
            </DialogTitle>
            <DialogDescription>
              {choiceDialog
                ? `Aksi ini hanya memproses pilihan ${choiceDialog.choice}, bukan menolak seluruh peserta.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {choiceDialog?.action === "accept"
                ? "Catatan Verifikasi"
                : "Alasan Penolakan"}
            </label>
            <Textarea
              value={choiceNote}
              onChange={(event) => setChoiceNote(event.target.value)}
              placeholder={
                choiceDialog?.action === "accept"
                  ? "Contoh: Berkas lengkap dan valid."
                  : "Contoh: Kuota pilihan ini penuh atau dokumen tidak sesuai."
              }
              className="min-h-28"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setChoiceDialog(null);
                setChoiceNote("");
              }}
              disabled={!!processingChoice}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant={
                choiceDialog?.action === "reject" ? "destructive" : "default"
              }
              className={
                choiceDialog?.action === "accept"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : ""
              }
              onClick={submitChoiceAction}
              disabled={!!processingChoice}
            >
              {processingChoice ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : null}
              {choiceDialog?.action === "accept"
                ? "Terima Pilihan"
                : "Tolak Pilihan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Granular Verification Dialog */}
      <Dialog
        open={!!granularDialog}
        onOpenChange={(open) => {
          if (!open && !isGranularProcessing) {
            setGranularDialog(null);
            setGranularReason("");
          }
        }}
      >
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {granularDialog?.status === "VERIFIED" ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Verifikasi Bagian {granularDialog?.category.replace("_", " ")}
                </>
              ) : (
                <>
                  <ShieldAlert className="w-5 h-5 text-red-600" />
                  Tolak Bagian {granularDialog?.category.replace("_", " ")}
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {granularDialog?.status === "VERIFIED"
                ? "Pastikan seluruh data pada bagian ini sudah sesuai dan valid."
                : "Berikan alasan yang jelas mengapa bagian data ini ditolak."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Catatan / Alasan (Opsional untuk Verifikasi)
            </label>
            <Textarea
              value={granularReason}
              onChange={(e) => setGranularReason(e.target.value)}
              placeholder={
                granularDialog?.status === "VERIFIED"
                  ? "Contoh: Data sudah sesuai kependudukan."
                  : "Contoh: Foto kartu keluarga buram atau NIK tidak terdaftar."
              }
              className="min-h-24 rounded-xl border-slate-200 focus:ring-blue-500"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="ghost"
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
              variant={
                granularDialog?.status === "VERIFIED"
                  ? "default"
                  : "destructive"
              }
              className={`rounded-xl px-8 ${granularDialog?.status === "VERIFIED" ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
              onClick={handleUpdateGranularStatus}
              disabled={isGranularProcessing}
            >
              {isGranularProcessing ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : granularDialog?.status === "VERIFIED" ? (
                "Verifikasi Sekarang"
              ) : (
                "Tolak Sekarang"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
