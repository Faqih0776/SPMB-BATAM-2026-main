"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { RegistrationChart } from "@/components/admin/registration-chart";
import { BarChart3, School, ChevronRight } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { columns, LaporanJalur } from "./columns";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default function AdminDinasLaporanJalur() {
  const { token } = useAdminAuth();
  const [jenjang, setJenjang] = useState<"SD" | "SMP">("SMP");
  const [laporan, setLaporan] = useState<LaporanJalur[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) fetchData();
  }, [jenjang, token]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/laporan-jalur?jenjang=${jenjang}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setLaporan((await res.json()).data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const totalDaftar = laporan.reduce((a, i) => a + i.total, 0);
  const totalDiterima = laporan.reduce((a, i) => a + i.diterima, 0);
  const totalDitolak = laporan.reduce((a, i) => a + i.ditolak, 0);

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-300 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link href="/admin/dashboard/dinas" className="text-slate-500 hover:text-slate-900 text-xs font-semibold flex items-center gap-1 group">
                <ChevronRight className="h-3 w-3 rotate-180" /> Dashboard
              </Link>
              <div className="w-1 h-1 rounded-full bg-slate-300" />
              <span className="text-xs text-slate-400 font-medium">Laporan</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
              <BarChart3 className="h-6 w-6 text-slate-700" />
              Laporan Jalur Pendaftaran
            </h1>
          </div>

          {/* Jenjang Toggle */}
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-300 w-fit">
            {(["SD", "SMP"] as const).map((j) => (
              <button
                key={j}
                onClick={() => setJenjang(j)}
                className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${jenjang === j
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
                  }`}
              >
                {j}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Indicators */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: "Total Pendaftar", value: totalDaftar },
            { label: "Total Diterima", value: totalDiterima },
            { label: "Total Ditolak", value: totalDitolak },
          ].map((item, i) => (
            <div key={i} className="bg-white rounded-xl p-5 border border-slate-300 shadow-sm">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{item.label}</p>
              <p className="text-3xl font-black text-slate-900">
                {loading ? "..." : item.value.toLocaleString("id-ID")}
              </p>
            </div>
          ))}
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            {!loading && laporan.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm">
                <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Visualisasi Distribusi</h2>
                <RegistrationChart
                  title=""
                  data={laporan.map((l) => ({ name: l.jalur, value: l.total }))}
                  type="bar"
                />
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-300 shadow-sm">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-800">Tabel Rincian Jalur</h2>
              </div>
              <div className="p-4">
                <DataTable
                  columns={columns}
                  data={laporan}
                  searchKey="jalur"
                  searchPlaceholder="Cari berdasarkan jalur..."
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm h-full flex flex-col">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Pangsa Pasar Jalur</h2>
              <div className="flex-1 flex flex-col justify-center items-center">
                {!loading && laporan.length > 0 ? (
                  <RegistrationChart
                    title=""
                    data={laporan.map((l) => ({ name: l.jalur, value: l.total }))}
                    type="pie"
                  />
                ) : (
                  <div className="text-slate-300 text-xs italic">Tidak ada data</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
