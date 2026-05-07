"use client";

import { useState, useEffect, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { DataTable } from "@/components/data-table/data-table";
import { auditLogColumns, AuditLog } from "@/components/admin/audit-log-columns";
import { ClipboardList, ChevronRight, Activity, Calendar, Users, RefreshCw } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface Stats {
  total: number;
  today: number;
  week: number;
  active_admins: number;
}

export default function AdminDinasAudit() {
  const { token } = useAdminAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats>({ total: 0, today: 0, week: 0, active_admins: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState("");

  const fetchData = useCallback(async (p = 1, f = "") => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(p), filter: f });
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/audit?${params}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setLogs(json.data || []);
        setTotal(json.total ?? 0);
        setTotalPages(Math.ceil((json.total ?? 0) / 50) || 1);
        if (json.stats) setStats(json.stats);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) fetchData(page, filter);
  }, [token, page]);

  const handleSearch = (v: string) => {
    setFilter(v);
    setPage(1);
    fetchData(1, v);
  };

  const statCards = [
    { label: "Total Log", value: stats.total, icon: Activity, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Hari Ini", value: stats.today, icon: Calendar, color: "text-green-600", bg: "bg-green-50" },
    { label: "7 Hari", value: stats.week, icon: ClipboardList, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Admin Aktif", value: stats.active_admins, icon: Users, color: "text-purple-600", bg: "bg-purple-50" },
  ];

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <Link href="/admin/dashboard/dinas" className="text-teal-600 hover:text-teal-700 text-xs flex items-center gap-1">
                Dashboard <ChevronRight className="h-3 w-3" />
              </Link>
              <span className="text-xs text-slate-400">Audit Trail</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ClipboardList className="h-6 w-6 text-teal-600" />
              Audit Trail
            </h1>
            <p className="text-slate-500 text-sm mt-0.5">Riwayat semua aktivitas admin di sistem</p>
          </div>
          <button
            onClick={() => fetchData(page, filter)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map((s) => (
            <div key={s.label} className={`rounded-xl border border-slate-200 bg-white p-4`}>
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${s.bg}`}>
                  <s.icon className={`h-5 w-5 ${s.color}`} />
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-800">{s.value.toLocaleString("id-ID")}</div>
                  <div className="text-xs text-slate-500">{s.label}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-6">
            <h2 className="text-lg font-semibold text-slate-800">Log Aktivitas</h2>
            <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded-full">{total.toLocaleString("id-ID")} entri</span>
          </div>
          <div className="p-6">
            {loading ? (
              <div className="p-12 text-center">
                <div className="flex flex-col items-center gap-4">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
                  <p className="text-sm text-slate-500">Memuat log audit...</p>
                </div>
              </div>
            ) : (
              <>
                <DataTable
                  columns={auditLogColumns}
                  data={logs}
                  searchKey="action"
                  searchPlaceholder="Cari aksi, username, entitas..."
                />
                {totalPages > 1 && (
                  <div className="flex justify-center gap-2 mt-4">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage(p => p - 1)}
                      className="px-3 py-1 text-sm border rounded disabled:opacity-40"
                    >
                      ← Prev
                    </button>
                    <span className="px-3 py-1 text-sm text-slate-600">
                      Hal {page} / {totalPages}
                    </span>
                    <button
                      disabled={page >= totalPages}
                      onClick={() => setPage(p => p + 1)}
                      className="px-3 py-1 text-sm border rounded disabled:opacity-40"
                    >
                      Next →
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
