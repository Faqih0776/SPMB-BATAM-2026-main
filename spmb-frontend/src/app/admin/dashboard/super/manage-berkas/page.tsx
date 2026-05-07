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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Plus,
  Edit,
  Trash2,
  MoreHorizontal,
  Globe,
  Layers,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Jalur {
  id: number;
  idjalur: number;
  nama_jalur: string;
  kode_jalur?: string;
  jenjang: string;
}

interface Berkas {
  id: number;
  nama_berkas: string;
  kode_berkas: string;
  is_required: boolean;
  tipe_allowed: string;
  max_size_kb: number;
  keterangan: string;
  is_active: boolean;
  // Many-to-many: list id jalur. Kosong = semua jalur
  jalur_ids: number[];
}

const EMPTY_FORM = {
  nama_berkas: "",
  kode_berkas: "",
  is_required: false,
  tipe_allowed: "pdf,jpg,jpeg,png",
  max_size_kb: 512,
  keterangan: "",
  is_active: true,
  // jalur_ids kosong = berlaku semua jalur
  jalur_ids: [] as number[],
};

const BERKAS_ENDPOINTS = [
  "/api/v1/admin/super/berkas",
  "/api/v1/admin/berkas",
];

const JALUR_ENDPOINTS = ["/api/v1/admin/super/jalur", "/api/v1/admin/jalur"];

export const dynamic = "force-dynamic";

export default function ManageBerkasPage() {
  const { token } = useAdminAuth();
  const [berkasList, setBerkasList] = useState<Berkas[]>([]);
  const [jalurList, setJalurList] = useState<Jalur[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingBerkas, setEditingBerkas] = useState<Berkas | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkEditSize, setBulkEditSize] = useState<string>("");

  useEffect(() => {
    if (token) {
      loadBerkas();
      loadJalur();
    }
  }, [token]);

  const buildEndpoints = (baseEndpoints: string[], suffix = "") =>
    baseEndpoints.map((endpoint) => `${endpoint}${suffix}`);

  const fetchFirstAvailable = async (endpoints: string[], init?: RequestInit) => {
    let lastResponse: Response | null = null;

    for (const endpoint of endpoints) {
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${token}`);

      const response = await fetch(getApiUrl(endpoint), {
        ...init,
        headers,
      });

      lastResponse = response;

      if (response.ok) {
        return response;
      }
    }

    return lastResponse;
  };

  const loadBerkas = async () => {
    setLoading(true);
    try {
      const res = await fetchFirstAvailable(BERKAS_ENDPOINTS);
      if (!res) {
        throw new Error("Tidak ada response dari server");
      }

      if (res.ok) {
        const data = await res.json();
        const rawList = Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data)
            ? data
            : [];

        // Pastikan jalur_ids selalu array
        const list = rawList.map((b: any) => ({
          ...b,
          jalur_ids: b.jalur_ids || [],
        }));
        setBerkasList(list);
      } else {
        const result = await res.json().catch(() => null);
        throw new Error(result?.message || `Gagal memuat berkas (${res.status})`);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal memuat data berkas";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const loadJalur = async () => {
    try {
      const res = await fetchFirstAvailable(JALUR_ENDPOINTS);
      if (!res) {
        throw new Error("Tidak ada response dari server");
      }

      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data)
            ? data
            : [];
        setJalurList(list);
      } else {
        const result = await res.json().catch(() => null);
        throw new Error(result?.message || `Gagal memuat jalur (${res.status})`);
      }
    } catch (error) {
      console.error("Error loading jalur:", error);
    }
  };

  const resetForm = () => {
    setEditingBerkas(null);
    setFormData(EMPTY_FORM);
  };

  const handleCreate = () => {
    resetForm();
    setShowDialog(true);
  };

  const handleEdit = (berkas: Berkas) => {
    setEditingBerkas(berkas);
    setFormData({
      nama_berkas: berkas.nama_berkas,
      kode_berkas: berkas.kode_berkas,
      is_required: berkas.is_required,
      tipe_allowed: berkas.tipe_allowed,
      max_size_kb: berkas.max_size_kb,
      keterangan: berkas.keterangan || "",
      is_active: berkas.is_active,
      jalur_ids: berkas.jalur_ids || [],
    });
    setShowDialog(true);
  };

  const toggleJalur = (idJalur: number) => {
    setFormData((prev) => ({
      ...prev,
      jalur_ids: prev.jalur_ids.includes(idJalur)
        ? prev.jalur_ids.filter((j) => j !== idJalur)
        : [...prev.jalur_ids, idJalur],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Payload sesuai backend: jalur_ids array (kosong = semua jalur)
      const payload = {
        nama_berkas: formData.nama_berkas,
        kode_berkas: formData.kode_berkas,
        is_required: formData.is_required,
        tipe_allowed: formData.tipe_allowed,
        max_size_kb: formData.max_size_kb,
        keterangan: formData.keterangan,
        is_active: formData.is_active,
        jalur_ids: formData.jalur_ids,
      };

      const berkasEndpoints = editingBerkas
        ? buildEndpoints(BERKAS_ENDPOINTS, `/${editingBerkas.id}`)
        : BERKAS_ENDPOINTS;
      const res = await fetchFirstAvailable(berkasEndpoints, {
        method: editingBerkas ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (res?.ok) {
        toast.success(
          editingBerkas
            ? "Berkas berhasil diperbarui"
            : "Berkas berhasil ditambahkan",
        );
        setShowDialog(false);
        resetForm();
        loadBerkas();
      } else {
        const result = res ? await res.json().catch(() => null) : null;
        toast.error("Gagal: " + (result?.message || "Error"));
      }
    } catch {
      toast.error("Gagal menyimpan berkas");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (
      !confirm(
        "Hapus syarat berkas ini? Data yang sudah diupload peserta tidak akan terhapus.",
      )
    )
      return;
    try {
      const res = await fetchFirstAvailable(buildEndpoints(BERKAS_ENDPOINTS, `/${id}`), {
        method: "DELETE",
      });

      const result = res ? await res.json().catch(() => null) : null;
      if (res?.ok) {
        toast.success("Berkas berhasil dihapus");
        loadBerkas();
      } else {
        // Tampilkan pesan error spesifik dari backend
        const errorMsg = result?.message || "Gagal menghapus berkas";
        toast.error(errorMsg);
      }
    } catch (error) {
      toast.error("Terjadi kesalahan saat menghapus berkas");
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === berkasList.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(berkasList.map((b) => b.id)));
    }
  };

  const toggleSelect = (id: number) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) {
      toast.error("Pilih berkas yang ingin dihapus");
      return;
    }
    if (
      !confirm(
        `Hapus ${selectedIds.size} berkas? Data yang sudah diupload peserta tidak akan terhapus.`,
      )
    )
      return;

    setSubmitting(true);
    let successCount = 0;

    for (const id of selectedIds) {
      try {
        const res = await fetchFirstAvailable(buildEndpoints(BERKAS_ENDPOINTS, `/${id}`), {
          method: "DELETE",
        });

        if (res?.ok) {
          successCount++;
        }
      } catch {
        // Continue with next
      }
    }

    setSubmitting(false);
    toast.success(`Berhasil hapus ${successCount} berkas`);
    setSelectedIds(new Set());
    loadBerkas();
  };

  const handleBulkUpdateSize = async () => {
    if (selectedIds.size === 0) {
      toast.error("Pilih berkas yang ingin diupdate");
      return;
    }

    const sizeVal = parseFloat(bulkEditSize);
    if (isNaN(sizeVal) || sizeVal <= 0) {
      toast.error("Masukkan ukuran yang valid");
      return;
    }

    setSubmitting(true);
    let successCount = 0;

    for (const id of selectedIds) {
      const berkas = berkasList.find((b) => b.id === id);
      if (!berkas) continue;

      try {
        const payload = {
          nama_berkas: berkas.nama_berkas,
          kode_berkas: berkas.kode_berkas,
          is_required: berkas.is_required,
          tipe_allowed: berkas.tipe_allowed,
          max_size_kb: Math.round(sizeVal * 1024),
          keterangan: berkas.keterangan,
          is_active: berkas.is_active,
          jalur_ids: berkas.jalur_ids,
        };

        const res = await fetchFirstAvailable(buildEndpoints(BERKAS_ENDPOINTS, `/${id}`), {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (res?.ok) {
          successCount++;
        }
      } catch {
        // Continue
      }
    }

    setSubmitting(false);
    toast.success(`Berhasil update ${successCount} berkas`);
    setSelectedIds(new Set());
    setBulkEditSize("");
    loadBerkas();
  };

  const handleBulkUpdate100MB = async () => {
    if (
      !confirm(
        "Update semua berkas menjadi max 100 MB? Ini akan mengubah " +
          berkasList.length +
          " berkas.",
      )
    )
      return;

    setSubmitting(true);
    let successCount = 0;
    let failCount = 0;

    for (const berkas of berkasList) {
      try {
        const payload = {
          nama_berkas: berkas.nama_berkas,
          kode_berkas: berkas.kode_berkas,
          is_required: berkas.is_required,
          tipe_allowed: berkas.tipe_allowed,
          max_size_kb: 100 * 1024, // 100 MB = 102400 KB
          keterangan: berkas.keterangan,
          is_active: berkas.is_active,
          jalur_ids: berkas.jalur_ids,
        };

        const res = await fetchFirstAvailable(
          buildEndpoints(BERKAS_ENDPOINTS, `/${berkas.id}`),
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          },
        );

        if (res?.ok) {
          successCount++;
        } else {
          failCount++;
        }
      } catch {
        failCount++;
      }
    }

    setSubmitting(false);
    toast.success(
      `Berhasil update ${successCount} berkas${failCount > 0 ? `, gagal ${failCount}` : ""}`,
    );
    loadBerkas();
  };

  const getJalurNames = (jalurIds: number[]) => {
    if (!jalurIds || jalurIds.length === 0) return [];
    return jalurIds.map(
      (id) =>
        jalurList.find((j) => (j.idjalur || j.id) === id)?.nama_jalur ||
        `Jalur #${id}`,
    );
  };

  const columns: ColumnDef<Berkas>[] = [
    {
      id: "select",
      size: 50,
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={() => toggleSelectAll()}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={selectedIds.has(row.original.id)}
          onCheckedChange={() => toggleSelect(row.original.id)}
        />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "nama_berkas",
      size: 250,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nama Berkas" />
      ),
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{row.original.nama_berkas}</span>
          {row.original.keterangan && (
            <span className="text-slate-400 text-xs hidden md:block truncate max-w-[150px]">
              — {row.original.keterangan}
            </span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "jalur_ids",
      size: 200,
      header: "Jalur",
      cell: ({ row }) => {
        const ids = row.original.jalur_ids || [];
        const names = getJalurNames(ids);
        if (names.length === 0) {
          return (
            <Badge
              variant="outline"
              className="bg-slate-100 text-slate-500 border-slate-300 gap-1"
            >
              <Globe className="h-3 w-3" />
              Semua Jalur
            </Badge>
          );
        }
        return (
          <div className="flex flex-wrap gap-1">
            {names.map((n, i) => (
              <Badge
                key={i}
                variant="outline"
                className="bg-blue-50 text-blue-700 border-blue-200 font-medium gap-1 text-xs"
              >
                <Layers className="h-3 w-3" />
                {n}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      accessorKey: "is_required",
      size: 100,
      header: "Wajib",
      cell: ({ row }) => (
        <Badge variant={row.original.is_required ? "default" : "secondary"}>
          {row.original.is_required ? "Wajib" : "Opsional"}
        </Badge>
      ),
    },
    {
      accessorKey: "tipe_allowed",
      size: 150,
      header: "Format",
      cell: ({ row }) => (
        <span className="text-xs text-slate-500 font-mono">
          {row.original.tipe_allowed}
        </span>
      ),
    },
    {
      accessorKey: "max_size_kb",
      size: 100,
      header: "Max Size",
      cell: ({ row }) => (
        <span className="font-mono text-sm font-medium">
          {(row.original.max_size_kb / 1024).toFixed(2)} MB
        </span>
      ),
    },
    {
      accessorKey: "is_active",
      size: 100,
      header: "Status",
      cell: ({ row }) => (
        <Badge
          variant="outline"
          className={cn(
            row.original.is_active
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200",
          )}
        >
          {row.original.is_active ? "Aktif" : "Non-Aktif"}
        </Badge>
      ),
    },
    {
      id: "actions",
      size: 50,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => handleEdit(row.original)}>
              <Edit className="mr-2 h-4 w-4" /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => handleDelete(row.original.id)}
              className="text-red-600"
            >
              <Trash2 className="mr-2 h-4 w-4" /> Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <AdminLayout
      title="Pengaturan Berkas"
      description="Atur dokumen yang wajib diunggah per jalur pendaftaran"
    >
      {/* Info banner */}
      <div className="mb-6 bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-800">
          <p className="font-bold mb-1">Cara Pengaturan Berkas per Jalur</p>
          <ul className="space-y-1 text-blue-700">
            <li>
              • <strong>Semua Jalur</strong>: Tidak centang jalur manapun →
              berkas muncul untuk semua peserta
            </li>
            <li>
              • <strong>Jalur Tertentu</strong>: Centang 1 atau lebih jalur →
              berkas hanya muncul untuk peserta jalur tersebut
            </li>
            <li>
              • Berkas dapat berlaku untuk <strong>lebih dari 1 jalur</strong>{" "}
              sekaligus
            </li>
          </ul>
        </div>
      </div>

      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex items-center justify-between border-b p-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              Daftar Syarat Berkas
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {berkasList.length} berkas terdaftar ·&nbsp;
              {
                berkasList.filter(
                  (b) => !b.jalur_ids || b.jalur_ids.length === 0,
                ).length
              }{" "}
              berlaku semua jalur
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleBulkUpdate100MB}
              disabled={submitting || berkasList.length === 0}
            >
              Update All → 100 MB
            </Button>
            <Button onClick={handleCreate}>
              <Plus className="mr-2 h-4 w-4" /> Tambah Berkas
            </Button>
          </div>
        </div>
        <div className="p-6">
          <DataTable
            columns={columns}
            data={berkasList}
            searchKey="nama_berkas"
          />
        </div>

        {/* Bulk Actions */}
        {selectedIds.size > 0 && (
          <div className="border-t bg-blue-50 p-4 flex items-center gap-3">
            <span className="text-sm font-medium text-blue-900">
              {selectedIds.size} berkas dipilih
            </span>
            <div className="flex-1" />
            <div className="flex gap-2 items-center">
              <Input
                type="number"
                placeholder="Ukuran (MB)"
                step="0.1"
                min="0.1"
                value={bulkEditSize}
                onChange={(e) => setBulkEditSize(e.target.value)}
                className="w-28 h-8 text-sm"
              />
              <Button
                size="sm"
                onClick={handleBulkUpdateSize}
                disabled={submitting || !bulkEditSize}
              >
                Update Size
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleBulkDelete}
                disabled={submitting}
              >
                Hapus ({selectedIds.size})
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedIds(new Set())}
              >
                Batal
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Dialog Tambah/Edit */}
      <Dialog
        open={showDialog}
        onOpenChange={(open) => {
          setShowDialog(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingBerkas ? "Edit Syarat Berkas" : "Tambah Syarat Berkas"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>
                  Nama Berkas <span className="text-red-500">*</span>
                </Label>
                <Input
                  placeholder="Contoh: Kartu Keluarga"
                  value={formData.nama_berkas}
                  onChange={(e) =>
                    setFormData({ ...formData, nama_berkas: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>
                  Kode Berkas (Unik) <span className="text-red-500">*</span>
                </Label>
                <Input
                  placeholder="Contoh: kk"
                  value={formData.kode_berkas}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      kode_berkas: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, "_"),
                    })
                  }
                  required
                />
              </div>
            </div>

            {/* ───── Multi-Checkbox Jalur ───── */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-500" />
                Berlaku untuk Jalur
                <span className="text-xs text-slate-400 font-normal">
                  (kosongkan = semua jalur)
                </span>
              </Label>
              <div className="border rounded-xl p-3 space-y-2 bg-slate-100">
                {/* Semua Jalur option */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-300">
                  <div>
                    <p className="text-sm font-medium text-slate-700">
                      Semua Jalur
                    </p>
                    <p className="text-xs text-slate-400">
                      Tidak centang jalur manapun = berlaku untuk semua
                    </p>
                  </div>
                  {formData.jalur_ids.length === 0 && (
                    <Badge className="bg-emerald-100 text-emerald-700 border-none text-xs">
                      Aktif
                    </Badge>
                  )}
                </div>
                {/* List jalur dengan checkbox */}
                {jalurList.length === 0 ? (
                  <p className="text-sm text-slate-400 italic py-2 text-center">
                    Belum ada jalur terdaftar
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {jalurList.map((jalur) => {
                      const jid = jalur.idjalur || jalur.id;
                      const checked = formData.jalur_ids.includes(jid);
                      return (
                        <label
                          key={jid}
                          className={`flex items-center gap-3 p-2.5 rounded-xl border-2 cursor-pointer transition-all ${
                            checked
                              ? "border-blue-500 bg-blue-50"
                              : "border-slate-300 bg-white hover:border-blue-200"
                          }`}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleJalur(jid)}
                          />
                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-sm font-medium truncate ${checked ? "text-blue-700" : "text-slate-700"}`}
                            >
                              {jalur.nama_jalur}
                            </p>
                            {jalur.jenjang && (
                              <p className="text-xs text-slate-400">
                                {jalur.jenjang}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {formData.jalur_ids.length === 0
                  ? "✅ Berkas ini akan muncul untuk semua peserta dari jalur manapun"
                  : `📌 Berkas ini hanya untuk peserta jalur: ${getJalurNames(formData.jalur_ids).join(", ")}`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Format File</Label>
                <Input
                  placeholder="pdf,jpg,jpeg,png"
                  value={formData.tipe_allowed}
                  onChange={(e) =>
                    setFormData({ ...formData, tipe_allowed: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Max Size (MB)</Label>
                <Input
                  type="number"
                  min="0.1"
                  step="0.1"
                  placeholder="0.5"
                  value={formData.max_size_kb > 0 ? (formData.max_size_kb / 1024).toFixed(2) : ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData({
                      ...formData,
                      max_size_kb: val === "" ? 0 : Math.round(parseFloat(val) * 1024),
                    });
                  }}
                  onBlur={(e) => {
                    const val = parseFloat(e.target.value);
                    if (isNaN(val) || val <= 0) {
                      setFormData({ ...formData, max_size_kb: 512 });
                    }
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Keterangan (opsional)</Label>
              <Input
                placeholder="Contoh: Scan KK asli yang masih berlaku"
                value={formData.keterangan}
                onChange={(e) =>
                  setFormData({ ...formData, keterangan: e.target.value })
                }
              />
            </div>

            <div className="flex items-center gap-6 pt-1">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="required"
                  checked={formData.is_required}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_required: checked === true })
                  }
                />
                <Label htmlFor="required" className="cursor-pointer">
                  Wajib diunggah
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_active: checked === true })
                  }
                />
                <Label htmlFor="active" className="cursor-pointer">
                  Aktif
                </Label>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDialog(false)}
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
