"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { columns, Notifikasi } from "./columns";
import {
  Bell,
  RefreshCw,
  Inbox,
  ShieldAlert,
  ArrowLeft,
  CheckSquare,
  Trash2,
  Filter
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatsCard } from "@/components/dashboard/stats-card";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export const dynamic = "force-dynamic";

export default function AdminSekolahNotifikasi() {
  const { token, admin } = useAdminAuth();
  const router = useRouter();
  const [notifikasi, setNotifikasi] = useState<Notifikasi[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const fetchNotifikasi = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const sekolahId = (admin as any)?.sekolah_id;
      const url = getApiUrl(`/api/v1/admin/sekolah/notifikasi?sekolah_id=${sekolahId || ""}`);
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const json = await res.json();
        setNotifikasi(json.data || []);
      }
    } catch {
      toast.error("Gagal memuat notifikasi");
    } finally {
      setLoading(false);
    }
  }, [token, admin]);

  useEffect(() => {
    fetchNotifikasi();
  }, [fetchNotifikasi]);

  const filtered = useMemo(() => {
    if (activeFilter === "ALL") return notifikasi;
    return notifikasi.filter(n => n.tipe === activeFilter);
  }, [activeFilter, notifikasi]);

  const stats = useMemo(() => ({
    total: notifikasi.length,
    unread: notifikasi.filter(n => !n.is_read).length,
    kuota: notifikasi.filter(n => n.tipe === "KUOTA").length,
    update: notifikasi.filter(n => ["DITERIMA", "DITOLAK", "REVISI", "PENDING"].includes(n.tipe)).length,
  }), [notifikasi]);

  const handleMarkRead = async (ids: string[]) => {
    toast.promise(
      new Promise((resolve) => setTimeout(resolve, 800)),
      {
        loading: "Memperbarui status...",
        success: () => {
          setNotifikasi(prev => prev.map(n => 
            ids.includes(n.id.toString()) ? { ...n, is_read: true } : n
          ));
          setSelectedIds([]);
          return `Berhasil memperbarui ${ids.length} notifikasi`;
        },
        error: "Gagal memperbarui status",
      }
    );
  };

  const selectedCount = selectedIds.length;

  return (
    <AdminLayout
      title="Pusat Pemberitahuan"
      description="Kelola seluruh notifikasi sistem dan status pendaftaran peserta secara terpusat"
    >
      <div className="space-y-6 pb-20">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()} className="h-10 w-10 rounded-xl shrink-0 border-slate-200">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">Kotak Masuk</h1>
              <p className="text-xs sm:text-sm font-bold text-slate-400 mt-1 uppercase tracking-tight flex items-center gap-2">
                <Bell className="h-3.5 w-3.5 text-blue-600" />
                Notifikasi sistem & status pendaftaran
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
             <Button 
                variant="outline" 
                onClick={() => handleMarkRead(notifikasi.filter(n => !n.is_read).map(n => n.id.toString()))}
                disabled={stats.unread === 0 || loading}
                className="h-12 sm:h-10 flex-1 sm:flex-none rounded-xl font-black text-xs uppercase tracking-widest gap-2 border-slate-200 bg-white shadow-sm"
             >
                <CheckSquare className="h-4 w-4 text-emerald-600" />
                Baca Semua
             </Button>
             <Button
               variant="outline"
               onClick={fetchNotifikasi}
               disabled={loading}
               className="h-12 sm:h-10 flex-1 sm:flex-none rounded-xl font-black text-xs uppercase tracking-widest gap-2 border-slate-200 bg-white shadow-sm"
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
            icon={Inbox}
            description="Pesan Masuk"
          />
          <StatsCard
            title="Baru"
            value={String(stats.unread)}
            icon={Bell}
            color="emerald"
            description="Belum Dibaca"
          />
          <StatsCard
            title="Kuota"
            value={String(stats.kuota)}
            icon={ShieldAlert}
            color="purple"
            description="Limit Tercapai"
          />
          <StatsCard
            title="Update"
            value={String(stats.update)}
            icon={RefreshCw}
            color="blue"
            description="Status Berkas"
          />
        </div>

        {/* Filter & Bulk Actions Bar */}
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
          <div className="bg-slate-100/50 p-1 rounded-2xl border border-slate-200 overflow-x-auto no-scrollbar shadow-sm">
            <div className="flex items-center min-w-max">
                {[
                  { key: "ALL", label: "Semua" },
                  { key: "PENDING", label: "Pending" },
                  { key: "REVISI", label: "Revisi" },
                  { key: "DITERIMA", label: "Diterima" },
                  { key: "DITOLAK", label: "Ditolak" },
                  { key: "KUOTA", label: "Kuota" },
                ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveFilter(tab.key)}
                  className={`px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-300 ${
                    activeFilter === tab.key
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-200 border border-blue-500"
                      : "text-slate-400 hover:text-slate-600"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {selectedCount > 0 && (
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-blue-50 border border-blue-200 px-4 py-3 sm:py-2.5 rounded-2xl animate-in fade-in slide-in-from-bottom-2 shadow-sm shadow-blue-100/50">
              <span className="text-xs font-black text-blue-700 uppercase tracking-widest">{selectedCount} Dipilih</span>
              <div className="flex gap-2 w-full sm:w-auto">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => handleMarkRead(selectedIds)}
                  className="flex-1 sm:flex-none h-10 rounded-xl text-xs font-black uppercase tracking-widest text-blue-600 hover:bg-blue-100"
                >
                  <CheckSquare className="h-4 w-4 mr-2" /> Baca
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => {
                    setNotifikasi(prev => prev.filter(n => !selectedIds.includes(n.id.toString())));
                    setSelectedIds([]);
                    toast.success(`Berhasil menghapus ${selectedIds.length} notifikasi`);
                  }}
                  className="flex-1 sm:flex-none h-10 rounded-xl text-xs font-black uppercase tracking-widest text-rose-600 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4 mr-2" /> Hapus
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Table Container */}
        <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-8">
            {loading ? (
              <div className="text-center py-40 flex flex-col items-center gap-6">
                <div className="h-14 w-14 animate-spin rounded-full border-b-2 border-blue-600 opacity-20" />
                <p className="text-slate-400 font-black uppercase tracking-widest text-[10px]">Menyinkronkan Pemberitahuan...</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-32 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200">
                <Inbox className="h-16 w-16 sm:h-24 sm:w-24 text-slate-200 mx-auto mb-6 sm:mb-8" />
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tighter mb-2">Kotak Masuk Kosong</h3>
                <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-widest max-w-sm mx-auto">Tidak ada pemberitahuan baru ditemukan.</p>
              </div>
            ) : (
              <div className="space-y-6">
                <DataTable
                  columns={columns}
                  data={filtered}
                  searchKey="judul"
                  searchPlaceholder="Cari pesan..."
                  onRowSelectionChange={setSelectedIds}
                  getRowId={(row: Notifikasi) => row.id.toString()}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
