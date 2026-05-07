"use client";

import { useEffect, useState, use } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import Link from "next/link";
import { ArrowLeft, Users, CheckCircle2, Clock, XCircle } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { columns } from "./columns";
import { Button } from "@/components/ui/button";

interface Peserta {
  id: number;
  no_pendaftaran: string;
  nama: string;
  nik: string;
  jalur: string;
  status_berkas: string;
  complete_berkas: number;
  pilihan_sekolah?: number;
  created_at: string;
}

interface JalurInfo {
  idjalur: number;
  nama_jalur: string;
}

function normalizeStatus(value: string) {
  const s = String(value || "").toUpperCase();
  if (s === "APPROVED") return "TERVERIFIKASI";
  if (s === "REJECTED") return "DITOLAK";
  if (s === "REVISI") return "REVISI";
  if (!s) return "PENDING";
  return s;
}

function statusBadge(status: string, complete: number) {
  if (!complete) return <Badge variant="outline" className="bg-slate-50 text-slate-400 border-slate-200 text-[10px] font-black uppercase">Belum Upload</Badge>;
  const normalized = normalizeStatus(status);
  if (normalized === "TERVERIFIKASI" || normalized === "DITERIMA") {
    return <Badge className="bg-emerald-500 text-white border-emerald-600 text-[10px] font-black uppercase shadow-sm">Terverifikasi</Badge>;
  }
  if (normalized === "DITOLAK") return <Badge className="bg-rose-500 text-white border-rose-600 text-[10px] font-black uppercase shadow-sm">Ditolak</Badge>;
  if (normalized === "REVISI")
    return <Badge className="bg-violet-600 text-white border-violet-700 text-[10px] font-black uppercase shadow-sm">Revisi</Badge>;
  return <Badge className="bg-amber-500 text-white border-amber-600 text-[10px] font-black uppercase shadow-sm">Menunggu</Badge>;
}

export default function VerifikasiJalurPage({ params }: { params: Promise<{ jalurId: string }> }) {
  const { jalurId } = use(params);
  const { token } = useAdminAuth();
  const [peserta, setPeserta] = useState<Peserta[]>([]);
  const [jalurInfo, setJalurInfo] = useState<JalurInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkRejecting, setBulkRejecting] = useState(false);

  useEffect(() => {
    if (!token) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch jalur info
        const jalurRes = await fetch(getApiUrl("/api/v1/admin/sekolah/jalur"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const jalurData = await jalurRes.json();
        if (jalurData.status) {
          const found = (jalurData.data || []).find(
            (j: JalurInfo) => String(j.idjalur) === jalurId
          );
          if (found) setJalurInfo(found);
        }

        // Fetch peserta by jalur
        const res = await fetch(
          getApiUrl(`/api/v1/admin/sekolah/peserta/by-jalur/${jalurId}`),
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await res.json();
        if (data.status) {
          setPeserta(data.data || []);
          setSelectedIds([]);
        }
        else toast.error(data.message || "Gagal memuat data");
      } catch {
        toast.error("Gagal memuat data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token, jalurId]);

  const canSelectForReject = (p: Peserta) => {
    const pilihanSekolah = Number(p.pilihan_sekolah) || 0;
    const status = normalizeStatus(p.status_berkas);
    return (
      // sekolah pilihan 1 saja
      (pilihanSekolah === 0 || pilihanSekolah === 1) &&
      // sudah upload
      Boolean(p.complete_berkas) &&
      // hanya yang belum final
      status !== "DITERIMA" &&
      status !== "DITOLAK"
    );
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleBulkReject = async () => {
    if (!token) return;
    const ids = selectedIds.slice();
    if (ids.length === 0) return;

    const note = window.prompt(
      `Catatan penolakan untuk ${ids.length} peserta terpilih:`,
      "Dokumen tidak sesuai / perlu perbaikan.",
    );
    if (!note || note.trim() === "") {
      toast.warning("Catatan penolakan wajib diisi");
      return;
    }
    if (!confirm(`Tolak ${ids.length} peserta terpilih?`)) return;

    setBulkRejecting(true);
    try {
      const results = await Promise.allSettled(
        ids.map(async (id) => {
          const res = await fetch(
            getApiUrl(`/api/v1/admin/sekolah/peserta/${id}/verify`),
            {
              method: "PUT",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ status: "DITOLAK", catatan: note }),
            },
          );
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            const msg = data?.message || data?.error || "Gagal";
            throw new Error(msg);
          }
          return true;
        }),
      );

      const success = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.length - success;
      if (success > 0) toast.success(`${success} peserta berhasil ditolak`);
      if (failed > 0) toast.error(`${failed} peserta gagal ditolak`);

      // Refresh list
      setLoading(true);
      try {
        const res = await fetch(
          getApiUrl(`/api/v1/admin/sekolah/peserta/by-jalur/${jalurId}`),
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const data = await res.json();
        if (data.status) {
          setPeserta(data.data || []);
          setSelectedIds([]);
        }
      } finally {
        setLoading(false);
      }
    } finally {
      setBulkRejecting(false);
    }
  };

  const pending = peserta.filter((p) => {
    const pilihanSekolah = Number(p.pilihan_sekolah) || 0;
    const status = normalizeStatus(p.status_berkas);
    return (
      (pilihanSekolah === 0 || pilihanSekolah === 1) &&
      p.complete_berkas &&
      status !== "TERVERIFIKASI" &&
      status !== "DITERIMA" &&
      status !== "DITOLAK" &&
      status !== "REVISI"
    );
  });
  const revisi = peserta.filter((p) => normalizeStatus(p.status_berkas) === "REVISI");
  const approved = peserta.filter((p) => {
    const status = normalizeStatus(p.status_berkas);
    return status === "TERVERIFIKASI" || status === "DITERIMA";
  });
  const rejected = peserta.filter((p) => normalizeStatus(p.status_berkas) === "DITOLAK");

  return (
    <AdminLayout>
      <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6 sm:space-y-8 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-slate-100 pb-8">
          <Link
            href="/admin/dashboard/sekolah/verifikasi-jalur"
            className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 transition-all shrink-0 shadow-sm active:scale-95"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase truncate">
              {jalurInfo?.nama_jalur ?? `#${jalurId}`}
            </h1>
            <div className="flex items-center gap-2 mt-1">
               <Badge className="bg-blue-600 text-white text-[10px] font-black uppercase tracking-wider h-5 px-2 shadow-lg shadow-blue-100">JALUR</Badge>
               <p className="text-[10px] sm:text-xs font-black text-slate-400 uppercase tracking-widest">
                 {peserta.length} Peserta Terdaftar
               </p>
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-[1.5rem] bg-white border border-slate-200 p-5 sm:p-6 text-center shadow-sm hover:shadow-md transition-all group">
            <div className="h-12 w-12 rounded-2xl bg-amber-500 flex items-center justify-center mx-auto mb-3 text-white shadow-lg shadow-amber-100 group-hover:scale-110 transition-transform">
              <Clock className="w-6 h-6" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 leading-none">{pending.length}</p>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-2">Menunggu</p>
          </div>
          <div className="rounded-[1.5rem] bg-white border border-slate-200 p-5 sm:p-6 text-center shadow-sm hover:shadow-md transition-all group">
            <div className="h-12 w-12 rounded-2xl bg-violet-600 flex items-center justify-center mx-auto mb-3 text-white shadow-lg shadow-violet-100 group-hover:scale-110 transition-transform">
              <Clock className="w-6 h-6" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 leading-none">{revisi.length}</p>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-2">Revisi</p>
          </div>
          <div className="rounded-[1.5rem] bg-white border border-slate-200 p-5 sm:p-6 text-center shadow-sm hover:shadow-md transition-all group">
            <div className="h-12 w-12 rounded-2xl bg-emerald-500 flex items-center justify-center mx-auto mb-3 text-white shadow-lg shadow-emerald-100 group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 leading-none">{approved.length}</p>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-2">Diterima</p>
          </div>
          <div className="rounded-[1.5rem] bg-white border border-slate-200 p-5 sm:p-6 text-center shadow-sm hover:shadow-md transition-all group">
            <div className="h-12 w-12 rounded-2xl bg-rose-500 flex items-center justify-center mx-auto mb-3 text-white shadow-lg shadow-rose-100 group-hover:scale-110 transition-transform">
              <XCircle className="w-6 h-6" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 leading-none">{rejected.length}</p>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-2">Ditolak</p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-24 flex flex-col items-center gap-4 bg-white rounded-2xl sm:rounded-[2rem] border border-slate-200">
             <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
             <p className="text-slate-400 font-black text-[10px] uppercase tracking-widest">Memuat data peserta...</p>
          </div>
        ) : peserta.length === 0 ? (
          <div className="text-center py-24 rounded-2xl sm:rounded-[2rem] border border-dashed border-slate-200 bg-slate-50/50">
            <Users className="w-16 h-16 mx-auto text-slate-200 mb-4" />
            <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Tidak Ada Peserta</h3>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Belum ada peserta terdaftar pada jalur ini.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {selectedIds.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/50 px-6 py-4 shadow-lg shadow-rose-100 animate-in fade-in slide-in-from-bottom-2 gap-4">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-white border border-rose-100 flex items-center justify-center shadow-sm">
                        <XCircle className="w-5 h-5 text-rose-500" />
                    </div>
                    <p className="text-xs sm:text-sm font-black text-rose-900 uppercase tracking-tight">
                        {selectedIds.length} Peserta dipilih untuk ditolak
                    </p>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Button
                    variant="ghost"
                    onClick={() => setSelectedIds([])}
                    className="flex-1 sm:flex-none text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-900 h-10 rounded-xl"
                    disabled={bulkRejecting}
                  >
                    Batalkan
                  </Button>
                  <Button
                    onClick={handleBulkReject}
                    disabled={bulkRejecting}
                    className="flex-1 sm:flex-none rounded-xl bg-rose-600 px-8 h-10 text-[10px] font-black uppercase tracking-widest text-white hover:bg-rose-700 shadow-lg shadow-rose-200 active:scale-95 transition-all"
                  >
                    {bulkRejecting ? "Proses..." : "Tolak Massal"}
                  </Button>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden p-4 sm:p-8">
                <DataTable
                    columns={columns}
                    data={peserta as any}
                    searchKey="nama"
                    searchPlaceholder="Cari nama peserta..."
                    onRowSelectionChange={(ids) => setSelectedIds(ids.map(id => Number(id)))}
                    getRowId={(row) => String(row.id)}
                />
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
