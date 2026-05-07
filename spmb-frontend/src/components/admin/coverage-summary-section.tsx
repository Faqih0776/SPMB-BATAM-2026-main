"use client";

import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Activity, Building2, Loader2, MapPinned, School } from "lucide-react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";

interface CoverageSummaryRow {
  kecamatan: string;
  school_count: number;
  total_capacity: number;
  avg_capacity: number;
}

interface CoverageSummaryPayload {
  sd: CoverageSummaryRow[];
  smp: CoverageSummaryRow[];
}

export function CoverageSummarySection({ accent = "blue" }: { accent?: "blue" | "teal" }) {
  const { token } = useAdminAuth();
  const [data, setData] = useState<CoverageSummaryPayload>({ sd: [], smp: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;

    const load = async () => {
      setLoading(true);
      try {
        const response = await fetch(getApiUrl("/api/v1/admin/dashboard/coverage-summary"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await response.json();
        setData(json?.data || { sd: [], smp: [] });
      } catch (err) {
        console.error("Coverage fetch error:", err);
        setData({ sd: [], smp: [] });
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [token]);

  const highlight = accent === "teal" ? "text-teal-600" : "text-blue-600";
  const highlightBg = accent === "teal" ? "bg-teal-50" : "bg-blue-50";

  const { cards, pieData } = useMemo(() => {
    const totalSdSchool = data.sd.reduce((acc, item) => acc + item.school_count, 0);
    const totalSmpSchool = data.smp.reduce((acc, item) => acc + item.school_count, 0);
    const totalSdCapacity = data.sd.reduce((acc, item) => acc + item.total_capacity, 0);
    const totalSmpCapacity = data.smp.reduce((acc, item) => acc + item.total_capacity, 0);
    
    return {
      cards: [
        { label: "Total SD", value: totalSdSchool, icon: School, bg: "bg-blue-50", text: "text-blue-600" },
        { label: "Kapasitas SD", value: totalSdCapacity, icon: Building2, bg: "bg-indigo-50", text: "text-indigo-600" },
        { label: "Total SMP", value: totalSmpSchool, icon: School, bg: "bg-emerald-50", text: "text-emerald-600" },
        { label: "Kapasitas SMP", value: totalSmpCapacity, icon: Building2, bg: "bg-teal-50", text: "text-teal-600" },
      ],
      pieData: [
        { name: "SD", value: totalSdCapacity, color: "#2563eb" },
        { name: "SMP", value: totalSmpCapacity, color: "#10b981" }
      ]
    };
  }, [data]);

  const comparisonData = useMemo(() => {
    const map = new Map<string, { kecamatan: string; sd_schools: number; smp_schools: number; sd_capacity: number; smp_capacity: number }>();
    for (const item of data.sd) {
      map.set(item.kecamatan, {
        kecamatan: item.kecamatan,
        sd_schools: item.school_count,
        smp_schools: 0,
        sd_capacity: item.total_capacity,
        smp_capacity: 0,
      });
    }
    for (const item of data.smp) {
      const existing = map.get(item.kecamatan) || {
        kecamatan: item.kecamatan,
        sd_schools: 0,
        smp_schools: 0,
        sd_capacity: 0,
        smp_capacity: 0,
      };
      existing.smp_schools = item.school_count;
      existing.smp_capacity = item.total_capacity;
      map.set(item.kecamatan, existing);
    }
    return Array.from(map.values()).sort((a, b) => (b.sd_capacity + b.smp_capacity) - (a.sd_capacity + a.smp_capacity));
  }, [data]);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Section - Restored Prominence */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-slate-50 rounded-full -mr-32 -mt-32 transition-transform group-hover:scale-110 duration-700" />
        <div className="relative z-10 flex flex-col sm:flex-row items-start justify-between gap-6">
          <div className="space-y-2">
            <div className={`inline-flex items-center gap-2 rounded-lg ${highlightBg} px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] ${highlight}`}>
              <MapPinned className="h-4 w-4" />
              Cakupan Wilayah Terpadu
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-tighter leading-none">
              Statistik Kapasitas <br className="hidden sm:block" /> per Kecamatan
            </h2>
            <p className="text-xs sm:text-base font-bold text-slate-400 uppercase tracking-widest leading-relaxed max-w-2xl">
              Distribusi daya tampung sekolah aktif di seluruh wilayah kecamatan secara real-time.
            </p>
          </div>
          <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100 shadow-inner">
              <div className="h-12 w-12 rounded-xl bg-white flex items-center justify-center shadow-sm">
                <Activity className="h-6 w-6 text-blue-600 animate-pulse" />
              </div>
              <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Status Sinkronisasi</p>
                  <p className="text-sm font-black text-blue-600 uppercase tracking-tighter mt-1">Sistem Online</p>
              </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl p-24 flex flex-col items-center justify-center gap-4 border border-slate-200 shadow-sm">
          <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
          <p className="text-xs font-black text-slate-400 uppercase tracking-[0.3em]">Menganalisis Data Wilayah...</p>
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          {/* Summary Cards - Enhanced */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
            {cards.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
                  <div className="flex items-center gap-5 sm:gap-6">
                    <div className={`h-14 w-14 sm:h-18 sm:w-18 flex-shrink-0 rounded-2xl ${item.bg} flex items-center justify-center ${item.text} group-hover:scale-110 transition-transform shadow-sm`}>
                      <Icon className="h-7 w-7 sm:h-9 sm:w-9" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tighter leading-none truncate">
                        {item.value.toLocaleString("id-ID")}
                      </p>
                      <p className="text-[10px] sm:text-xs text-slate-400 font-black uppercase mt-2 tracking-widest truncate">{item.label}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Main Charts Grid - Restored Height */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
            {/* Chart SD */}
            <div className="col-span-1 lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden group">
                <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex items-center gap-4">
                    <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-[10px] font-black text-white shadow-lg shadow-blue-200">SD</div>
                    <h3 className="font-black text-slate-900 text-sm uppercase tracking-tight">Kapasitas SD per Wilayah</h3>
                </div>
                <div className="p-4 sm:p-8">
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={data.sd}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis 
                                dataKey="kecamatan" 
                                tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 800 }} 
                                angle={-45} 
                                textAnchor="end" 
                                height={70} 
                                axisLine={false}
                                tickLine={false}
                            />
                            <YAxis 
                                tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 800 }} 
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip
                                contentStyle={{ backgroundColor: "#fff", border: "none", borderRadius: 16, padding: '16px', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                labelStyle={{ color: "#0f172a", fontWeight: 900, textTransform: "uppercase", fontSize: 10, marginBottom: 8 }}
                                itemStyle={{ fontSize: 12, fontWeight: 800 }}
                            />
                            <Bar dataKey="total_capacity" fill="#2563eb" radius={[6, 6, 0, 0]} barSize={22} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Chart SMP */}
            <div className="col-span-1 lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden group">
                <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex items-center gap-4">
                    <div className="h-8 w-8 rounded-lg bg-emerald-600 flex items-center justify-center text-[10px] font-black text-white shadow-lg shadow-emerald-200">SMP</div>
                    <h3 className="font-black text-slate-900 text-sm uppercase tracking-tight">Kapasitas SMP per Wilayah</h3>
                </div>
                <div className="p-4 sm:p-8">
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={data.smp}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis 
                                dataKey="kecamatan" 
                                tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 800 }} 
                                angle={-45} 
                                textAnchor="end" 
                                height={70} 
                                axisLine={false}
                                tickLine={false}
                            />
                            <YAxis 
                                tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 800 }} 
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip
                                contentStyle={{ backgroundColor: "#fff", border: "none", borderRadius: 16, padding: '16px', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                labelStyle={{ color: "#0f172a", fontWeight: 900, textTransform: "uppercase", fontSize: 10, marginBottom: 8 }}
                                itemStyle={{ fontSize: 12, fontWeight: 800 }}
                            />
                            <Bar dataKey="total_capacity" fill="#10b981" radius={[6, 6, 0, 0]} barSize={22} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Pie Chart Row */}
            <div className="col-span-1 lg:col-span-4 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50">
                    <h3 className="font-black text-slate-900 text-xs uppercase tracking-widest">Distribusi Kapasitas</h3>
                </div>
                <div className="p-8 flex flex-col items-center justify-center">
                    <ResponsiveContainer width="100%" height={240}>
                        <PieChart>
                            <Pie
                                data={pieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={55}
                                outerRadius={85}
                                paddingAngle={8}
                                dataKey="value"
                            >
                                {pieData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip 
                                contentStyle={{ borderRadius: 16, border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                itemStyle={{ fontSize: 12, fontWeight: 900, textTransform: 'uppercase' }}
                            />
                            <Legend verticalAlign="bottom" height={40} iconType="circle" />
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-2 text-center">
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Rasio Keseluruhan</p>
                        <p className="text-2xl font-black text-slate-900 tracking-tighter uppercase">SD vs SMP</p>
                    </div>
                </div>
            </div>

            {/* Comparison Bar (Schools) */}
            <div className="col-span-1 lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                    <h3 className="font-black text-slate-900 text-xs uppercase tracking-tight">Jumlah Unit Sekolah</h3>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <div className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                            <span className="text-[10px] font-black text-slate-500 uppercase">SD</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                            <span className="text-[10px] font-black text-slate-500 uppercase">SMP</span>
                        </div>
                    </div>
                </div>
                <div className="p-4 sm:p-8">
                    <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={comparisonData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis 
                                dataKey="kecamatan" 
                                tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 800 }} 
                                angle={-45} 
                                textAnchor="end" 
                                height={70} 
                                axisLine={false}
                                tickLine={false}
                            />
                            <YAxis 
                                tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 800 }} 
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip
                                contentStyle={{ backgroundColor: "#fff", border: "none", borderRadius: 16, boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                labelStyle={{ color: "#0f172a", fontWeight: 900, textTransform: "uppercase", fontSize: 10 }}
                            />
                            <Bar dataKey="sd_schools" fill="#2563eb" radius={[4, 4, 0, 0]} name="SD" barSize={14} />
                            <Bar dataKey="smp_schools" fill="#10b981" radius={[4, 4, 0, 0]} name="SMP" barSize={14} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Tables Detail */}
            {[
              { title: "Detail Kapasitas SD", rows: data.sd, barColor: "bg-blue-600", accent: "blue" },
              { title: "Detail Kapasitas SMP", rows: data.smp, barColor: "bg-emerald-600", accent: "emerald" },
            ].map((table) => (
              <div key={table.title} className="col-span-1 lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-8 py-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                  <h3 className="font-black text-slate-900 text-xs uppercase tracking-tight">{table.title}</h3>
                  <Badge variant="secondary" className={`text-[10px] font-black uppercase bg-${table.accent}-50 text-${table.accent}-600 border-none px-3 py-1`}>
                    {table.rows.length} Kecamatan
                  </Badge>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-slate-50/50 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                        <th className="px-8 py-4">Kecamatan</th>
                        <th className="px-8 py-4 text-center">Unit</th>
                        <th className="px-8 py-4">Kapasitas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {table.rows.map((row) => (
                        <tr key={`${table.title}-${row.kecamatan}`} className="hover:bg-slate-50 transition-colors">
                          <td className="px-8 py-5 font-black text-slate-700 uppercase tracking-tight">{row.kecamatan}</td>
                          <td className="px-8 py-5 text-center">
                            <span className="font-black text-slate-900 bg-slate-100 px-3 py-1.5 rounded-xl text-xs">{row.school_count}</span>
                          </td>
                          <td className="px-8 py-5">
                            <div className="flex flex-col gap-2">
                              <span className="font-black text-slate-900 tabular-nums">{row.total_capacity.toLocaleString("id-ID")}</span>
                              <div className="h-2 w-full max-w-[180px] bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${table.barColor} rounded-full`}
                                  style={{
                                    width: `${Math.min((row.total_capacity / Math.max(...table.rows.map((item) => item.total_capacity), 1)) * 100, 100)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
