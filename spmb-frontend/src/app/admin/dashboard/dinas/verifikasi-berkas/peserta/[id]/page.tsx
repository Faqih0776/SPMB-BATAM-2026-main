"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText, ShieldCheck, User } from "lucide-react";

export const dynamic = "force-dynamic";

export default function VerifikasiBerkasPesertaHubPage() {
  const { token } = useAdminAuth();
  const params = useParams<{ id: string }>();
  const id = Number(params?.id || 0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!token || !id) return;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        // Use dinas endpoint which includes jalur information
        const res = await fetch(getApiUrl(`/api/v1/admin/dinas/peserta?limit=1&offset=0&id=${id}`), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(text || `HTTP ${res.status}`);
        }
        const json = await res.json();
        const data = Array.isArray(json.data) && json.data.length > 0 ? json.data[0] : null;
        setData(data);
      } catch (e: any) {
        setData(null);
        setError(String(e?.message || e));
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [token, id]);

  const header = useMemo(() => {
    const no = String(data?.no_pendaftaran || "-");
    const nama = String(data?.nama_lengkap || data?.nama || "-").trim();
    return { no, nama };
  }, [data]);

  const statusBerkas = String(data?.status_berkas || "").toUpperCase();
  const statusBadge =
    statusBerkas === "DITERIMA" || statusBerkas === "TERVERIFIKASI" || statusBerkas === "APPROVED" ? (
      <Badge className="bg-emerald-600 text-white border-none">Terverifikasi</Badge>
    ) : statusBerkas === "DITOLAK" || statusBerkas === "REJECTED" ? (
      <Badge variant="destructive" className="border-none">Ditolak</Badge>
    ) : (
      <Badge className="bg-amber-500 text-white border-none">Dalam Proses</Badge>
    );

  return (
    <AdminLayout
      title="Verifikasi Peserta"
      description="Buka berkas peserta untuk proses approve / tolak"
    >
      <div className="space-y-6 pb-20">
        <div className="flex items-center justify-between">
          <Link href="/admin/dashboard/dinas/verifikasi-berkas">
            <Button variant="outline" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </Button>
          </Link>
        </div>

        <div className="rounded-xl border bg-white shadow-sm">
          <div className="p-6 border-b flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-slate-900">
                <User className="h-5 w-5 text-slate-500" />
                <div className="font-semibold truncate">{loading ? "Memuat..." : header.nama}</div>
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono">{header.no}</div>
            </div>
            <div className="shrink-0">{statusBadge}</div>
          </div>

          <div className="p-6">
            {error ? (
              <div className="text-sm text-red-600">Error: {error}</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border p-4">
                  <div className="text-xs font-semibold text-slate-600">Jalur</div>
                  <div className="mt-1 font-semibold text-slate-900">
                    {String(data?.jalur || data?.jalur_diterima || "-")}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Jenjang: {String(data?.jenjang || "-")}
                  </div>
                </div>

                <div className="rounded-lg border p-4">
                  <div className="text-xs font-semibold text-slate-600">Sekolah Pilihan</div>
                  <div className="mt-2 space-y-1 text-sm text-slate-800">
                    <div className="truncate">P1: {String(data?.nama_sekolah1 || data?.sekolah_pilihan1 || "-")}</div>
                    <div className="truncate">P2: {String(data?.nama_sekolah2 || data?.sekolah_pilihan2 || "-")}</div>
                    <div className="truncate">P3: {String(data?.nama_sekolah3 || data?.sekolah_pilihan3 || "-")}</div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <Link href={`/admin/dashboard/dinas/peserta/${id}/berkas`} className="flex-1">
                <Button className="w-full gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Buka Berkas Peserta
                </Button>
              </Link>
              <Link href={`/admin/dashboard/dinas/peserta/${id}`} className="flex-1">
                <Button variant="outline" className="w-full gap-2">
                  <FileText className="h-4 w-4" />
                  Lihat Detail Peserta
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

