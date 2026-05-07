"use client";

import { useEffect, useState } from "react";
import {
  Users,
  Clock,
  CheckCircle,
  Plus,
  X,
  Filter,
  Trash2,
  MoreHorizontal,
} from "lucide-react";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { columns, Participant } from "./columns";
import { AdminLayout } from "@/components/admin/admin-layout";
import { StatsCard } from "@/components/dashboard/stats-card";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all";
const labelCls = "block text-xs font-medium text-slate-600 mb-1";

export const dynamic = "force-dynamic";

export default function PesertaSekolahPage() {
  const router = useRouter();
  const { token } = useAdminAuth();
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"pending" | "verified" | "rejected">("pending");
  const [filterJalur, setFilterJalur] = useState<string>("ALL");
  const [filterKelurahan, setFilterKelurahan] = useState<string>("ALL");
  const [filterKecamatan, setFilterKecamatan] = useState<string>("ALL");

  useEffect(() => {
    if (token) {
      fetchParticipants();
    }
  }, [token, activeTab]);

  const fetchParticipants = async () => {
    setLoading(true);
    try {
      const endpoint =
        activeTab === "pending"
          ? "/api/v1/admin/sekolah/peserta/pending"
          : activeTab === "rejected"
            ? "/api/v1/admin/sekolah/peserta/verified?filter=DITOLAK"
            : "/api/v1/admin/sekolah/peserta/verified?filter=DIPROSES";
            
      const res = await fetch(getApiUrl(endpoint), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error(`API Error ${res.status}`);
      }

      const data = await res.json();
      const apiParticipants = data.data || [];

      const mappedParticipants: Participant[] = apiParticipants.map(
        (p: any) => ({
          id: p.id,
          registration_number: p.no_pendaftaran || `REG-${p.id}`,
          full_name: p.nama_lengkap || p.nama || "N/A",
          nik: p.nik || "N/A",
          date_of_birth: p.tanggal_lahir || "",
          gender: p.jenis_kelamin || "N/A",
          phone: p.no_hp || "N/A",
          status: p.status_berkas || "PENDING",
          verification_status: p.status_berkas === "DITERIMA" ? "verified" : "unverified",
          created_at: p.created_at || new Date().toISOString(),
          nama_sekolah1: p.sekolah_pilihan1 || "-",
          nama_sekolah2: p.sekolah_pilihan2 || "-",
          complete_datadiri: p.complete_datadiri,
          complete_perwalian: p.complete_perwalian,
          complete_berkas: p.complete_berkas,
          self_konfirmation: p.self_konfirmasi,
          pilihan_sekolah: p.pilihan_sekolah,
          jalur: p.jalur || "-",
          kelurahan: p.kelurahan || "-",
          kecamatan: p.kecamatan || "-",
          jenjang: p.jenjang || "-",
        })
      );

      setParticipants(mappedParticipants);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleViewParticipant = (participant: Participant) => {
    router.push(`/admin/dashboard/sekolah/peserta/${participant.id}`);
  };

  const handleEditParticipant = (participant: Participant) => {
    router.push(`/admin/dashboard/sekolah/peserta/${participant.id}/edit`);
  };

  const handleDeleteParticipant = async (participantId: string | number) => {
    if (!confirm("Apakah Anda yakin ingin menghapus peserta ini?")) return;
    try {
      const res = await fetch(
        getApiUrl(`api/v1/admin/sekolah/peserta/${participantId}`),
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) {
        fetchParticipants();
      }
    } catch (error) {
      console.error("Delete error:", error);
    }
  };

  const uniqueJalur = Array.from(new Set(participants.map(p => p.jalur).filter(j => j && j !== "-")));
  const uniqueKelurahan = Array.from(new Set(participants.map(p => p.kelurahan).filter(k => k && k !== "-")));
  const uniqueKecamatan = Array.from(new Set(participants.map(p => p.kecamatan).filter(k => k && k !== "-")));

  const filteredParticipants = participants.filter(p => {
    if (filterJalur !== "ALL" && p.jalur !== filterJalur) return false;
    if (filterKelurahan !== "ALL" && p.kelurahan !== filterKelurahan) return false;
    if (filterKecamatan !== "ALL" && p.kecamatan !== filterKecamatan) return false;
    return true;
  });

  return (
    <AdminLayout
      title="Kelola Peserta"
      description="Manajemen data pendaftar dan verifikasi berkas di sekolah Anda"
    >
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatsCard
          title="Total Pendaftar"
          value={String(participants.length)}
          icon={Users}
          description="Pendaftar aktif"
        />
        <StatsCard
          title="Menunggu"
          value={String(participants.filter(p => p.status?.toUpperCase() === "PENDING").length)}
          icon={Clock}
          description="Perlu verifikasi"
        />
        <StatsCard
          title="Diterima"
          value={String(participants.filter(p => p.status?.toUpperCase() === "DITERIMA").length)}
          icon={CheckCircle}
          description="Berkas valid"
        />
        <StatsCard
          title="Ditolak"
          value={String(participants.filter(p => p.status?.toUpperCase() === "DITOLAK").length)}
          icon={X}
          description="Bermasalah"
        />
      </div>

      {/* Tabs */}
      <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-300 mb-6 w-full sm:w-fit overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab("pending")}
          className={`px-4 sm:px-6 py-2 rounded-lg font-bold text-xs sm:text-sm transition-all shrink-0 ${
            activeTab === "pending"
              ? "bg-slate-900 text-white"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          Menunggu Verifikasi
        </button>
        <button
          onClick={() => setActiveTab("verified")}
          className={`px-4 sm:px-6 py-2 rounded-lg font-bold text-xs sm:text-sm transition-all shrink-0 ${
            activeTab === "verified"
              ? "bg-slate-900 text-white"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          Diproses
        </button>
        <button
          onClick={() => setActiveTab("rejected")}
          className={`px-4 sm:px-6 py-2 rounded-lg font-bold text-xs sm:text-sm transition-all shrink-0 ${
            activeTab === "rejected"
              ? "bg-slate-900 text-white"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          Ditolak
        </button>
      </div>

      {/* Table Section */}
      <div className="rounded-xl border border-slate-300 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-col border-b border-slate-300">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 sm:p-6 gap-4">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Daftar Peserta
            </h2>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {selectedIds.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="border-slate-300 font-bold rounded-xl h-10 flex-1 sm:flex-none">
                      Aksi ({selectedIds.length})
                      <MoreHorizontal className="ml-2 h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="rounded-xl border-slate-200 shadow-xl">
                    <DropdownMenuLabel>Pilih Aksi</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-red-600 focus:bg-red-50 cursor-pointer rounded-lg">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Hapus Terpilih
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Button className="bg-blue-600 hover:bg-blue-700 text-white gap-2 font-bold px-6 rounded-xl h-10 flex-1 sm:flex-none">
                <Plus className="h-4 w-4" />
                Tambah
              </Button>
            </div>
          </div>
          
          {/* Filters Bar - Desktop & Mobile */}
          <div className="px-4 sm:px-6 pb-4 sm:pb-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3 sm:p-2">
               <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Filter className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 sm:hidden">Filter:</span>
               </div>
               <div className="grid grid-cols-1 sm:flex sm:items-center gap-3 w-full">
                  <select 
                    value={filterJalur}
                    onChange={(e) => setFilterJalur(e.target.value)}
                    className="bg-white sm:bg-transparent border sm:border-none rounded-lg sm:rounded-none px-3 sm:px-0 text-xs font-bold text-slate-700 outline-none cursor-pointer py-2 sm:py-1.5 focus:ring-0 w-full sm:max-w-[150px] truncate"
                  >
                    <option value="ALL">Semua Jalur</option>
                    {uniqueJalur.map(j => <option key={j as string} value={j as string}>{j as string}</option>)}
                  </select>
                  <div className="hidden sm:block w-px h-4 bg-slate-300"></div>
                  <select 
                    value={filterKelurahan}
                    onChange={(e) => setFilterKelurahan(e.target.value)}
                    className="bg-white sm:bg-transparent border sm:border-none rounded-lg sm:rounded-none px-3 sm:px-0 text-xs font-bold text-slate-700 outline-none cursor-pointer py-2 sm:py-1.5 focus:ring-0 w-full sm:max-w-[150px] truncate"
                  >
                    <option value="ALL">Semua Kelurahan</option>
                    {uniqueKelurahan.map(k => <option key={k as string} value={k as string}>{k as string}</option>)}
                  </select>
                  <div className="hidden sm:block w-px h-4 bg-slate-300"></div>
                  <select 
                    value={filterKecamatan}
                    onChange={(e) => setFilterKecamatan(e.target.value)}
                    className="bg-white sm:bg-transparent border sm:border-none rounded-lg sm:rounded-none px-3 sm:px-0 text-xs font-bold text-slate-700 outline-none cursor-pointer py-2 sm:py-1.5 focus:ring-0 w-full sm:max-w-[150px] truncate"
                  >
                    <option value="ALL">Semua Kecamatan</option>
                    {uniqueKecamatan.map(k => <option key={k as string} value={k as string}>{k as string}</option>)}
                  </select>
               </div>
            </div>
          </div>
        </div>

        <div className="p-0 sm:p-6">
          {loading ? (
            <div className="text-center py-12 flex flex-col items-center gap-2">
               <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
               <p className="text-slate-500 font-bold">Memuat data peserta...</p>
            </div>
          ) : error ? (
            <div className="text-red-500 text-center py-12 font-bold">Error: {error}</div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredParticipants}
              searchKey="full_name"
              searchPlaceholder="Cari nama peserta..."
              onRowSelectionChange={setSelectedIds}
              getRowId={(row) => String(row.id)}
              meta={{
                onViewParticipant: handleViewParticipant,
                onEditParticipant: handleEditParticipant,
                onDeleteParticipant: handleDeleteParticipant,
              }}
            />
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
