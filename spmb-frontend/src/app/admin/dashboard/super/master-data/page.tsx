"use client";

import { useState, useEffect, useMemo } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Plus,
  Trash2,
  Edit,
  Loader2,
  MoreHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";
import { IrisanManagementView } from "@/components/admin/irisan-management-view";

export const dynamic = "force-dynamic";

type DataType =
  | "agama"
  | "pekerjaan"
  | "pendidikan"
  | "khusus"
  | "transport"
  | "kelurahan"
  | "kecamatan"
  | "irisan"
  | "jalur";

const DATA_TYPES: { id: DataType; label: string }[] = [
  { id: "agama", label: "Agama" },
  { id: "pekerjaan", label: "Pekerjaan" },
  { id: "pendidikan", label: "Pendidikan" },
  { id: "khusus", label: "Kebutuhan Khusus" },
  { id: "transport", label: "Transportasi" },
  { id: "kelurahan", label: "Kelurahan" },
  { id: "kecamatan", label: "Kecamatan" },
  { id: "irisan", label: "Irisan" },
  { id: "jalur", label: "Jalur SPMB" },
];

export default function SuperAdminMasterData() {
  const { token } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<DataType>("agama");
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ kode: "", nama: "", jenjang: "SD", kuota: 0, deskripsi: "" });

  useEffect(() => {
    setSelectedIds([]); // Clear selection on tab change
    if (token) {
      loadData();
    }
  }, [token, activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/super/master-data/${activeTab}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const result = await res.json();
        // Normalize data for DataTable
        const normalizedData = (result.data || []).map((item: any) => ({
          ...item,
          kode: getFieldValue(item, activeTab, "kode"),
          nama: getFieldValue(item, activeTab, "nama"),
        }));
        setData(normalizedData);
      }
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (item?: any) => {
    if (item) {
      setEditingId(item.id);
      setFormData({
        kode: item.kode,
        nama: item.nama,
        jenjang: item.jenjang || "SD",
        kuota: item.kuota || 0,
        deskripsi: item.deskripsi || "",
      });
    } else {
      setEditingId(null);
      setFormData({ kode: "", nama: "", jenjang: "SD", kuota: 0, deskripsi: "" });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const url = editingId
        ? getApiUrl(`/api/v1/admin/super/master-data/${activeTab}/${editingId}`)
        : getApiUrl(`/api/v1/admin/super/master-data/${activeTab}`);

      const method = editingId ? "PUT" : "POST";

      const payload: any = { nama: formData.nama };
      if (formData.kode) payload.kode = formData.kode;
      if (activeTab === "jalur") {
        payload.jenjang = formData.jenjang;
        payload.kuota = Number(formData.kuota);
        payload.deskripsi = formData.deskripsi;
      }

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ data: payload }),
      });

      if (res.ok) {
        await loadData();
        setIsDialogOpen(false);
      } else {
        const result = await res.json();
        alert("Gagal: " + result.message);
      }
    } catch (error) {
      alert("Error: " + error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Apakah Anda yakin ingin menghapus data ini?")) return;
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/super/master-data/${activeTab}/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        loadData();
      } else {
        alert("Gagal menghapus data");
      }
    } catch (error) {
      alert("Error: " + error);
    }
  };

  // Helper to extract dynamic fields
  const getFieldValue = (item: any, type: DataType, field: string) => {
    const fieldMap: Record<DataType, Record<string, string>> = {
      agama: { kode: "idagama", nama: "nama_agama" },
      pekerjaan: { kode: "idpekerjaan", nama: "nama_pekerjaan" },
      pendidikan: { kode: "idpendidikan", nama: "nama_pendidikan" },
      khusus: { kode: "idkhusus", nama: "nama_khusus" },
      transport: { kode: "idtransport", nama: "nama_transport" },
      kelurahan: { kode: "idkelurahan", nama: "namekelurahan" },
      kecamatan: { kode: "idkecamatan", nama: "nama_kecamatan" },
      irisan: { kode: "idirisan", nama: "nama_irisan" },
      jalur: { kode: "idjalur", nama: "nama_jalur", kuota: "kuota", deskripsi: "deskripsi", jenjang: "jenjang" },
    };
    return item[fieldMap[type][field]];
  };

  // Define columns dynamically based on active tab
  // rebuild
  const columns = useMemo<ColumnDef<any>[]>(() => [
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
      accessorKey: "id",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="ID" />
      ),
      cell: ({ row }) => <div className="w-[50px] font-mono text-sm">{row.getValue("id")}</div>,
      enableSorting: true,
    },
    {
      accessorKey: "kode",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Kode" />
      ),
      cell: ({ row }) => (
        <Badge variant="outline" className="font-mono">
          {row.getValue("kode") || "-"}
        </Badge>
      ),
    },
    {
      accessorKey: "nama",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nama" />
      ),
      cell: ({ row }) => (
        <div className="font-medium">
          {row.getValue("nama")}
        </div>
      ),
    },
    ...(activeTab === "jalur" ? [
      {
        accessorKey: "jenjang",
        header: ({ column }: any) => (
          <DataTableColumnHeader column={column} title="Jenjang" />
        ),
        cell: ({ row }: any) => (
          <Badge variant="secondary" className="font-bold">
            {row.original.jenjang}
          </Badge>
        ),
      },
      {
        accessorKey: "kuota",
        header: ({ column }: any) => (
          <DataTableColumnHeader column={column} title="Kuota" />
        ),
        cell: ({ row }: any) => (
          <div className="font-mono font-bold text-blue-600">
            {row.original.kuota || 0}
          </div>
        ),
      },
    ] : []),
    {
      id: "actions",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Buka menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleOpenDialog(item)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDelete(item.id)} className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ], [activeTab]);

  return (
    <AdminLayout
      title="Master Data"
      description="Kelola referensi data sistem (Wilayah, Agama, Pekerjaan, dll)"
    >
      <Card>
        <CardHeader className="border-b bg-muted/20 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Data Referensi</CardTitle>
              <CardDescription>
                {activeTab === "irisan"
                  ? "Kelola cakupan kelurahan sekolah yang dipakai rule aktif sistem"
                  : "Pilih kategori data untuk dikelola"}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {activeTab !== "irisan" && selectedIds.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      Aksi Massal ({selectedIds.length})
                      <MoreHorizontal className="ml-2 h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={async () => {
                      if (!confirm(`Hapus ${selectedIds.length} data terpilih?`)) return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map(id =>
                          fetch(getApiUrl(`/api/v1/admin/super/master-data/${activeTab}/${id}`), {
                            method: "DELETE",
                            headers: { Authorization: `Bearer ${token}` },
                          })
                        );
                        await Promise.allSettled(promises);
                        alert("Proses penghapusan massal selesai.");
                        await loadData();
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
              )}
              {activeTab !== "irisan" && (
                <Button onClick={() => handleOpenDialog()}>
                  <Plus className="mr-2 h-4 w-4" />
                  Tambah {DATA_TYPES.find(t => t.id === activeTab)?.label}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Tabs
            defaultValue="agama"
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as DataType)}
            className="w-full"
          >
            <div className="border-b px-4 bg-muted/10">
              <TabsList className="w-full justify-start h-auto bg-transparent p-0 gap-2 overflow-x-auto">
                {DATA_TYPES.map((type) => (
                  <TabsTrigger
                    key={type.id}
                    value={type.id}
                    className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-4 py-3"
                  >
                    {type.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <TabsContent value={activeTab} className="m-0 border-none p-0">
              {activeTab === "irisan" ? (
                <IrisanManagementView scope="super" />
              ) : loading ? (
                <div className="flex h-64 items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <DataTable
                  columns={columns}
                  data={data}
                  searchKey="nama" // Note: This might need adjustment as fields are dynamic
                  searchPlaceholder="Cari data..."
                  onRowSelectionChange={setSelectedIds}
                  getRowId={(row) => String(row.id)}
                // We need to implement client-side filtering support in DataTable or map data first to have consistent keys
                />
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Data" : "Tambah Data"} - {DATA_TYPES.find(t => t.id === activeTab)?.label}
            </DialogTitle>
            <DialogDescription>
              Isi form berikut untuk {editingId ? "memperbarui" : "menambahkan"} data master.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="kode" className="text-right">
                  Kode
                </Label>
                <Input
                  id="kode"
                  value={formData.kode}
                  onChange={(e) => setFormData({ ...formData, kode: e.target.value })}
                  className="col-span-3"
                  placeholder={`Contoh: ${activeTab === "agama" ? "1" : "KODE01"}`}
                  required
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="nama" className="text-right">
                  Nama
                </Label>
                <Input
                  id="nama"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  className="col-span-3"
                  placeholder="Masukkan nama data..."
                  required
                />
              </div>
              {activeTab === "jalur" && (
                <>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="jenjang" className="text-right">
                      Jenjang
                    </Label>
                    <select
                      id="jenjang"
                      value={formData.jenjang}
                      onChange={(e) => setFormData({ ...formData, jenjang: e.target.value })}
                      required
                      className="col-span-3 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:ring-2 focus:ring-ring outline-none"
                    >
                      <option value="SD">SD</option>
                      <option value="SMP">SMP</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="kuota" className="text-right">
                      Kuota Global
                    </Label>
                    <Input
                      id="kuota"
                      type="number"
                      value={formData.kuota}
                      onChange={(e) => setFormData({ ...formData, kuota: Number(e.target.value) })}
                      className="col-span-3"
                      placeholder="0"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-4 items-start gap-4">
                    <Label htmlFor="deskripsi" className="text-right pt-2">
                      Deskripsi
                    </Label>
                    <textarea
                      id="deskripsi"
                      value={formData.deskripsi}
                      onChange={(e) => setFormData({ ...formData, deskripsi: e.target.value })}
                      className="col-span-3 flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:ring-2 focus:ring-ring outline-none"
                      placeholder="Keterangan jalur..."
                    />
                  </div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
