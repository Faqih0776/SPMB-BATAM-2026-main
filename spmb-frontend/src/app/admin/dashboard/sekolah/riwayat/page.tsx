"use client";

import { useState, useEffect, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import Link from "next/link";
import {
  History,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  ShieldCheck,
  RefreshCw,
  ArrowLeft,
  Search,
  FileDown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable } from "@/components/data-table/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { StatsCard } from "@/components/dashboard/stats-card";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface RiwayatItem {
  id: number;
  nama: string;
  nama_lengkap?: string;
  no_pendaftaran: string;
  nik?: string;
  jenis_kelamin?: string;
  jalur?: string;
  pilihan_sekolah?: number;
  status_berkas: string;
  catatan_berkas?: string;
  updated_at: string;
  verified_at?: string;
  created_at: string;
  verified_by?: string;
  kelurahan?: string;
  kecamatan?: string;
  jarak_display?: string;
}

export const dynamic = "force-dynamic";

export default function AdminSekolahRiwayat() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [history, setHistory] = useState<RiwayatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"ALL" | "DITERIMA" | "DITOLAK">("ALL");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const fetchHistory = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(
        getApiUrl(`/api/v1/admin/sekolah/riwayat-verifikasi?filter=${activeTab}`),
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.ok) {
        const data = await response.json();
        setHistory(data.data || []);
      }
    } catch (error) {
      toast.error("Gagal memuat riwayat");
    } finally {
      setLoading(false);
    }
  }, [activeTab, token]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleExportCSV = () => {
    const rows = selectedIds.length > 0
      ? history.filter((_, i) => selectedIds.includes(String(i)))
      : history;
    if (rows.length === 0) { toast.error("Tidak ada data untuk diekspor"); return; }
    const headers = ["No Pendaftaran", "Nama", "NIK", "Jenis Kelamin", "Jalur", "Pilihan", "Status", "Catatan", "Kelurahan", "Kecamatan", "Petugas", "Waktu Proses"];
    const csvRows = [
      headers.join(","),
      ...rows.map(r => [
        r.no_pendaftaran, `"${r.nama || r.nama_lengkap || ""}"`, r.nik || "",
        r.jenis_kelamin || "", `"${r.jalur || ""}"`, r.pilihan_sekolah || "",
        r.status_berkas, `"${(r.catatan_berkas || "").replace(/"/g, "'")}"`,
        `"${r.kelurahan || ""}"`, `"${r.kecamatan || ""}"`,
        `"${r.verified_by || ""}"`,
        `"${new Date(r.updated_at || r.created_at).toLocaleString("id-ID")}"`,
      ].join(",")),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `riwayat-verifikasi-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    toast.success(`${rows.length} baris berhasil diekspor`);
  };

  const columns: ColumnDef<RiwayatItem>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Pilih semua"
          className="rounded-md border-slate-300"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Pilih baris"
          className="rounded-md border-slate-300"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "updated_at",
      header: "Waktu Proses",
      cell: ({ row }) => {
        const date = new Date(row.original.updated_at || row.original.verified_at || row.original.created_at);
        return (
          <div className="flex flex-col min-w-[110px]">
            <span className="font-bold text-slate-900 text-sm">
              {date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}
            </span>
            <span className="text-[10px] text-slate-400 flex items-center gap-1 font-medium mt-0.5">
              <Clock className="w-3 h-3 text-blue-500" />
              {date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB
            </span>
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
            <div className="h-9 w-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 font-bold text-xs shrink-0">
              {(item.nama || item.nama_lengkap || "?").charAt(0).toUpperCase()}
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-slate-900 text-sm leading-tight">{item.nama || item.nama_lengkap}</span>
              <span className="text-[10px] font-mono text-slate-400 mt-0.5">{item.no_pendaftaran}</span>
              {item.nik && <span className="text-[10px] text-slate-400 mt-0.5">NIK: {item.nik}</span>}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "jalur",
      header: "Jalur",
      cell: ({ row }) => {
        const jalur = row.original.jalur;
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
      accessorKey: "jarak_display",
      header: "Jarak",
      cell: ({ row }) => {
        const d = row.original.jarak_display;
        if (!d || d === "-") return <span className="text-slate-300 text-[10px]">—</span>;
        return (
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 border border-blue-100 font-mono text-[10px] font-black text-blue-700">
            {d}
          </div>
        );
      },
    },
    {
      accessorKey: "status_berkas",
      header: "Status",
      cell: ({ row }) => {
        const status = String(row.original.status_berkas || "").toUpperCase();
        if (["DITERIMA", "APPROVED"].includes(status)) return (
          <Badge className="bg-emerald-500 text-white border-emerald-600 text-[9px] font-black uppercase shadow-sm">
            DITERIMA
          </Badge>
        );
        if (["TERVERIFIKASI"].includes(status)) return (
          <Badge className="bg-blue-500 text-white border-blue-600 text-[9px] font-black uppercase shadow-sm">
            VERIFIED
          </Badge>
        );
        if (status === "REVISI") return (
          <Badge className="bg-violet-500 text-white border-violet-600 text-[9px] font-black uppercase shadow-sm">
            REVISI
          </Badge>
        );
        if (["DITOLAK", "REJECTED"].includes(status)) return (
          <Badge className="bg-rose-500 text-white border-rose-600 text-[9px] font-black uppercase shadow-sm">
            DITOLAK
          </Badge>
        );
        return <Badge className="bg-amber-500 text-white border-amber-600 text-[9px] font-black uppercase shadow-sm">PENDING</Badge>;
      },
    },
    {
      accessorKey: "catatan_berkas",
      header: "Catatan",
      cell: ({ row }) => {
        const catatan = row.original.catatan_berkas;
        if (!catatan) return <span className="text-slate-300 text-xs italic">—</span>;
        return (
          <div className="max-w-[200px]">
            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 italic" title={catatan}>
              "{catatan}"
            </p>
          </div>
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
      cell: ({ row }) => (
        <div className="flex items-center gap-2 min-w-[100px]">
          <div className="h-7 w-7 rounded-full bg-blue-600 flex items-center justify-center text-[10px] font-black text-white uppercase shadow-sm shrink-0">
            {(row.original.verified_by || "S").charAt(0)}
          </div>
          <span className="text-xs font-semibold text-slate-600">{row.original.verified_by || "System"}</span>
        </div>
      ),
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

  const stats = {
    total: history.length,
    diterima: history.filter(h => String(h.status_berkas).toUpperCase() === "DITERIMA").length,
    ditolak: history.filter(h => String(h.status_berkas).toUpperCase() === "DITOLAK").length,
  };

  return (
    <AdminLayout
      title="Riwayat Verifikasi"
      description="Lacak log aktivitas verifikasi berkas peserta yang telah diproses oleh sekolah"
    >
      <div className="space-y-6 pb-20">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()} className="h-10 w-10 rounded-xl shrink-0 border-slate-200">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">Riwayat Verifikasi</h1>
              <p className="text-xs sm:text-sm font-bold text-slate-400 mt-1 uppercase tracking-tight">
                Arsip digital seluruh keputusan verifikasi administrasi
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleExportCSV}
              disabled={loading || history.length === 0}
              className="h-12 sm:h-10 flex-1 sm:flex-none rounded-xl font-black gap-2 border-slate-200 bg-white hover:bg-slate-50 transition-all text-xs uppercase tracking-widest shadow-sm"
            >
              <FileDown className="h-4 w-4 text-emerald-600" />
              {selectedIds.length > 0 ? `Export (${selectedIds.length})` : "Export"}
            </Button>
            <Button
              variant="outline"
              onClick={fetchHistory}
              disabled={loading}
              className="h-12 sm:h-10 flex-1 sm:flex-none rounded-xl font-black gap-2 border-slate-200 bg-white hover:bg-slate-50 transition-all text-xs uppercase tracking-widest shadow-sm"
            >
              <RefreshCw className={`h-4 w-4 text-blue-600 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatsCard
            title="Total"
            value={String(stats.total)}
            icon={History}
            description="Aktivitas"
          />
          <StatsCard
            title="Diterima"
            value={String(stats.diterima)}
            icon={CheckCircle2}
            color="emerald"
            description="Lolos Berkas"
          />
          <StatsCard
            title="Ditolak"
            value={String(stats.ditolak)}
            icon={XCircle}
            color="purple"
            description="Gagal Berkas"
          />
          <StatsCard
            title="Sistem"
            value="SECURE"
            icon={ShieldCheck}
            description="Monitoring"
          />
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col xl:flex-row gap-4 items-stretch xl:items-center justify-between">
          <div className="flex bg-slate-100/50 p-1 rounded-2xl border border-slate-200 overflow-x-auto no-scrollbar shadow-sm">
            <div className="flex items-center min-w-max">
              {[
                { key: "ALL", label: "Semua" },
                { key: "DITERIMA", label: "Diterima" },
                { key: "DITOLAK", label: "Ditolak" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  className={`px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-300 ${
                    activeTab === tab.key
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-200 border border-blue-500"
                      : "text-slate-400 hover:text-slate-600"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          
          <div className="relative w-full xl:w-96 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
            <input
              type="text"
              placeholder="Cari nama peserta..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-12 pr-4 h-12 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all shadow-sm"
            />
          </div>
        </div>

        {/* Table Container */}
        <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-8">
            {loading ? (
              <div className="text-center py-32 flex flex-col items-center gap-4">
                <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
                <p className="text-slate-400 font-black text-xs uppercase tracking-widest">Menyinkronkan Riwayat...</p>
              </div>
            ) : history.length === 0 ? (
              <div className="text-center py-32 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <History className="h-16 w-16 text-slate-200 mx-auto mb-4" />
                <h3 className="text-lg sm:text-xl font-black text-slate-900 mb-1 uppercase tracking-tight">Belum Ada Data</h3>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-tight">Belum ada aktivitas verifikasi yang diproses.</p>
              </div>
            ) : (
              <DataTable
                columns={columns}
                data={history}
                searchKey="nama"
                searchPlaceholder="Filter nama..."
                getRowId={(row) => String(history.indexOf(row))}
                onRowSelectionChange={setSelectedIds}
              />
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
