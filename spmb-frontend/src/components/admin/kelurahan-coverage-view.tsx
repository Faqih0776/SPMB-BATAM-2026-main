"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, MapPinned, School, Search, Eye, Pencil, Plus, RefreshCcw, Building2, CheckCircle2, Map, ArrowRight } from "lucide-react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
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

interface CoverageSchool {
  id: number;
  nama_sekolah: string;
  jenjang: string;
  status: number;
  kecamatan?: string;
  coverage_count: number;
}

interface CoverageRow {
  idkelurahan: number;
  namekelurahan: string;
  nama_kecamatan: string;
  school_count: number;
  schools: CoverageSchool[];
}

interface CoverageDetailResponse {
  kelurahan: {
    idkelurahan: number;
    namekelurahan: string;
    nama_kecamatan: string;
  };
  selected_school_ids: number[];
  covered_schools: CoverageSchool[];
  available_schools: CoverageSchool[];
  school_count: number;
}

function normalizeCoverageSchool(school: Partial<CoverageSchool> | null | undefined): CoverageSchool {
  return {
    id: Number(school?.id || 0),
    nama_sekolah: school?.nama_sekolah || "",
    jenjang: school?.jenjang || "",
    status: Number(school?.status || 0),
    kecamatan: school?.kecamatan || "",
    coverage_count: Number(school?.coverage_count || 0),
  };
}

function normalizeCoverageRow(row: Partial<CoverageRow> | null | undefined): CoverageRow {
  const schools = Array.isArray(row?.schools) ? row!.schools : [];
  return {
    idkelurahan: Number(row?.idkelurahan || 0),
    namekelurahan: row?.namekelurahan || "",
    nama_kecamatan: row?.nama_kecamatan || "",
    school_count: Number(row?.school_count || schools.length || 0),
    schools: schools.map((school) => normalizeCoverageSchool(school)),
  };
}

function normalizeCoverageDetail(detail: Partial<CoverageDetailResponse> | null | undefined): CoverageDetailResponse | null {
  if (!detail?.kelurahan) return null;

  return {
    kelurahan: {
      idkelurahan: Number(detail.kelurahan.idkelurahan || 0),
      namekelurahan: detail.kelurahan.namekelurahan || "",
      nama_kecamatan: detail.kelurahan.nama_kecamatan || "",
    },
    selected_school_ids: Array.isArray(detail.selected_school_ids)
      ? detail.selected_school_ids.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0)
      : [],
    covered_schools: Array.isArray(detail.covered_schools)
      ? detail.covered_schools.map((school) => normalizeCoverageSchool(school))
      : [],
    available_schools: Array.isArray(detail.available_schools)
      ? detail.available_schools.map((school) => normalizeCoverageSchool(school))
      : [],
    school_count: Number(detail.school_count || 0),
  };
}

function groupByJenjang(items: CoverageSchool[]) {
  return {
    SD: items.filter((item) => item.jenjang?.toUpperCase() === "SD"),
    SMP: items.filter((item) => item.jenjang?.toUpperCase() === "SMP"),
    OTHER: items.filter((item) => !["SD", "SMP"].includes((item.jenjang || "").toUpperCase())),
  };
}

export function KelurahanCoverageView({
  scope,
  title,
}: {
  scope: "dinas" | "super";
  title: string;
}) {
  const { token } = useAdminAuth();
  const [rows, setRows] = useState<CoverageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogMode, setDialogMode] = useState<"detail" | "edit" | null>(null);
  const [activeKelurahanId, setActiveKelurahanId] = useState<number | null>(null);
  const [detail, setDetail] = useState<CoverageDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [schoolSearch, setSchoolSearch] = useState("");
  const [selectedSchoolIds, setSelectedSchoolIds] = useState<number[]>([]);

  const loadRows = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(getApiUrl("/api/v1/admin/coverage/kelurahan"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await response.json();
      const normalizedRows = Array.isArray(json?.data)
        ? json.data.map((row: Partial<CoverageRow>) => normalizeCoverageRow(row))
        : [];
      setRows(normalizedRows);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRows();
  }, [token]);

  const openDialog = async (kelurahanId: number, mode: "detail" | "edit") => {
    if (!token) return;
    setDialogMode(mode);
    setActiveKelurahanId(kelurahanId);
    setDetailLoading(true);
    setSchoolSearch("");
    try {
      const response = await fetch(getApiUrl(`/api/v1/admin/coverage/kelurahan/${kelurahanId}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await response.json();
      const data = normalizeCoverageDetail(json?.data || null);
      setDetail(data);
      setSelectedSchoolIds(data?.selected_school_ids || []);
    } catch {
      setDetail(null);
      setSelectedSchoolIds([]);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSave = async () => {
    if (!token || !activeKelurahanId) return;
    setSaving(true);
    try {
      const response = await fetch(getApiUrl(`/api/v1/admin/coverage/kelurahan/${activeKelurahanId}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ school_ids: selectedSchoolIds }),
      });
      const json = await response.json();
      if (!response.ok || !json?.status) {
        throw new Error(json?.message || "Gagal menyimpan cakupan kelurahan");
      }
      await loadRows();
      await openDialog(activeKelurahanId, "detail");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Gagal menyimpan cakupan kelurahan");
    } finally {
      setSaving(false);
    }
  };

  const filteredRows = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return rows;

    return rows.filter((row) => {
      const schools = Array.isArray(row.schools) ? row.schools : [];
      const baseMatch =
        row.namekelurahan.toLowerCase().includes(keyword) ||
        (row.nama_kecamatan || "").toLowerCase().includes(keyword);

      if (baseMatch) return true;

      return schools.some((school) =>
        `${school.nama_sekolah} ${school.jenjang}`.toLowerCase().includes(keyword)
      );
    });
  }, [rows, search]);

  const editableSchoolList = useMemo(() => {
    const allSchools = [...(detail?.covered_schools || []), ...(detail?.available_schools || [])].sort((a, b) => {
      if (a.jenjang === b.jenjang) return a.nama_sekolah.localeCompare(b.nama_sekolah);
      return a.jenjang.localeCompare(b.jenjang);
    });

    const keyword = schoolSearch.trim().toLowerCase();
    if (!keyword) return allSchools;

    return allSchools.filter((school) =>
      `${school.nama_sekolah} ${school.jenjang} ${school.kecamatan || ""}`.toLowerCase().includes(keyword)
    );
  }, [detail, schoolSearch]);

  const groupedCovered = useMemo(() => groupByJenjang(detail?.covered_schools || []), [detail]);
  const summary = useMemo(() => {
    const totalKelurahan = rows.length;
    const coveredKelurahan = rows.filter((row) => row.school_count > 0).length;
    const uncoveredKelurahan = totalKelurahan - coveredKelurahan;
    const totalRelasi = rows.reduce((acc, row) => acc + row.school_count, 0);

    return { totalKelurahan, coveredKelurahan, uncoveredKelurahan, totalRelasi };
  }, [rows]);

  return (
    <div className="space-y-6 p-6">
      <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.14),_transparent_36%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.12),_transparent_28%),linear-gradient(180deg,_#ffffff_0%,_#f8fafc_100%)] p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-700">
                <MapPinned className="h-3.5 w-3.5" />
                Cakupan Kelurahan
              </div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900">{title}</h1>
              <p className="max-w-3xl text-sm leading-6 text-slate-600">
                Kelola relasi sekolah dan kelurahan untuk jalur zonasi/domisili. Semua perubahan menulis langsung ke
                <code> ms_sekolah.irisan</code> dan sinkron dengan editor per sekolah.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
              <label className="relative block w-full md:w-80">
                <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kelurahan, kecamatan, atau sekolah"
                  className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-400"
                />
              </label>
              <Button variant="outline" className="h-12 rounded-2xl bg-white" onClick={loadRows}>
                <RefreshCcw className="mr-2 h-4 w-4" />
                Refresh
              </Button>
            </div>
          </div>
        </div>

        <div className="grid gap-3 p-6 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
              <Map className="h-5 w-5" />
            </div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Kelurahan</p>
            <p className="mt-2 text-3xl font-black tracking-tight text-slate-900">{summary.totalKelurahan}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Sudah Tercakup</p>
            <p className="mt-2 text-3xl font-black tracking-tight text-slate-900">{summary.coveredKelurahan}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <MapPinned className="h-5 w-5" />
            </div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Belum Tercakup</p>
            <p className="mt-2 text-3xl font-black tracking-tight text-slate-900">{summary.uncoveredKelurahan}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
              <Building2 className="h-5 w-5" />
            </div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Relasi</p>
            <p className="mt-2 text-3xl font-black tracking-tight text-slate-900">{summary.totalRelasi}</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white">
          <div className="flex items-center gap-3 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm font-medium">Memuat cakupan kelurahan...</span>
          </div>
        </div>
      ) : filteredRows.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Search className="h-6 w-6" />
            </div>
            <h2 className="mt-5 text-xl font-black tracking-tight text-slate-900">Tidak ada data yang cocok</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
              Ubah kata kunci pencarian untuk menampilkan kelurahan, kecamatan, atau sekolah yang ingin dikelola.
            </p>
          </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredRows.map((row) => (
            <section key={row.idkelurahan} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300 hover:shadow-md">
              {(() => {
                const schools = Array.isArray(row.schools) ? row.schools : [];
                return (
                  <>
                    <div className="border-b border-slate-100 p-5">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-3">
                          <div>
                            <h2 className="text-lg font-black text-slate-900">{row.namekelurahan}</h2>
                            <p className="text-sm text-slate-500">{row.nama_kecamatan || "Kecamatan tidak tersedia"}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-700">
                              <School className="h-3.5 w-3.5" />
                              {row.school_count} sekolah
                            </div>
                            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-700">
                              <MapPinned className="h-3.5 w-3.5" />
                              Jalur zonasi/domisili
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" className="h-9 rounded-xl" onClick={() => openDialog(row.idkelurahan, "detail")}>
                            <Eye className="mr-2 h-4 w-4" />
                            Detail
                          </Button>
                          <Button variant="outline" className="h-9 rounded-xl" onClick={() => openDialog(row.idkelurahan, "edit")}>
                            <Plus className="mr-2 h-4 w-4" />
                            Tambah
                          </Button>
                          <Button className="h-9 rounded-xl" onClick={() => openDialog(row.idkelurahan, "edit")}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </Button>
                        </div>
                      </div>
                    </div>

              {schools.length === 0 ? (
                <div className="p-5">
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5">
                    <p className="text-sm font-medium text-slate-700">Belum ada sekolah yang tercakup.</p>
                    <p className="mt-1 text-sm text-slate-500">
                      Tambahkan sekolah agar kelurahan ini masuk ke aturan irisan yang aktif.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 p-5">
                  <div className="grid gap-3 md:grid-cols-2">
                    {schools.slice(0, 6).map((school) => (
                      <div key={`${row.idkelurahan}-${school.id}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-slate-900">{school.nama_sekolah}</p>
                            <p className="text-xs text-slate-500">{school.kecamatan || "Kecamatan sekolah belum diisi"}</p>
                            <div className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-blue-700">
                              {school.jenjang || "Lainnya"}
                            </div>
                          </div>
                          <Badge variant={school.status === 1 ? "default" : "secondary"}>
                            {school.status === 1 ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                  {schools.length > 6 && (
                    <button
                      type="button"
                      onClick={() => openDialog(row.idkelurahan, "detail")}
                      className="inline-flex items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:border-blue-400 hover:text-blue-700"
                    >
                      Lihat {schools.length - 6} sekolah lainnya
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
                  </>
                );
              })()}
            </section>
          ))}
        </div>
      )}

      <Dialog open={dialogMode !== null} onOpenChange={(open) => !open && setDialogMode(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {dialogMode === "edit" ? "Edit Cakupan Kelurahan" : "Detail Cakupan Kelurahan"}
            </DialogTitle>
            <DialogDescription>
              {detail?.kelurahan
                ? `${detail.kelurahan.namekelurahan} • ${detail.kelurahan.nama_kecamatan}`
                : "Memuat detail kelurahan..."}
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="flex min-h-[240px] items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
            </div>
          ) : !detail ? (
            <p className="text-sm text-slate-500">Detail kelurahan tidak dapat dimuat.</p>
          ) : dialogMode === "detail" ? (
            <div className="space-y-5">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Sekolah</p>
                  <p className="mt-2 text-2xl font-black text-slate-900">{detail.school_count}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Sekolah SD</p>
                  <p className="mt-2 text-2xl font-black text-blue-700">{groupedCovered.SD.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Sekolah SMP</p>
                  <p className="mt-2 text-2xl font-black text-emerald-700">{groupedCovered.SMP.length}</p>
                </div>
              </div>

              {(["SD", "SMP"] as const).map((jenjang) => {
                const schools = groupedCovered[jenjang];
                return (
                  <div key={jenjang} className="space-y-3">
                    <h3 className="text-sm font-black uppercase tracking-wide text-slate-700">
                      {jenjang} • {schools.length} sekolah
                    </h3>
                    {schools.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                        Belum ada sekolah {jenjang} yang mencakup kelurahan ini.
                      </p>
                    ) : (
                      <div className="grid gap-3 md:grid-cols-2">
                        {schools.map((school) => (
                          <div key={school.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-bold text-slate-900">{school.nama_sekolah}</p>
                                <p className="mt-1 text-xs text-slate-500">{school.kecamatan || "Kecamatan sekolah belum diisi"}</p>
                              </div>
                              <Badge variant={school.status === 1 ? "default" : "secondary"}>
                                {school.status === 1 ? "Aktif" : "Nonaktif"}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                Tambahkan atau hapus sekolah yang mencakup kelurahan ini. Perubahan akan langsung menulis ke relasi
                <code className="ml-1">ms_sekolah.irisan</code> dan sinkron dengan editor per-sekolah.
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Sekolah Dipilih</p>
                  <p className="mt-2 text-2xl font-black text-slate-900">{selectedSchoolIds.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Pilihan Tersedia</p>
                  <p className="mt-2 text-2xl font-black text-slate-900">{editableSchoolList.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Kelurahan Aktif</p>
                  <p className="mt-2 text-sm font-black text-slate-900">{detail.kelurahan.namekelurahan}</p>
                </div>
              </div>

              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  placeholder="Cari sekolah, jenjang, atau kecamatan"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-400 focus:bg-white"
                />
              </label>

              <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                {editableSchoolList.map((school) => {
                  const checked = selectedSchoolIds.includes(school.id);
                  return (
                    <label
                      key={school.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4 transition ${
                        checked
                          ? "border-blue-300 bg-blue-50/50"
                          : "border-slate-200 hover:border-blue-300 hover:bg-slate-50"
                      }`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) => {
                          setSelectedSchoolIds((current) =>
                            value
                              ? [...current, school.id]
                              : current.filter((item) => item !== school.id)
                          );
                        }}
                        className="mt-0.5"
                      />
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-slate-900">{school.nama_sekolah}</p>
                            <p className="mt-1 text-xs text-slate-500">
                              {school.jenjang} • {school.kecamatan || "Kecamatan belum diisi"}
                            </p>
                          </div>
                          <Badge variant={checked ? "default" : "secondary"}>
                            {checked ? "Tercakup" : "Belum"}
                          </Badge>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {dialogMode === "edit" && detail && (
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogMode(null)} disabled={saving}>
                Batal
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Simpan Cakupan
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
