"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import Link from "next/link";
import {
  RefreshCw,
  Loader2,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  FileSpreadsheet,
  FileType,
  Eye,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { StatsCard } from "@/components/dashboard/stats-card";
import { DataTable } from "@/components/data-table/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

interface LaporanPeserta {
  id: number;
  no_pendaftaran: string;
  nama: string;
  nama_lengkap?: string;
  nik: string;
  jenis_kelamin?: string;
  jalur: string;
  nama_jalur?: string;
  pilihan_sekolah?: number;
  status_berkas: string;
  catatan_berkas?: string;
  verified_by?: string;
  kelurahan?: string;
  kecamatan?: string;
  updated_at: string;
  created_at: string;
}

export default function AdminSekolahLaporan() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [data, setData] = useState<LaporanPeserta[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const fetchLaporan = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah/peserta/verified"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setData(json.data || []);
      }
    } catch {
      toast.error("Gagal memuat data laporan");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchLaporan();
  }, [fetchLaporan]);

  const stats = useMemo(() => {
    const total = data.length;
    const diterima = data.filter(d => ["DITERIMA", "APPROVED"].includes((d.status_berkas || "").toUpperCase())).length;
    const ditolak = data.filter(d => ["DITOLAK", "REJECTED"].includes((d.status_berkas || "").toUpperCase())).length;
    const pending = total - diterima - ditolak;
    return { total, diterima, ditolak, pending };
  }, [data]);

  const handleExport = async (format: "csv" | "excel") => {
    setExporting(format);
    try {
      const url = getApiUrl(`/api/v1/admin/sekolah/export?format=${format}`);
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `laporan-peserta-${new Date().toISOString().slice(0, 10)}.${format === "csv" ? "csv" : "xlsx"}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);
      toast.success(`Laporan ${format.toUpperCase()} berhasil diunduh`);
    } catch {
      toast.error("Gagal mengekspor data");
    } finally {
      setExporting(null);
    }
  };

  const columns: ColumnDef<LaporanPeserta>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          aria-label="Pilih semua"
          className="rounded-md border-slate-300"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(v) => row.toggleSelected(!!v)}
          aria-label="Pilih baris"
          className="rounded-md border-slate-300"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "no_pendaftaran",
      header: "Registrasi",
      cell: ({ row }) => {
        const tgl = row.original.created_at
          ? new Date(row.original.created_at).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
          : "—";
        return (
          <div className="flex flex-col min-w-[120px]">
            <span className="font-mono text-xs font-bold text-slate-700 uppercase">
              {row.original.no_pendaftaran || "—"}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">{tgl}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "nama",
      header: "Identitas Peserta",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex items-center gap-3 min-w-[200px]">
            <div className="h-9 w-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 font-bold text-xs shrink-0">
              {(item.nama || item.nama_lengkap || "?").charAt(0).toUpperCase()}
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-slate-900 text-sm leading-tight">
                {item.nama || item.nama_lengkap || "—"}
              </span>
              <span className="text-[10px] text-slate-400 mt-0.5">NIK: {item.nik || "—"}</span>
              {item.jenis_kelamin && (
                <span className="text-[10px] text-slate-400">{item.jenis_kelamin}</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "jalur",
      header: "Jalur",
      cell: ({ row }) => {
        const jalur = row.original.jalur || row.original.nama_jalur;
        if (!jalur) return <span className="text-slate-300 text-xs">—</span>;
        return (
          <Badge variant="outline" className="text-[9px] font-bold uppercase px-2 py-0.5 bg-blue-50 border-blue-100 text-blue-700 w-fit">
            {jalur}
          </Badge>
        );
      },
    },
    {
      accessorKey: "pilihan_sekolah",
      header: "Pilihan",
      cell: ({ row }) => {
        const p = row.original.pilihan_sekolah;
        if (!p || p === 0) return <span className="text-slate-300 text-xs">—</span>;
        const colors: Record<number, string> = {
          1: "bg-violet-50 border-violet-200 text-violet-700",
          2: "bg-orange-50 border-orange-200 text-orange-700",
          3: "bg-slate-50 border-slate-200 text-slate-600",
        };
        return (
          <Badge variant="outline" className={`text-[10px] font-bold px-2 py-0.5 w-fit ${colors[p] ?? colors[3]}`}>
            Pilihan {p}
          </Badge>
        );
      },
    },
    {
      accessorKey: "status_berkas",
      header: "Status",
      cell: ({ row }) => {
        const s = (row.original.status_berkas || "").toUpperCase();
        if (["DITERIMA", "APPROVED"].includes(s)) return (
          <div className="flex items-center gap-1.5 min-w-[110px]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold rounded-lg px-2 py-0.5 hover:bg-emerald-50 shadow-none">
              DITERIMA
            </Badge>
          </div>
        );
        if (["DITOLAK", "REJECTED"].includes(s)) return (
          <div className="flex items-center gap-1.5 min-w-[110px]">
            <XCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />
            <Badge className="bg-rose-50 text-rose-700 border-rose-200 text-[10px] font-bold rounded-lg px-2 py-0.5 hover:bg-rose-50 shadow-none">
              DITOLAK
            </Badge>
          </div>
        );
        if (["TERVERIFIKASI", "APPROVED_BERKAS"].includes(s)) return (
          <div className="flex items-center gap-1.5 min-w-[110px]">
            <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
            <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-bold rounded-lg px-2 py-0.5 hover:bg-indigo-50 shadow-none">
              TERVERIFIKASI
            </Badge>
          </div>
        );
        if (s === "REVISI") return (
          <div className="flex items-center gap-1.5 min-w-[110px]">
            <Clock className="h-3.5 w-3.5 text-orange-500 shrink-0" />
            <Badge className="bg-orange-50 text-orange-700 border-orange-200 text-[10px] font-bold rounded-lg px-2 py-0.5 hover:bg-orange-50 shadow-none">
              REVISI
            </Badge>
          </div>
        );
        return (
          <div className="flex items-center gap-1.5 min-w-[110px]">
            <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-bold rounded-lg px-2 py-0.5 hover:bg-amber-50 shadow-none">
              PENDING
            </Badge>
          </div>
        );
      },
    },
    {
      accessorKey: "catatan_berkas",
      header: "Catatan",
      cell: ({ row }) => {
        const catatan = row.original.catatan_berkas;
        if (!catatan) return <span className="text-slate-300 text-xs italic">—</span>;
        return (
          <p className="text-xs text-slate-600 italic max-w-[180px] line-clamp-2" title={catatan}>
            "{catatan}"
          </p>
        );
      },
    },
    {
      accessorKey: "kelurahan",
      header: "Wilayah",
      cell: ({ row }) => {
        const kel = row.original.kelurahan;
        const kec = row.original.kecamatan;
        if (!kel && !kec) return <span className="text-slate-300 text-xs">—</span>;
        return (
          <div className="flex flex-col min-w-[100px]">
            {kel && <span className="text-xs font-medium text-slate-700">{kel}</span>}
            {kec && <span className="text-[10px] text-slate-400">Kec. {kec}</span>}
          </div>
        );
      },
    },
    {
      accessorKey: "verified_by",
      header: "Petugas",
      cell: ({ row }) => {
        const name = row.original.verified_by || "System";
        return (
          <div className="flex items-center gap-2 min-w-[90px]">
            <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-[9px] font-black text-white shrink-0">
              {name.charAt(0).toUpperCase()}
            </div>
            <span className="text-xs text-slate-600 font-medium">{name}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "updated_at",
      header: "Tgl Proses",
      cell: ({ row }) => {
        const d = row.original.updated_at
          ? new Date(row.original.updated_at).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
          : "—";
        return <span className="text-xs text-slate-500">{d}</span>;
      },
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-slate-600 font-bold border-slate-300 hover:bg-slate-50 text-[10px] uppercase tracking-widest px-3">
          <Link href={`/admin/dashboard/sekolah/peserta/${row.original.id}`}>
            <Eye className="h-3 w-3 mr-1.5" />
            Detail
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <AdminLayout
      title="Rekapitulasi & Laporan"
      description="Data final peserta yang telah melalui proses verifikasi"
    >
      <div className="space-y-6 pb-20">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()} className="h-10 w-10 rounded-xl shrink-0 border-slate-200">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">Rekapitulasi</h1>
              <p className="text-xs sm:text-sm font-bold text-slate-400 mt-1 uppercase tracking-tight">
                Unduh data final untuk administrasi sekolah
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={fetchLaporan}
            disabled={loading}
            className="h-12 sm:h-10 rounded-xl font-black gap-2 border-slate-300 bg-white shadow-sm text-xs uppercase tracking-widest w-full sm:w-auto"
          >
            <RefreshCw className={`h-4 w-4 text-blue-600 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatsCard title="Total" value={String(stats.total)} icon={Users} description="Status" />
          <StatsCard title="Diterima" value={String(stats.diterima)} icon={CheckCircle2} color="emerald" description="Lolos" />
          <StatsCard title="Ditolak" value={String(stats.ditolak)} icon={XCircle} color="purple" description="Gagal" />
          <StatsCard title="Proses" value={String(stats.pending)} icon={Clock} description="Pending" />
        </div>

        {/* Export Toolbar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-[2rem] border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-4">
          <Button
            variant="default"
            onClick={() => handleExport("excel")}
            disabled={!!exporting || data.length === 0}
            className="w-full sm:w-auto rounded-xl font-black gap-2 bg-emerald-600 hover:bg-emerald-700 h-12 sm:h-11 px-8 text-xs uppercase tracking-widest shadow-lg shadow-emerald-100 transition-all active:scale-95"
          >
            {exporting === "excel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
            Export Excel
          </Button>
          <Button
            variant="outline"
            onClick={() => handleExport("csv")}
            disabled={!!exporting || data.length === 0}
            className="w-full sm:w-auto rounded-xl font-black gap-2 border-slate-200 h-12 sm:h-11 px-8 text-xs uppercase tracking-widest shadow-sm transition-all active:scale-95 bg-white"
          >
            {exporting === "csv" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileType className="h-4 w-4 text-blue-600" />}
            Export CSV
          </Button>
          {selectedIds.length > 0 && (
            <span className="text-xs font-black text-blue-600 uppercase tracking-widest sm:ml-auto bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100">
              {selectedIds.length} Baris Terpilih
            </span>
          )}
        </div>

        {/* Table */}
        <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-8">
            {loading ? (
              <div className="text-center py-32 flex flex-col items-center gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
                <p className="text-slate-500 font-black uppercase tracking-widest text-xs">Menyiapkan Laporan...</p>
              </div>
            ) : data.length === 0 ? (
              <div className="text-center py-32 bg-slate-50/50 rounded-[1.5rem] border border-dashed border-slate-200">
                <FileSpreadsheet className="h-16 w-16 text-slate-200 mx-auto mb-4" />
                <h3 className="text-xl font-black text-slate-900 mb-1 uppercase tracking-tight">Data Kosong</h3>
                <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Belum ada peserta terverifikasi.</p>
              </div>
            ) : (
              <DataTable
                columns={columns}
                data={data}
                searchKey="nama"
                searchPlaceholder="Cari nama peserta..."
                getRowId={(row) => String(data.indexOf(row))}
                onRowSelectionChange={setSelectedIds}
              />
            )}
          </div>
        </div>

      </div>
    </AdminLayout>
  );
}
