"use client";

import { useState, useEffect, useMemo } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Layers, School, PieChart } from "lucide-react";

export const dynamic = "force-dynamic";

interface KuotaRow {
  jenjang: string;
  nama_jalur: string;
  nama_sekolah: string;
  kuota: number;
  terisi: number;
  sisa: number;
  persen: number;
}

export default function UtilisasiPage() {
  const { token } = useAdminAuth();
  const [data, setData] = useState<KuotaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [jenjangFilter, setJenjangFilter] = useState("");

  useEffect(() => {
    if (token) loadData();
  }, [token, jenjangFilter]);

  const loadData = async () => {
    setLoading(true);
    try {
      const q = jenjangFilter ? `?jenjang=${jenjangFilter}` : "";
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/kuota-detail${q}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const d = await res.json();
        setData(d.data || []);
      }
    } catch {}
    setLoading(false);
  };

  const grouped = data.reduce<Record<string, Record<string, KuotaRow[]>>>((acc, row) => {
    if (!acc[row.jenjang]) acc[row.jenjang] = {};
    if (!acc[row.jenjang][row.nama_jalur]) acc[row.jenjang][row.nama_jalur] = [];
    acc[row.jenjang][row.nama_jalur].push(row);
    return acc;
  }, {});

  const totals = useMemo(() => {
    const totalKuota = data.reduce((s, r) => s + (Number(r.kuota) || 0), 0);
    const totalTerisi = data.reduce((s, r) => s + (Number(r.terisi) || 0), 0);
    const totalSisa = data.reduce((s, r) => s + (Number(r.sisa) || 0), 0);
    const persen = totalKuota > 0 ? Math.round((totalTerisi * 100) / totalKuota) : 0;
    return { totalKuota, totalTerisi, totalSisa, persen };
  }, [data]);

  return (
    <AdminLayout title="Utilisasi Daya Tampung" description="Detail kapasitas per jenjang, jalur, dan sekolah">
      <div className="space-y-6">
        <div className="flex gap-2">
          {(["", "SD", "SMP"] as const).map((j) => (
            <Button
              key={j}
              variant={jenjangFilter === j ? "default" : "outline"}
              size="sm"
              onClick={() => setJenjangFilter(j)}
            >
              {j || "Semua"}
            </Button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Memuat data...</div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <StatsCard
                title="Total Kuota"
                value={String(totals.totalKuota)}
                icon={School}
                description="Akumulasi seluruh sekolah"
              />
              <StatsCard
                title="Terisi"
                value={String(totals.totalTerisi)}
                icon={Layers}
                description={`${totals.persen}% utilisasi`}
              />
              <StatsCard
                title="Sisa"
                value={String(totals.totalSisa)}
                icon={PieChart}
                description="Kapasitas tersedia"
              />
            </div>

            {Object.entries(grouped).map(([jenjang, jalurs]) => (
              <div key={jenjang} className="rounded-xl border bg-card overflow-hidden">
                <div className="bg-blue-600 text-white px-6 py-3 font-bold text-base">
                  Jenjang {jenjang}
                </div>

                <div className="border-t">
                  <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-xs font-black uppercase tracking-widest text-slate-500">
                      Ringkasan per jalur
                    </div>
                    <div className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                      {Object.entries(jalurs).map(([jalur, rows]) => {
                        const totalKuota = rows.reduce((s, r) => s + r.kuota, 0);
                        const totalTerisi = rows.reduce((s, r) => s + r.terisi, 0);
                        const totalPersen = totalKuota > 0 ? Math.round((totalTerisi * 100) / totalKuota) : 0;
                        return (
                          <div key={jalur} className="rounded-xl border bg-white dark:bg-slate-900 px-4 py-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-slate-200 truncate">
                                  {jalur}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                  {totalTerisi}/{totalKuota} terisi
                                </div>
                              </div>
                              <Badge variant="outline" className="text-xs font-mono">
                                {totalPersen}%
                              </Badge>
                            </div>
                            <div className="mt-2 w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${totalPersen >= 90 ? "bg-red-500" : totalPersen >= 70 ? "bg-amber-500" : "bg-green-500"}`}
                                style={{ width: `${Math.min(totalPersen, 100)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {Object.entries(jalurs).map(([jalur, rows]) => {
                  const totalKuota = rows.reduce((s, r) => s + r.kuota, 0);
                  const totalTerisi = rows.reduce((s, r) => s + r.terisi, 0);
                  const totalPersen = totalKuota > 0 ? Math.round((totalTerisi * 100) / totalKuota) : 0;
                  return (
                    <details key={jalur} className="border-t">
                      <summary className="list-none cursor-pointer select-none flex items-center justify-between px-6 py-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <span className="font-semibold text-sm">{jalur}</span>
                        <span className="text-xs text-muted-foreground">
                          Total: {totalTerisi}/{totalKuota} ({totalPersen}%)
                        </span>
                      </summary>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-xs text-muted-foreground">
                            <th className="px-6 py-2 text-left font-medium">Sekolah</th>
                            <th className="px-4 py-2 text-center font-medium">Kuota</th>
                            <th className="px-4 py-2 text-center font-medium">Terisi</th>
                            <th className="px-4 py-2 text-center font-medium">Sisa</th>
                            <th className="px-4 py-2 text-center font-medium">Utilisasi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, i) => (
                            <tr key={i} className="border-b last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                              <td className="px-6 py-2">{row.nama_sekolah}</td>
                              <td className="px-4 py-2 text-center">{row.kuota}</td>
                              <td className="px-4 py-2 text-center">{row.terisi}</td>
                              <td className="px-4 py-2 text-center">
                                <span className={row.sisa === 0 ? "text-red-600 font-bold" : "text-green-700"}>{row.sisa}</span>
                              </td>
                              <td className="px-4 py-2 text-center">
                                <div className="flex items-center gap-2 justify-center">
                                  <div className="w-20 h-2 bg-slate-200 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${row.persen >= 90 ? "bg-red-500" : row.persen >= 70 ? "bg-amber-500" : "bg-green-500"}`}
                                      style={{ width: `${Math.min(row.persen, 100)}%` }}
                                    />
                                  </div>
                                  <Badge variant="outline" className="text-xs font-mono">{row.persen}%</Badge>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </details>
                  );
                })}
              </div>
            ))}
          </>
        )}

        {!loading && data.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            Tidak ada data utilisasi tersedia
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
