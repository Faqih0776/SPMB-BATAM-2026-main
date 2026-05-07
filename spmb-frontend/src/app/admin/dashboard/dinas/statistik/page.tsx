"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { RegistrationChart } from "@/components/admin/registration-chart";
import { DataTable } from "@/components/data-table/data-table";
import { columns as sekolahColumns } from "../manage-sekolah/columns";
import {
  BarChart3,
  Users,
  Building2,
  CheckCircle,
  Clock,
  AlertTriangle,
  School,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

interface GlobalStat {
  total_sekolah: number;
  total_peserta: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
  belum_konfirmasi: number;
}

interface LaporanJalur {
  jalur: string;
  total: number;
  diterima: number;
  ditolak: number;
}

interface SekolahStat {
  id: number;
  nama_sekolah: string;
  total_pendaftar: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
  kuota: number;
  sisa_kuota: number;
}

export const dynamic = "force-dynamic";

export default function AdminDinasStatistik() {
  const { token } = useAdminAuth();
  const [jenjang, setJenjang] = useState<"SD" | "SMP">("SMP");
  const [stat, setStat] = useState<GlobalStat | null>(null);
  const [laporan, setLaporan] = useState<LaporanJalur[]>([]);
  const [sekolahs, setSekolahs] = useState<SekolahStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) fetchAll();
  }, [jenjang, token]);

  const fetchAll = async () => {
    setLoading(true);
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [statRes, laporanRes, sekolahRes] = await Promise.all([
        fetch(getApiUrl(`/api/v1/admin/dinas/statistik?jenjang=${jenjang}`), {
          headers,
        }),
        fetch(
          getApiUrl(`/api/v1/admin/dinas/laporan-jalur?jenjang=${jenjang}`),
          { headers },
        ),
        fetch(getApiUrl(`/api/v1/admin/dinas/sekolah?jenjang=${jenjang}`), {
          headers,
        }),
      ]);
      if (statRes.ok) setStat((await statRes.json()).data);
      if (laporanRes.ok) setLaporan((await laporanRes.json()).data || []);
      if (sekolahRes.ok) setSekolahs((await sekolahRes.json()).data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleView = (s: any) => {
    window.location.href = `/admin/dashboard/dinas/sekolah/${s.id}`;
  };

  const handleEdit = (s: any) => {
    window.location.href = `/admin/dashboard/dinas/sekolah/${s.id}/edit`;
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus sekolah ini?")) return;
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/sekolah/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) fetchAll();
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleStatus = async (id: number) => {
    const s = sekolahs.find((x) => x.id === id);
    if (!s) return;
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/sekolah/${id}`), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ is_active: s.kuota > 0 }),
      });
      if (res.ok) fetchAll();
    } catch (e) {
      console.error(e);
    }
  };

  const finalColumns = sekolahColumns(
    handleView,
    handleEdit,
    handleDelete,
    handleToggleStatus,
    null,
  );

  const pct = (n: number, t: number) => (t > 0 ? Math.round((n / t) * 100) : 0);

  const statCards = [
    {
      label: "Total Sekolah",
      value: stat?.total_sekolah ?? 0,
      icon: Building2,
      color: "text-teal-600",
      bg: "bg-teal-50",
      border: "border-teal-100",
    },
    {
      label: "Total Peserta",
      value: stat?.total_peserta ?? 0,
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50",
      border: "border-blue-100",
    },
    {
      label: "Dalam Verifikasi",
      value: stat?.pending_verifikasi ?? 0,
      icon: Clock,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      border: "border-emerald-100",
    },
    {
      label: "Diterima",
      value: stat?.diterima ?? 0,
      icon: CheckCircle,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      border: "border-emerald-100",
    },
    {
      label: "Ditolak",
      value: stat?.ditolak ?? 0,
      icon: AlertTriangle,
      color: "text-red-500",
      bg: "bg-red-50",
      border: "border-red-100",
    },
    {
      label: "Belum Konfirmasi",
      value: stat?.belum_konfirmasi ?? 0,
      icon: TrendingDown,
      color: "text-violet-600",
      bg: "bg-violet-50",
      border: "border-violet-100",
    },
  ];

  const totalPeserta = stat?.total_peserta ?? 0;

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-300 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                href="/admin/dashboard/dinas"
                className="text-slate-500 hover:text-slate-900 text-xs font-semibold flex items-center gap-1 group"
              >
                <ChevronRight className="h-3 w-3 rotate-180" /> Dashboard
              </Link>
              <div className="w-1 h-1 rounded-full bg-slate-300" />
              <span className="text-xs text-slate-400 font-medium">
                Statistik & Monitoring
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
              <BarChart3 className="h-6 w-6 text-slate-700" />
              Analisis Pendaftaran
            </h1>
          </div>

          {/* Jenjang Toggle */}
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-300 w-fit">
            {(["SD", "SMP"] as const).map((j) => (
              <button
                key={j}
                onClick={() => setJenjang(j)}
                className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${
                  jenjang === j
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {j}
              </button>
            ))}
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            {
              label: "Total Sekolah",
              value: stat?.total_sekolah ?? 0,
              icon: Building2,
            },
            {
              label: "Total Peserta",
              value: stat?.total_peserta ?? 0,
              icon: Users,
            },
            {
              label: "Dalam Verifikasi",
              value: stat?.pending_verifikasi ?? 0,
              icon: Clock,
            },
            {
              label: "Diterima",
              value: stat?.diterima ?? 0,
              icon: CheckCircle,
            },
            {
              label: "Ditolak",
              value: stat?.ditolak ?? 0,
              icon: AlertTriangle,
            },
            {
              label: "Belum Konf.",
              value: stat?.belum_konfirmasi ?? 0,
              icon: Minus,
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div
                key={i}
                className="bg-white rounded-xl p-4 border border-slate-300 shadow-sm transition-colors hover:border-slate-300"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center mb-3">
                  <Icon className="h-4 w-4 text-slate-600" />
                </div>
                <p className="text-xl font-bold text-slate-900 tracking-tight">
                  {loading ? "..." : item.value.toLocaleString("id-ID")}
                </p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">
                  {item.label}
                </p>
              </div>
            );
          })}
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-8 space-y-6">
            {!loading && sekolahs.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm">
                <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">
                  Distribusi Pendaftar
                </h2>
                <RegistrationChart
                  title=""
                  data={sekolahs.slice(0, 8).map((s) => ({
                    name:
                      s.nama_sekolah.length > 15
                        ? s.nama_sekolah.substring(0, 15) + "…"
                        : s.nama_sekolah,
                    value: s.total_pendaftar,
                  }))}
                  type="bar"
                />
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-300 shadow-sm">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">
                  Tabel Sekolah
                </h2>
              </div>
              <div className="p-4">
                <DataTable
                  columns={finalColumns}
                  data={sekolahs as any[]}
                  searchKey="nama_sekolah"
                  searchPlaceholder="Cari sekolah..."
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-4 space-y-6">
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">
                Status Pendaftaran
              </h2>
              <div className="space-y-6">
                {[
                  {
                    label: "Diterima",
                    value: stat?.diterima ?? 0,
                    pct: pct(stat?.diterima ?? 0, totalPeserta),
                    color: "bg-slate-900",
                  },
                  {
                    label: "Dalam Verifikasi",
                    value: stat?.pending_verifikasi ?? 0,
                    pct: pct(stat?.pending_verifikasi ?? 0, totalPeserta),
                    color: "bg-slate-400",
                  },
                  {
                    label: "Ditolak",
                    value: stat?.ditolak ?? 0,
                    pct: pct(stat?.ditolak ?? 0, totalPeserta),
                    color: "bg-slate-300",
                  },
                ].map((item, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-slate-600 uppercase tracking-tighter">
                        {item.label}
                      </span>
                      <span className="text-slate-900">
                        {item.value.toLocaleString("id-ID")} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.color}`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
                Metrik Jalur
              </h2>
              {!loading && laporan.length > 0 ? (
                <RegistrationChart
                  title=""
                  data={laporan.map((l) => ({ name: l.jalur, value: l.total }))}
                  type="pie"
                />
              ) : (
                <div className="py-20 text-center text-slate-300 text-xs">
                  Tidak ada data
                </div>
              )}
            </div>

            <div className="bg-slate-100 rounded-xl border border-slate-300 p-5">
              <h3 className="text-xs font-bold text-slate-900 mb-4 tracking-tight">
                Kapasitas {jenjang}
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-[11px] border-b border-slate-300 pb-2">
                  <span className="text-slate-500 font-bold uppercase">
                    Total Kuota
                  </span>
                  <span className="text-slate-900 font-black">
                    {sekolahs
                      .reduce((a, b) => a + b.kuota, 0)
                      .toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px] border-b border-slate-300 pb-2">
                  <span className="text-slate-500 font-bold uppercase">
                    Terisi (Diterima)
                  </span>
                  <span className="text-slate-900 font-black">
                    {stat?.diterima.toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-500 font-bold uppercase">
                    Sisa Daya Tampung
                  </span>
                  <span className="text-slate-900 font-black">
                    {sekolahs
                      .reduce((a, b) => a + b.sisa_kuota, 0)
                      .toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
