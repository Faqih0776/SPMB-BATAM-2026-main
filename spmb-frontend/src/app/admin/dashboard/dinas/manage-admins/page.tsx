"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Plus,
  Trash2,
  Edit,
  Save,
  X,
  Loader2,
  Mail,
  User,
  Shield,
  MoreHorizontal,
  Activity,
  Power,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";

interface Admin {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: "superadmin" | "dinas" | "sekolah" | "kepala_sekolah";
  sekolah_id?: number | null;
  phone?: string;
  is_active: boolean;
  last_login?: string;
  created_at: string;
  updated_at: string;
}

interface Sekolah {
  id: number;
  nama_sekolah: string;
  jenjang: string;
}

type AdminRole = "superadmin" | "dinas" | "sekolah" | "kepala_sekolah";

export default function DinasManageAdmins() {
  const { token } = useAdminAuth();
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [sekolahs, setSekolahs] = useState<Sekolah[]>([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filterRole, setFilterRole] = useState<string>("ALL");
  const [resetPasswordAdmin, setResetPasswordAdmin] = useState<Admin | null>(
    null,
  );
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importResults, setImportResults] = useState<
    { username: string; success: boolean; error?: string }[] | null
  >(null);
  const [formData, setFormData] = useState<{
    username: string;
    email: string;
    full_name: string;
    password?: string;
    role: AdminRole;
    sekolah_id?: number | null;
    phone?: string;
    is_active: boolean;
  }>({
    username: "",
    email: "",
    full_name: "",
    password: "",
    role: "dinas",
    sekolah_id: undefined,
    phone: undefined,
    is_active: true,
  });

  useEffect(() => {
    if (!token) return;
    fetchAdmins();
    loadSekolahs();
  }, [token]);

  const loadSekolahs = async () => {
    if (!token) return;

    try {
      const res = await fetch(getApiUrl("/api/v1/admin/dinas/sekolah?jenjang=ALL"), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setSekolahs(data.data || []);
      }
    } catch (error) {
      console.error("Error loading sekolahs:", error);
    }
  };

  const fetchAdmins = async () => {
    if (!token) return;

    try {
      setLoading(true);
      const res = await fetch(getApiUrl("/api/v1/admin/dinas/admins"), {
        headers: { Authorization: `Bearer ${token}` },
      });

      const json = await res.json().catch(() => null);
      const adminData = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.admins)
          ? json.admins
          : Array.isArray(json)
            ? json
            : [];

      if (res.ok) {
        setAdmins(adminData);
      } else {
        const message =
          json?.message ||
          (res.status === 403
            ? "Akses ditolak. Pastikan login sebagai admin dinas."
            : "Gagal mengambil data admin");
        alert(message);
      }
    } catch (err) {
      console.error("Error fetching admins:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (admin?: Admin) => {
    if (admin) {
      setEditingId(admin.id);
      setFormData({
        username: admin.username,
        email: admin.email,
        full_name: admin.full_name,
        password: "",
        role: admin.role,
        sekolah_id: admin.sekolah_id,
        phone: admin.phone,
        is_active: admin.is_active,
      });
    } else {
      setEditingId(null);
      setFormData({
        username: "",
        email: "",
        full_name: "",
        password: "",
        role: "dinas",
        sekolah_id: undefined,
        phone: undefined,
        is_active: true,
      });
    }
    setOpenDialog(true);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportLoading(true);
    setImportResults(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(
        getApiUrl("/api/v1/admin/dinas/admins/import-excel"),
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        },
      );
      const data = await res.json();
      if (res.ok) {
        setImportResults(data.data || data.results || []);
        fetchAdmins();
      } else {
        alert("Gagal import: " + (data.message || "Unknown error"));
      }
    } catch (err) {
      alert("Error: " + err);
    } finally {
      setImportLoading(false);
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    if (!formData.username.trim() || !formData.email.trim()) {
      alert("Username dan Email harus diisi");
      return;
    }

    if (!editingId && (!formData.password || !formData.password.trim())) {
      alert("Password harus diisi untuk admin baru");
      return;
    }

    try {
      const method = editingId ? "PUT" : "POST";
      const url = editingId
        ? getApiUrl(`/api/v1/admin/dinas/admins/${editingId}`)
        : getApiUrl("/api/v1/admin/dinas/admins");

      const payload = {
        username: formData.username,
        email: formData.email,
        full_name: formData.full_name,
        role: formData.role,
        sekolah_id: formData.sekolah_id,
        phone: formData.phone,
        is_active: formData.is_active,
      };
      if (formData.password) {
        (payload as any).password = formData.password;
      }

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setOpenDialog(false);
        await fetchAdmins();
      } else {
        const error = await res.json();
        alert(error.message || "Gagal menyimpan admin");
      }
    } catch (err) {
      console.error("Error saving admin:", err);
      alert("Terjadi kesalahan");
    }
  };

  const handleToggleStatus = async (adminId: number) => {
    const admin = admins.find((a) => a.id === adminId);
    if (!admin) return;

    const confirmed = confirm(
      `Apakah Anda yakin ingin ${admin.is_active ? "menonaktifkan" : "mengaktifkan"} akun ${admin.username}?`,
    );
    if (!confirmed) return;

    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/dinas/admins/${adminId}`),
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            is_active: !admin.is_active,
          }),
        },
      );

      if (res.ok) {
        alert(
          `Akun berhasil ${admin.is_active ? "dinonaktifkan" : "diaktifkan"}!`,
        );
        await fetchAdmins();
      } else {
        alert("Gagal mengubah status akun");
      }
    } catch (error) {
      alert("Gagal mengubah status akun: " + error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus admin ini?")) return;

    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/admins/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        await fetchAdmins();
      }
    } catch (err) {
      console.error("Error deleting admin:", err);
    }
  };

  const columns: ColumnDef<Admin>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value: boolean) => {
            table.toggleAllPageRowsSelected(!!value);
          }}
          aria-label="Select all"
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value: boolean) => {
            row.toggleSelected(!!value);
          }}
          aria-label="Select row"
          className="translate-y-[2px]"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "id",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="ID" />
      ),
      cell: ({ row }) => (
        <div className="font-mono text-sm">{row.getValue("id")}</div>
      ),
    },
    {
      accessorKey: "username",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Username" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs font-semibold">
              {row.original.username.charAt(0).toUpperCase()}
            </div>
            <div className="font-medium">{row.getValue("username")}</div>
          </div>
        );
      },
    },
    {
      accessorKey: "email",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Email" />
      ),
      cell: ({ row }) => <div className="text-sm">{row.getValue("email")}</div>,
    },
    {
      accessorKey: "full_name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nama Lengkap" />
      ),
      cell: ({ row }) => (
        <div className="text-sm">{row.getValue("full_name")}</div>
      ),
    },
    {
      accessorKey: "role",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Role" />
      ),
      cell: ({ row }) => {
        const role = row.getValue("role") as string;
        const roleColors: Record<string, string> = {
          superadmin: "default",
          dinas: "secondary",
          kepala_sekolah: "destructive",
          sekolah: "outline",
        };
        const roleLabels: Record<string, string> = {
          superadmin: "Super Admin",
          dinas: "Admin Dinas",
          kepala_sekolah: "Kepala Sekolah",
          sekolah: "Admin Sekolah",
        };
        return (
          <Badge variant={roleColors[role] as any}>
            {roleLabels[role] || role}
          </Badge>
        );
      },
    },
    {
      accessorKey: "sekolah_id",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Sekolah" />
      ),
      cell: ({ row }) => {
        const sekolahId = row.original.sekolah_id;
        const sekolah = sekolahs.find((s) => s.id === sekolahId);
        return (
          <div className="text-sm">{sekolah ? sekolah.nama_sekolah : "-"}</div>
        );
      },
    },
    {
      accessorKey: "phone",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="No. Telepon" />
      ),
      cell: ({ row }) => {
        const phone = row.original.phone;
        return (
          <div className="text-sm">
            {phone ? (
              <a
                href={`tel:${phone}`}
                className="text-blue-600 hover:underline"
              >
                {phone}
              </a>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "last_login",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Terakhir Login" />
      ),
      cell: ({ row }) => {
        const lastLogin = row.original.last_login;
        return (
          <div className="text-sm">
            {lastLogin ? new Date(lastLogin).toLocaleString("id-ID") : "-"}
          </div>
        );
      },
    },
    {
      accessorKey: "is_active",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const isActive = row.getValue("is_active") as boolean;
        return (
          <Badge
            variant={isActive ? "default" : "destructive"}
            className="gap-1"
          >
            <Activity className="h-3 w-3" />
            {isActive ? "Aktif" : "Nonaktif"}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const admin = row.original;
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
              <DropdownMenuItem onClick={() => handleOpenDialog(admin)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Akun
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setResetPasswordAdmin(admin)}>
                <Shield className="mr-2 h-4 w-4" />
                Reset Password
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleToggleStatus(admin.id)}>
                <Power className="mr-2 h-4 w-4" />
                {admin.is_active ? "Nonaktifkan" : "Aktifkan"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleDelete(admin.id)}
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

  const filteredAdmins =
    filterRole === "ALL" ? admins : admins.filter((a) => a.role === filterRole);

  const roleCounts: Record<string, number> = {
    ALL: admins.length,
    superadmin: admins.filter((a) => a.role === "superadmin").length,
    dinas: admins.filter((a) => a.role === "dinas").length,
    kepala_sekolah: admins.filter((a) => a.role === "kepala_sekolah").length,
    sekolah: admins.filter((a) => a.role === "sekolah").length,
  };

  return (
    <AdminLayout
      title="Manajemen Akun Admin"
      description="Kelola akun admin dinas"
    >
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex items-center justify-between border-b p-6">
          <div>
            <h2 className="text-xl font-semibold">Daftar Akun Admin</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Menampilkan <strong>{filteredAdmins.length}</strong>
              {filterRole !== "ALL" ? ` ${filterRole}` : ""} dari total{" "}
              <strong>{admins.length}</strong> admin
            </p>
          </div>
          <div className="flex gap-2 items-center">
            <label htmlFor="import-excel-input">
              <Button
                variant="outline"
                className="gap-2 cursor-pointer"
                asChild
                disabled={importLoading}
              >
                <span>
                  {importLoading ? (
                    <span className="animate-spin mr-2">⏳</span>
                  ) : (
                    <FileSpreadsheet className="h-4 w-4" />
                  )}
                  Import Excel
                </span>
              </Button>
            </label>
            <input
              id="import-excel-input"
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleImportExcel}
              disabled={importLoading}
            />
            <Button onClick={() => handleOpenDialog()} className="gap-2">
              <Plus className="h-4 w-4" />
              Tambah Akun
            </Button>
          </div>
        </div>

        {importResults && (
          <div className="rounded-xl border bg-card p-6 mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base">Hasil Import Excel</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setImportResults(null)}
              >
                Tutup
              </Button>
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {importResults.map((r, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-2 text-sm px-3 py-1.5 rounded ${r.success ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}
                >
                  <span className="font-mono font-medium min-w-[140px]">
                    {r.username}
                  </span>
                  <span>
                    {r.success ? "✓ Berhasil dibuat" : `✗ ${r.error}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="p-6">
          {/* Filter by Role — client-side */}
          <div className="flex flex-wrap gap-2 mb-6">
            {(
              [
                "ALL",
                "superadmin",
                "dinas",
                "kepala_sekolah",
                "sekolah",
              ] as const
            ).map((role) => (
              <Button
                key={role}
                variant={filterRole === role ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setFilterRole(role);
                  setSelectedIds([]);
                }}
                className="gap-2"
              >
                {role === "ALL"
                  ? "Semua"
                  : role === "superadmin"
                    ? "Super Admin"
                    : role === "dinas"
                      ? "Admin Dinas"
                      : role === "kepala_sekolah"
                        ? "Kepala Sekolah"
                        : "Admin Sekolah"}
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    filterRole === role
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {roleCounts[role] ?? 0}
                </span>
              </Button>
            ))}
          </div>

          {selectedIds.length > 0 && (
            <div className="mb-4">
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
                          `Aktifkan ${selectedIds.length} akun terpilih?`,
                        )
                      )
                        return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map((id) =>
                          fetch(getApiUrl(`/api/v1/admin/dinas/admins/${id}`), {
                            method: "PUT",
                            headers: {
                              "Content-Type": "application/json",
                              Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({ is_active: true }),
                          }),
                        );
                        await Promise.allSettled(promises);
                        await fetchAdmins();
                        setSelectedIds([]);
                      } catch (err) {
                        alert("Terjadi kesalahan.");
                      } finally {
                        setLoading(false);
                      }
                    }}
                  >
                    <Shield className="mr-2 h-4 w-4 text-green-600" />
                    Aktifkan Terpilih
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      if (
                        !confirm(
                          `Nonaktifkan ${selectedIds.length} akun terpilih?`,
                        )
                      )
                        return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map((id) =>
                          fetch(getApiUrl(`/api/v1/admin/dinas/admins/${id}`), {
                            method: "PUT",
                            headers: {
                              "Content-Type": "application/json",
                              Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({ is_active: false }),
                          }),
                        );
                        await Promise.allSettled(promises);
                        await fetchAdmins();
                        setSelectedIds([]);
                      } catch (err) {
                        alert("Terjadi kesalahan.");
                      } finally {
                        setLoading(false);
                      }
                    }}
                  >
                    <Activity className="mr-2 h-4 w-4 text-emerald-600" />
                    Nonaktifkan Terpilih
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={async () => {
                      if (
                        !confirm(`Hapus ${selectedIds.length} akun terpilih?`)
                      )
                        return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map((id) =>
                          fetch(getApiUrl(`/api/v1/admin/dinas/admins/${id}`), {
                            method: "DELETE",
                            headers: { Authorization: `Bearer ${token}` },
                          }),
                        );
                        await Promise.allSettled(promises);
                        await fetchAdmins();
                        setSelectedIds([]);
                      } catch (err) {
                        alert("Terjadi kesalahan.");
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
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : admins.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              Belum ada admin yang ditambahkan
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredAdmins}
              searchKey="username"
              searchPlaceholder="Cari akun berdasarkan username..."
              onRowSelectionChange={(rows) => setSelectedIds(rows as string[])}
              getRowId={(row: Admin) => String(row.id)}
            />
          )}
        </div>
      </div>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Admin" : "Tambah Admin Baru"}
            </DialogTitle>
            <DialogDescription>
              {editingId
                ? "Ubah informasi admin dinas"
                : "Tambahkan admin dinas baru"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Nama Lengkap</label>
              <Input
                placeholder="Masukkan nama lengkap"
                value={formData.full_name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, full_name: e.target.value })
                }
              />
            </div>

            <div>
              <label className="text-sm font-medium">Username</label>
              <Input
                placeholder="Masukkan username"
                value={formData.username}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, username: e.target.value })
                }
                disabled={!!editingId}
              />
            </div>

            <div>
              <label className="text-sm font-medium">Email</label>
              <Input
                placeholder="admin@example.com"
                type="email"
                value={formData.email}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, email: e.target.value })
                }
              />
            </div>

            <div>
              <label className="text-sm font-medium">Role</label>
              <select
                value={formData.role}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setFormData({
                    ...formData,
                    role: e.target.value as AdminRole,
                  })
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="dinas">Admin Dinas</option>
                <option value="sekolah">Admin Sekolah</option>
                <option value="kepala_sekolah">Kepala Sekolah</option>
                <option value="superadmin">Super Admin</option>
              </select>
            </div>

            {(formData.role === "sekolah" ||
              formData.role === "kepala_sekolah") && (
              <div>
                <label className="text-sm font-medium">Sekolah</label>
                <select
                  value={formData.sekolah_id || ""}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    setFormData({
                      ...formData,
                      sekolah_id: e.target.value
                        ? parseInt(e.target.value)
                        : undefined,
                    })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Pilih Sekolah</option>
                  {sekolahs.map((sekolah) => (
                    <option key={sekolah.id} value={sekolah.id}>
                      {sekolah.nama_sekolah} ({sekolah.jenjang})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-sm font-medium">No. Telepon</label>
              <Input
                placeholder="Masukkan nomor telepon"
                value={formData.phone || ""}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
              />
            </div>

            <div>
              <label className="text-sm font-medium">
                Password{" "}
                {editingId && (
                  <span className="text-xs text-muted-foreground">
                    (kosongkan jika tidak ingin ubah)
                  </span>
                )}
              </label>
              <Input
                placeholder={
                  editingId
                    ? "Kosongkan jika tidak ingin ubah"
                    : "Masukkan password"
                }
                type="password"
                value={formData.password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, password: e.target.value })
                }
              />
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, is_active: e.target.checked })
                  }
                />
                <span className="text-sm font-medium">Aktifkan Admin</span>
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenDialog(false)}>
              <X className="mr-2 h-4 w-4" />
              Batal
            </Button>
            <Button onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" />
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!resetPasswordAdmin}
        onOpenChange={(open: boolean) => !open && setResetPasswordAdmin(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Masukkan password baru untuk akun{" "}
              <strong>{resetPasswordAdmin?.username}</strong>. Password minimal
              harus 6 karakter.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="new_password_dialog">Password Baru</Label>
              <Input
                id="new_password_dialog"
                type="password"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setNewPassword(e.target.value)
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setResetPasswordAdmin(null)}
            >
              Batal
            </Button>
            <Button
              onClick={async () => {
                if (newPassword.length < 6) {
                  alert("Password minimal 6 karakter");
                  return;
                }
                setResetting(true);
                try {
                  const res = await fetch(
                    getApiUrl(
                      `/api/v1/admin/dinas/admins/${resetPasswordAdmin?.id}/reset-password`,
                    ),
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({ new_password: newPassword }),
                    },
                  );

                  if (res.ok) {
                    alert("Password berhasil direset!");
                    setResetPasswordAdmin(null);
                    setNewPassword("");
                  } else {
                    const err = await res.json();
                    alert(
                      `Gagal reset password: ${err.message || "Terjadi kesalahan"}`,
                    );
                  }
                } catch (error) {
                  alert("Gagal reset password: " + error);
                } finally {
                  setResetting(false);
                }
              }}
              disabled={resetting}
            >
              {resetting ? "Memproses..." : "Reset Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
