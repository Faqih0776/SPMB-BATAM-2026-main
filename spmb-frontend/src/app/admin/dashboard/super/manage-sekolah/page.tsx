"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { cn } from "@/lib/utils";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import {
  Eye,
  School,
  Users,
  ChevronDown,
  Plus,
  Edit,
  Trash2,
  Activity,
  Shield,
  MoreHorizontal,
  MapPinned,
} from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

type Jenjang = "ALL" | "SD" | "SMP";

interface Sekolah {
  id: number;
  npsn: string;
  nama_sekolah: string;
  jenjang: "SD" | "SMP";
  quota_zonasi: number;
  quota_afirmasi: number;
  quota_perpindahan: number;
  quota_prestasi: number;
  alamat?: string;
  lat?: number;
  long?: number;
  no_telp?: string;
  website?: string;
  total_quota: number;
  irisan?: string | null;
  kecamatan?: string;
  status: number;
}

const getCoverageCount = (irisan?: string | null) =>
  (irisan || "")
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value > 0).length;

export default function SuperAdminManageSekolah() {
  const { token, admin } = useAdminAuth();
  const router = useRouter();
  const [jenjang, setJenjang] = useState<Jenjang>("ALL");
  const [sekolahs, setSekolahs] = useState<Sekolah[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [kecamatanFilter, setKecamatanFilter] = useState<string>("all");

  useEffect(() => {
    if (!token) return;
    loadSekolahs();
  }, [token, jenjang]);

  const loadSekolahs = async () => {
    if (!token) return;

    setLoading(true);
    try {
      const url =
        jenjang === "ALL"
          ? getApiUrl("/api/v1/admin/super/sekolah")
          : getApiUrl(`/api/v1/admin/super/sekolah?jenjang=${jenjang}`);

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setSekolahs(data.data || []);
      }
    } catch (error) {
      console.error("Error loading sekolah:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleView = (sekolah: Sekolah) => {
    router.push(`/admin/dashboard/super/manage-sekolah/${sekolah.id}`);
  };

  const handleEdit = (sekolah: Sekolah) => {
    router.push(`/admin/dashboard/super/manage-sekolah/${sekolah.id}/edit`);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus sekolah ini?")) return;

    if (!token) {
      alert("Token tidak tersedia. Silakan login ulang.");
      return;
    }

    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/super/sekolah/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        await loadSekolahs();
      } else {
        alert("Gagal menghapus sekolah");
      }
    } catch (error) {
      alert("Gagal menghapus sekolah: " + error);
    }
  };

  const handleToggleStatus = async (sekolahId: number) => {
    const sekolah = sekolahs.find((s) => s.id === sekolahId);
    if (!sekolah) return;

    const isDeactivating = sekolah.status === 1;

    if (isDeactivating) {
      let impactConfirmed = false;
      try {
        const impactRes = await fetch(
          getApiUrl(`/api/v1/admin/super/sekolah/${sekolahId}/impact`),
          { headers: { Authorization: `Bearer ${token}` } },
        );

        if (impactRes.ok) {
          const { data } = await impactRes.json();
          if (data && data.total > 0) {
            if (!confirm(
              `PERINGATAN: Sekolah ini dipilih oleh ${data.total} siswa:\n` +
              `- ${data.pending} Dalam Verifikasi (Belum diverifikasi)\n` +
              `- ${data.verified} Terverifikasi\n\n` +
              `Jika dinonaktifkan, siswa tersebut harus memilih sekolah ulang.\n\n` +
              `Apakah Anda yakin ingin melanjutkan?`
            )) return;
            impactConfirmed = true;
          }
        }
      } catch (error) {
        console.error("Error checking impact:", error);
      }

      // Fallback confirmation if no impact warning was shown
      if (!impactConfirmed) {
        if (!confirm(`Apakah Anda yakin ingin menonaktifkan sekolah ${sekolah.nama_sekolah}?`)) return;
      }
    } else {
      if (!confirm(`Apakah Anda yakin ingin mengaktifkan sekolah ${sekolah.nama_sekolah}?`)) return;
    }

    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/super/sekolah/${sekolahId}`),
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            is_active: !isDeactivating,
          }),
        },
      );

      if (res.ok) {
        alert(
          `Sekolah berhasil ${isDeactivating ? "dinonaktifkan" : "diaktifkan"}!`,
        );
        await loadSekolahs();
      } else {
        alert("Gagal mengubah status sekolah");
      }
    } catch (error) {
      alert("Gagal mengubah status sekolah: " + error);
    }
  };

  const columns: ColumnDef<Sekolah>[] = [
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
      accessorKey: "nama_sekolah",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nama Sekolah" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs font-semibold">
              {row.original.nama_sekolah.charAt(0).toUpperCase()}
            </div>
            <div className="font-medium">{row.getValue("nama_sekolah")}</div>
          </div>
        );
      },
    },
    {
      accessorKey: "npsn",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="NPSN" />
      ),
      cell: ({ row }) => <div className="text-sm">{row.getValue("npsn")}</div>,
    },
    {
      accessorKey: "kecamatan",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Kecamatan" />,
      cell: ({ row }) => <div className="text-sm">{row.getValue("kecamatan") || "-"}</div>,
    },
    {
      accessorKey: "jenjang",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Jenjang" />
      ),
      cell: ({ row }) => {
        const jenjang = row.getValue("jenjang") as string;
        return (
          <Badge className={jenjang === "SD" ? "bg-blue-600 text-white" : "bg-purple-600 text-white"}>
            {jenjang}
          </Badge>
        );
      },
    },
    {
      accessorKey: "total_quota",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Total Kuota" />
      ),
      cell: ({ row }) => {
        return (
          <div className="text-sm font-medium">
            {row.original.total_quota || 0}
          </div>
        );
      },
    },
    {
      id: "coverage_count",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Cakupan" />,
      cell: ({ row }) => {
        const coverageCount = getCoverageCount(row.original.irisan);
        return (
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{coverageCount} kelurahan</Badge>
          </div>
        );
      },
    },
    {
      accessorKey: "no_telp",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="No. Telepon" />
      ),
      cell: ({ row }) => {
        const noTelp = row.original.no_telp;
        return (
          <div className="text-sm">
            {noTelp ? (
              <a
                href={`tel:${noTelp}`}
                className="text-blue-600 hover:underline"
              >
                {noTelp}
              </a>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>
        );
      },
    },
    {
      id: "coordinates",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Koordinat" />
      ),
      cell: ({ row }) => {
        const sekolah = row.original;
        if (sekolah.lat && sekolah.long) {
          return (
            <div className="text-sm">
              <a
                href={`https://maps.google.com/?q=${sekolah.lat},${sekolah.long}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline flex items-center gap-1"
              >
                <span>
                  {sekolah.lat.toFixed(4)}, {sekolah.long.toFixed(4)}
                </span>
                <svg
                  className="h-3 w-3"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
              </a>
            </div>
          );
        }
        return <span className="text-muted-foreground text-sm">-</span>;
      },
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const status = row.getValue("status") as number;
        return (
          <Badge
            className={cn(
              "gap-1 border-none shadow-sm text-white",
              status === 1 ? "bg-emerald-600" : "bg-red-600"
            )}
          >
            <Activity className="h-3 w-3" />
            {status === 1 ? "Aktif" : "Nonaktif"}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const sekolah = row.original;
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
              <DropdownMenuItem onClick={() => handleView(sekolah)}>
                <Eye className="mr-2 h-4 w-4" />
                Lihat Detail
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleToggleStatus(sekolah.id)}>
                <Shield className="mr-2 h-4 w-4" />
                {sekolah.status === 1 ? "Nonaktifkan" : "Aktifkan"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push(`/admin/dashboard/super/sekolah/${sekolah.id}/zonasi`)}>
                <MapPinned className="mr-2 h-4 w-4" />
                Kelola Irisan
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleEdit(sekolah)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleDelete(sekolah.id)}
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
      title="Manajemen Sekolah"
      description="Kelola data sekolah SD dan SMP"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-5 rounded-xl border border-blue-100 shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-blue-50 flex items-center justify-center">
            <School className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Total Sekolah</p>
            <h3 className="text-2xl font-bold text-slate-800">{sekolahs.length}</h3>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-indigo-100 shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-indigo-50 flex items-center justify-center">
            <Users className="h-6 w-6 text-indigo-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Total Daya Tampung</p>
            <h3 className="text-2xl font-bold text-slate-800">
              {sekolahs.reduce((acc, curr) => acc + (curr.total_quota || 0), 0)}
            </h3>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-emerald-100 shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-emerald-50 flex items-center justify-center">
            <Activity className="h-6 w-6 text-emerald-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Rata-rata Kuota</p>
            <h3 className="text-2xl font-bold text-slate-800">
              {sekolahs.length > 0
                ? Math.round(sekolahs.reduce((acc, curr) => acc + (curr.total_quota || 0), 0) / sekolahs.length)
                : 0}
            </h3>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex items-center justify-between border-b p-6">
          <h2 className="text-xl font-semibold">
            Daftar Sekolah {jenjang === "ALL" ? "Semua" : jenjang}
          </h2>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => router.push("/admin/dashboard/super/cakupan-kelurahan")}
            >
              <MapPinned className="mr-2 h-4 w-4" />
              Cakupan Kelurahan
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const query = jenjang !== "ALL" ? `?jenjang=${jenjang}` : "";
                router.push(`/admin/dashboard/super/manage-sekolah/bulk-add${query}`);
              }}
            >
              <Activity className="mr-2 h-4 w-4" />
              Bulk Search Add
            </Button>
            <Button
              onClick={() => {
                const query = jenjang !== "ALL" ? `?jenjang=${jenjang}` : "";
                router.push(`/admin/dashboard/super/manage-sekolah/create${query}`);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Tambah Sekolah
            </Button>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex gap-2">
              {(["ALL", "SD", "SMP"] as Jenjang[]).map((type) => (
                <Button
                  key={type}
                  variant={jenjang === type ? "default" : "outline"}
                  onClick={() => {
                    setJenjang(type);
                    setSelectedIds([]);
                  }}
                >
                  {type === "ALL" ? "Semua" : type}
                </Button>
              ))}
              <div className="relative ml-4">
                <select
                  value={kecamatanFilter}
                  onChange={(e) => setKecamatanFilter(e.target.value)}
                  className="pl-4 pr-10 py-2 text-sm border border-slate-300 rounded-lg w-56 appearance-none bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer shadow-sm hover:border-slate-300 font-medium text-slate-700"
                >
                  <option value="all">Semua Kecamatan</option>
                  {Array.from(new Set(sekolahs.map(s => s.kecamatan).filter(Boolean))).sort().map(kec => (
                    <option key={kec} value={kec}>{kec}</option>
                  ))}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <ChevronDown className="h-4 w-4" />
                </div>
              </div>
            </div>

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
                  <DropdownMenuItem onClick={async () => {
                    if (!confirm(`Aktifkan ${selectedIds.length} sekolah terpilih?`)) return;
                    setLoading(true);
                    try {
                      const promises = selectedIds.map(id =>
                        fetch(getApiUrl(`/api/v1/admin/super/sekolah/${id}`), {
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
                      await loadSekolahs();
                      setSelectedIds([]);
                    } catch (err) {
                      alert("Terjadi kesalahan saat memproses data.");
                    } finally {
                      setLoading(false);
                    }
                  }}>
                    <Shield className="mr-2 h-4 w-4 text-green-600" />
                    Aktifkan Terpilih
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={async () => {
                    setLoading(true);
                    try {
                      // 1. Check Impact for ALL selected schools
                      let totalImpact = 0;
                      let impactedSchoolsCount = 0;

                      const impactPromises = selectedIds.map(async (id) => {
                        try {
                          const res = await fetch(getApiUrl(`/api/v1/admin/super/sekolah/${id}/impact`), {
                            headers: { Authorization: `Bearer ${token}` }
                          });
                          if (res.ok) {
                            const json = await res.json();
                            return json.data?.total || 0;
                          }
                        } catch (e) { return 0; }
                        return 0;
                      });

                      const impacts = await Promise.all(impactPromises);
                      impacts.forEach(count => {
                        if (count > 0) {
                          totalImpact += count;
                          impactedSchoolsCount++;
                        }
                      });

                      setLoading(false); // Hide loading momentarily for confirm dialog

                      let confirmed = false;
                      if (totalImpact > 0) {
                        confirmed = confirm(
                          `PERINGATAN: ${impactedSchoolsCount} dari ${selectedIds.length} sekolah yang dipilih memiliki total ${totalImpact} siswa terdaftar/dalam verifikasi.\n\n` +
                          `Menonaktifkan sekolah-sekolah ini akan me-reset pilihan siswa tersebut.\n` +
                          `Apakah Anda yakin ingin melanjutkan?`
                        );
                      } else {
                        confirmed = confirm(`Nonaktifkan ${selectedIds.length} sekolah terpilih?`);
                      }

                      if (!confirmed) return;

                      setLoading(true);
                      const promises = selectedIds.map(id =>
                        fetch(getApiUrl(`/api/v1/admin/super/sekolah/${id}`), {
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
                      await loadSekolahs();
                      setSelectedIds([]);
                    } catch (err) {
                      alert("Terjadi kesalahan: " + err);
                    } finally {
                      setLoading(false);
                    }
                  }}>
                    <Activity className="mr-2 h-4 w-4 text-emerald-600" />
                    Nonaktifkan Terpilih
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={async () => {
                    if (!confirm(`PERINGATAN: Anda akan MENGHAPUS ${selectedIds.length} sekolah secara permanen.\nData yang sudah dihapus tidak dapat dikembalikan.\n\nLanjutkan?`)) return;
                    setLoading(true);
                    try {
                      const promises = selectedIds.map(id =>
                        fetch(getApiUrl(`/api/v1/admin/super/sekolah/${id}`), {
                          method: "DELETE",
                          headers: { Authorization: `Bearer ${token}` },
                        })
                      );
                      await Promise.allSettled(promises);
                      alert("Proses penghapusan selesai.");
                      await loadSekolahs();
                      setSelectedIds([]);
                    } catch (err) {
                      alert("Gagal menghapus data: " + err);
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
          </div>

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
              data={sekolahs.filter(s => kecamatanFilter === "all" || s.kecamatan === kecamatanFilter)}
              searchKey="nama_sekolah"
              searchPlaceholder="Cari sekolah berdasarkan nama..."
              onRowSelectionChange={setSelectedIds}
              getRowId={(row) => String(row.id)}
            />
          )}
        </div>
      </div>
    </AdminLayout >
  );
}
