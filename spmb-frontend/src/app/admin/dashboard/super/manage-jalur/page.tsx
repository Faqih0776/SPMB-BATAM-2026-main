"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  Plus,
  Edit,
  Trash2,
  MoreHorizontal,
  Activity,
  CheckCircle2,
  XCircle,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Jalur {
  id: number;
  nama_jalur: string;
  jenjang: string;
  kuota: number;
  deskripsi: string;
  tanggal_buka: string;
  tanggal_tutup: string;
  tanggal_pengumuman: string;
  status: number;
  created_at: string;
}

export const dynamic = "force-dynamic";

export default function ManageJalurPage() {
  const { token } = useAdminAuth();
  const [jalurList, setJalurList] = useState<Jalur[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingJalur, setEditingJalur] = useState<Jalur | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [formData, setFormData] = useState({
    nama_jalur: "",
    jenjang: "SMP",
    kuota: 0,
    deskripsi: "",
    is_active: true,
    tanggal_buka: new Date().toISOString().split("T")[0],
    tanggal_tutup: new Date(new Date().setMonth(new Date().getMonth() + 1))
      .toISOString()
      .split("T")[0],
    tanggal_pengumuman: new Date(
      new Date().setMonth(new Date().getMonth() + 1) + 5 * 24 * 60 * 60 * 1000,
    )
      .toISOString()
      .split("T")[0],
  });

  useEffect(() => {
    if (token) {
      loadJalur();
    }
  }, [token]);

  const loadJalur = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/super/jalur"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setJalurList(data.data || []);
      } else {
        console.error("Error loading jalur");
      }
    } catch (error) {
      console.error("Error loading jalur:", error);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditingJalur(null);
    setFormData({
      nama_jalur: "",
      jenjang: "SMP",
      kuota: 0,
      deskripsi: "",
      is_active: true,
      tanggal_buka: new Date().toISOString().split("T")[0],
      tanggal_tutup: new Date(new Date().setMonth(new Date().getMonth() + 1))
        .toISOString()
        .split("T")[0],
      tanggal_pengumuman: new Date(
        new Date().setMonth(new Date().getMonth() + 1) +
          5 * 24 * 60 * 60 * 1000,
      )
        .toISOString()
        .split("T")[0],
    });
  };

  const handleCreate = () => {
    resetForm();
    setShowDialog(true);
  };

  const handleEdit = (jalur: Jalur) => {
    setEditingJalur(jalur);
    setFormData({
      nama_jalur: jalur.nama_jalur,
      jenjang: jalur.jenjang || "SMP",
      kuota: jalur.kuota,
      deskripsi: jalur.deskripsi,
      is_active: jalur.status === 1,
      tanggal_buka: jalur.tanggal_buka
        ? new Date(jalur.tanggal_buka).toISOString().split("T")[0]
        : "",
      tanggal_tutup: jalur.tanggal_tutup
        ? new Date(jalur.tanggal_tutup).toISOString().split("T")[0]
        : "",
      tanggal_pengumuman: jalur.tanggal_pengumuman
        ? new Date(jalur.tanggal_pengumuman).toISOString().split("T")[0]
        : "",
    });
    setShowDialog(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editingJalur
        ? getApiUrl(`/api/v1/admin/super/jalur/${editingJalur.id}`)
        : getApiUrl("/api/v1/admin/super/jalur");

      const method = editingJalur ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        alert(
          editingJalur ? "Jalur berhasil diupdate!" : "Jalur berhasil dibuat!",
        );
        setShowDialog(false);
        resetForm();
        loadJalur();
      } else {
        const result = await res.json();
        alert("Gagal: " + (result.message || "Unknown error"));
      }
    } catch (error) {
      alert("Gagal menyimpan jalur: " + error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (id: number) => {
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/super/jalur/${id}/toggle`),
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (res.ok) {
        loadJalur();
      } else {
        const result = await res.json();
        alert("Gagal: " + (result.message || "Unknown error"));
      }
    } catch (error) {
      alert("Gagal toggle jalur: " + error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Apakah Anda yakin ingin menghapus jalur ini?")) return;
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/super/jalur/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        alert("Jalur berhasil dihapus!");
        loadJalur();
      } else {
        const result = await res.json();
        alert("Gagal: " + (result.message || "Unknown error"));
      }
    } catch (error) {
      alert("Gagal menghapus jalur: " + error);
    }
  };

  const columns: ColumnDef<Jalur>[] = [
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
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "nama_jalur",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nama Jalur" />
      ),
      cell: ({ row }) => (
        <div className="font-medium">{row.getValue("nama_jalur")}</div>
      ),
    },
    {
      accessorKey: "jenjang",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Jenjang" />
      ),
      cell: ({ row }) => {
        const jenjang = row.getValue("jenjang") as string;
        return (
          <Badge
            variant="outline"
            className={cn(
              jenjang === "SMP"
                ? "border-blue-500 text-blue-600"
                : "border-orange-500 text-orange-600",
            )}
          >
            {jenjang}
          </Badge>
        );
      },
    },
    {
      accessorKey: "kuota",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Kuota" />
      ),
      cell: ({ row }) => <div>{row.getValue("kuota")}</div>,
    },
    {
      accessorKey: "deskripsi",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Deskripsi" />
      ),
      cell: ({ row }) => (
        <div
          className="max-w-[200px] truncate"
          title={row.getValue("deskripsi")}
        >
          {row.getValue("deskripsi")}
        </div>
      ),
    },
    {
      id: "periode",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Periode Jalur" />
      ),
      cell: ({ row }) => {
        const buka = new Date(row.original.tanggal_buka);
        const tutup = new Date(row.original.tanggal_tutup);
        const now = new Date();
        const isStarted = now >= buka;
        const isEnded = now > tutup;

        return (
          <div className="flex flex-col gap-1 text-[11px]">
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground">Buka:</span>
              <span className="font-medium text-blue-600">
                {buka.toLocaleDateString("id-ID", {
                  day: "2-digit",
                  month: "short",
                })}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground">Tutup:</span>
              <span className="font-medium text-rose-600">
                {tutup.toLocaleDateString("id-ID", {
                  day: "2-digit",
                  month: "short",
                })}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Dibuat" />
      ),
      cell: ({ row }) => {
        const date = new Date(row.getValue("created_at"));
        return (
          <div className="text-[11px]">
            {date.toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const isActive = row.getValue("status") === 1;
        return (
          <Badge
            variant={isActive ? "default" : "destructive"}
            className="gap-1"
          >
            {isActive ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : (
              <XCircle className="h-3 w-3" />
            )}
            {isActive ? "Aktif" : "Nonaktif"}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const jalur = row.original;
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
              <DropdownMenuItem onClick={() => handleEdit(jalur)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleToggle(jalur.id)}>
                {jalur.status === 1 ? (
                  <>
                    <ToggleLeft className="mr-2 h-4 w-4" /> Nonaktifkan
                  </>
                ) : (
                  <>
                    <ToggleRight className="mr-2 h-4 w-4 text-green-600" />{" "}
                    Aktifkan
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => handleDelete(jalur.id)}
                className="text-red-600 focus:text-red-600"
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
      title="Manajemen Jalur"
      description="Kelola jalur pendaftaran SPMB (Zonasi, Afirmasi, dll)"
    >
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex items-center justify-between border-b p-6">
          <h2 className="text-xl font-semibold tracking-tight">Daftar Jalur</h2>
          <div className="flex items-center gap-2">
            {selectedIds.length > 0 && (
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
                          `Aktifkan ${selectedIds.length} jalur terpilih?`,
                        )
                      )
                        return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map((id) =>
                          fetch(getApiUrl(`/api/v1/admin/super/jalur/${id}`), {
                            method: "PUT",
                            headers: {
                              "Content-Type": "application/json",
                              Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({ is_active: true }),
                          }),
                        );
                        await Promise.allSettled(promises);
                        alert("Proses aktivasi massal selesai.");
                        await loadJalur();
                        setSelectedIds([]);
                      } catch (err) {
                        alert("Terjadi kesalahan.");
                      } finally {
                        setLoading(false);
                      }
                    }}
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4 text-green-600" />
                    Aktifkan Terpilih
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      if (
                        !confirm(
                          `Nonaktifkan ${selectedIds.length} jalur terpilih?`,
                        )
                      )
                        return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map((id) =>
                          fetch(getApiUrl(`/api/v1/admin/super/jalur/${id}`), {
                            method: "PUT",
                            headers: {
                              "Content-Type": "application/json",
                              Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({ is_active: false }),
                          }),
                        );
                        await Promise.allSettled(promises);
                        alert("Proses penonaktifan massal selesai.");
                        await loadJalur();
                        setSelectedIds([]);
                      } catch (err) {
                        alert("Terjadi kesalahan.");
                      } finally {
                        setLoading(false);
                      }
                    }}
                  >
                    <XCircle className="mr-2 h-4 w-4 text-emerald-600" />
                    Nonaktifkan Terpilih
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={async () => {
                      if (
                        !confirm(`Hapus ${selectedIds.length} jalur terpilih?`)
                      )
                        return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map((id) =>
                          fetch(getApiUrl(`/api/v1/admin/super/jalur/${id}`), {
                            method: "DELETE",
                            headers: { Authorization: `Bearer ${token}` },
                          }),
                        );
                        await Promise.allSettled(promises);
                        alert("Proses penghapusan massal selesai.");
                        await loadJalur();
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
            )}
            <Button onClick={handleCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Tambah Jalur
            </Button>
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="flex justify-center p-12">
              <div className="flex flex-col items-center gap-4">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                <p className="text-sm text-muted-foreground">Memuat data...</p>
              </div>
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={jalurList}
              searchKey="nama_jalur"
              searchPlaceholder="Cari jalur..."
              onRowSelectionChange={setSelectedIds}
              getRowId={(row: Jalur, index: number) =>
                String(row.id) || `row-${index}`
              }
            />
          )}
        </div>
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingJalur ? "Edit Jalur" : "Tambah Jalur Baru"}
            </DialogTitle>
            <DialogDescription>
              {editingJalur
                ? "Update informasi jalur pendaftaran yang sudah ada."
                : "Buat jalur pendaftaran baru untuk sistem SPMB."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nama_jalur">Nama Jalur</Label>
              <Input
                id="nama_jalur"
                placeholder="Contoh: Jalur Zonasi"
                value={formData.nama_jalur}
                onChange={(e) =>
                  setFormData({ ...formData, nama_jalur: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="jenjang">Jenjang</Label>
              <select
                id="jenjang"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={formData.jenjang}
                onChange={(e) =>
                  setFormData({ ...formData, jenjang: e.target.value })
                }
                required
              >
                <option value="SD">SD</option>
                <option value="SMP">SMP</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="kuota">Kuota Default</Label>
              <Input
                id="kuota"
                type="number"
                placeholder="0"
                value={formData.kuota}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    kuota: parseInt(e.target.value) || 0,
                  })
                }
                required
                min={0}
              />
              <p className="text-xs text-muted-foreground">
                Kuota ini adalah nilai default/acuan, total kuota ditentukan
                oleh masing-masing sekolah.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tanggal_buka">Tanggal Buka</Label>
                <Input
                  id="tanggal_buka"
                  type="date"
                  value={formData.tanggal_buka}
                  onChange={(e) =>
                    setFormData({ ...formData, tanggal_buka: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tanggal_tutup">Tanggal Tutup</Label>
                <Input
                  id="tanggal_tutup"
                  type="date"
                  value={formData.tanggal_tutup}
                  onChange={(e) =>
                    setFormData({ ...formData, tanggal_tutup: e.target.value })
                  }
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tanggal_pengumuman">Tanggal Pengumuman</Label>
              <Input
                id="tanggal_pengumuman"
                type="date"
                value={formData.tanggal_pengumuman}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    tanggal_pengumuman: e.target.value,
                  })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deskripsi">Deskripsi</Label>
              <textarea
                id="deskripsi"
                className={cn(
                  "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                )}
                placeholder="Jelaskan detail jalur ini..."
                value={formData.deskripsi}
                onChange={(e) =>
                  setFormData({ ...formData, deskripsi: e.target.value })
                }
                required
              />
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="is_active"
                checked={formData.is_active}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_active: checked === true })
                }
              />
              <Label
                htmlFor="is_active"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                Status Aktif
              </Label>
            </div>
            <DialogFooter className="pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDialog(false)}
                disabled={submitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
