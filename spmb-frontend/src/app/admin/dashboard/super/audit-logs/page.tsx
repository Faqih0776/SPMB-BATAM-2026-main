"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { DataTable } from "@/components/data-table/data-table";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Activity, FileText, Users, Clock } from "lucide-react";
import { auditLogColumns, AuditLog } from "@/components/admin/audit-log-columns";

export const dynamic = "force-dynamic";

export default function SuperAdminAuditLogs() {
  const { token, admin } = useAdminAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [search, setSearch] = useState("");
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    thisWeek: 0,
    uniqueUsers: 0,
  });

  useEffect(() => {
    if (!token) return;
    loadLogs();
  }, [token, page, search]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const url = new URL(getApiUrl("api/v1/admin/super/audit-logs"));
      url.searchParams.append("page", String(page));
      if (search) url.searchParams.append("filter", search);

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setLogs(data.data || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.total || 0);

        // Gunakan stats yang sudah dikirim langsung dari endpoint audit
        if (data.stats) {
          setStats({
            total: data.stats.total || 0,
            today: data.stats.today || 0,
            thisWeek: data.stats.week || 0,
            uniqueUsers: data.stats.active_admins || 0,
          });
        }
      }
    } catch (error) {
      console.error("Error fetching audit logs:", error);
    } finally {
      setLoading(false);
    }
  };



  return (
    <AdminLayout
      title="Audit Logs"
      description="Riwayat aktivitas administrator dalam sistem"
    >
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatsCard
          title="Total Logs"
          value={String(stats.total)}
          icon={FileText}
          description="Semua aktivitas"
        />
        <StatsCard
          title="Hari Ini"
          value={String(stats.today)}
          icon={Clock}
          description="Aktivitas hari ini"
        />
        <StatsCard
          title="7 Hari"
          value={String(stats.thisWeek)}
          icon={Activity}
          description="Minggu ini"
        />
        <StatsCard
          title="Admin Aktif"
          value={String(stats.uniqueUsers)}
          icon={Users}
          description="Pengguna unik"
        />
      </div>

      {/* Table Card */}
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex items-center justify-between border-b p-6">
          <div>
            <h2 className="text-xl font-semibold">Audit Logs</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Riwayat lengkap aktivitas administrator
            </p>
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="p-12 text-center">
              <div className="flex flex-col items-center gap-4">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                <p className="text-sm text-muted-foreground">
                  Memuat data audit logs...
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <DataTable
                columns={auditLogColumns}
                data={logs}
                searchKey="admin_username"
                searchPlaceholder="Cari berdasarkan username admin..."
                getRowId={(row) => String(row.id)}
              />
              <div className="flex items-center justify-between mt-4 border-t pt-4">
                <div className="text-sm text-muted-foreground">
                  Menampilkan <strong>{logs.length}</strong> dari <strong>{totalItems}</strong> log
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                    className="px-3 py-1 rounded bg-slate-100 disabled:opacity-50 text-sm font-medium"
                  >
                    Sebelumnya
                  </button>
                  <span className="text-sm px-2">
                    Halaman {page} dari {totalPages}
                  </span>
                  <button
                    disabled={page === totalPages}
                    onClick={() => setPage(page + 1)}
                    className="px-3 py-1 rounded bg-slate-100 disabled:opacity-50 text-sm font-medium"
                  >
                    Selanjutnya
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
