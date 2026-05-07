"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ColumnDef } from "@tanstack/react-table";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, FileText, Users, Clock, CheckCircle2, XCircle } from "lucide-react";

type Jenjang = "SD" | "SMP";

type PesertaRow = {
  id: number;
  idps?: number;
  no_pendaftaran: string;
  nama_lengkap: string;
  jenjang: Jenjang;
  id_jalur: number;
  jalur: string;
  status_berkas?: string | null;
  complete_berkas?: number | boolean | null;
  complete_datadiri?: number | boolean | null;
  complete_perwalian?: number | boolean | null;
  nama_sekolah1?: string | null;
  nama_sekolah2?: string | null;
  nama_sekolah3?: string | null;
  idsekolah1?: number | null;
  idsekolah2?: number | null;
  idsekolah3?: number | null;
};

const normalizeJenjang = (p: any): Jenjang => {
  const j = String(p?.jenjang || "").toUpperCase();
  if (j === "SD" || j === "SMP") return j;
  const no = String(p?.no_pendaftaran || "").toUpperCase();
  if (no.includes("SMP")) return "SMP";
  return "SD";
};

const normalizeStatusBerkas = (p: any) => String(p?.status_berkas || "").toUpperCase();
const isApprovedStatus = (status: string) =>
  status === "APPROVED" || status === "DITERIMA" || status === "TERVERIFIKASI";
const isRejectedStatus = (status: string) => status === "DITOLAK" || status === "REJECTED";

const isPendingVerification = (p: any, status: string) =>
  Boolean(p?.complete_berkas) && status !== "REVISI" && !isApprovedStatus(status) && !isRejectedStatus(status);

export const dynamic = "force-dynamic";

export default function VerifikasiBerkasDetailPage() {
  const { token } = useAdminAuth();
  const searchParams = useSearchParams();

  const jenjangParam = String(searchParams.get("jenjang") || "").toUpperCase();
  const jenjang: Jenjang = jenjangParam === "SD" ? "SD" : "SMP";

  const jalurIdParam = searchParams.get("jalur_id");
  const sekolahIdParam = searchParams.get("sekolah_id");

  const jalurId = jalurIdParam != null ? Number(jalurIdParam) : null;
  const sekolahId = sekolahIdParam != null ? Number(sekolahIdParam) : null;

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<PesertaRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const titleBits = useMemo(() => {
    const bits: string[] = [jenjang];
    if (Number.isFinite(jalurId) && jalurId !== null) bits.push(`Jalur ${jalurId}`);
    if (Number.isFinite(sekolahId) && sekolahId !== null && sekolahId > 0) bits.push(`Sekolah ${sekolahId}`);
    return bits.join(" · ");
  }, [jenjang, jalurId, sekolahId]);

  useEffect(() => {
    if (!token) return;

    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          jenjang,
          limit: "20000",
          offset: "0",
        });

        // Backend filter only supports jalur_id > 0; handle 0 (unknown jalur) client-side.
        if (Number.isFinite(jalurId) && jalurId !== null && jalurId > 0) params.set("jalur_id", String(jalurId));
        if (Number.isFinite(sekolahId) && sekolahId !== null && sekolahId > 0) params.set("sekolah_id", String(sekolahId));

        const res = await fetch(getApiUrl(`/api/v1/admin/dinas/peserta?${params.toString()}`), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(text || `HTTP ${res.status}`);
        }

        const json = await res.json();
        const data = Array.isArray(json.data) ? json.data : [];

        const mapped: PesertaRow[] = data.map((p: any) => ({
          id: Number(p.id || 0),
          idps: Number(p.idps || 0),
          no_pendaftaran: String(p.no_pendaftaran || ""),
          nama_lengkap: String(p.nama_lengkap || p.nama || "").trim(),
          jenjang: normalizeJenjang(p),
          id_jalur: Number(p.id_jalur || 0),
          jalur: String(p.jalur || "").trim() || (Number(p.id_jalur || 0) === 0 ? "Belum Memilih Jalur" : "Jalur Tidak Diketahui"),
          status_berkas: p.status_berkas ?? null,
          complete_berkas: p.complete_berkas ?? null,
          complete_datadiri: p.complete_datadiri ?? null,
          complete_perwalian: p.complete_perwalian ?? null,
          nama_sekolah1: p.nama_sekolah1 ?? null,
          nama_sekolah2: p.nama_sekolah2 ?? null,
          nama_sekolah3: p.nama_sekolah3 ?? null,
          idsekolah1: p.idsekolah1 ?? null,
          idsekolah2: p.idsekolah2 ?? null,
          idsekolah3: p.idsekolah3 ?? null,
        }));

        const filtered =
          Number.isFinite(jalurId) && jalurId !== null && jalurId === 0 ? mapped.filter((r) => r.id_jalur === 0) : mapped;

        setRows(filtered);
      } catch (e: any) {
        setRows([]);
        setError(String(e?.message || e));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token, jenjang, jalurId, sekolahId]);

  const stats = useMemo(() => {
    const total = rows.length;
    const pending = rows.filter((r) => isPendingVerification(r, normalizeStatusBerkas(r))).length;
    const approved = rows.filter((r) => isApprovedStatus(normalizeStatusBerkas(r))).length;
    const rejected = rows.filter((r) => isRejectedStatus(normalizeStatusBerkas(r))).length;
    return { total, pending, approved, rejected };
  }, [rows]);

  const columns = useMemo<ColumnDef<PesertaRow>[]>(() => {
    return [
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
        header: "ID",
        cell: ({ row }) => (
          <code className="px-2 py-1 rounded bg-slate-100 text-xs font-mono text-slate-700">
            {row.getValue("id")}
          </code>
        ),
      },
      {
        accessorKey: "no_pendaftaran",
        header: "No. Pendaftaran",
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.no_pendaftaran || "-"}</span>,
      },
      {
        accessorKey: "nama_lengkap",
        header: "Nama",
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 truncate">{row.original.nama_lengkap || "-"}</div>
          </div>
        ),
      },
      {
        accessorKey: "jalur",
        header: "Jalur",
        cell: ({ row }) => <span className="text-sm font-medium">{row.original.jalur}</span>,
      },
      {
        id: "sekolah",
        header: "Sekolah",
        cell: ({ row }) => {
          const r = row.original;
          const p1 = r.nama_sekolah1 ? `P1: ${r.nama_sekolah1}` : "P1: -";
          const p2 = r.nama_sekolah2 ? `P2: ${r.nama_sekolah2}` : "P2: -";
          const p3 = r.nama_sekolah3 ? `P3: ${r.nama_sekolah3}` : "P3: -";
          return (
            <div className="text-[11px] text-slate-700 space-y-0.5">
              <div className="truncate" title={p1}>{p1}</div>
              <div className="truncate" title={p2}>{p2}</div>
              <div className="truncate" title={p3}>{p3}</div>
            </div>
          );
        },
      },
      {
        id: "status",
        header: "Status Berkas",
        cell: ({ row }) => {
          const status = normalizeStatusBerkas(row.original);
          if (isApprovedStatus(status)) return <Badge className="bg-emerald-600 text-white border-none">Terverifikasi</Badge>;
          if (isRejectedStatus(status)) return <Badge variant="destructive" className="border-none">Ditolak</Badge>;
          if (isPendingVerification(row.original, status))
            return <Badge className="bg-amber-500 text-white border-none">Pending</Badge>;
          return <Badge variant="outline">Belum Lengkap</Badge>;
        },
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            <Link href={`/admin/dashboard/dinas/verifikasi-berkas/peserta/${row.original.id}`}>
              <Button size="sm" variant="outline">
                <FileText className="h-4 w-4 mr-2" />
                Verifikasi
              </Button>
            </Link>
          </div>
        ),
      },
    ];
  }, []);

  return (
    <AdminLayout
      title="Detail Verifikasi Berkas"
      description={`Daftar peserta untuk diproses verifikasi (${titleBits})`}
    >
      <div className="space-y-6 pb-20">
        <div className="flex items-center justify-between">
          <Link href="/admin/dashboard/dinas/verifikasi-berkas">
            <Button variant="outline" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </Button>
          </Link>
          <div className="text-xs text-slate-500 font-semibold">{titleBits}</div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Total Peserta" value={String(stats.total)} icon={Users} description="Dalam filter ini" />
          <StatsCard title="Pending Verifikasi" value={String(stats.pending)} icon={Clock} color="amber" description="Siap diproses" />
          <StatsCard title="Terverifikasi" value={String(stats.approved)} icon={CheckCircle2} color="emerald" description="Sudah disetujui" />
          <StatsCard title="Ditolak" value={String(stats.rejected)} icon={XCircle} color="red" description="Verifikasi ditolak" />
        </div>

        <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
          <div className="border-b px-6 py-4 flex items-center justify-between">
            <div>
              <div className="font-semibold text-slate-900">Daftar Peserta</div>
              <div className="text-xs text-slate-500 mt-0.5">Klik Verifikasi untuk membuka halaman berkas peserta.</div>
            </div>
          </div>
          <div className="p-6">
            {loading ? (
              <div className="text-center py-10 text-sm text-slate-500">Memuat data...</div>
            ) : error ? (
              <div className="text-center py-10 text-sm text-red-600">Error: {error}</div>
            ) : (
              <DataTable
                columns={columns}
                data={rows}
                searchKey="nama_lengkap"
                searchPlaceholder="Cari nama peserta..."
                getRowId={(r) => String(r.id)}
              />
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

