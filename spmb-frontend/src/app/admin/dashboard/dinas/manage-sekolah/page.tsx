"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { cn } from "@/lib/utils";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  School,
  Users,
  ChevronDown,
  Plus,
  Trash2,
  Activity,
  Shield,
  MoreHorizontal,
  MapPinned,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { columns as createColumns, type Sekolah } from "./columns";

export const dynamic = "force-dynamic";

type Jenjang = "ALL" | "SD" | "SMP";

export default function DinasAdminManageSekolah() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [jenjang, setJenjang] = useState<Jenjang>("ALL");
  const [sekolahs, setSekolahs] = useState<Sekolah[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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
          ? getApiUrl("/api/v1/admin/dinas/sekolah")
          : getApiUrl(`/api/v1/admin/dinas/sekolah?jenjang=${jenjang}`);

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
    router.push(`/admin/dashboard/dinas/manage-sekolah/${sekolah.id}`);
  };

  const handleEdit = (sekolah: Sekolah) => {
    router.push(`/admin/dashboard/dinas/manage-sekolah/${sekolah.id}/edit`);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus sekolah ini?")) return;

    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/sekolah/${id}`), {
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
      try {
        const impactRes = await fetch(
          getApiUrl(`/api/v1/admin/dinas/sekolah/${sekolahId}/impact`),
          { headers: { Authorization: `Bearer ${token}` } },
        );

        if (impactRes.ok) {
          const { data } = await impactRes.json();
          if (data && data.total > 0) {
            if (
              !confirm(
                `PERINGATAN: Sekolah ini dipilih oleh ${data.total} siswa.\nApakah Anda yakin ingin melanjutkan?`,
              )
            )
              return;
          }
        }
      } catch (error) {
        console.error("Error checking impact:", error);
      }
    }

    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/dinas/sekolah/${sekolahId}`),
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
        await loadSekolahs();
      }
    } catch (error) {
      alert("Gagal mengubah status sekolah: " + error);
    }
  };

  const finalColumns = createColumns(
    handleView,
    handleEdit,
    handleDelete,
    handleToggleStatus,
    router,
  );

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
            <h3 className="text-2xl font-bold text-slate-800">
              {sekolahs.length}
            </h3>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-indigo-100 shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-indigo-50 flex items-center justify-center">
            <Users className="h-6 w-6 text-indigo-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">
              Total Daya Tampung
            </p>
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
            <p className="text-sm text-slate-500 font-medium">
              Rata-rata Kuota
            </p>
            <h3 className="text-2xl font-bold text-slate-800">
              {sekolahs.length > 0
                ? Math.round(
                    sekolahs.reduce(
                      (acc, curr) => acc + (curr.total_quota || 0),
                      0,
                    ) / sekolahs.length,
                  )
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
              onClick={() =>
                router.push("/admin/dashboard/dinas/cakupan-kelurahan")
              }
            >
              <MapPinned className="mr-2 h-4 w-4" />
              Cakupan Kelurahan
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const query = jenjang !== "ALL" ? `?jenjang=${jenjang}` : "";
                router.push(
                  `/admin/dashboard/dinas/manage-sekolah/bulk-add${query}`,
                );
              }}
            >
              <Activity className="mr-2 h-4 w-4" />
              Bulk Search Add
            </Button>
            <Button
              onClick={() => {
                const query = jenjang !== "ALL" ? `?jenjang=${jenjang}` : "";
                router.push(
                  `/admin/dashboard/dinas/manage-sekolah/create${query}`,
                );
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
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    setKecamatanFilter(e.target.value)
                  }
                  className="pl-4 pr-10 py-2 text-sm border border-slate-300 rounded-lg w-56 appearance-none bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer shadow-sm hover:border-slate-300 font-medium text-slate-700"
                >
                  <option value="all">Semua Kecamatan</option>
                  {Array.from(
                    new Set(sekolahs.map((s) => s.kecamatan).filter(Boolean)),
                  )
                    .sort()
                    .map((kec) => (
                      <option key={kec} value={kec}>
                        {kec}
                      </option>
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
                  <DropdownMenuItem
                    onClick={async () => {
                      if (
                        !confirm(
                          `Aktifkan ${selectedIds.length} sekolah terpilih?`,
                        )
                      )
                        return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map((id) =>
                          fetch(
                            getApiUrl(`/api/v1/admin/dinas/sekolah/${id}`),
                            {
                              method: "PUT",
                              headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${token}`,
                              },
                              body: JSON.stringify({ is_active: true }),
                            },
                          ),
                        );
                        await Promise.allSettled(promises);
                        await loadSekolahs();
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
                      setLoading(true);
                      try {
                        const impactPromises = selectedIds.map(async (id) => {
                          try {
                            const res = await fetch(
                              getApiUrl(
                                `/api/v1/admin/dinas/sekolah/${id}/impact`,
                              ),
                              {
                                headers: { Authorization: `Bearer ${token}` },
                              },
                            );
                            if (res.ok) {
                              const json = await res.json();
                              return json.data?.total || 0;
                            }
                          } catch (e) {
                            return 0;
                          }
                          return 0;
                        });

                        const impacts = await Promise.all(impactPromises);
                        const totalImpact = impacts.reduce((a, b) => a + b, 0);

                        if (totalImpact > 0) {
                          if (
                            !confirm(
                              `PERINGATAN: Total ${totalImpact} siswa terpengaruh.\nLanjutkan?`,
                            )
                          )
                            return;
                        }

                        const promises = selectedIds.map((id) =>
                          fetch(
                            getApiUrl(`/api/v1/admin/dinas/sekolah/${id}`),
                            {
                              method: "PUT",
                              headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${token}`,
                              },
                              body: JSON.stringify({ is_active: false }),
                            },
                          ),
                        );
                        await Promise.allSettled(promises);
                        await loadSekolahs();
                        setSelectedIds([]);
                      } catch (err) {
                        alert("Terjadi kesalahan: " + err);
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
                        !confirm(
                          `PERINGATAN: Anda akan MENGHAPUS ${selectedIds.length} sekolah secara permanen.\nLanjutkan?`,
                        )
                      )
                        return;
                      setLoading(true);
                      try {
                        const promises = selectedIds.map((id) =>
                          fetch(
                            getApiUrl(`/api/v1/admin/dinas/sekolah/${id}`),
                            {
                              method: "DELETE",
                              headers: { Authorization: `Bearer ${token}` },
                            },
                          ),
                        );
                        await Promise.allSettled(promises);
                        await loadSekolahs();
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
              columns={finalColumns}
              data={
                sekolahs.filter(
                  (s) =>
                    kecamatanFilter === "all" ||
                    s.kecamatan === kecamatanFilter,
                ) as any[]
              }
              searchKey="nama_sekolah"
              searchPlaceholder="Cari sekolah berdasarkan nama..."
              onRowSelectionChange={(rows) => setSelectedIds(rows as string[])}
              getRowId={(row: Sekolah) => String(row.id)}
            />
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
