"use client";

import { useState, useEffect, useMemo } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { DataTable } from "@/components/data-table/data-table";
import { columns, Pengaduan } from "./columns";
import {
  MessageSquare,
  RefreshCw,
  CheckCircle,
  Clock,
  AlertCircle,
  Mail,
  Ticket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatsCard } from "@/components/dashboard/stats-card";
import { TicketModal } from "@/components/admin/ticket-modal";
import { CreateTicketModal } from "@/components/admin/create-ticket-modal";
import { PlusCircle } from "lucide-react";

export const dynamic = "force-dynamic";

export default function AdminSekolahPengaduan() {
  const { token } = useAdminAuth();
  const [data, setData] = useState<Pengaduan[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  useEffect(() => {
    if (token) fetchData();
  }, [token]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/pengaduan"), {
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

  const filteredData = useMemo(() => {
    if (activeFilter === "all") return data;
    return data.filter((item) => item.status === activeFilter);
  }, [activeFilter, data]);

  const stats = {
    total: data.length,
    open: data.filter((d) => d.status === "OPEN").length,
    responded: data.filter((d) => d.status === "RESPONDED").length,
    resolved: data.filter((d) => d.status === "RESOLVED").length,
  };

  const handleViewTicket = (id: number) => {
    setSelectedTicketId(id);
    setIsModalOpen(true);
  };

  return (
    <AdminLayout
      title="Layanan Pengaduan"
      description="Kelola masukan, laporan, dan pengaduan dari masyarakat melalui sistem tiket terpadu"
    >
      <div className="space-y-6 sm:space-y-8 pb-20">
        {/* Stats Section */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatsCard
            title="Total"
            value={String(stats.total)}
            icon={Ticket}
            description="Tiket Masuk"
          />
          <StatsCard
            title="Menunggu"
            value={String(stats.open)}
            icon={Clock}
            description="Belum Respon"
          />
          <StatsCard
            title="Dibalas"
            value={String(stats.responded)}
            icon={MessageSquare}
            description="Diskusi Aktif"
          />
          <StatsCard
            title="Selesai"
            value={String(stats.resolved)}
            icon={CheckCircle}
            description="Tiket Ditutup"
          />
        </div>

        {/* Filter & Actions */}
        <div className="flex flex-col xl:flex-row justify-between items-stretch xl:items-center gap-4 sm:gap-6">
          <div className="bg-slate-100/50 p-1 rounded-2xl border border-slate-200 w-full xl:w-auto overflow-x-auto no-scrollbar shadow-sm">
            <div className="flex items-center min-w-max sm:min-w-0">
              {[
                { key: "all", label: "Semua" },
                { key: "OPEN", label: "Menunggu" },
                { key: "RESPONDED", label: "Dibalas" },
                { key: "RESOLVED", label: "Selesai" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveFilter(tab.key)}
                  className={`flex-1 sm:flex-none px-5 sm:px-6 py-2.5 sm:py-2 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-300 ${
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

          <div className="grid grid-cols-2 sm:flex items-center gap-3 w-full xl:w-auto">
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="h-12 sm:h-10 rounded-xl font-black text-xs uppercase tracking-widest gap-2 bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-100 transition-all active:scale-95 flex-1 sm:flex-none"
            >
              <PlusCircle className="h-4 w-4" /> Buat Tiket
            </Button>
            <Button
              variant="outline"
              onClick={fetchData}
              disabled={loading}
              className="h-12 sm:h-10 rounded-xl font-black text-xs uppercase tracking-widest gap-2 border-slate-200 bg-white hover:bg-slate-50 transition-all flex-1 sm:flex-none"
            >
              <RefreshCw className={`h-4 w-4 text-blue-600 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Table Container */}
        <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-8">
            {loading ? (
              <div className="text-center py-20 flex flex-col items-center gap-4">
                <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
                <p className="text-slate-400 font-black text-xs uppercase tracking-widest">Menyusun Data Pengaduan...</p>
              </div>
            ) : filteredData.length === 0 ? (
              <div className="text-center py-20 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <MessageSquare className="h-12 w-12 text-slate-200 mx-auto mb-4" />
                <h3 className="text-base sm:text-lg font-black text-slate-900 mb-1 uppercase tracking-tight">Tidak Ada Pengaduan</h3>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-tight">Belum ada tiket pengaduan di kategori ini.</p>
              </div>
            ) : (
              <DataTable
                columns={columns}
                data={filteredData}
                searchKey="nama"
                searchPlaceholder="Cari pelapor..."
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
        onUpdate={fetchData}
      />
      <CreateTicketModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        token={token || ""}
        onSuccess={fetchData}
      />
    </AdminLayout>
  );
}
