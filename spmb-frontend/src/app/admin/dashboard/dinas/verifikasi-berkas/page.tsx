"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  Users,
  ShieldCheck,
  XCircle,
  Filter,
  AlertCircle,
  School,
} from "lucide-react";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface JalurInfo {
  idjalur: number;
  nama_jalur: string;
  jenjang?: string;
  status?: number;
}

interface JalurVerificationCard extends JalurInfo {
  total_peserta: number;
  pending_verifikasi: number;
  approved: number;
  rejected: number;
}

interface SekolahVerificationData {
  id_sekolah: number;
  nama_sekolah: string;
  jenjang: string;
  jalur: string;
  jalur_id: number;
  total_peserta: number;
  pending: number;
  approved: number;
  rejected: number;
}

export const dynamic = "force-dynamic";

export default function VerifikasiBerkasPage() {
  const { token } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [jenjangFilter, setJenjangFilter] = useState<"SD" | "SMP" | "all">("all");
  const [viewType, setViewType] = useState<"jalur" | "sekolah">("jalur");
  const [jalurFilter, setJalurFilter] = useState<"all" | number>("all");
  const [showEmptyJalur, setShowEmptyJalur] = useState(false);

  const [pesertaList, setPesertaList] = useState<any[]>([]);
  const [jalurMaster, setJalurMaster] = useState<JalurInfo[]>([]);
  const [jalurList, setJalurList] = useState<JalurVerificationCard[]>([]);
  const [sekolahList, setSekolahList] = useState<SekolahVerificationData[]>([]);

  useEffect(() => {
    if (!token) return;
    fetchVerificationData();
  }, [token, jenjangFilter]);

  useEffect(() => {
    if (!token) return;
    fetchJalurMaster();
  }, [token]);

  useEffect(() => {
    if (!token) return;
    buildVerificationLists(pesertaList);
  }, [token, viewType, pesertaList, jalurFilter, jalurMaster, jenjangFilter, showEmptyJalur]);

  const normalizeJenjang = (p: any): "SD" | "SMP" => {
    const j = String(p?.jenjang || "").toUpperCase();
    if (j === "SD" || j === "SMP") return j;
    const no = String(p?.no_pendaftaran || "").toUpperCase();
    if (no.includes("SMP")) return "SMP";
    if (no.includes("SD")) return "SD";
    return "SD";
  };

  const normalizeStatusBerkas = (p: any): string => String(p?.status_berkas || "").toUpperCase();

  const isApprovedStatus = (status: string) =>
    status === "APPROVED" || status === "DITERIMA" || status === "TERVERIFIKASI";

  const isRejectedStatus = (status: string) => status === "DITOLAK" || status === "REJECTED";

  const isPendingVerification = (p: any, status: string) => {
    return (
      Boolean(p?.complete_berkas) &&
      status !== "REVISI" &&
      !isApprovedStatus(status) &&
      !isRejectedStatus(status)
    );
  };

  const getJalurId = (p: any): number => Number(p?.id_jalur || 0);
  const getJalurName = (p: any): string => String(p?.jalur || "").trim() || "Jalur Tidak Diketahui";

  const filteredPesertaList = useMemo(() => {
    if (jalurFilter === "all") return pesertaList;
    return pesertaList.filter((p) => getJalurId(p) === jalurFilter);
  }, [pesertaList, jalurFilter]);

  const hasUnknownJalur = useMemo(() => pesertaList.some((p) => getJalurId(p) === 0), [pesertaList]);

  const getCurrentSekolah = (p: any): { id: number; name: string } => {
    const id = Number(p?.idsekolah1 || 0);
    const name = String(p?.nama_sekolah1 || "").trim();
    if (id || name) return { id: id || 0, name: name || "Sekolah Tidak Diketahui" };

    const f2 = { id: Number(p?.idsekolah2 || 0), name: String(p?.nama_sekolah2 || "").trim() };
    if (f2.id || f2.name) return { id: f2.id || 0, name: f2.name || "Sekolah Tidak Diketahui" };

    const f3 = { id: Number(p?.idsekolah3 || 0), name: String(p?.nama_sekolah3 || "").trim() };
    if (f3.id || f3.name) return { id: f3.id || 0, name: f3.name || "Sekolah Tidak Diketahui" };

    return { id: 0, name: "Sekolah Tidak Diketahui" };
  };

  const buildVerificationLists = (rows: any[]) => {
    const source = Array.isArray(rows) ? rows : [];
    const activeRows = jalurFilter === "all" ? source : source.filter((p) => getJalurId(p) === jalurFilter);

    if (viewType === "jalur") {
      // Key by jenjang + idjalur so "Semua Jenjang" doesn't mix SD and SMP into one card.
      const jalurMap = new Map<string, JalurVerificationCard>();
      const normalizeJ = (s: any) => String(s || "").trim().toUpperCase();
      const allowedJenjang = (jenjang: string) => {
        if (jenjangFilter === "all") return true;
        const jj = normalizeJ(jenjang);
        return jj === normalizeJ(jenjangFilter) || jj === "ALL" || jj === "";
      };

      // Seed from master jalur so cards show even when counts are 0.
      jalurMaster
        .filter((j) => Number(j.idjalur) > 0)
        .filter((j) => allowedJenjang(String(j.jenjang || "")))
        .filter((j) => (jalurFilter === "all" ? true : Number(j.idjalur) === jalurFilter))
        .forEach((j) => {
          const jenjang = normalizeJ(j.jenjang) || "";
          const key = `${jenjang}_${Number(j.idjalur)}`;
          if (jalurMap.has(key)) return;
          jalurMap.set(key, {
            idjalur: Number(j.idjalur),
            nama_jalur: String(j.nama_jalur || "").trim() || "Jalur Tidak Diketahui",
            jenjang: jenjang || undefined,
            status: typeof j.status === "number" ? j.status : Number(j.status ?? 1),
            total_peserta: 0,
            pending_verifikasi: 0,
            approved: 0,
            rejected: 0,
          });
        });

      // Add "unknown jalur" cards per jenjang if there are such peserta.
      const unknownByJenjang = new Set<string>();
      activeRows.forEach((p: any) => {
        if (getJalurId(p) !== 0) return;
        unknownByJenjang.add(normalizeJenjang(p));
      });
      Array.from(unknownByJenjang.values()).forEach((jenjang) => {
        if (!allowedJenjang(jenjang)) return;
        if (jalurFilter !== "all" && jalurFilter !== 0) return;
        const key = `${jenjang}_0`;
        if (jalurMap.has(key)) return;
        jalurMap.set(key, {
          idjalur: 0,
          nama_jalur: "Belum Memilih Jalur",
          jenjang,
          status: 0,
          total_peserta: 0,
          pending_verifikasi: 0,
          approved: 0,
          rejected: 0,
        });
      });

      // If peserta has jalurId that is not in master (legacy), include it so it can still be actioned.
      if (jalurFilter === "all") {
        activeRows.forEach((p: any) => {
          const id = getJalurId(p);
          if (id <= 0) return;
          const jenjang = normalizeJenjang(p);
          const key = `${jenjang}_${id}`;
          if (jalurMap.has(key)) return;
          jalurMap.set(key, {
            idjalur: id,
            nama_jalur: getJalurName(p),
            jenjang,
            status: 1,
            total_peserta: 0,
            pending_verifikasi: 0,
            approved: 0,
            rejected: 0,
          });
        });
      }

      // Fill counts from peserta.
      activeRows.forEach((p: any) => {
        const id = getJalurId(p);
        const jenjang = normalizeJenjang(p);
        const exactKey = `${jenjang}_${id}`;
        const fallbackKey = `ALL_${id}`;
        const key = jalurMap.has(exactKey) ? exactKey : jalurMap.has(fallbackKey) ? fallbackKey : "";
        if (!key) return;

        const row = jalurMap.get(key)!;
        row.total_peserta++;

        const status = normalizeStatusBerkas(p);
        if (isApprovedStatus(status)) row.approved++;
        else if (isRejectedStatus(status)) row.rejected++;
        else if (isPendingVerification(p, status)) row.pending_verifikasi++;
      });

      const list = Array.from(jalurMap.values())
        .filter((j) => showEmptyJalur || j.total_peserta > 0)
        .sort((a, b) => {
        const sa = Number(a.status) === 1 ? 0 : 1;
        const sb = Number(b.status) === 1 ? 0 : 1;
        if (sa !== sb) return sa - sb;
        const ja = normalizeJ(a.jenjang);
        const jb = normalizeJ(b.jenjang);
        if (ja !== jb) return ja.localeCompare(jb);
        const na = String(a.nama_jalur || "").toUpperCase();
        const nb = String(b.nama_jalur || "").toUpperCase();
        if (na !== nb) return na.localeCompare(nb);
        return Number(a.idjalur) - Number(b.idjalur);
      });

      setJalurList(list);
      setSekolahList([]);
      return;
    }

    if (activeRows.length === 0) {
      setJalurList([]);
      setSekolahList([]);
      return;
    }

    const sekolahMap = new Map<string, SekolahVerificationData>();
    activeRows.forEach((p: any) => {
      const jenjang = normalizeJenjang(p);
      const jalurId = getJalurId(p);
      const jalurName = getJalurName(p);
      const sekolah = getCurrentSekolah(p);

      const key = `${sekolah.id}_${jalurId}_${jenjang}`;
      if (!sekolahMap.has(key)) {
        sekolahMap.set(key, {
          id_sekolah: sekolah.id,
          nama_sekolah: sekolah.name || "Sekolah Tidak Diketahui",
          jenjang,
          jalur: jalurName,
          jalur_id: jalurId,
          total_peserta: 0,
          pending: 0,
          approved: 0,
          rejected: 0,
        });
      }

      const row = sekolahMap.get(key)!;
      row.total_peserta++;

      const status = normalizeStatusBerkas(p);
      if (isApprovedStatus(status)) row.approved++;
      else if (isRejectedStatus(status)) row.rejected++;
      else if (isPendingVerification(p, status)) row.pending++;
    });

    setSekolahList(Array.from(sekolahMap.values()));
    setJalurList([]);
  };

  const fetchJalurMaster = async () => {
    try {
      // Samakan dengan Manage Jalur (source of truth untuk master jalur)
      const res = await fetch(getApiUrl(`/api/v1/admin/jalur`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch jalur master");
      const json = await res.json();
      const rows = Array.isArray(json.data) ? json.data : [];
      setJalurMaster(
        rows.map((j: any) => ({
          // Be tolerant to legacy shapes (some pages expect `id`).
          idjalur: Number(j.idjalur ?? j.id ?? 0),
          nama_jalur: String(j.nama_jalur || "").trim(),
          jenjang: String(j.jenjang || "").trim(),
          status: typeof j.status === "number" ? j.status : Number(j.status ?? 1),
        })),
      );
    } catch (e) {
      console.error("Error fetching jalur master:", e);
      setJalurMaster([]);
    }
  };

  const fetchVerificationData = async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };

      const fetchByJenjang = async (jenjang: "SD" | "SMP") => {
        const res = await fetch(
          getApiUrl(`/api/v1/admin/dinas/peserta?jenjang=${jenjang}&limit=20000&offset=0`),
          { headers },
        );
        if (!res.ok) throw new Error("Failed to fetch data");
        const json = await res.json();
        return Array.isArray(json.data) ? json.data : [];
      };

      const rows =
        jenjangFilter === "all"
          ? [...(await fetchByJenjang("SD")), ...(await fetchByJenjang("SMP"))]
          : await fetchByJenjang(jenjangFilter);

      setPesertaList(rows);
      buildVerificationLists(rows);
    } catch (err) {
      console.error("Error fetching verification data:", err);
      setPesertaList([]);
      setJalurList([]);
      setSekolahList([]);
    } finally {
      setLoading(false);
    }
  };

  const totalPeserta = filteredPesertaList.length;
  const totalPending = filteredPesertaList.filter((p) => isPendingVerification(p, normalizeStatusBerkas(p))).length;
  const totalApproved = filteredPesertaList.filter((p) => isApprovedStatus(normalizeStatusBerkas(p))).length;
  const totalRejected = filteredPesertaList.filter((p) => isRejectedStatus(normalizeStatusBerkas(p))).length;

  const jalurOptions = useMemo(() => {
    const normalizeJ = (s: any) => String(s || "").trim().toUpperCase();
    const allowedJenjang = (j: JalurInfo) => {
      const jj = normalizeJ(j.jenjang);
      if (jenjangFilter === "all") return true;
      return jj === normalizeJ(jenjangFilter) || jj === "ALL" || jj === "";
    };

    const baseFromMaster = jalurMaster
      .filter((j) => Number(j.idjalur) >= 0)
      .filter(allowedJenjang)
      .map((j) => ({
        id: Number(j.idjalur),
        name: String(j.nama_jalur || "").trim() || "Jalur Tidak Diketahui",
        jenjang: String(j.jenjang || "").trim(),
        status: typeof j.status === "number" ? j.status : Number(j.status ?? 1),
      }))
      .sort((a, b) => {
        // Aktif dulu, lalu jenjang, lalu nama, lalu ID
        const sa = a.status === 1 ? 0 : 1;
        const sb = b.status === 1 ? 0 : 1;
        if (sa !== sb) return sa - sb;
        const ja = normalizeJ(a.jenjang);
        const jb = normalizeJ(b.jenjang);
        if (ja !== jb) return ja.localeCompare(jb);
        const na = a.name.toUpperCase();
        const nb = b.name.toUpperCase();
        if (na !== nb) return na.localeCompare(nb);
        return a.id - b.id;
      });

    // Fallback: kalau ada jalurId di peserta tapi tidak ada di master (data legacy),
    // tetap tampilkan supaya bisa difilter.
    const baseFromPeserta = Array.from(
      new Set(
        pesertaList
          .map((p) => getJalurId(p))
          .filter((id) => Number.isFinite(id) && id > 0),
      ),
    )
      .filter((id) => !baseFromMaster.some((m) => m.id === id))
      .map((id) => {
        const sample = pesertaList.find((p) => getJalurId(p) === id);
        return {
          id,
          name: sample ? getJalurName(sample) : `Jalur ${id}`,
          jenjang: "",
          status: 1,
        };
      });

    const base = [...baseFromMaster, ...baseFromPeserta];

    const withUnknown = hasUnknownJalur
      ? [{ id: 0, name: "Belum Memilih Jalur", jenjang: "" }, ...base.filter((j) => j.id !== 0)]
      : base.filter((j) => j.id !== 0);

    // Dedupe by id (keep first)
    const seen = new Set<number>();
    return withUnknown.filter((j) => (seen.has(j.id) ? false : (seen.add(j.id), true)));
  }, [jalurMaster, jenjangFilter, hasUnknownJalur, pesertaList]);

  useEffect(() => {
    if (jalurFilter === "all") return;
    const exists = jalurOptions.some((j) => j.id === jalurFilter);
    if (!exists) setJalurFilter("all");
  }, [jalurFilter, jalurOptions]);

  return (
    <AdminLayout
      title="Verifikasi Berkas"
      description="Verifikasi berkas peserta berdasarkan jalur, jenjang, dan sekolah"
    >
      <div className="space-y-8 pb-20">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
          <div className="w-full sm:w-48">
            <label className="text-sm font-medium mb-2 block">Filter Jenjang</label>
            <Select value={jenjangFilter} onValueChange={(val: any) => setJenjangFilter(val)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Jenjang</SelectItem>
                <SelectItem value="SD">SD</SelectItem>
                <SelectItem value="SMP">SMP</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-64">
            <label className="text-sm font-medium mb-2 block">Filter Jalur</label>
            <Select
              value={jalurFilter === "all" ? "all" : String(jalurFilter)}
              onValueChange={(val: string) => setJalurFilter(val === "all" ? "all" : Number(val))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Jalur</SelectItem>
                {jalurOptions.map((j) => (
                  <SelectItem key={j.id} value={String(j.id)}>
                    {j.name} (ID: {j.id}{j.jenjang ? `, ${j.jenjang}` : ""})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-auto">
            <label className="text-sm font-medium mb-2 block">Tampilkan Jalur Kosong</label>
            <div className="flex items-center gap-3 h-10">
              <Switch checked={showEmptyJalur} onCheckedChange={setShowEmptyJalur} />
              <span className="text-sm text-slate-600">{showEmptyJalur ? "Ya" : "Tidak"}</span>
            </div>
          </div>

          <div className="w-full sm:w-48">
            <label className="text-sm font-medium mb-2 block">Tampilkan Per</label>
            <Select value={viewType} onValueChange={(val: any) => setViewType(val)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="jalur">Per Jalur</SelectItem>
                <SelectItem value="sekolah">Per Sekolah & Jalur</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Total Peserta"
            value={String(totalPeserta)}
            icon={Users}
            description={viewType === "jalur" ? "Semua jalur" : "Semua sekolah"}
          />
          <StatsCard
            title="Pending Verifikasi"
            value={String(totalPending)}
            icon={Clock}
            color="amber"
            description="Menunggu verifikasi"
          />
          <StatsCard
            title="Terverifikasi"
            value={String(totalApproved)}
            icon={CheckCircle2}
            color="emerald"
            description="Sudah disetujui"
          />
          <StatsCard
            title="Ditolak"
            value={String(totalRejected)}
            icon={XCircle}
            color="red"
            description="Verifikasi ditolak"
          />
        </div>

        {/* List - Jalur View */}
        {viewType === "jalur" && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              [...Array(6)].map((_, idx) => (
                <div
                  key={idx}
                  className="h-64 rounded-lg border border-slate-200 bg-white animate-pulse"
                />
              ))
            ) : jalurList.length === 0 ? (
              <div className="md:col-span-2 lg:col-span-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-12 text-center">
                <Layers className="mx-auto mb-4 h-12 w-12 text-slate-200" />
                <h3 className="text-lg font-semibold text-slate-900">Jalur Tidak Ditemukan</h3>
                <p className="text-sm text-slate-500 mt-1">Belum ada jalur pendaftaran untuk jenjang terpilih.</p>
              </div>
            ) : (
              jalurList.map((jalur) => (
                <Card key={`${jalur.jenjang || "UMUM"}-${jalur.idjalur}`} className="hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{jalur.nama_jalur}</CardTitle>
                      </div>
                      <div className="flex items-center gap-2">
                        {jalur.jenjang && (
                          <Badge variant="outline">
                            {jalur.jenjang}
                          </Badge>
                        )}
                        <Badge variant={jalur.status === 1 ? "default" : "secondary"}>
                          {jalur.status === 1 ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="bg-blue-50 p-3 rounded">
                        <p className="text-xs text-slate-600">Total</p>
                        <p className="text-xl font-bold text-blue-600">{jalur.total_peserta}</p>
                      </div>
                      <div className="bg-amber-50 p-3 rounded">
                        <p className="text-xs text-slate-600">Pending</p>
                        <p className="text-xl font-bold text-amber-600">{jalur.pending_verifikasi}</p>
                      </div>
                      <div className="bg-emerald-50 p-3 rounded">
                        <p className="text-xs text-slate-600">Disetujui</p>
                        <p className="text-xl font-bold text-emerald-600">{jalur.approved}</p>
                      </div>
                      <div className="bg-rose-50 p-3 rounded">
                        <p className="text-xs text-slate-600">Ditolak</p>
                        <p className="text-xl font-bold text-rose-600">{jalur.rejected}</p>
                      </div>
                    </div>
                    <Link
                      href={
                        jalur.idjalur === 0
                          ? `/admin/dashboard/dinas/verifikasi-berkas/detail?jenjang=${jalur.jenjang}&jalur_id=0`
                          : `/admin/dashboard/dinas/verifikasi-berkas/detail?jenjang=${jalur.jenjang}&jalur_id=${jalur.idjalur}`
                      }
                      className="block mt-4"
                    >
                      <Button className="w-full">
                        Lihat Detail & Verifikasi
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}

        {/* List - Sekolah View */}
        {viewType === "sekolah" && (
          <div className="space-y-4">
            {loading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, idx) => (
                  <div key={idx} className="h-20 rounded-lg border border-slate-200 bg-white animate-pulse" />
                ))}
              </div>
            ) : sekolahList.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <School className="mx-auto mb-4 h-12 w-12 text-slate-200" />
                  <h3 className="text-lg font-semibold text-slate-900">Sekolah Tidak Ditemukan</h3>
                  <p className="text-sm text-slate-500 mt-1">Belum ada data sekolah untuk jenjang terpilih.</p>
                </CardContent>
              </Card>
            ) : (
              sekolahList.map((sekolah, idx) => (
                <Card key={idx} className="hover:shadow-sm transition-shadow">
                  <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
                      <div>
                        <p className="text-sm text-slate-600">Sekolah</p>
                        <p className="font-semibold">{sekolah.nama_sekolah}</p>
                        <p className="text-xs text-slate-500">ID: {sekolah.id_sekolah}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600">Jalur</p>
                        <p className="font-semibold text-sm">{sekolah.jalur}</p>
                      </div>
                      <div className="flex gap-1">
                        <Badge variant="outline">{sekolah.jenjang}</Badge>
                      </div>
                      <div className="flex gap-2">
                        <div className="text-center">
                          <p className="text-xs text-slate-600">Total</p>
                          <p className="text-lg font-bold">{sekolah.total_peserta}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-amber-600">Pending</p>
                          <p className="text-lg font-bold text-amber-600">{sekolah.pending}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-emerald-600">Approve</p>
                          <p className="text-lg font-bold text-emerald-600">{sekolah.approved}</p>
                        </div>
                      </div>
                      <Link
                        href={`/admin/dashboard/dinas/verifikasi-berkas/detail?jenjang=${sekolah.jenjang}&sekolah_id=${sekolah.id_sekolah}&jalur_id=${sekolah.jalur_id}`}
                      >
                        <Button size="sm" className="w-full">
                          Verifikasi
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
