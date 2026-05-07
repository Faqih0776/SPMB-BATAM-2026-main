"use client";

import { useState, useEffect, useMemo } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { DataTable } from "@/components/data-table/data-table";
import { columns, Pengaduan } from "./columns";
import { MessageSquare, ChevronRight, RefreshCw, CheckCircle, School, Ticket, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { TicketModal } from "@/components/admin/ticket-modal";
import { CreateTicketModal } from "@/components/admin/create-ticket-modal";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";

export const dynamic = "force-dynamic";

interface SekolahOption {
  id: number;
  nama_sekolah: string;
}

export default function AdminDinasPengaduan() {
  const { token } = useAdminAuth();
  const [data, setData] = useState<Pengaduan[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [sekolahFilter, setSekolahFilter] = useState<number>(0);
  const [sekolahList, setSekolahList] = useState<SekolahOption[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  useEffect(() => {
    if (token) {
      fetchData(0);
      loadSekolahList();
    }
  }, [token]);

  const fetchData = async (skolahId = sekolahFilter) => {
    setLoading(true);
    try {
      const url = skolahId > 0
        ? getApiUrl(`/api/v1/admin/pengaduan?sekolah_id=${skolahId}`)
        : getApiUrl("/api/v1/admin/pengaduan");
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const result = await res.json();
        setData(result.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadSekolahList = async () => {
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const result = await res.json();
        setSekolahList(result.data || result || []);
      }
    } catch { /* silently fail */ }
  };

  const filteredData = useMemo(() => {
    if (activeFilter === "all") return data;
    return data.filter((item) => item.status === activeFilter);
  }, [activeFilter, data]);

  const stats = {
    total: data.length,
    open: data.filter(d => d.status === "OPEN").length,
    responded: data.filter(d => d.status === "RESPONDED").length,
    resolved: data.filter(d => d.status === "RESOLVED").length,
  };

  const handleViewTicket = (id: number) => {
    setSelectedTicketId(id);
    setIsModalOpen(true);
  };

  return (
    <AdminLayout title="Manajemen Pengaduan" description="Kelola laporan dan pengaduan masyarakat melalui sistem tiket terpadu">
      <div className="space-y-6">
        {/* Header with Breadcrumbs */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link href="/admin/dashboard/dinas" className="text-teal-600 hover:text-teal-700 text-xs flex items-center gap-1 font-medium">
                Dashboard <ChevronRight className="h-3 w-3" />
              </Link>
              <span className="text-xs text-slate-400 font-medium">Pengaduan</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Ticket className="h-6 w-6 text-teal-600" />
              Pusat Layanan Pengaduan
            </h1>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setIsCreateOpen(true)} className="gap-2 bg-orange-500 hover:bg-orange-600 text-white">
              <PlusCircle className="h-4 w-4" /> Buat Tiket
            </Button>
            <Button variant="outline" onClick={() => fetchData(sekolahFilter)} disabled={loading} className="gap-2 border-slate-300">
              <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
            </Button>
          </div>
        </div>

        {/* Filters & Tabs */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex gap-1.5 flex-wrap">
            {[
              { key: "all", label: `Semua`, icon: <Ticket className="h-3.5 w-3.5" /> },
              { key: "OPEN", label: `Menunggu`, icon: <Clock className="h-3.5 w-3.5" /> },
              { key: "RESPONDED", label: `Dibalas`, icon: <MessageSquare className="h-3.5 w-3.5" /> },
              { key: "RESOLVED", label: `Selesai`, icon: <CheckCircle className="h-3.5 w-3.5" /> },
            ].map((tab) => (
              <button 
                key={tab.key} 
                onClick={() => setActiveFilter(tab.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  activeFilter === tab.key 
                    ? "bg-slate-900 text-white shadow-md scale-[1.02]" 
                    : "text-slate-500 hover:bg-slate-100 border border-transparent hover:border-slate-200"
                }`}
              >
                {tab.icon}
                {tab.label}
                <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] ${
                   activeFilter === tab.key ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}>
                  {tab.key === "all" ? stats.total : (stats as any)[tab.key.toLowerCase()]}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative w-full md:w-64">
              <School className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <select
                value={sekolahFilter}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSekolahFilter(val);
                  fetchData(val);
                }}
                className="w-full h-10 pl-10 pr-4 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all appearance-none cursor-pointer"
              >
                <option value={0}>Seluruh Wilayah (Dinas)</option>
                {sekolahList.map((s) => (
                  <option key={s.id} value={s.id}>{s.nama_sekolah}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-6">
            {loading ? (
              <div className="py-24 text-center">
                <div className="flex flex-col items-center gap-4">
                  <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent shadow-sm"></div>
                  <p className="text-sm text-slate-500 font-medium">Sinkronisasi data pengaduan...</p>
                </div>
              </div>
            ) : filteredData.length === 0 ? (
               <div className="py-24 text-center bg-slate-50/50 rounded-lg border border-dashed border-slate-300">
                <Ticket className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-slate-800 mb-1">Tidak Ada Tiket</h3>
                <p className="text-slate-500 text-sm">Belum ada laporan pengaduan yang sesuai dengan kriteria filter Anda.</p>
              </div>
            ) : (
              <DataTable
                columns={columns}
                data={filteredData}
                searchKey="nama"
                searchPlaceholder="Cari berdasarkan nama pelapor atau subjek..."
                getRowId={(row: Pengaduan) => String(row.id)}
                meta={{
                  onViewTicket: handleViewTicket
                }}
              />
            )}
          </div>
        </div>
      </div>

      <TicketModal
        ticketId={selectedTicketId}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        token={token || ""}
        onUpdate={() => fetchData(sekolahFilter)}
      />
      <CreateTicketModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        token={token || ""}
        onSuccess={() => fetchData(sekolahFilter)}
      />
    </AdminLayout>
  );
}
