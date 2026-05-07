"use client";

import { use, useState, useEffect } from "react";
import {
  ArrowLeft,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Eye,
  Shield,
  RefreshCw,
  Trash2,
  Edit3,
  CheckCircle,
  Ban,
  Loader2,
  RotateCcw,
  Download,
  ExternalLink,
  Bot,
  Sparkles,
  MessageSquare,
  Send,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { AdminLayout } from "@/components/admin/admin-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getApiUrl } from "@/lib/api";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { toast } from "sonner";
import { DocumentViewer } from "@/components/ui/document-viewer";
import PrestasiDocVerifikasi from "@/components/admin/PrestasiDocVerifikasi";
import PrestasiInputDisplay from "@/components/admin/PrestasiInputDisplay";
import { socketClient } from "@/lib/socket";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

interface MasterBerkas {
  id: number;
  nama_berkas: string;
  kode_berkas: string;
  is_required: boolean;
  tipe_allowed: string;
  max_size_kb: number;
  keterangan: string;
  is_active: boolean;
}

interface AiVerification {
  id: number;
  id_peserta_berkas: number;
  idps: number;
  file_type: string;
  ocr_result: string;
  extracted_name: string;
  extracted_nik: string;
  extracted_nisn: string;
  confidence: number;
  processing_time: number;
  prompt_tokens: number;
  ai_provider: string;
  status: string;
  verified_by: string;
  verified_mode: string;
  error_message: string;
  updated_at: string;
}

interface PesertaBerkas {
  id: number;
  idps: number;
  id_berkas: number;
  file_path: string;
  file_size: number;
  status: string;
  catatan_admin: string;
  created_at: string;
  updated_at: string;
  master_berkas: MasterBerkas;
  ai_verification?: AiVerification;
}

interface BerkasItem {
  master: MasterBerkas;
  uploaded: PesertaBerkas | null;
}

interface VerifyDialogState {
  open: boolean;
  item: BerkasItem | null;
  targetStatus: "VERIFIED" | "REJECTED" | "PENDING";
  catatan: string;
  loading: boolean;
}

interface DeleteDialogState {
  open: boolean;
  item: PesertaBerkas | null;
  loading: boolean;
}

export default function ParticipantDocumentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const id = resolvedParams.id;
  const router = useRouter();
  const { token } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [participant, setParticipant] = useState<any>(null);
  const [berkasItems, setBerkasItems] = useState<BerkasItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<BerkasItem | null>(null);
  const [verifyDialog, setVerifyDialog] = useState<VerifyDialogState>({
    open: false,
    item: null,
    targetStatus: "VERIFIED",
    catatan: "",
    loading: false,
  });
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>({
    open: false,
    item: null,
    loading: false,
  });

  const [analyzing, setAnalyzing] = useState(false);
  const [aiStatusLoading, setAiStatusLoading] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [selectedAcceptedSchool, setSelectedAcceptedSchool] =
    useState<number>(0);
  const [selectedAcceptedJalur, setSelectedAcceptedJalur] = useState<number>(0);
  const [catatanOverall, setCatatanOverall] = useState("");

  useEffect(() => {
    if (token && id) fetchData();
  }, [token, id]);

  useEffect(() => {
    socketClient?.connect();
    const unsub = socketClient?.subscribe(
      "PRESTASI_RECALCULATED",
      (payload) => {
        if (payload?.idps === Number(id)) {
          fetchData();
        }
      },
    );
    return () => {
      unsub?.();
    };
  }, [id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch peserta data first to get jalur ID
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
        // Pre-select current accepted or first choice
        if (data.data.accepted_school_id)
          setSelectedAcceptedSchool(data.data.accepted_school_id);
        else if (data.data.idsekolah1)
          setSelectedAcceptedSchool(data.data.idsekolah1);

        if (data.data.accepted_jalur_id)
          setSelectedAcceptedJalur(data.data.accepted_jalur_id);
        else if (data.data.idjalur_applied)
          setSelectedAcceptedJalur(data.data.idjalur_applied);

        if (data.data.catatan_berkas)
          setCatatanOverall(data.data.catatan_berkas);
      }

      // Fetch berkas uploaded data
      const berkasRes = await fetch(
        getApiUrl(`api/v1/admin/super/peserta/${id}/berkas`),
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      let uploadedList: PesertaBerkas[] = [];
      if (berkasRes.ok) {
        const berkasData = await berkasRes.json();
        uploadedList = berkasData.data || [];
      }

      const uploadedMap: Record<number, PesertaBerkas> = {};
      uploadedList.forEach((ub) => {
        uploadedMap[ub.id_berkas] = ub;
      });

      // Fetch master berkas with jalur filter
      const jalurId = participantData?.idjalur_applied;
      const masterRes = await fetch(
        getApiUrl(
          `/api/v1/master/berkas${jalurId ? `?id_jalur=${jalurId}` : ""}`,
        ),
      );

      let masterList: MasterBerkas[] = [];
      if (masterRes.ok) {
        const masterData = await masterRes.json();
        masterList = masterData.data || [];
      }

      const merged: BerkasItem[] = masterList.map((master) => ({
        master,
        uploaded: uploadedMap[master.id] || null,
      }));

      setBerkasItems(merged);
      if (merged.length > 0 && !selectedItem) setSelectedItem(merged[0]);
    } catch (error) {
      toast.error("Gagal memuat data berkas");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!verifyDialog.item?.uploaded) return;
    if (
      verifyDialog.targetStatus === "REJECTED" &&
      !verifyDialog.catatan.trim()
    ) {
      toast.error("Wajib isi catatan saat menolak berkas");
      return;
    }
    setVerifyDialog((p) => ({ ...p, loading: true }));
    try {
      const res = await fetch(
        getApiUrl(
          `api/v1/admin/super/peserta/${id}/berkas/${verifyDialog.item.uploaded.id}`,
        ),
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: verifyDialog.targetStatus,
            catatan_admin: verifyDialog.catatan,
          }),
        },
      );
      const data = await res.json();
      if (res.ok && data.status) {
        toast.success(data.message || "Berkas berhasil diupdate");
        setVerifyDialog({
          open: false,
          item: null,
          targetStatus: "VERIFIED",
          catatan: "",
          loading: false,
        });
        fetchData();
      } else {
        toast.error(data.message || "Gagal update berkas");
      }
    } catch {
      toast.error("Terjadi kesalahan jaringan");
    } finally {
      setVerifyDialog((p) => ({ ...p, loading: false }));
    }
  };

  const handleDelete = async () => {
    if (!deleteDialog.item) return;
    setDeleteDialog((p) => ({ ...p, loading: true }));
    try {
      const res = await fetch(
        getApiUrl(
          `api/v1/admin/super/peserta/${id}/berkas/${deleteDialog.item.id}`,
        ),
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await res.json();
      if (res.ok && data.status) {
        toast.success("Berkas berhasil dihapus");
        setDeleteDialog({ open: false, item: null, loading: false });
        setSelectedItem(null);
        fetchData();
      } else {
        toast.error(data.message || "Gagal hapus berkas");
      }
    } catch {
      toast.error("Terjadi kesalahan jaringan");
    } finally {
      setDeleteDialog((p) => ({ ...p, loading: false }));
    }
  };

  const handleAnalyze = async () => {
    if (!selectedItem?.uploaded || !participant) return;

    setAnalyzing(true);
    try {
      const res = await fetch(getApiUrl(`api/v1/admin/ai/analyze`), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          idps: participant.id,
          id_peserta_berkas: selectedItem.uploaded.id,
          file_path: selectedItem.uploaded.file_path,
        }),
      });
      if (res.ok) {
        toast.info("Analisis AI dimulai di latar belakang...");
        // Poll for status every 3 seconds for a bit
        let attempts = 0;
        const interval = setInterval(async () => {
          attempts++;
          const checkRes = await fetch(
            getApiUrl(`api/v1/admin/ai/status/${selectedItem.uploaded?.id}`),
            {
              headers: { Authorization: `Bearer ${token}` },
            },
          );
          if (checkRes.ok) {
            const data = await checkRes.json();
            if (
              data.data?.status === "SUCCESS" ||
              data.data?.status === "FAILED"
            ) {
              toast.success("Analisis AI selesai");
              fetchData();
              clearInterval(interval);
            }
          }
          if (attempts > 15) {
            clearInterval(interval);
            toast.error(
              "Waktu tunggu analisis AI habis. Cek manual di daftar riwayat.",
            );
          }
        }, 3000);
      } else {
        const err = await res.json();
        toast.error(err.message || "Gagal memulai analisis AI");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan jaringan");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSendChat = async () => {
    if (!chatMessage.trim()) return;
    setSendingChat(true);
    try {
      const response = await fetch(
        getApiUrl(`api/v1/admin/super/peserta/${id}/chat`),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ message: chatMessage }),
        },
      );

      const result = await response.json();
      if (result.status) {
        toast.success(result.message);
        setChatMessage("");
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error("Gagal mengirim pesan");
    } finally {
      setSendingChat(false);
    }
  };

  const handleUpdateOverallStatus = async (newStatus: string) => {
    setUpdatingStatus(true);
    try {
      const res = await fetch(getApiUrl(`api/v1/admin/super/peserta/${id}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status_berkas: newStatus,
          catatan_berkas: catatanOverall,
          accepted_school_id:
            newStatus === "DITERIMA" ? selectedAcceptedSchool : 0,
          accepted_jalur_id:
            newStatus === "DITERIMA" ? selectedAcceptedJalur : 0,
        }),
      });
      const data = await res.json();
      if (res.ok && data.status) {
        toast.success(`Status peserta berhasil diubah ke ${newStatus}`);
        fetchData(); // Refresh info banner
      } else {
        toast.error(data.message || "Gagal update status");
      }
    } catch {
      toast.error("Terjadi kesalahan jaringan");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const openVerifyDialog = (
    item: BerkasItem,
    status: "VERIFIED" | "REJECTED" | "PENDING",
  ) => {
    setVerifyDialog({
      open: true,
      item,
      targetStatus: status,
      catatan: item.uploaded?.catatan_admin || "",
      loading: false,
    });
  };

  const uploadedCount = berkasItems.filter((b) => b.uploaded).length;
  const verifiedCount = berkasItems.filter(
    (b) => b.uploaded?.status === "VERIFIED",
  ).length;
  const rejectedCount = berkasItems.filter(
    (b) => b.uploaded?.status === "REJECTED",
  ).length;
  const pendingCount = berkasItems.filter(
    (b) => b.uploaded?.status === "PENDING",
  ).length;
  const missingCount = berkasItems.filter((b) => !b.uploaded).length;
  const requiredMissing = berkasItems.filter(
    (b) => b.master.is_required && !b.uploaded,
  ).length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "VERIFIED":
        return (
          <span className="flex items-center gap-1.5 text-emerald-700 text-xs font-bold">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Terverifikasi
          </span>
        );
      case "REJECTED":
        return (
          <span className="flex items-center gap-1.5 text-red-600 text-xs font-bold">
            <XCircle className="h-3.5 w-3.5" />
            Ditolak
          </span>
        );
      case "PENDING":
        return (
          <span className="flex items-center gap-1.5 text-blue-600 text-xs font-bold">
            <Clock className="h-3.5 w-3.5" />
            Menunggu Review
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 text-slate-400 text-xs font-bold">
            <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
            Belum Diunggah
          </span>
        );
    }
  };

  if (loading) {
    return (
      <AdminLayout title="Berkas Peserta" description="Memuat data...">
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <Loader2 className="h-10 w-10 text-blue-500 animate-spin" />
          <p className="text-slate-400 text-sm animate-pulse">
            Memuat data berkas peserta...
          </p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Berkas Peserta"
      description={`Kelola berkas pendaftaran ${participant?.nama_lengkap || "Peserta"}`}
    >
      {/* ── Inline Confirm Modals ── */}
      {verifyDialog.open && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "p-2.5 rounded-xl",
                  verifyDialog.targetStatus === "VERIFIED"
                    ? "bg-emerald-100"
                    : verifyDialog.targetStatus === "REJECTED"
                      ? "bg-red-100"
                      : "bg-amber-100",
                )}
              >
                {verifyDialog.targetStatus === "VERIFIED" ? (
                  <CheckCircle className="h-6 w-6 text-emerald-600" />
                ) : verifyDialog.targetStatus === "REJECTED" ? (
                  <Ban className="h-6 w-6 text-red-600" />
                ) : (
                  <RotateCcw className="h-6 w-6 text-emerald-600" />
                )}
              </div>
              <div>
                <h3 className="font-black text-slate-800">
                  {verifyDialog.targetStatus === "VERIFIED"
                    ? "Verifikasi Berkas"
                    : verifyDialog.targetStatus === "REJECTED"
                      ? "Tolak Berkas"
                      : "Reset ke Dalam Verifikasi"}
                </h3>
                <p className="text-xs text-slate-500">
                  {verifyDialog.item?.master.nama_berkas}
                </p>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                Catatan{" "}
                {verifyDialog.targetStatus === "REJECTED"
                  ? "(WAJIB)"
                  : "(opsional)"}
              </label>
              <textarea
                className="w-full border border-slate-300 rounded-xl p-3 text-sm h-24 resize-none focus:ring-2 focus:ring-blue-500 outline-none bg-slate-100"
                placeholder={
                  verifyDialog.targetStatus === "REJECTED"
                    ? "Alasan penolakan..."
                    : "Catatan verifikasi..."
                }
                value={verifyDialog.catatan}
                onChange={(e) =>
                  setVerifyDialog((p) => ({ ...p, catatan: e.target.value }))
                }
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1 rounded-xl"
                onClick={() =>
                  setVerifyDialog({
                    open: false,
                    item: null,
                    targetStatus: "VERIFIED",
                    catatan: "",
                    loading: false,
                  })
                }
              >
                Batal
              </Button>
              <Button
                onClick={handleVerify}
                disabled={
                  verifyDialog.loading ||
                  (verifyDialog.targetStatus === "REJECTED" &&
                    !verifyDialog.catatan.trim())
                }
                className={cn(
                  "flex-1 rounded-xl font-bold gap-2",
                  verifyDialog.targetStatus === "VERIFIED"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : verifyDialog.targetStatus === "REJECTED"
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-emerald-500 hover:bg-emerald-600",
                )}
              >
                {verifyDialog.loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {verifyDialog.targetStatus === "VERIFIED"
                  ? "Ya, Verifikasi"
                  : verifyDialog.targetStatus === "REJECTED"
                    ? "Ya, Tolak"
                    : "Ya, Reset"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {deleteDialog.open && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-red-100">
                <Trash2 className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <h3 className="font-black text-slate-800">Hapus Berkas</h3>
                <p className="text-xs text-slate-500">
                  {deleteDialog.item?.master_berkas?.nama_berkas}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-600">
              Berkas ini akan dihapus permanen dari sistem. Peserta perlu upload
              ulang.
            </p>
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1 rounded-xl"
                onClick={() =>
                  setDeleteDialog({ open: false, item: null, loading: false })
                }
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                className="flex-1 rounded-xl font-bold gap-2"
                onClick={handleDelete}
                disabled={deleteDialog.loading}
              >
                {deleteDialog.loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Hapus
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Header ── */}
      <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
        <Button
          variant="ghost"
          onClick={() => router.back()}
          className="pl-0 gap-2 font-bold"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali
        </Button>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={fetchData}
            className="gap-2 rounded-xl h-9"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          <Badge
            variant="outline"
            className={cn(
              "px-3 py-1.5 font-bold rounded-xl text-xs",
              participant?.status_berkas === "DITERIMA"
                ? "text-emerald-600 border-emerald-300 bg-emerald-50"
                : participant?.status_berkas === "DITOLAK"
                  ? "text-red-600 border-red-300 bg-red-50"
                  : "text-emerald-600 border-emerald-300 bg-emerald-50",
            )}
          >
            Status: {participant?.status_berkas || "PENDING"}
          </Badge>
        </div>
      </div>

      {/* ── Peserta Info ── */}
      <div className="mb-6 bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-2xl p-5 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs text-blue-200 font-bold uppercase tracking-wider mb-1">
            Peserta
          </p>
          <h2 className="text-xl font-black">
            {participant?.nama_lengkap || "-"}
          </h2>
          <p className="text-blue-200 text-sm mt-1">
            NIK: {participant?.nik} · No: {participant?.no_pendaftaran}
          </p>
        </div>
        <div className="flex gap-3 flex-wrap">
          {[
            { label: "Diunggah", val: uploadedCount, color: "bg-white/20" },
            {
              label: "Verified",
              val: verifiedCount,
              color: "bg-emerald-500/80",
            },
            { label: "Ditolak", val: rejectedCount, color: "bg-red-500/80" },
            { label: "Belum", val: missingCount, color: "bg-emerald-500/80" },
          ].map((s) => (
            <div
              key={s.label}
              className={cn(
                "px-3 py-2 rounded-xl text-white text-center min-w-[60px]",
                s.color,
              )}
            >
              <p className="text-xl font-black">{s.val}</p>
              <p className="text-[10px] opacity-80">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Alert wajib belum upload ── */}
      {requiredMissing > 0 && (
        <div className="mb-5 bg-emerald-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-emerald-600 shrink-0" />
          <p className="text-sm text-amber-800 font-medium">
            Peserta belum mengunggah{" "}
            <span className="font-black">{requiredMissing} berkas WAJIB</span>.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* ── List Berkas (Kiri - 4 Kolom) ── */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-white rounded-3xl border shadow-sm overflow-hidden h-fit">
            <div className="p-5 border-b bg-slate-100/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-blue-600/10 flex items-center justify-center">
                  <FileText className="h-5 w-5 text-blue-600" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Berkas Peserta
                </h3>
              </div>
              <Badge variant="outline" className="text-[10px] bg-white">
                {uploadedCount}/{berkasItems.length}
              </Badge>
            </div>

            <div className="p-2 space-y-1 max-h-[1000px] overflow-y-auto">
              {berkasItems.map((item) => (
                <button
                  key={item.master.id}
                  onClick={() => setSelectedItem(item)}
                  className={cn(
                    "w-full text-left p-3 rounded-2xl border transition-all flex items-center gap-3 group relative overflow-hidden",
                    selectedItem?.master.id === item.master.id
                      ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-100 z-10"
                      : "bg-white border-slate-100 text-slate-700 hover:border-blue-300 hover:bg-blue-50/50",
                  )}
                >
                  <div
                    className={cn(
                      "h-10 w-10 shrink-0 rounded-xl flex items-center justify-center transition-all",
                      selectedItem?.master.id === item.master.id
                        ? "bg-white/20"
                        : item.uploaded
                          ? cn(
                              "bg-slate-100",
                              item.uploaded.status === "VERIFIED"
                                ? "bg-emerald-50 text-emerald-600"
                                : item.uploaded.status === "REJECTED"
                                  ? "bg-red-50 text-red-600"
                                  : "text-blue-600",
                            )
                          : "bg-slate-100 text-slate-300",
                    )}
                  >
                    {item.uploaded?.status === "VERIFIED" ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : item.uploaded?.status === "REJECTED" ? (
                      <XCircle className="h-5 w-5" />
                    ) : (
                      <FileText className="h-5 w-5" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "text-sm font-bold truncate",
                        selectedItem?.master.id === item.master.id
                          ? "text-white"
                          : "text-slate-800",
                      )}
                    >
                      {item.master.nama_berkas}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span
                        className={cn(
                          "text-[9px] font-black uppercase tracking-widest",
                          selectedItem?.master.id === item.master.id
                            ? "text-blue-100"
                            : item.uploaded
                              ? "text-slate-500"
                              : "text-slate-400",
                        )}
                      >
                        {item.uploaded ? item.uploaded.status : "Belum Upload"}
                      </span>
                      {item.master.is_required && !item.uploaded && (
                        <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                      )}
                    </div>
                  </div>

                  {selectedItem?.master.id === item.master.id && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-white/10 flex items-center justify-center">
                      <Eye className="h-3 w-3 text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl overflow-hidden relative">
            <div className="absolute -right-4 -top-4 opacity-10">
              <Shield className="h-24 w-24" />
            </div>
            <h4 className="font-bold text-sm mb-4">Progres Verifikasi</h4>
            <div className="space-y-4 relative z-10">
              <div className="flex justify-between items-end">
                <span className="text-3xl font-black">{verifiedCount}</span>
                <span className="text-xs text-slate-400">
                  dari {berkasItems.length} berkas
                </span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-1000"
                  style={{
                    width: `${berkasItems.length > 0 ? (verifiedCount / berkasItems.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                  <p className="text-[9px] text-slate-500 uppercase font-black tracking-widest leading-none mb-1">
                    Ditolak
                  </p>
                  <p className="text-lg font-black text-red-400">
                    {rejectedCount}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                  <p className="text-[9px] text-slate-500 uppercase font-black tracking-widest leading-none mb-1">
                    Dalam Verifikasi
                  </p>
                  <p className="text-lg font-black text-blue-400">
                    {pendingCount}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border shadow-sm p-6 space-y-4">
            <h4 className="font-bold text-sm flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-500" />
              Keputusan Pendaftaran
            </h4>
            <div className="space-y-4">
              {participant?.status_berkas !== "DITOLAK" && (
                <div className="space-y-3 p-4 rounded-2xl bg-slate-100 border border-slate-100">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                      Sekolah Penerima
                    </label>
                    <select
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
                      value={selectedAcceptedSchool}
                      onChange={(e) =>
                        setSelectedAcceptedSchool(Number(e.target.value))
                      }
                    >
                      <option value={0}>-- Pilih Sekolah --</option>
                      {participant?.idsekolah1 && (
                        <option value={participant.idsekolah1}>
                          Pilihan 1: {participant.nama_sekolah1}
                        </option>
                      )}
                      {participant?.idsekolah2 && (
                        <option value={participant.idsekolah2}>
                          Pilihan 2: {participant.nama_sekolah2}
                        </option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                      Jalur Penerimaan
                    </label>
                    <select
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
                      value={selectedAcceptedJalur}
                      onChange={(e) =>
                        setSelectedAcceptedJalur(Number(e.target.value))
                      }
                    >
                      <option value={0}>-- Pilih Jalur --</option>
                      {participant?.idjalur_applied && (
                        <option value={participant.idjalur_applied}>
                          {participant.nama_jalur_applied}
                        </option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                      Catatan / Alasan
                    </label>
                    <input
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="Opsional (misal: Sesuai zonasi, atau alasan penolakan)..."
                      value={catatanOverall}
                      onChange={(e) => setCatatanOverall(e.target.value)}
                    />
                  </div>
                  {(participant?.sekolah_diterima ||
                    participant?.jalur_diterima) && (
                    <div className="pt-1 mt-1 border-t border-slate-300/60">
                      <p className="text-[10px] text-emerald-600 font-bold">
                        Diterima di: {participant.sekolah_diterima} (
                        {participant.jalur_diterima})
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2">
                <Button
                  onClick={() => handleUpdateOverallStatus("TERVERIFIKASI")}
                  disabled={
                    updatingStatus ||
                    participant?.status_berkas === "TERVERIFIKASI"
                  }
                  className="bg-indigo-600 hover:bg-indigo-700 h-12 rounded-2xl font-black text-white"
                >
                  {updatingStatus ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <CheckCircle className="h-4 w-4 mr-2" />
                  )}
                  TERIMA BERKAS (VERIFIKASI)
                </Button>

                <Button
                  onClick={() => handleUpdateOverallStatus("DITERIMA")}
                  disabled={
                    updatingStatus ||
                    (participant?.status_berkas === "DITERIMA" &&
                      selectedAcceptedSchool ===
                        participant?.accepted_school_id &&
                      selectedAcceptedJalur ===
                        participant?.accepted_jalur_id) ||
                    !selectedAcceptedSchool ||
                    !selectedAcceptedJalur
                  }
                  className="bg-emerald-600 hover:bg-emerald-700 h-12 rounded-2xl font-black text-white"
                >
                  {updatingStatus ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                  )}
                  {participant?.status_berkas === "DITERIMA"
                    ? "UPDATE INFO PENERIMAAN"
                    : "TERIMA KE SEKOLAH (LULUS)"}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    onClick={() => handleUpdateOverallStatus("DITOLAK")}
                    disabled={
                      updatingStatus || participant?.status_berkas === "DITOLAK"
                    }
                    className="h-10 rounded-xl border-red-200 text-red-600 hover:bg-red-50 font-bold"
                  >
                    TOLAK
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleUpdateOverallStatus("PENDING")}
                    disabled={
                      updatingStatus || participant?.status_berkas === "PENDING"
                    }
                    className="h-10 rounded-xl border-slate-300 text-slate-600 hover:bg-slate-100 font-bold"
                  >
                    PENDING
                  </Button>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 text-center italic">
                *Mengubah status ke DITERIMA akan otomatis memotong kuota
                sekolah tujuan.
              </p>
            </div>
          </div>
        </div>

        {/* ── Viewer & Panel (Kanan - 8 Kolom) ── */}
        <div className="xl:col-span-8">
          {/* Detail panel */}
          <div className="bg-white rounded-2xl border shadow-sm p-6">
            <h4 className="font-bold text-base mb-4 flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <Shield className="h-4 w-4 text-primary" />
              </div>
              Panel Verifikasi
            </h4>

            {selectedItem ? (
              <div className="space-y-4">
                {/* Info dokumen */}
                <div className="p-4 rounded-xl border border-slate-100 bg-slate-100/50">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                    Dokumen Dipilih
                  </p>
                  <p className="font-bold text-slate-800">
                    {selectedItem.master.nama_berkas}
                  </p>
                  {selectedItem.master.is_required && (
                    <span className="text-[10px] text-red-500 font-bold">
                      ● WAJIB
                    </span>
                  )}
                </div>
                {selectedItem.uploaded ? (
                  <div className="space-y-6">
                    {/* Professional Document Viewer */}
                    <div className="bg-slate-900 rounded-[2rem] border-[8px] border-slate-50 shadow-2xl h-[600px] flex flex-col overflow-hidden relative group">
                      <DocumentViewer
                        url={selectedItem.uploaded.file_path}
                        type={
                          selectedItem.uploaded.file_path
                            .toLowerCase()
                            .endsWith(".pdf")
                            ? "PDF"
                            : "Image"
                        }
                        className="flex-1"
                      />

                      <div className="absolute top-4 right-4 flex gap-2 transition-all">
                        <Button
                          asChild
                          size="sm"
                          className="bg-white/10 backdrop-blur-md hover:bg-white/20 text-white border-white/20 rounded-xl h-9 px-4"
                        >
                          <a
                            href={selectedItem.uploaded.file_path}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="w-3.5 h-3.5 mr-2" /> Tab
                            Baru
                          </a>
                        </Button>
                        <Button
                          asChild
                          size="sm"
                          className="bg-blue-600 hover:bg-blue-700 text-white border-none rounded-xl h-9 px-4 shadow-lg"
                        >
                          <a href={selectedItem.uploaded.file_path} download>
                            <Download className="w-3.5 h-3.5 mr-2" /> Unduh
                          </a>
                        </Button>
                      </div>

                      {/* Floating Name Overlay */}
                      <div className="absolute bottom-4 left-4 p-3 rounded-xl bg-slate-950/40 backdrop-blur-md border border-white/10 text-white pointer-events-none">
                        <p className="text-[9px] font-black text-white/50 uppercase tracking-widest mb-0.5">
                          Sedang Melihat
                        </p>
                        <p className="text-xs font-bold truncate max-w-[200px]">
                          {selectedItem.master.nama_berkas}
                        </p>
                      </div>
                    </div>

                    {/* AI Verification Section */}
                    <Card className="rounded-2xl border-blue-100 shadow-md relative overflow-hidden bg-white">
                      <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
                        <Bot className="h-16 w-16" />
                      </div>
                      <CardHeader className="pb-2 space-y-1">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm flex items-center gap-2 text-blue-700">
                            <Sparkles className="h-4 w-4" />
                            AI Vision Assist
                          </CardTitle>
                          {selectedItem.uploaded.ai_verification ? (
                            <Badge
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[9px]",
                                selectedItem.uploaded.ai_verification.status ===
                                  "SUCCESS"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : selectedItem.uploaded.ai_verification
                                        .status === "FAILED"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-blue-100 text-blue-700 animate-pulse",
                              )}
                            >
                              {selectedItem.uploaded.ai_verification.status}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="rounded-full text-[9px]"
                            >
                              BELUM DIANALISIS
                            </Badge>
                          )}
                        </div>
                        <CardDescription className="text-[10px]">
                          Hasil ekstraksi data otomatis menggunakan AI OCR
                          (Gemini/Ollama)
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {selectedItem.uploaded.ai_verification ? (
                          <>
                            <div className="p-3 bg-slate-100 rounded-xl border border-slate-100">
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                Ekstraksi Teks (OCR)
                              </p>
                              <pre className="text-[10px] font-mono whitespace-pre-wrap text-slate-700 bg-white p-2 rounded-lg border border-slate-300 overflow-auto max-h-32">
                                {selectedItem.uploaded.ai_verification
                                  .ocr_result || "Teks tidak terdeteksi"}
                              </pre>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 text-center">
                                <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-0.5">
                                  Skor Kepercayaan
                                </p>
                                <p className="text-lg font-black text-blue-700">
                                  {(
                                    selectedItem.uploaded.ai_verification
                                      .confidence * 100
                                  ).toFixed(1)}
                                  %
                                </p>
                              </div>
                              <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 text-center flex flex-col justify-center">
                                <p className="text-[9px] font-black text-emerald-400 uppercase tracking-widest mb-1">
                                  Provider
                                </p>
                                <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-tighter">
                                  {
                                    selectedItem.uploaded.ai_verification
                                      .ai_provider
                                  }
                                </p>
                              </div>
                            </div>

                            <Button
                              onClick={handleAnalyze}
                              disabled={analyzing}
                              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl py-6 font-black gap-3 shadow-lg shadow-blue-100 transition-all border-none"
                            >
                              {analyzing ? (
                                <Loader2 className="h-5 w-5 animate-spin" />
                              ) : (
                                <Sparkles className="h-5 w-5" />
                              )}
                              {analyzing
                                ? "Menganalisis Kembali..."
                                : "PROSES ULANG DENGAN AI"}
                            </Button>
                          </>
                        ) : (
                          <div className="flex flex-col items-center py-6 gap-4 border-2 border-dashed rounded-2xl border-blue-100 bg-blue-50/20 text-center">
                            <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center">
                              <Bot className="h-6 w-6 text-blue-600" />
                            </div>
                            <div>
                              <p className="text-sm font-black text-slate-700">
                                Otomatiskan Verifikasi
                              </p>
                              <p className="text-[11px] text-slate-500 px-6">
                                Gunakan AI Vision untuk membaca Nama, NIK, dan
                                data lainnya dari dokumen ini secara otomatis.
                              </p>
                            </div>
                            <Button
                              className="bg-blue-600 hover:bg-blue-700 rounded-xl gap-2 shadow-xl h-12 px-8 font-black text-white border-none min-w-[200px]"
                              onClick={handleAnalyze}
                              disabled={analyzing}
                            >
                              {analyzing ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Sparkles className="h-4 w-4" />
                              )}
                              {analyzing
                                ? "Sedang Bekerja..."
                                : "JALANKAN ANALISIS AI"}
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Quick Panel Actions */}
                    <div className="bg-slate-100 border border-slate-100 rounded-2xl p-4 space-y-3">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">
                        Tindakan Admin
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          className="bg-emerald-600 hover:bg-emerald-700 rounded-xl font-bold text-sm h-11 gap-1.5 shadow-md shadow-emerald-100"
                          onClick={() =>
                            openVerifyDialog(selectedItem, "VERIFIED")
                          }
                          disabled={selectedItem.uploaded.status === "VERIFIED"}
                        >
                          <CheckCircle className="h-4 w-4" /> Terima
                        </Button>
                        <Button
                          variant="destructive"
                          className="rounded-xl font-bold text-sm h-11 gap-1.5 shadow-md shadow-red-100"
                          onClick={() =>
                            openVerifyDialog(selectedItem, "REJECTED")
                          }
                          disabled={selectedItem.uploaded.status === "REJECTED"}
                        >
                          <Ban className="h-4 w-4" /> Tolak
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant="outline"
                          className="rounded-xl text-xs h-10 gap-1.5 border-amber-300 text-amber-700 hover:bg-emerald-50"
                          onClick={() =>
                            openVerifyDialog(selectedItem, "PENDING")
                          }
                          disabled={selectedItem.uploaded.status === "PENDING"}
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Reset Dalam
                          Verifikasi
                        </Button>
                        <Button
                          variant="outline"
                          className="rounded-xl text-xs h-10 gap-1.5 border-red-200 text-red-600 hover:bg-red-50"
                          onClick={() =>
                            setDeleteDialog({
                              open: true,
                              item: selectedItem.uploaded!,
                              loading: false,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus File
                        </Button>
                      </div>
                    </div>

                    {/* Messaging Section */}
                    <Card className="rounded-2xl border-indigo-100 shadow-md bg-white overflow-hidden">
                      <CardHeader className="pb-2 bg-indigo-50/30">
                        <CardTitle className="text-sm flex items-center gap-2 text-indigo-700">
                          <MessageSquare className="h-4 w-4" />
                          Hubungi Peserta
                        </CardTitle>
                        <CardDescription className="text-[10px]">
                          Kirim pesan langsung ke WA &amp; Email peserta. Pesan
                          akan tercatat di riwayat pengaduan.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="pt-4 space-y-3">
                        <textarea
                          className="w-full rounded-xl border-indigo-100 text-xs p-3 min-h-[80px] focus:ring-indigo-500 focus:border-indigo-500 bg-slate-100/50 resize-none outline-none border hover:border-indigo-200 transition-colors"
                          placeholder="Tulis pesan untuk peserta (misal: mohon upload ulang kartu keluarga karena tidak terbaca)..."
                          value={chatMessage}
                          onChange={(e) => setChatMessage(e.target.value)}
                        />
                        <Button
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl gap-2 font-bold transition-all disabled:opacity-50 h-11"
                          onClick={handleSendChat}
                          disabled={sendingChat || !chatMessage.trim()}
                        >
                          {sendingChat ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                          {sendingChat
                            ? "Mengirim..."
                            : "Kirim Pesan (WA & Email)"}
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                ) : (
                  <div className="py-10 text-center">
                    <AlertCircle className="h-12 w-12 text-amber-300 mx-auto mb-3" />
                    <p className="font-bold text-slate-600">Belum Diunggah</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-[200px] mx-auto">
                      Peserta belum mengunggah dokumen{" "}
                      {selectedItem.master.nama_berkas}.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-20 text-center text-slate-400 bg-slate-100/50 rounded-2xl border border-dashed border-slate-300">
                <Eye className="h-12 w-12 mx-auto mb-4 text-slate-200" />
                <p className="font-bold text-slate-600">
                  Pilih berkas dari daftar
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Gunakan panel kiri untuk navigasi antar berkas peserta.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Input Capaian Prestasi Section */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <PrestasiInputDisplay pesertaId={Number(id)} />
        </div>

        {/* Prestasi Document Verification Section */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          {participant?.idps ? (
            <PrestasiDocVerifikasi
              pesertaId={participant.idps}
              role="super"
              readOnly={true}
            />
          ) : null}
        </div>
      </div>
    </AdminLayout>
  );
}
