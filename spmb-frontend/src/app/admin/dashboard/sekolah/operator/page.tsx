"use client";

import { useEffect, useState } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";
import { StatsCard } from "@/components/dashboard/stats-card";
import { toast } from "sonner";
import {
  Users,
  Trash2,
  Plus,
  RefreshCw,
  UserCheck,
  ShieldAlert,
  KeyRound,
  UserCircle,
  MoreHorizontal,
  Power,
  Shield,
  Edit,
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

export const dynamic = "force-dynamic";

interface Operator {
  id: number;
  username: string;
  email: string;
  full_name: string;
  phone: string;
  is_active: boolean;
  created_at: string;
}

export default function OperatorPage() {
  const { admin, token } = useAdminAuth();
  const [operators, setOperators] = useState<Operator[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [resetTarget, setResetTarget] = useState<Operator | null>(null);
  const [editingTarget, setEditingTarget] = useState<Operator | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    full_name: "",
    phone: "",
    is_active: true,
  });

  const fetchOperators = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah/operator"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.status) setOperators(data.data || []);
    } catch {
      toast.error("Gagal memuat data operator");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchOperators();
  }, [token]);

  const openForm = (op?: Operator) => {
    if (op) {
      setEditingTarget(op);
      setForm({
        username: op.username,
        email: op.email,
        password: "",
        full_name: op.full_name,
        phone: op.phone || "",
        is_active: op.is_active,
      });
    } else {
      setEditingTarget(null);
      setForm({
        username: "",
        email: "",
        password: "",
        full_name: "",
        phone: "",
        is_active: true,
      });
    }
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!form.username || !form.email || !form.full_name) {
      toast.error("Username, email, dan nama lengkap wajib diisi");
      return;
    }
    if (!editingTarget && !form.password) {
      toast.error("Password wajib diisi untuk operator baru");
      return;
    }
    setSubmitting(true);
    try {
      const isEdit = !!editingTarget;
      const res = await fetch(
        getApiUrl(
          isEdit
            ? `/api/v1/admin/sekolah/operator/${editingTarget.id}`
            : "/api/v1/admin/sekolah/operator",
        ),
        {
          method: isEdit ? "PUT" : "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: form.username,
            email: form.email,
            full_name: form.full_name,
            phone: form.phone,
            is_active: form.is_active,
            ...(form.password ? { password: form.password } : {}),
          }),
        },
      );
      const data = await res.json();
      if (data.status) {
        toast.success(isEdit ? "Operator berhasil diperbarui" : "Operator berhasil dibuat");
        setShowForm(false);
        setEditingTarget(null);
        setForm({
          username: "",
          email: "",
          password: "",
          full_name: "",
          phone: "",
          is_active: true,
        });
        fetchOperators();
      } else {
        toast.error(data.message || (isEdit ? "Gagal memperbarui operator" : "Gagal membuat operator"));
      }
    } catch {
      toast.error("Terjadi kesalahan");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Hapus operator "${name}"?`)) return;
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/sekolah/operator/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.status) {
        toast.success("Operator berhasil dihapus");
        fetchOperators();
      } else {
        toast.error(data.message || "Gagal menghapus operator");
      }
    } catch {
      toast.error("Terjadi kesalahan");
    }
  };

  const handleToggleStatus = async (op: Operator) => {
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/sekolah/operator/${op.id}`), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ is_active: !op.is_active }),
      });
      if (res.ok) {
        toast.success(`Operator ${op.is_active ? "dinonaktifkan" : "diaktifkan"}`);
        fetchOperators();
      }
    } catch {
      toast.error("Gagal mengubah status");
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget || newPassword.length < 6) {
      toast.error("Password minimal 6 karakter");
      return;
    }
    setResetting(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/sekolah/operator/${resetTarget.id}/reset-password`),
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ new_password: newPassword }),
        }
      );
      if (res.ok) {
        toast.success("Password berhasil direset");
        setResetTarget(null);
        setNewPassword("");
      } else {
        const err = await res.json();
        toast.error(err.message || "Gagal reset password");
      }
    } catch {
      toast.error("Terjadi kesalahan");
    } finally {
      setResetting(false);
    }
  };

  const columns: ColumnDef<Operator>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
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
      accessorKey: "full_name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Nama Lengkap" />,
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white text-xs font-bold">
            {row.original.full_name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-semibold text-sm">{row.original.full_name}</div>
            <div className="text-xs text-muted-foreground font-mono">@{row.original.username}</div>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "email",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Email" />,
      cell: ({ row }) => <div className="text-sm">{row.getValue("email")}</div>,
    },
    {
      accessorKey: "phone",
      header: ({ column }) => <DataTableColumnHeader column={column} title="No. HP" />,
      cell: ({ row }) => (
        <div className="text-sm text-muted-foreground">
          {row.original.phone || "-"}
        </div>
      ),
    },
    {
      accessorKey: "is_active",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => (
        <Badge variant={row.original.is_active ? "default" : "destructive"} className="gap-1">
          <div className={`h-1.5 w-1.5 rounded-full ${row.original.is_active ? "bg-white" : "bg-white"}`} />
          {row.original.is_active ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Terdaftar" />,
      cell: ({ row }) => (
        <div className="text-sm text-muted-foreground">
          {new Date(row.original.created_at).toLocaleDateString("id-ID", {
            day: "2-digit", month: "short", year: "numeric",
          })}
        </div>
      ),
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const op = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Buka menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Aksi</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => openForm(op)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setResetTarget(op); setNewPassword(""); }}>
                <Shield className="mr-2 h-4 w-4" />
                Reset Password
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleToggleStatus(op)}>
                <Power className="mr-2 h-4 w-4" />
                {op.is_active ? "Nonaktifkan" : "Aktifkan"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleDelete(op.id, op.full_name)}
                className="text-red-600"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  if (admin?.role !== "kepala_sekolah") {
    return (
      <AdminLayout
        title="Akses Terbatas"
        description="Hanya Kepala Sekolah yang memiliki wewenang untuk manajemen operator"
      >
        <div className="flex flex-col items-center justify-center py-32 text-center px-10">
          <div className="h-20 w-20 rounded-full bg-red-50 flex items-center justify-center mb-6">
            <ShieldAlert className="h-10 w-10 text-red-500" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 mb-2 uppercase tracking-tight">Akses Ditolak</h2>
          <p className="text-slate-500 max-w-sm font-medium leading-relaxed">
            Halaman Manajemen Operator hanya dapat diakses oleh Kepala Sekolah.
          </p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Manajemen Operator"
      description="Kelola akun dan hak akses staf administrasi sekolah Anda"
    >
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Total Operator" value={String(operators.length)} icon={Users} description="Akun terdaftar" />
          <StatsCard title="Akun Aktif" value={String(operators.filter(o => o.is_active).length)} icon={UserCheck} description="Siap bertugas" />
          <StatsCard title="Nonaktif" value={String(operators.filter(o => !o.is_active).length)} icon={UserCircle} description="Dibekukan" />
          <StatsCard title="Keamanan" value="HIGH" icon={KeyRound} description="Enkripsi aktif" />
        </div>

        {/* Table */}
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b p-4 sm:p-6 gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-semibold">Daftar Operator</h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Total <strong>{operators.length}</strong> operator terdaftar
              </p>
            </div>
            <Button onClick={() => openForm()} className="gap-2 w-full sm:w-auto">
              <Plus className="h-4 w-4" />
              Tambah Operator
            </Button>
          </div>
          <div className="p-0 sm:p-6">
            {loading ? (
              <div className="py-12 text-center flex flex-col items-center gap-4">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                <p className="text-sm text-muted-foreground">Memuat data...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <DataTable
                  columns={columns}
                  data={operators}
                  searchKey="full_name"
                  searchPlaceholder="Cari operator..."
                  onRowSelectionChange={setSelectedIds}
                  getRowId={(row) => String(row.id)}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dialog Tambah Operator */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) setEditingTarget(null); }}>
        <DialogContent className="max-w-md w-[95vw] rounded-2xl sm:rounded-3xl p-4 sm:p-6 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white" />
              </div>
              {editingTarget ? "Edit Operator" : "Tambah Operator Baru"}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              {editingTarget
                ? "Ubah data akun operator sekolah ini."
                : "Daftarkan akun operator untuk membantu proses verifikasi di sekolah ini."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="op_full_name" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Nama Lengkap *</Label>
              <Input
                id="op_full_name"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="cth: Ahmad Dahlan"
                className="h-10 sm:h-11 rounded-xl text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="op_username" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Username *</Label>
              <Input
                id="op_username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="dahlan88"
                className="h-10 sm:h-11 rounded-xl text-sm"
                disabled={!!editingTarget}
              />
            </div>
              <div className="space-y-1.5">
                <Label htmlFor="op_phone" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">No. HP</Label>
                <Input
                  id="op_phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="0812..."
                  className="h-10 sm:h-11 rounded-xl text-sm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="op_email" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Email *</Label>
              <Input
                id="op_email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="ahmad@sekolah.sch.id"
                className="h-10 sm:h-11 rounded-xl text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="op_password" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Password *</Label>
              <Input
                id="op_password"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editingTarget ? "Kosongkan jika tidak ingin ubah" : "Minimal 6 karakter"}
                minLength={editingTarget ? undefined : 6}
                className="h-10 sm:h-11 rounded-xl text-sm"
              />
            </div>
            <div className="flex items-center justify-between space-y-0 rounded-2xl border border-slate-200 px-4 py-3">
              <div className="space-y-0.5">
                <Label htmlFor="op_is_active" className="text-sm font-semibold">
                  Status Aktif
                </Label>
                <p className="text-xs text-muted-foreground">
                  Operator dapat login jika status aktif
                </p>
              </div>
              <Switch
                id="op_is_active"
                checked={form.is_active}
                onCheckedChange={(checked) =>
                  setForm({ ...form, is_active: checked })
                }
              />
            </div>
          </div>
          <DialogFooter className="flex-col-reverse sm:flex-row gap-2 mt-2">
            <Button variant="ghost" onClick={() => setShowForm(false)} className="rounded-xl">Batal</Button>
            <Button onClick={handleSubmit} disabled={submitting} className="gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold px-8">
              {submitting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {submitting ? "Menyimpan..." : editingTarget ? "Simpan Perubahan" : "Daftarkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Reset Password */}
      <Dialog open={!!resetTarget} onOpenChange={(open) => !open && setResetTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset Password Operator</DialogTitle>
            <DialogDescription>
              Reset password untuk <strong>{resetTarget?.full_name}</strong>. Minimal 6 karakter.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="reset_pw">Password Baru</Label>
            <Input
              id="reset_pw"
              type="password"
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>Batal</Button>
            <Button onClick={handleResetPassword} disabled={resetting}>
              {resetting ? "Memproses..." : "Reset Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
