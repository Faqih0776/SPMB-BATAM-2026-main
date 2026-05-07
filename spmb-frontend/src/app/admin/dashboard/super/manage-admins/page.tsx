"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import {
  MoreHorizontal,
  Shield,
  Activity,
  Trash2,
  Edit,
  Plus,
  Power,
  Upload,
  FileSpreadsheet,
} from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const dynamic = "force-dynamic";

type AdminRole = "superadmin" | "dinas" | "sekolah" | "kepala_sekolah";

interface Admin {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: AdminRole;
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

export default function SuperAdminManageAdmins() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [sekolahs, setSekolahs] = useState<Sekolah[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [filterRole, setFilterRole] = useState<string>("ALL");
  const [resetPasswordAdmin, setResetPasswordAdmin] = useState<Admin | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importResults, setImportResults] = useState<{username: string; success: boolean; error?: string}[] | null>(null);

  // Derived: filtered admins based on selected role (client-side)
  const filteredAdmins = filterRole === "ALL"
    ? admins
    : admins.filter((a) => a.role === filterRole);

  // Count per role for badge display
  const roleCounts: Record<string, number> = {
    ALL: admins.length,
    superadmin: admins.filter((a) => a.role === "superadmin").length,
    dinas: admins.filter((a) => a.role === "dinas").length,
    kepala_sekolah: admins.filter((a) => a.role === "kepala_sekolah").length,
    sekolah: admins.filter((a) => a.role === "sekolah").length,
  };

  useEffect(() => {
    if (!token) return;
    loadAdmins();
    loadSekolahs();
  }, [token]);

  const loadAdmins = async () => {
    if (!token) return;

    setLoading(true);
    try {
      // Always fetch all admins; filter is done client-side for reliability
      const res = await fetch(getApiUrl("/api/v1/admin/super/admins"), {
        headers: { Authorization: `Bearer ${token}` },
      });

      const payload = await res.json().catch(() => null);
      const adminsData = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.admins)
          ? payload.admins
          : Array.isArray(payload)
            ? payload
            : [];

      if (res.ok) {
        setAdmins(adminsData);
      } else {
        const errorMessage =
          payload?.message ||
          (res.status === 403
            ? "Akses ditolak. Pastikan login sebagai superadmin."
            : "Terjadi kesalahan");
        alert(`Gagal memuat data admin: ${errorMessage}`);
      }
    } catch (error) {
      console.error("Error loading admins:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadSekolahs = async () => {
    if (!token) return;

    try {
      const res = await fetch(getApiUrl("/api/v1/admin/super/sekolah?jenjang=ALL"), {
        headers: { Authorization: `Bearer ${token}` },
      });

      const payload = await res.json().catch(() => null);
      const sekolahData = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.sekolahs)
          ? payload.sekolahs
          : Array.isArray(payload)
            ? payload
            : [];

      if (res.ok) {
        setSekolahs(sekolahData);
      }
    } catch (error) {
      console.error("Error loading sekolahs:", error);
    }
  };

  const handleCreate = () => {
    router.push("/admin/dashboard/super/manage-admins/create");
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportLoading(true);
    setImportResults(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(getApiUrl("/api/v1/admin/super/admins/import-excel"), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setImportResults(data.data || data.results || []);
        loadAdmins();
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

  const handleEdit = (admin: Admin) => {
    router.push(`/admin/dashboard/super/manage-admins/${admin.id}/edit`);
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
        getApiUrl(`/api/v1/admin/super/admins/${adminId}`),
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
        await loadAdmins();
      } else {
        alert("Gagal mengubah status akun");
      }
    } catch (error) {
      alert("Gagal mengubah status akun: " + error);
    }
  };

  const handleDelete = async (adminId: number) => {
    if (!confirm("Hapus akun admin ini?")) return;

    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/super/admins/${adminId}`),
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (res.ok) {
        alert("Akun berhasil dihapus!");
        await loadAdmins();
      } else {
        alert("Gagal menghapus akun");
      }
    } catch (error) {
      alert("Gagal menghapus akun: " + error);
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
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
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
        const sekolah = sekolahId
          ? sekolahs.find((s) => s.id === sekolahId)
          : null;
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
              <DropdownMenuItem onClick={() => handleEdit(admin)}>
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

  return (
    <AdminLayout
      title="Manajemen Akun Admin"
      description="Kelola akun admin, dinas, dan sekolah"
    >
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex items-center justify-between border-b p-6">
          <div>
            <h2 className="text-xl font-semibold">
              Daftar Akun Admin
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Menampilkan <strong>{filteredAdmins.length}</strong>{filterRole !== "ALL" ? ` ${filterRole}` : ""} dari total <strong>{admins.length}</strong> admin
            </p>
          </div>
          <div className="flex gap-2 items-center">
            <label htmlFor="import-excel-input">
              <Button variant="outline" className="gap-2 cursor-pointer" asChild disabled={importLoading}>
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
            <Button onClick={handleCreate} className="gap-2">
              <Plus className="h-4 w-4" />
              Tambah Akun
            </Button>
          </div>
        </div>

        <div className="p-6">
          {/* Filter by Role — client-side */}
          <div className="flex flex-wrap gap-2 mb-6">
            {(["ALL", "superadmin", "dinas", "kepala_sekolah", "sekolah"] as const).map(
              (role) => (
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
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${filterRole === role
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                    }`}>
                    {roleCounts[role] ?? 0}
                  </span>
                </Button>
              ),
            )}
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
                  <DropdownMenuItem onClick={async () => {
                    if (!confirm(`Aktifkan ${selectedIds.length} akun terpilih?`)) return;
                    setLoading(true);
                    try {
                      const promises = selectedIds.map(id =>
                        fetch(getApiUrl(`/api/v1/admin/super/admins/${id}`), {
                          method: "PUT",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({ is_active: true }),
                        })
                      );
                      await Promise.allSettled(promises);
                      alert("Proses aktivasi massal selesai.");
                      await loadAdmins();
                      setSelectedIds([]);
                    } catch (err) {
                      alert("Terjadi kesalahan.");
                    } finally {
                      setLoading(false);
                    }
                  }}>
                    <Shield className="mr-2 h-4 w-4 text-green-600" />
                    Aktifkan Terpilih
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={async () => {
                    if (!confirm(`Nonaktifkan ${selectedIds.length} akun terpilih?`)) return;
                    setLoading(true);
                    try {
                      const promises = selectedIds.map(id =>
                        fetch(getApiUrl(`/api/v1/admin/super/admins/${id}`), {
                          method: "PUT",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({ is_active: false }),
                        })
                      );
                      await Promise.allSettled(promises);
                      alert("Proses penonaktifan massal selesai.");
                      await loadAdmins();
                      setSelectedIds([]);
                    } catch (err) {
                      alert("Terjadi kesalahan.");
                    } finally {
                      setLoading(false);
                    }
                  }}>
                    <Activity className="mr-2 h-4 w-4 text-emerald-600" />
                    Nonaktifkan Terpilih
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={async () => {
                    if (!confirm(`Hapus ${selectedIds.length} akun terpilih?`)) return;
                    setLoading(true);
                    try {
                      const promises = selectedIds.map(id =>
                        fetch(getApiUrl(`/api/v1/admin/super/admins/${id}`), {
                          method: "DELETE",
                          headers: { Authorization: `Bearer ${token}` },
                        })
                      );
                      await Promise.allSettled(promises);
                      alert("Proses penghapusan massal selesai.");
                      await loadAdmins();
                      setSelectedIds([]);
                    } catch (err) {
                      alert("Terjadi kesalahan.");
                    } finally {
                      setLoading(false);
                    }
                  }} className="text-red-600">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Hapus Terpilih
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {loading ? (
            <div className="p-12 text-center">
              <div className="flex flex-col items-center gap-4">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                <p className="text-sm text-muted-foreground">Memuat data...</p>
              </div>
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredAdmins}
              searchKey="username"
              searchPlaceholder="Cari akun berdasarkan username..."
              onRowSelectionChange={setSelectedIds}
              getRowId={(row) => String(row.id)}
            />
          )}
        </div>
      </div>

      {importResults && (
        <div className="rounded-xl border bg-card p-6 mt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-base">Hasil Import Excel</h3>
            <Button variant="ghost" size="sm" onClick={() => setImportResults(null)}>Tutup</Button>
          </div>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {importResults.map((r, i) => (
              <div key={i} className={`flex items-center gap-2 text-sm px-3 py-1.5 rounded ${r.success ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
                <span className="font-mono font-medium min-w-[140px]">{r.username}</span>
                <span>{r.success ? "✓ Berhasil dibuat" : `✗ ${r.error}`}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={!!resetPasswordAdmin} onOpenChange={(open) => !open && setResetPasswordAdmin(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Masukkan password baru untuk akun <strong>{resetPasswordAdmin?.username}</strong>.
              Password minimal harus 6 karakter.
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
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetPasswordAdmin(null)}>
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
                    getApiUrl(`/api/v1/admin/super/admins/${resetPasswordAdmin?.id}/reset-password`),
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({ new_password: newPassword }),
                    }
                  );

                  if (res.ok) {
                    alert("Password berhasil direset!");
                    setResetPasswordAdmin(null);
                    setNewPassword("");
                  } else {
                    const err = await res.json();
                    alert(`Gagal reset password: ${err.message || "Terjadi kesalahan"}`);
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
