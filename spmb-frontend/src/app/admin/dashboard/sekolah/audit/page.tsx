"use client";

import { useState, useEffect, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { DataTable } from "@/components/data-table/data-table";
import { auditLogColumns, AuditLog } from "@/components/admin/audit-log-columns";
import {
  History,
  RefreshCw,
  Search,
  Activity,
  Calendar,
  ClipboardList,
  ShieldCheck,
  ArrowLeft,
  FileDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatsCard } from "@/components/dashboard/stats-card";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export const dynamic = "force-dynamic";

export default function AdminSekolahAudit() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, today: 0, week: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const fetchData = useCallback(
    async (p = 1, f = "") => {
      if (!token) return;
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(p), filter: f });
        const res = await fetch(getApiUrl(`/api/v1/admin/sekolah/audit?${params}`), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const json = await res.json();
          setLogs(json.data || []);
          setTotalPages(json.totalPages ?? 1);
          if (json.stats) setStats(json.stats);
        }
      } catch (e) {
        console.error(e);
        toast.error("Gagal memuat log audit");
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    fetchData(page, filter);
  }, [page, filter, fetchData]);

  const handleExportCSV = () => {
    const rows = selectedIds.length > 0
      ? logs.filter((_, i) => selectedIds.includes(String(i)))
      : logs;
    if (rows.length === 0) { toast.error("Tidak ada data untuk diekspor"); return; }

    const headers = ["ID", "Waktu", "Admin", "Role", "Aksi", "Entity Type", "Entity ID", "Nama Peserta", "Jalur", "Kelurahan", "IP Address", "Detail"];
    const csvRows = [
      headers.join(","),
      ...rows.map(r => {
        const d = new Date(r.created_at).toLocaleString("id-ID");
        const extra = (r as any);
        return [
          r.id, `"${d}"`, `"${r.admin_username}"`, r.admin_role, r.action,
          r.entity_type, r.entity_id,
          `"${extra.nama_peserta || ""}"`, `"${extra.jalur || ""}"`, `"${extra.kelurahan || ""}"`,
          r.ip_address, `"${(r.details || "").replace(/"/g, "'")}"`,
        ].join(",");
      }),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
    toast.success(`${rows.length} baris berhasil diekspor`);
  };

  return (
    <AdminLayout
      title="Audit Trail Sekolah"
      description="Rekam jejak digital seluruh aktivitas administratif untuk transparansi sistem"
    >
      <div className="space-y-6 pb-20">
        
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-slate-100 pb-8">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()} className="h-10 w-10 rounded-xl shrink-0 border-slate-200">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">Audit Trail</h1>
              <p className="text-xs sm:text-sm font-bold text-slate-400 mt-1 uppercase tracking-tight">
                Monitoring aktivitas operator & sistem secara real-time
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-3">
            <Button
              variant="outline"
              onClick={handleExportCSV}
              disabled={loading || logs.length === 0}
              className="h-12 sm:h-10 rounded-xl font-black gap-2 border-slate-200 bg-white hover:bg-slate-50 transition-all text-xs uppercase tracking-widest flex-1 sm:flex-none shadow-sm"
            >
              <FileDown className="h-4 w-4 text-emerald-600" />
              {selectedIds.length > 0 ? `Export (${selectedIds.length})` : "Export"}
            </Button>
            <Button
              variant="outline"
              onClick={() => fetchData(page, filter)}
              disabled={loading}
              className="h-12 sm:h-10 rounded-xl font-black gap-2 border-slate-200 bg-white hover:bg-slate-50 transition-all text-xs uppercase tracking-widest flex-1 sm:flex-none shadow-sm"
            >
              <RefreshCw className={`h-4 w-4 text-blue-600 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Total Log"
            value={String(stats.total)}
            icon={Activity}
            description="Seluruh riwayat"
          />
          <StatsCard
            title="Hari Ini"
            value={String(stats.today)}
            icon={Calendar}
            description="Aksi terbaru"
          />
          <StatsCard
            title="Mingguan"
            value={String(stats.week)}
            icon={ClipboardList}
            description="7 hari terakhir"
          />
          <StatsCard
            title="Sistem"
            value="SECURE"
            icon={ShieldCheck}
            description="Monitoring aktif"
          />
        </div>

        {/* Search Bar */}
        <div className="relative group w-full lg:max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
          <input
            type="text"
            placeholder="Cari operator, aksi, atau entitas..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full pl-12 pr-4 h-12 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all shadow-sm"
          />
        </div>

        {/* Table Container */}
        <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-8">
            {loading ? (
              <div className="text-center py-32 flex flex-col items-center gap-4">
                <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
                <p className="text-slate-500 font-black uppercase tracking-widest text-xs">Memuat Data Audit...</p>
              </div>
            ) : logs.length === 0 ? (
              <div className="text-center py-32 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <History className="h-16 w-16 text-slate-200 mx-auto mb-4" />
                <h3 className="text-lg sm:text-xl font-black text-slate-900 mb-1 uppercase tracking-tight">Riwayat Kosong</h3>
                <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Belum ada aktivitas yang tercatat.</p>
              </div>
            ) : (
              <div className="space-y-6">
                <DataTable
                  columns={auditLogColumns}
                  data={logs}
                  searchKey="action"
                  searchPlaceholder="Filter aksi..."
                  getRowId={(row) => String(logs.indexOf(row))}
                  onRowSelectionChange={setSelectedIds}
                />
                
                {totalPages > 1 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-100 mt-6 gap-4">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">
                      Halaman <span className="text-slate-900">{page}</span> dari {totalPages}
                    </p>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <Button
                        variant="outline"
                        disabled={page <= 1}
                        onClick={() => setPage(p => p - 1)}
                        className="flex-1 sm:flex-none h-10 rounded-xl font-black text-xs uppercase tracking-widest border-slate-200 bg-white shadow-sm"
                      >
                        Sebelumnya
                      </Button>
                      <Button
                        variant="outline"
                        disabled={page >= totalPages}
                        onClick={() => setPage(p => p + 1)}
                        className="flex-1 sm:flex-none h-10 rounded-xl font-black text-xs uppercase tracking-widest border-slate-200 bg-white shadow-sm"
                      >
                        Berikutnya
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
