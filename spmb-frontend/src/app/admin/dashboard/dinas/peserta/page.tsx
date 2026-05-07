"use client";

import { useEffect, useState } from "react";
import {
  Users,
  Clock,
  Building2,
  MoreHorizontal,
  Trash2,
  CheckCircle,
  Plus,
  X,
  Filter,
} from "lucide-react";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { columns, Participant } from "./columns";
import { AdminLayout } from "@/components/admin/admin-layout";
import { StatsCard } from "@/components/dashboard/stats-card";
import { useRouter, useSearchParams } from "next/navigation";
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

const EMPTY_FORM = {
  nik: "",
  nisn: "",
  nama_lengkap: "",
  nama_panggilan: "",
  tanggal_lahir: "",
  jenis_kelamin: "L",
  jenjang: "SMP",
  phone: "",
  email: "",
  password: "",
  alamat: "",
};

export default function DataPesertaPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetMode = searchParams.get("mode") === "reset-password";
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [jenjangFilter, setJenjangFilter] = useState<string>("SD");
  const [kecamatanFilter, setKecamatanFilter] = useState<string>("all");
  const [resetTarget, setResetTarget] = useState<Participant | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resettingPassword, setResettingPassword] = useState(false);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ ...EMPTY_FORM });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    fetchParticipants();
  }, [jenjangFilter]);

  const sekolahIdQuery = Number(searchParams.get("sekolah_id") || searchParams.get("id_sekolah") || 0) || 0;
  const jalurIdQuery =
    Number(searchParams.get("jalur_id") || 0) ||
    Number(searchParams.get("jalur") || 0) ||
    0;

  const jenjangQuery = String(searchParams.get("jenjang") || "").toUpperCase();
  useEffect(() => {
    if (jenjangQuery === "SD" || jenjangQuery === "SMP") {
      setJenjangFilter(jenjangQuery);
    }
  }, [jenjangQuery]);

  const fetchParticipants = async () => {
    try {
      let token = localStorage.getItem("admin_token");
      if (!token) throw new Error("No token available");

      const params = new URLSearchParams({
        jenjang: jenjangFilter,
        limit: "1000",
      });
      if (sekolahIdQuery > 0) params.set("sekolah_id", String(sekolahIdQuery));
      if (jalurIdQuery > 0) params.set("jalur_id", String(jalurIdQuery));

      const res = await fetch(
        getApiUrl(`api/v1/admin/dinas/peserta?${params.toString()}`),
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!res.ok) {
        const errorText = await res.text();
        setError(`API Error ${res.status}: ${errorText}`);
        setLoading(false);
        return;
      }

      const data = await res.json();
      const apiParticipants = data.data || [];

      const mappedParticipants: Participant[] = apiParticipants.map(
        (p: any) => {
          const jenjang = p.no_pendaftaran?.includes("SD")
            ? "SD"
            : p.no_pendaftaran?.includes("SMP")
              ? "SMP"
              : "SD";

          const schoolInfo =
            p.nama_sekolah1 || p.nama_sekolah2
              ? `P1: ${p.nama_sekolah1 || "Belum dipilih"} | P2: ${p.nama_sekolah2 || "Belum dipilih"}`
              : "Belum memilih sekolah";

          const npsnInfo =
            p.npsn1 || p.npsn2
              ? `P1: ${p.npsn1 || "-"} | P2: ${p.npsn2 || "-"}`
              : "N/A";

          // Normalize status to DITERIMA / TERVERIFIKASI / DITOLAK / PENDING
          const rawStatus = (p.status_berkas || "").toUpperCase();
          const status =
            rawStatus === "DITERIMA"
              ? "DITERIMA"
              : rawStatus === "TERVERIFIKASI"
                ? "TERVERIFIKASI"
                : rawStatus === "DITOLAK"
                  ? "DITOLAK"
                  : rawStatus === "APPROVED"
                    ? "DITERIMA" // legacy support
                    : rawStatus === "REJECTED"
                      ? "DITOLAK" // legacy support
                      : "PENDING";

          return {
            id: p.id?.toString() || p.no_pendaftaran,
            registration_number: p.no_pendaftaran || "N/A",
            full_name: p.nama_lengkap?.trim() || "[Nama Belum Diisi]",
            nik: p.nik || "N/A",
            date_of_birth: p.tanggal_lahir || new Date().toISOString(),
            gender: p.jenis_kelamin || "N/A",
            phone: p.no_hp || "N/A",
            email: p.email || undefined,
            address: p.alamat || undefined,
            kecamatan: p.kecamatan || "",
            school_name: schoolInfo,
            school_npsn: npsnInfo,
            jenjang,
            jalur: p.jalur || "",
            status,
            verification_status:
              rawStatus === "DITERIMA" ||
              rawStatus === "TERVERIFIKASI" ||
              (parseInt(String(p.complete_datadiri)) === 1 &&
                parseInt(String(p.complete_perwalian)) === 1 &&
                parseInt(String(p.complete_berkas)) === 1)
                ? "verified"
                : "unverified",
            created_at: p.created_at || new Date().toISOString(),
            sekolah_diterima: p.sekolah_diterima || "",
            jalur_diterima: p.jalur_diterima || "",
            nama_sekolah1: p.nama_sekolah1 || "",
            nama_sekolah2: p.nama_sekolah2 || "",
            complete_datadiri: parseInt(String(p.complete_datadiri ?? 0)),
            complete_perwalian: parseInt(String(p.complete_perwalian ?? 0)),
            complete_berkas: parseInt(String(p.complete_berkas ?? 0)),
            self_konfirmation: parseInt(String(p.self_konfirmation ?? 0)),
            catatan_berkas: p.catatan_berkas || "",
          };
        },
      );

      setParticipants(mappedParticipants);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const handleViewParticipant = (participant: Participant) => {
    router.push(`/admin/dashboard/dinas/peserta/${participant.id}`);
  };
  const handleEditParticipant = (participant: Participant) => {
    router.push(`/admin/dashboard/dinas/peserta/${participant.id}/edit`);
  };
  const handleViewDocument = (participant: Participant) => {
    router.push(`/admin/dashboard/dinas/peserta/${participant.id}/berkas`);
  };

  const handleDeleteParticipant = async (participantId: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus peserta ini?")) return;
    try {
      const res = await fetch(
        getApiUrl(`api/v1/admin/peserta/${participantId}`),
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("admin_token")}`,
          },
        },
      );
      if (res.ok) {
        alert("Peserta berhasil dihapus");
        fetchParticipants();
      } else {
        alert("Gagal menghapus peserta");
      }
    } catch {
      alert("Terjadi kesalahan");
    }
  };

  const handleOpenResetPassword = (participant: Participant) => {
    setResetTarget(participant);
    setNewPassword("");
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    if (newPassword.trim().length < 6) {
      alert("Password minimal 6 karakter");
      return;
    }

    setResettingPassword(true);
    try {
      const token = localStorage.getItem("admin_token");
      const res = await fetch(
        getApiUrl(`api/v1/admin/peserta/${resetTarget.id}/reset-password`),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ new_password: newPassword }),
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.status) {
        throw new Error(data.message || "Gagal reset password");
      }

      alert(`Password peserta ${resetTarget.full_name} berhasil direset`);
      setResetTarget(null);
      setNewPassword("");
    } catch (error) {
      alert(error instanceof Error ? error.message : "Terjadi kesalahan");
    } finally {
      setResettingPassword(false);
    }
  };

  // ── Form handlers ──────────────────────────────────────────────
  const handleFormChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError("");

    try {
      const token = localStorage.getItem("admin_token");
      const res = await fetch(getApiUrl("/api/v1/admin/peserta"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!data.status) {
        setFormError(data.message || "Gagal menambahkan peserta");
        return;
      }

      // Sukses
      setShowModal(false);
      setFormData({ ...EMPTY_FORM });
      setLoading(true);
      await fetchParticipants();
    } catch (err: any) {
      setFormError(err.message || "Terjadi kesalahan");
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <AdminLayout
      title={resetMode ? "Reset Password Peserta" : "Data Peserta"}
      description={
        resetMode
          ? "Cari peserta lalu reset password akun login mereka langsung dari tabel"
          : "Kelola data peserta yang mendaftar dalam sistem"
      }
    >
      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatsCard
          title="Total Peserta"
          value={String(participants.length)}
          icon={Users}
          description="Semua peserta"
        />
        <StatsCard
          title="Terverifikasi"
          value={String(
            participants.filter(
              (p) =>
                p.verification_status === "verified" || p.status === "DITERIMA",
            ).length,
          )}
          icon={CheckCircle}
          description="Berkas lengkap / Diterima"
        />
        <StatsCard
          title="Menunggu"
          value={String(
            participants.filter(
              (p) =>
                p.verification_status === "unverified" &&
                p.status !== "DITERIMA",
            ).length,
          )}
          icon={Clock}
          description="Berkas belum lengkap"
        />
        <StatsCard
          title="Diterima"
          value={String(
            participants.filter((p) => p.status === "DITERIMA").length,
          )}
          icon={Building2}
          description="Status DITERIMA"
        />
      </div>

      {resetMode && (
        <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-sm text-blue-900 shadow-sm">
          <strong>Mode Reset Password Aktif:</strong> pilih peserta dari tabel,
          lalu klik menu <span className="font-semibold">Reset Password</span> untuk mengganti password akun login peserta.
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex items-center justify-between border-b p-6">
          <h2 className="text-xl font-semibold tracking-tight">
            Daftar Peserta
          </h2>
          <div className="flex items-center gap-3">
            {/* Filter Jenjang */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                onClick={() => setJenjangFilter("SD")}
                className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${jenjangFilter === "SD" ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                SD
              </button>
              <button
                onClick={() => setJenjangFilter("SMP")}
                className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${jenjangFilter === "SMP" ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                SMP
              </button>
            </div>

            {/* Filter kecamatan */}
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <select
                value={kecamatanFilter}
                onChange={(e) => setKecamatanFilter(e.target.value)}
                className="pl-9 pr-8 py-2 text-sm border-slate-300 rounded-lg w-48 appearance-none bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer shadow-sm hover:border-slate-300"
              >
                <option value="all">Semua Kecamatan</option>
                {Array.from(
                  new Set(participants.map((p) => p.kecamatan).filter(Boolean)),
                )
                  .sort()
                  .map((kec) => (
                    <option key={kec} value={kec}>
                      {kec}
                    </option>
                  ))}
              </select>
            </div>

            {/* Bulk delete */}
            {!resetMode && selectedIds.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    Aksi Massal ({selectedIds.length})
                    <MoreHorizontal className="ml-2 h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Pilih Aksi</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={async () => {
                      if (
                        !confirm(
                          `Hapus ${selectedIds.length} peserta terpilih?`,
                        )
                      )
                        return;
                      setLoading(true);
                      try {
                        await Promise.allSettled(
                          selectedIds.map((id) =>
                            fetch(getApiUrl(`/api/v1/admin/peserta/${id}`), {
                              method: "DELETE",
                              headers: {
                                Authorization: `Bearer ${localStorage.getItem("admin_token")}`,
                              },
                            }),
                          ),
                        );
                        await fetchParticipants();
                        setSelectedIds([]);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="text-red-600"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Hapus Terpilih
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Tambah Peserta */}
            {!resetMode && (
              <Button
                onClick={() => {
                  setFormError("");
                  setFormData({ ...EMPTY_FORM });
                  setShowModal(true);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
              >
                <Plus className="h-4 w-4" />
                Tambah Peserta
              </Button>
            )}
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="text-center py-12">Memuat data peserta...</div>
          ) : error ? (
            <div className="text-red-500 text-center py-12">Error: {error}</div>
          ) : (
            <DataTable
              columns={columns}
              data={participants.filter(
                (p) =>
                  kecamatanFilter === "all" || p.kecamatan === kecamatanFilter,
              )}
              searchKey="full_name"
              searchPlaceholder="Cari nama peserta..."
              onRowSelectionChange={setSelectedIds}
              getRowId={(row) => String(row.id)}
              meta={{
                onViewParticipant: handleViewParticipant,
                onEditParticipant: handleEditParticipant,
                onViewDocument: handleViewDocument,
                onDeleteParticipant: handleDeleteParticipant,
                onResetPassword: resetMode ? handleOpenResetPassword : undefined,
              }}
            />
          )}
        </div>
      </div>

      {/* ── MODAL TAMBAH PESERTA ── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Tambah Peserta Baru
                </h2>
                <p className="text-xs text-slate-500">
                  Buat akun peserta langsung tanpa proses OTP
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
                  {formError}
                </div>
              )}

              {/* Baris 1: NIK + Jenjang */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>
                    NIK <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="nik"
                    value={formData.nik}
                    onChange={handleFormChange}
                    required
                    maxLength={16}
                    placeholder="16 digit NIK"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Jenjang <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="jenjang"
                    value={formData.jenjang}
                    onChange={handleFormChange}
                    required
                    className={inputCls}
                  >
                    <option value="SD">SD</option>
                    <option value="SMP">SMP</option>
                  </select>
                </div>
              </div>

              {/* NISN (wajib SMP) */}
              {formData.jenjang === "SMP" && (
                <div>
                  <label className={labelCls}>
                    NISN <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="nisn"
                    value={formData.nisn}
                    onChange={handleFormChange}
                    required
                    maxLength={10}
                    placeholder="10 digit NISN"
                    className={inputCls}
                  />
                </div>
              )}

              {/* Baris 2: Nama lengkap + panggilan */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>
                    Nama Lengkap <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="nama_lengkap"
                    value={formData.nama_lengkap}
                    onChange={handleFormChange}
                    required
                    placeholder="Nama lengkap peserta"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Nama Panggilan</label>
                  <input
                    name="nama_panggilan"
                    value={formData.nama_panggilan}
                    onChange={handleFormChange}
                    placeholder="Opsional"
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Baris 3: Tgl lahir + JK */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>
                    Tanggal Lahir <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="tanggal_lahir"
                    value={formData.tanggal_lahir}
                    onChange={handleFormChange}
                    required
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Jenis Kelamin <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="jenis_kelamin"
                    value={formData.jenis_kelamin}
                    onChange={handleFormChange}
                    className={inputCls}
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>

              {/* Baris 4: Phone + Email */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>
                    No. HP / WhatsApp <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="phone"
                    value={formData.phone}
                    onChange={handleFormChange}
                    required
                    placeholder="08xxxxxxxxxx"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleFormChange}
                    placeholder="email@example.com"
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Alamat */}
              <div>
                <label className={labelCls}>
                  Alamat <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="alamat"
                  value={formData.alamat}
                  onChange={handleFormChange}
                  rows={2}
                  required
                  placeholder="Alamat lengkap"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all resize-none"
                />
              </div>

              {/* Password */}
              <div>
                <label className={labelCls}>
                  Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleFormChange}
                  required
                  minLength={6}
                  placeholder="Minimal 6 karakter"
                  className={inputCls}
                />
                <p className="text-xs text-slate-400 mt-1">
                  Password untuk login peserta ke sistem
                </p>
              </div>

              {/* Footer buttons */}
              <div className="flex justify-end gap-3 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-5 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {formLoading ? "Menyimpan..." : "Tambah Peserta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Reset Password Peserta
                </h2>
                <p className="text-xs text-slate-500">
                  {resetTarget.full_name} - {resetTarget.registration_number}
                </p>
              </div>
              <button
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-2 hover:bg-slate-100 transition-colors"
              >
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Password baru akan langsung berlaku untuk akun login peserta.
              </div>

              <div>
                <label className={labelCls}>Password Baru</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  minLength={6}
                  className={inputCls}
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-5 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleResetPassword}
                  disabled={resettingPassword}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {resettingPassword ? "Memproses..." : "Reset Password"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
