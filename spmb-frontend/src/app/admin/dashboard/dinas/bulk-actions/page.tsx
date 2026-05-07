"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { getApiUrl } from "@/lib/api";
import {
  Loader2,
  Trash2,
  RefreshCw,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Users,
  School,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const STATUS_BADGE: Record<
  string,
  { label: string; color: "default" | "secondary" | "destructive" | "outline" }
> = {
  DITERIMA: { label: "Terima ke Sekolah (Lulus)", color: "default" },
  TERVERIFIKASI: { label: "Terima Berkas (Verifikasi)", color: "default" },
  DITOLAK: { label: "Ditolak", color: "destructive" },
  PENDING: { label: "Dalam Verifikasi", color: "secondary" },
};

const ACTION_CONFIG: Record<
  string,
  { label: string; icon: React.ReactNode; danger: boolean; description: string }
> = {
  verify: {
    label: "Verifikasi Berkas",
    icon: <ShieldCheck className="h-4 w-4" />,
    danger: false,
    description: "Ubah status berkas peserta yang dipilih",
  },
  delete: {
    label: "Hapus Data",
    icon: <Trash2 className="h-4 w-4" />,
    danger: true,
    description: "Hapus permanen data yang dipilih (tidak bisa dikembalikan)",
  },
  activate: {
    label: "Aktifkan",
    icon: <ToggleRight className="h-4 w-4" />,
    danger: false,
    description: "Aktifkan sekolah yang dipilih",
  },
  deactivate: {
    label: "Nonaktifkan",
    icon: <ToggleLeft className="h-4 w-4" />,
    danger: true,
    description: "Nonaktifkan sekolah yang dipilih",
  },
};

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export default function BulkActionsPage() {
  const { token } = useAdminAuth();

  const [entityType, setEntityType] = useState<"peserta" | "sekolah">(
    "peserta",
  );
  const [jenjang, setJenjang] = useState<"SD" | "SMP">("SMP");
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [action, setAction] = useState<string>("");
  const [executing, setExecuting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Verify params
  const [verifyStatus, setVerifyStatus] = useState<
    "TERVERIFIKASI" | "DITERIMA" | "DITOLAK"
  >("TERVERIFIKASI");
  const [verifyNote, setVerifyNote] = useState("");

  // Stats
  const [stats, setStats] = useState<{
    total: number;
    pending: number;
    verified: number;
  } | null>(null);

  // ── Fetch ──────────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setData([]);
    setSelectedIds([]);
    setSearchQuery("");
    setPage(1);
    try {
      const endpoint =
        entityType === "peserta"
          ? `/api/v1/admin/all-peserta?limit=2000&jenjang=${jenjang}`
          : `/api/v1/admin/sekolah?jenjang=${jenjang}`;

      const [dataRes, statsRes] = await Promise.all([
        fetch(getApiUrl(endpoint), {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(getApiUrl(`/api/v1/admin/statistik?jenjang=${jenjang}`), {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const resData = await dataRes.json();
      if (resData.status) {
        let items = resData.data;
        if (resData.data?.data) items = resData.data.data;
        setData(Array.isArray(items) ? items : []);
      } else {
        toast.error(resData.message || "Gagal memuat data");
      }

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        if (statsData.status) {
          const s = statsData.data;
          setStats({
            total: entityType === "peserta" ? s.total_peserta : s.total_sekolah,
            pending: s.pending_verifikasi || 0,
            verified:
              entityType === "peserta"
                ? s.diterima
                : s.total_sekolah - (s.non_aktif || 0),
          });
        }
      }
    } catch {
      toast.error("Terjadi kesalahan sistem saat memuat data");
    } finally {
      setLoading(false);
    }
  }, [token, entityType, jenjang]);

  useEffect(() => {
    if (token) fetchData();
  }, [entityType, jenjang, token, fetchData]);

  // ── Derived: filtered rows ─────────────────────────────────────────────
  const filteredData = useMemo(() => {
    if (!searchQuery) return data;
    const q = searchQuery.toLowerCase();
    return data.filter((item) => {
      if (entityType === "peserta") {
        return (
          String(item.nama_lengkap || "")
            .toLowerCase()
            .includes(q) ||
          String(item.nik || "")
            .toLowerCase()
            .includes(q) ||
          String(item.no_pendaftaran || "")
            .toLowerCase()
            .includes(q)
        );
      }
      return (
        String(item.nama_sekolah || "")
          .toLowerCase()
          .includes(q) ||
        String(item.npsn || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [data, searchQuery, entityType]);

  // Reset page when filter changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery, pageSize]);

  // ── Derived: pagination ────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageData = filteredData.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  // ── Selection helpers ──────────────────────────────────────────────────
  // "all on this page" toggle
  const pageIds = pageData.map((i) => i.id);
  const allPageSel =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const somePageSel = pageIds.some((id) => selectedIds.includes(id));

  const togglePageAll = () => {
    if (allPageSel) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleSelect = (id: number) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );

  const selectAll = () => setSelectedIds(filteredData.map((i) => i.id));
  const clearAll = () => setSelectedIds([]);

  // ── Execute ────────────────────────────────────────────────────────────
  const handleExecuteConfirm = () => {
    if (!action || selectedIds.length === 0) return;
    if (
      action === "verify" &&
      verifyStatus === "DITOLAK" &&
      !verifyNote.trim()
    ) {
      toast.error("Harap isi catatan penolakan");
      return;
    }
    setShowConfirm(true);
  };

  const executeAction = async () => {
    setShowConfirm(false);
    setExecuting(true);
    try {
      const payload: any = {
        entity_type: entityType,
        action,
        ids: selectedIds,
        params:
          action === "verify"
            ? { status: verifyStatus, catatan: verifyNote }
            : {},
      };

      const res = await fetch(getApiUrl("/api/v1/admin/super/bulk-action"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const resData = await res.json();
      if (resData.status) {
        const affected = resData.data?.affected ?? selectedIds.length;
        toast.success(`✅ Berhasil memproses ${affected} data`);
        setAction("");
        setVerifyNote("");
        clearAll();
        fetchData();
      } else {
        toast.error(resData.message || "Gagal memproses data");
      }
    } catch {
      toast.error("Terjadi kesalahan sistem");
    } finally {
      setExecuting(false);
    }
  };

  const actionCfg = ACTION_CONFIG[action];

  // ── Page jump helper ───────────────────────────────────────────────────
  const goToPage = (p: number) => setPage(Math.max(1, Math.min(totalPages, p)));

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Bulk Actions</h2>
          <p className="text-muted-foreground mt-1">
            Kelola data secara massal — pilih baris, pilih aksi, eksekusi.
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw
            className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="rounded-xl border bg-card p-4 flex items-center gap-3">
            {entityType === "peserta" ? (
              <Users className="h-5 w-5 text-blue-500" />
            ) : (
              <School className="h-5 w-5 text-blue-500" />
            )}
            <div>
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="text-xl font-bold">{stats.total ?? 0}</p>
            </div>
          </div>
          {entityType === "peserta" && (
            <div className="rounded-xl border bg-card p-4 flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <div>
                <p className="text-xs text-muted-foreground">
                  Dalam Verifikasi
                </p>
                <p className="text-xl font-bold">{stats.pending ?? 0}</p>
              </div>
            </div>
          )}
          <div className="rounded-xl border bg-card p-4 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <div>
              <p className="text-xs text-muted-foreground">
                {entityType === "peserta" ? "Diterima" : "Aktif"}
              </p>
              <p className="text-xl font-bold">{stats.verified ?? 0}</p>
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-3 bg-muted/40 p-4 rounded-xl border">
        {/* Entity */}
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Entitas
          </label>
          <Select
            value={entityType}
            onValueChange={(v: any) => {
              setEntityType(v);
              setAction("");
            }}
          >
            <SelectTrigger className="w-[185px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="peserta">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" /> Peserta SPMB
                </div>
              </SelectItem>
              <SelectItem value="sekolah">
                <div className="flex items-center gap-2">
                  <School className="h-4 w-4" /> Sekolah
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Jenjang */}
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Jenjang
          </label>
          <Select value={jenjang} onValueChange={(v: any) => setJenjang(v)}>
            <SelectTrigger className="w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="SD">SD</SelectItem>
              <SelectItem value="SMP">SMP</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Search */}
        <div className="grid gap-1.5 flex-1 min-w-[200px]">
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Cari
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder={
                entityType === "peserta"
                  ? "Nama, NIK, No. Pendaftaran..."
                  : "Nama sekolah, NPSN..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Action selector */}
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Aksi Massal
            {selectedIds.length > 0 && (
              <span className="ml-1 text-primary font-normal normal-case">
                ({selectedIds.length} dipilih)
              </span>
            )}
          </label>
          <Select
            value={action}
            onValueChange={setAction}
            disabled={selectedIds.length === 0}
          >
            <SelectTrigger className="w-[205px]">
              <SelectValue placeholder="Pilih Aksi..." />
            </SelectTrigger>
            <SelectContent>
              {entityType === "peserta" && (
                <>
                  <SelectItem value="verify">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-blue-500" />{" "}
                      Verifikasi Berkas
                    </div>
                  </SelectItem>
                  <SelectItem value="delete">
                    <div className="flex items-center gap-2">
                      <Trash2 className="h-4 w-4 text-red-500" /> Hapus Data
                    </div>
                  </SelectItem>
                </>
              )}
              {entityType === "sekolah" && (
                <>
                  <SelectItem value="activate">
                    <div className="flex items-center gap-2">
                      <ToggleRight className="h-4 w-4 text-emerald-500" />{" "}
                      Aktifkan
                    </div>
                  </SelectItem>
                  <SelectItem value="deactivate">
                    <div className="flex items-center gap-2">
                      <ToggleLeft className="h-4 w-4 text-emerald-500" />{" "}
                      Nonaktifkan
                    </div>
                  </SelectItem>
                  <SelectItem value="delete">
                    <div className="flex items-center gap-2">
                      <Trash2 className="h-4 w-4 text-red-500" /> Hapus Sekolah
                    </div>
                  </SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
        </div>

        {/* Verify params */}
        {action === "verify" && (
          <>
            <div className="grid gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Status
              </label>
              <Select
                value={verifyStatus}
                onValueChange={(v: any) => setVerifyStatus(v)}
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TERVERIFIKASI">
                    <div className="flex items-center gap-2 text-indigo-600">
                      <CheckCircle2 className="h-4 w-4" /> Terima Berkas
                      (Verifikasi)
                    </div>
                  </SelectItem>
                  <SelectItem value="DITERIMA">
                    <div className="flex items-center gap-2 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" /> Terima ke Sekolah
                      (Lulus)
                    </div>
                  </SelectItem>
                  <SelectItem value="DITOLAK">
                    <div className="flex items-center gap-2 text-red-500">
                      <XCircle className="h-4 w-4" /> Ditolak
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {verifyStatus === "DITOLAK" && (
              <div className="grid gap-1.5 flex-1 min-w-[180px]">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Catatan Penolakan
                </label>
                <Input
                  placeholder="Alasan penolakan..."
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                />
              </div>
            )}
          </>
        )}

        {/* Execute */}
        {action && selectedIds.length > 0 && (
          <div className="grid gap-1.5">
            <label className="text-[10px] opacity-0">_</label>
            <Button
              variant={actionCfg?.danger ? "destructive" : "default"}
              disabled={executing}
              onClick={handleExecuteConfirm}
              className="gap-2"
            >
              {executing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                actionCfg?.icon
              )}
              {actionCfg?.label} ({selectedIds.length})
            </Button>
          </div>
        )}
      </div>

      {/* Action hint */}
      {action && actionCfg && (
        <div
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm border ${actionCfg.danger ? "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/30 dark:border-red-800 dark:text-red-300" : "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/30 dark:border-blue-800 dark:text-blue-300"}`}
        >
          {actionCfg.icon}
          <span>{actionCfg.description}</span>
        </div>
      )}

      {/* Table card */}
      <div className="border rounded-xl bg-card overflow-hidden">
        {/* Table toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-muted/30 border-b text-sm">
          <div className="text-muted-foreground">
            Menampilkan{" "}
            <strong>
              {filteredData.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filteredData.length)}
            </strong>{" "}
            dari <strong>{filteredData.length}</strong> data
            {filteredData.length !== data.length && (
              <span className="text-xs"> (filter aktif)</span>
            )}
            {selectedIds.length > 0 && (
              <>
                {" "}
                —{" "}
                <strong className="text-primary">
                  {selectedIds.length} dipilih
                </strong>
              </>
            )}
          </div>
          <div className="flex items-center gap-3">
            {/* Select all / clear */}
            {filteredData.length > 0 &&
              (selectedIds.length < filteredData.length ? (
                <button
                  className="text-xs text-primary hover:underline"
                  onClick={selectAll}
                >
                  Pilih semua {filteredData.length} data
                </button>
              ) : (
                <button
                  className="text-xs text-muted-foreground hover:underline"
                  onClick={clearAll}
                >
                  Batal pilih semua
                </button>
              ))}
            {/* Page size */}
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground text-xs">Tampilkan</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => setPageSize(Number(v))}
              >
                <SelectTrigger className="h-7 w-[70px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-muted-foreground text-xs">baris</span>
            </div>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-muted/20">
              <TableHead className="w-[50px]">
                <Checkbox
                  checked={allPageSel}
                  // @ts-ignore – indeterminate is a valid DOM prop
                  data-state={
                    somePageSel && !allPageSel
                      ? "indeterminate"
                      : allPageSel
                        ? "checked"
                        : "unchecked"
                  }
                  onCheckedChange={togglePageAll}
                  disabled={pageData.length === 0}
                  aria-label="Pilih semua di halaman ini"
                />
              </TableHead>
              <TableHead className="w-[60px]">ID</TableHead>
              {entityType === "peserta" ? (
                <>
                  <TableHead>No. Pendaftaran</TableHead>
                  <TableHead>Nama Lengkap</TableHead>
                  <TableHead>NIK</TableHead>
                  <TableHead>Diterima Di</TableHead>
                  <TableHead>Status Berkas</TableHead>
                </>
              ) : (
                <>
                  <TableHead>Nama Sekolah</TableHead>
                  <TableHead>Jenjang</TableHead>
                  <TableHead>NPSN</TableHead>
                  <TableHead>Status</TableHead>
                </>
              )}
              <TableHead className="text-right">Dibuat</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="text-sm">Memuat data...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : pageData.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="h-32 text-center text-muted-foreground"
                >
                  {searchQuery
                    ? "Tidak ada data yang cocok dengan pencarian."
                    : "Tidak ada data."}
                </TableCell>
              </TableRow>
            ) : (
              pageData.map((item) => {
                const isSel = selectedIds.includes(item.id);
                return (
                  <TableRow
                    key={item.id}
                    className={`cursor-pointer transition-colors ${isSel ? "bg-primary/5 border-l-2 border-l-primary" : "hover:bg-muted/30"}`}
                    onClick={() => toggleSelect(item.id)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isSel}
                        onCheckedChange={() => toggleSelect(item.id)}
                      />
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {item.id}
                    </TableCell>
                    {entityType === "peserta" ? (
                      <>
                        <TableCell className="font-mono text-sm">
                          {item.no_pendaftaran || "—"}
                        </TableCell>
                        <TableCell className="font-medium">
                          {item.nama_lengkap}
                        </TableCell>
                        <TableCell className="font-mono text-sm text-muted-foreground">
                          {item.nik}
                        </TableCell>
                        <TableCell>
                          {item.sekolah_diterima ? (
                            <div className="text-xs">
                              <span className="font-bold text-emerald-700">
                                ✅ {item.sekolah_diterima}
                              </span>
                              {item.jalur_diterima && (
                                <span className="block text-slate-400">
                                  {item.jalur_diterima}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const s = (
                              item.status_berkas || "PENDING"
                            ).toUpperCase();
                            const cfg = STATUS_BADGE[s] || {
                              label: s,
                              color: "secondary" as const,
                            };
                            return (
                              <Badge variant={cfg.color}>{cfg.label}</Badge>
                            );
                          })()}
                        </TableCell>
                      </>
                    ) : (
                      <>
                        <TableCell className="font-medium">
                          {item.nama_sekolah}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.jenjang}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-sm text-muted-foreground">
                          {item.npsn}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              item.status === 1 ? "default" : "secondary"
                            }
                          >
                            {item.status === 1 ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </TableCell>
                      </>
                    )}
                    <TableCell className="text-right text-muted-foreground text-sm">
                      {item.created_at
                        ? new Date(item.created_at).toLocaleDateString("id-ID")
                        : "—"}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {/* Pagination footer */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 border-t bg-muted/20">
          <p className="text-sm text-muted-foreground">
            Halaman <strong>{safePage}</strong> dari{" "}
            <strong>{totalPages}</strong>
          </p>
          <div className="flex items-center gap-1">
            {/* First */}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => goToPage(1)}
              disabled={safePage === 1 || loading}
              aria-label="Halaman pertama"
            >
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            {/* Prev */}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => goToPage(safePage - 1)}
              disabled={safePage === 1 || loading}
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {/* Page numbers */}
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(
                (p) =>
                  p === 1 || p === totalPages || Math.abs(p - safePage) <= 2,
              )
              .reduce<(number | "...")[]>((acc, p, idx, arr) => {
                if (idx > 0 && p - (arr[idx - 1] as number) > 1)
                  acc.push("...");
                acc.push(p);
                return acc;
              }, [])
              .map((p, idx) =>
                p === "..." ? (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-2 text-muted-foreground text-sm"
                  >
                    …
                  </span>
                ) : (
                  <Button
                    key={p}
                    variant={p === safePage ? "default" : "outline"}
                    size="icon"
                    className="h-8 w-8 text-sm"
                    onClick={() => goToPage(p as number)}
                    disabled={loading}
                  >
                    {p}
                  </Button>
                ),
              )}

            {/* Next */}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => goToPage(safePage + 1)}
              disabled={safePage === totalPages || loading}
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            {/* Last */}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => goToPage(totalPages)}
              disabled={safePage === totalPages || loading}
              aria-label="Halaman terakhir"
            >
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Jump to page */}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Ke halaman</span>
            <Input
              type="number"
              min={1}
              max={totalPages}
              className="h-8 w-16 text-center text-sm"
              defaultValue={safePage}
              key={safePage}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const v = parseInt((e.target as HTMLInputElement).value);
                  if (!isNaN(v)) goToPage(v);
                }
              }}
              onBlur={(e) => {
                const v = parseInt(e.target.value);
                if (!isNaN(v)) goToPage(v);
              }}
            />
          </div>
        </div>
      </div>

      {/* Confirm Dialog */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              {actionCfg?.danger ? (
                <AlertTriangle className="h-5 w-5 text-red-500" />
              ) : (
                <ShieldCheck className="h-5 w-5 text-blue-500" />
              )}
              Konfirmasi {actionCfg?.label}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm text-muted-foreground mt-2">
                <p>
                  Anda akan melakukan aksi{" "}
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {actionCfg?.label}
                  </span>{" "}
                  pada{" "}
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {selectedIds.length} data {entityType}
                  </span>
                  .
                </p>
                {actionCfg?.danger && (
                  <p className="text-red-500 font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Tindakan ini tidak dapat dibatalkan!
                  </p>
                )}
                {action === "verify" && (
                  <p>
                    Status berkas akan diubah menjadi{" "}
                    <span className="font-bold text-blue-600 dark:text-blue-400">
                      {verifyStatus}
                    </span>
                    .
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeAction}
              className={
                actionCfg?.danger
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : ""
              }
            >
              {executing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Ya, Eksekusi
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
