"use client";

import { useEffect, useState } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { authenticatedFetch, safeJsonParse } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";
import { StatsCard } from "@/components/dashboard/stats-card";
import { toast } from "sonner";
import {
  Plus,
  Trash2,
  Megaphone,
  Calendar,
  Settings2,
  RefreshCw,
  Info,
  Edit3,
  MoreHorizontal,
  Power,
  Clock,
  LayoutGrid,
  ShieldAlert,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface JalurOption {
  idjalur: number;
  nama_jalur: string;
  jenjang?: string;
}

interface AnnouncementConfig {
  id?: number;
  jalur_id: number | null;
  jenjang: string;
  is_open: boolean;
  tanggal_kelulusan: string;
  tanggal_diterima: string;
  tanggal_ditolak: string;
  keterangan: string;
  updated_at?: string;
}

const emptyConfig = (jenjang: string = ""): AnnouncementConfig => ({
  jalur_id: null,
  jenjang: jenjang,
  is_open: false,
  tanggal_kelulusan: "",
  tanggal_diterima: "",
  tanggal_ditolak: "",
  keterangan: "",
});

export const dynamic = "force-dynamic";

export default function PengumumanKepalaSekolahPage() {
  const { token, admin } = useAdminAuth();
  const [configs, setConfigs] = useState<AnnouncementConfig[]>([]);
  const [jalurList, setJalurList] = useState<JalurOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<AnnouncementConfig>(emptyConfig(admin?.jenjang || ""));
  const [editID, setEditID] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmStep, setConfirmStep] = useState(false);

  const fetchAll = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const cfgRes = await authenticatedFetch(
        "/api/v1/admin/sekolah/announcement-config",
        { method: "GET" },
        token,
      );
      const cfgData = await safeJsonParse<any>(cfgRes);
      if (cfgRes.ok && cfgData?.status) {
        setConfigs(cfgData.data || []);
      } else if (cfgData?.message) {
        toast.error(cfgData.message);
      } else if (!cfgRes.ok) {
        toast.error(`Gagal memuat konfigurasi pengumuman (HTTP ${cfgRes.status})`);
      }

      const jalurRes = await authenticatedFetch(
        "/api/v1/admin/sekolah/jalur",
        { method: "GET" },
        token,
      );
      const jalurData = await safeJsonParse<any>(jalurRes);
      if (jalurRes.ok && jalurData?.status) {
        const rawList: JalurOption[] = jalurData.data || [];

        const seen = new Set<number>();
        const sanitized = rawList
          .filter((j) => j.idjalur != null && Number(j.idjalur) > 0)
          .filter((j) => {
            const id = Number(j.idjalur);
            if (seen.has(id)) return false;
            seen.add(id);
            return true;
          })
          .map((j) => ({ ...j, idjalur: Number(j.idjalur) }));

        setJalurList(sanitized);
      } else if (jalurData?.message) {
        toast.error(jalurData.message);
      } else if (!jalurRes.ok) {
        toast.error(`Gagal memuat daftar jalur (HTTP ${jalurRes.status})`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memuat data";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchAll();
  }, [token]);

  useEffect(() => {
    if (admin?.jenjang && !form.jenjang) {
      setForm(prev => ({ ...prev, jenjang: admin.jenjang || "" }));
    }
  }, [admin?.jenjang]);

  useEffect(() => {
    if (!showForm) return;
    if (editID != null) return;
    if (form.jalur_id != null) return;
    if (jalurList.length === 0) return;
    setForm((prev) => ({ ...prev, jalur_id: jalurList[0].idjalur }));
  }, [showForm, editID, form.jalur_id, jalurList]);

  const handleSave = async () => {
    if (!token) {
      toast.error("Token admin tidak ditemukan. Silakan login ulang.");
      return;
    }
    if (form.jalur_id == null) {
      toast.error("Pilih jalur dulu sebelum menyimpan pengumuman.");
      return;
    }
    setSaving(true);
    try {
      const endpoint = editID
        ? `/api/v1/admin/sekolah/announcement-config/${editID}`
        : "/api/v1/admin/sekolah/announcement-config";
      const method = editID ? "PUT" : "POST";
      
      // Force jenjang from admin if it's a school admin
      const payload = { 
        ...form, 
        id: editID ?? undefined,
        jenjang: admin?.jenjang || form.jenjang 
      };

      const res = await authenticatedFetch(endpoint, {
        method,
        body: JSON.stringify(payload),
      }, token);

      const data = await safeJsonParse<any>(res);
      if (res.ok && data?.status) {
        toast.success("Konfigurasi pengumuman berhasil disimpan");
        setShowForm(false);
        setConfirmStep(false);
        setForm(emptyConfig(admin?.jenjang || ""));
        setEditID(null);
        fetchAll();
      } else {
        toast.error(data?.message || `Gagal menyimpan konfigurasi (HTTP ${res.status})`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Terjadi kesalahan sistem";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) {
      toast.error("Token admin tidak ditemukan. Silakan login ulang.");
      return;
    }
    if (!confirm("Hapus konfigurasi pengumuman ini?")) return;
    try {
      const res = await authenticatedFetch(
        `/api/v1/admin/sekolah/announcement-config/${id}`,
        { method: "DELETE" },
        token,
      );
      const data = await safeJsonParse<any>(res);
      if (res.ok && data?.status) {
        toast.success("Konfigurasi berhasil dihapus");
        fetchAll();
      } else {
        toast.error(data?.message || `Gagal menghapus konfigurasi (HTTP ${res.status})`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menghapus konfigurasi";
      toast.error(message);
    }
  };

  const handleEdit = (cfg: AnnouncementConfig) => {
    setForm({
      jalur_id: cfg.jalur_id,
      jenjang: cfg.jenjang,
      is_open: cfg.is_open,
      tanggal_kelulusan: cfg.tanggal_kelulusan ? cfg.tanggal_kelulusan.substring(0, 10) : "",
      tanggal_diterima: cfg.tanggal_diterima ? cfg.tanggal_diterima.substring(0, 10) : "",
      tanggal_ditolak: cfg.tanggal_ditolak ? cfg.tanggal_ditolak.substring(0, 10) : "",
      keterangan: cfg.keterangan,
    });
    setEditID(cfg.id ?? null);
    setShowForm(true);
  };

  const getJalurName = (id: number | null) =>
    id == null
      ? "Semua Jalur"
      : jalurList.find((j) => j.idjalur === id)?.nama_jalur ?? `Jalur #${id}`;

  const columns: ColumnDef<AnnouncementConfig>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          aria-label="Select all"
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(v) => row.toggleSelected(!!v)}
          aria-label="Select row"
          className="translate-y-[2px]"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "jalur_id",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Jalur Pendaftaran" />,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-bold text-sm uppercase tracking-tight">{getJalurName(row.original.jalur_id)}</span>
          <span className="text-[10px] text-muted-foreground uppercase font-black">{row.original.jenjang || "SEMUA JENJANG"}</span>
        </div>
      ),
    },
    {
      accessorKey: "tanggal_kelulusan",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Tgl Kelulusan" />,
      cell: ({ row }) => (
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-3.5 w-3.5 text-blue-500" />
          {row.original.tanggal_kelulusan ? new Date(row.original.tanggal_kelulusan).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "-"}
        </div>
      ),
    },
    {
      accessorKey: "is_open",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => (
        <Badge variant={row.original.is_open ? "default" : "secondary"} className={row.original.is_open ? "bg-emerald-500 hover:bg-emerald-600 animate-pulse" : ""}>
          {row.original.is_open ? "LIVE / PUBLIK" : "DRAFT / TUTUP"}
        </Badge>
      ),
    },
    {
      accessorKey: "keterangan",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Keterangan" />,
      cell: ({ row }) => (
        <div className="max-w-[200px] truncate text-xs font-medium" title={row.original.keterangan}>
          {row.original.keterangan || "-"}
        </div>
      ),
    },
    {
      accessorKey: "updated_at",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Terakhir Diubah" />,
      cell: ({ row }) => (
        <div className="text-xs text-muted-foreground">
          {row.original.updated_at ? new Date(row.original.updated_at).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-"}
        </div>
      ),
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Aksi</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => handleEdit(row.original)}>
              <Edit3 className="mr-2 h-4 w-4" /> Edit Konfigurasi
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleDelete(Number(row.original.id))} className="text-red-600">
              <Trash2 className="mr-2 h-4 w-4" /> Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  if (admin?.role !== "kepala_sekolah") {
    return (
      <AdminLayout title="Akses Terbatas" description="Menu pengumuman hanya tersedia untuk Kepala Sekolah">
        <div className="flex flex-col items-center justify-center py-32 text-center px-10">
          <div className="h-20 w-20 rounded-full bg-slate-100 flex items-center justify-center mb-6">
            <ShieldAlert className="h-10 w-10 text-red-500" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 mb-2 uppercase tracking-tight">Otoritas Tidak Cukup</h2>
          <p className="text-slate-500 max-w-sm font-medium leading-relaxed">
            Pengaturan pengumuman kelulusan hanya dapat dikelola oleh Kepala Sekolah.
          </p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Manajemen Pengumuman"
      description="Atur jadwal kelulusan dan pengumuman hasil seleksi per jalur pendaftaran"
    >
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Total Config" value={String(configs.length)} icon={Settings2} description="Konfigurasi aktif" />
          <StatsCard title="Status Publik" value={String(configs.filter(c => c.is_open).length)} icon={Megaphone} description="Pengumuman dibuka" />
          <StatsCard title="Jenjang" value={admin?.jenjang || "SEMUA"} icon={LayoutGrid} description="Otomatis terdeteksi" />
          <StatsCard title="Tahun Ajaran" value="2024/2025" icon={Calendar} description="Periode aktif" />
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-start gap-4 shadow-sm shadow-blue-50">
          <Info className="h-5 w-5 text-blue-500 mt-0.5 shrink-0" />
          <div className="text-sm text-blue-800">
            <p className="font-bold mb-1">Deteksi Jenjang Otomatis</p>
            <p className="opacity-80">Sistem mendeteksi sekolah Anda adalah jenjang <strong>{admin?.jenjang || "-"}</strong>. Konfigurasi pengumuman akan otomatis mengikuti jenjang tersebut tanpa perlu dipilih manual.</p>
          </div>
        </div>

        {/* Table Container */}
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b p-4 sm:p-6 gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-semibold">Daftar Konfigurasi</h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Atur jadwal buka/tutup pengumuman per jalur seleksi
              </p>
            </div>
            <Button onClick={() => { setForm(emptyConfig(admin?.jenjang || "")); setEditID(null); setShowForm(true); }} className="gap-2 w-full sm:w-auto">
              <Plus className="h-4 w-4" />
              Tambah Konfigurasi
            </Button>
          </div>
          <div className="p-0 sm:p-6">
            {loading ? (
              <div className="py-12 text-center flex flex-col items-center gap-4">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                <p className="text-sm text-muted-foreground">Menyelaraskan data...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <DataTable
                  columns={columns}
                  data={configs}
                  searchKey="keterangan"
                  searchPlaceholder="Cari keterangan..."
                  onRowSelectionChange={setSelectedIds}
                  getRowId={(row) => String(row.id)}
                />
              </div>
            )}
          </div>
        </div>

        {/* Warning Section */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 shadow-sm shadow-amber-50">
          <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-white flex items-center justify-center shadow-sm border border-amber-100 shrink-0">
            <ShieldAlert className="h-5 w-5 sm:h-6 sm:w-6 text-amber-500" />
          </div>
          <div>
            <h4 className="font-bold text-amber-900 leading-tight mb-1">Penting: Publikasi Hasil</h4>
            <p className="text-amber-700 text-xs leading-relaxed">
              Mengaktifkan status <span className="font-black">"PUBLIK"</span> akan membuat hasil seleksi dapat dilihat oleh pendaftar. Pastikan data verifikasi telah final sebelum membuka pengumuman.
            </p>
          </div>
        </div>
      </div>

      {/* Dialog Config Form */}
      <Dialog open={showForm} onOpenChange={(v) => { setShowForm(v); if (!v) setConfirmStep(false); }}>
        <DialogContent className="max-w-xl w-[95vw] rounded-2xl sm:rounded-3xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                <Megaphone className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white" />
              </div>
              {editID ? "Edit Konfigurasi" : "Tambah Konfigurasi Baru"}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Tentukan jadwal pengumuman dan pesan untuk pendaftar di jenjang <strong>{admin?.jenjang || form.jenjang}</strong>.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 sm:space-y-5 py-2 sm:py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Jalur Pendaftaran</Label>
                <Select
                  value={form.jalur_id == null ? "" : String(form.jalur_id)}
                  onValueChange={(v) => setForm({ ...form, jalur_id: v ? Number(v) : null })}
                >
                  <SelectTrigger className="h-10 sm:h-11 rounded-xl">
                    <SelectValue placeholder={loading ? "Memuat..." : "Pilih Jalur"} />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-200 z-[200]">
                    {jalurList.length > 0 ? (
                      jalurList.map((j) => (
                        <SelectItem key={j.idjalur} value={String(j.idjalur)}>
                          {j.nama_jalur} {j.jenjang ? `(${j.jenjang})` : ""}
                        </SelectItem>
                      ))
                    ) : (
                      <div className="p-2 text-xs text-muted-foreground text-center">
                        {loading ? "Sedang memuat data..." : `Tidak ada jalur yang ditemukan`}
                      </div>
                    )}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status Pengumuman</Label>
                <div className="flex items-center justify-between h-10 sm:h-11 px-4 border rounded-xl bg-slate-50">
                  <span className="text-xs sm:text-sm font-bold">{form.is_open ? "DIBUKA" : "DITUTUP"}</span>
                  <Switch
                    checked={form.is_open}
                    onCheckedChange={(v) => setForm({ ...form, is_open: v })}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Tgl Kelulusan</Label>
                <Input
                  type="date"
                  value={form.tanggal_kelulusan}
                  onChange={(e) => setForm({ ...form, tanggal_kelulusan: e.target.value })}
                  className="rounded-xl h-10 sm:h-11 text-xs sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Daftar Ulang</Label>
                <Input
                  type="date"
                  value={form.tanggal_diterima}
                  onChange={(e) => setForm({ ...form, tanggal_diterima: e.target.value })}
                  className="rounded-xl h-10 sm:h-11 text-xs sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Tgl Berakhir</Label>
                <Input
                  type="date"
                  value={form.tanggal_ditolak}
                  onChange={(e) => setForm({ ...form, tanggal_ditolak: e.target.value })}
                  className="rounded-xl h-10 sm:h-11 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Catatan / Keterangan</Label>
              <Input
                value={form.keterangan}
                onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                placeholder="cth: Bawa dokumen asli saat daftar ulang"
                className="rounded-xl h-10 sm:h-11 text-xs sm:text-sm"
              />
            </div>
          </div>

          {confirmStep ? (
            <div className="border-t pt-4 space-y-3">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
                <p className="font-bold mb-1">Konfirmasi Simpan</p>
                <p>Jalur: <strong>{getJalurName(form.jalur_id)}</strong> — Status: <strong>{form.is_open ? "PUBLIK" : "DRAFT"}</strong></p>
                {form.is_open && (
                  <p className="mt-1 text-amber-600 font-semibold">Pengumuman akan langsung terlihat oleh pendaftar!</p>
                )}
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setConfirmStep(false)} className="rounded-xl">Kembali</Button>
                <Button onClick={handleSave} disabled={saving} className="rounded-xl px-8 bg-blue-600 hover:bg-blue-700 font-bold">
                  {saving ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : null}
                  Ya, Simpan
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <DialogFooter>
              <Button variant="ghost" onClick={() => setShowForm(false)} className="rounded-xl">Batal</Button>
              <Button
                onClick={() => {
                  if (form.jalur_id == null) {
                    toast.error("Pilih jalur dulu sebelum menyimpan pengumuman.");
                    return;
                  }
                  setConfirmStep(true);
                }}
                disabled={saving}
                className="rounded-xl px-8 bg-blue-600 hover:bg-blue-700 font-bold"
              >
                <Plus className="h-4 w-4 mr-2" />
                {editID ? "Perbarui Konfigurasi" : "Simpan Konfigurasi"}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
