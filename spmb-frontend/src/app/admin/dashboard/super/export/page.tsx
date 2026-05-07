"use client";

import { useState, useEffect, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Users,
  Building2,
  Award,
  Shield,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Clock,
  Loader2,
  ChevronRight,
  X,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";

export const dynamic = "force-dynamic";

type DataType = "peserta" | "sekolah" | "jalur" | "admin";
type FileFormat = "excel" | "csv";

interface ExportHistory {
  id: string;
  type: DataType;
  format: FileFormat;
  status: "success" | "error";
  timestamp: Date;
  filename: string;
}

const DATA_TYPES = [
  {
    id: "peserta" as DataType,
    label: "Data Peserta",
    desc: "Seluruh data pendaftar SPMB",
    icon: Users,
    color: "blue",
  },
  {
    id: "sekolah" as DataType,
    label: "Data Sekolah",
    desc: "Sekolah SD & SMP terdaftar",
    icon: Building2,
    color: "emerald",
  },
  {
    id: "jalur" as DataType,
    label: "Data Jalur",
    desc: "Jalur pendaftaran & kuota",
    icon: Award,
    color: "violet",
  },
  {
    id: "admin" as DataType,
    label: "Data Admin",
    desc: "Superadmin, Sekolah, Dinas",
    icon: Shield,
    color: "amber",
  },
];

const COLOR_MAP: Record<string, { bg: string; text: string; icon: string }> = {
  blue: { bg: "bg-blue-50", text: "text-blue-600", icon: "text-blue-600" },
  emerald: {
    bg: "bg-emerald-50",
    text: "text-emerald-600",
    icon: "text-emerald-600",
  },
  violet: {
    bg: "bg-violet-50",
    text: "text-violet-600",
    icon: "text-violet-600",
  },
  amber: { bg: "bg-emerald-50", text: "text-emerald-600", icon: "text-emerald-600" },
};

export default function SuperAdminExport() {
  const { token } = useAdminAuth();
  const [selectedType, setSelectedType] = useState<DataType>("peserta");
  const [format, setFormat] = useState<FileFormat>("excel");
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [jenjang, setJenjang] = useState("");
  const [statusVerifikasi, setStatusVerifikasi] = useState("");
  const [statusKelulusan, setStatusKelulusan] = useState("");
  const [exporting, setExporting] = useState(false);
  const [counts, setCounts] = useState<Record<DataType, number>>({
    peserta: 0,
    sekolah: 0,
    jalur: 0,
    admin: 0,
  });
  const [loadingCounts, setLoadingCounts] = useState(true);
  const [history, setHistory] = useState<ExportHistory[]>([]);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Fetch all counts
  const fetchCounts = useCallback(async () => {
    if (!token) return;
    setLoadingCounts(true);
    try {
      const types: DataType[] = ["peserta", "sekolah", "jalur", "admin"];
      const results = await Promise.allSettled(
        types.map(async (type) => {
          const res = await fetch(
            getApiUrl(
              `api/v1/admin/super/export/count?type=${type}${jenjang ? `&jenjang=${jenjang}` : ""}${statusVerifikasi ? `&status_verifikasi=${statusVerifikasi}` : ""}${statusKelulusan ? `&status_kelulusan=${statusKelulusan}` : ""}${year ? `&year=${year}` : ""}`
            ),
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (res.ok) {
            const data = await res.json();
            const rawCount = data.data?.count;
            // Handle nested response: {count: {count: N}} or {count: N}
            const countVal = typeof rawCount === 'object' && rawCount !== null
              ? rawCount.count ?? 0
              : rawCount ?? 0;
            return { type, count: Number(countVal) || 0 };
          }
          return { type, count: 0 };
        })
      );

      const newCounts: Record<DataType, number> = {
        peserta: 0,
        sekolah: 0,
        jalur: 0,
        admin: 0,
      };
      results.forEach((r) => {
        if (r.status === "fulfilled") {
          newCounts[r.value.type] = r.value.count;
        }
      });
      setCounts(newCounts);
    } catch (err) {
      console.error("Error fetching counts:", err);
    } finally {
      setLoadingCounts(false);
    }
  }, [token, jenjang]);

  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  // Show toast
  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Handle export
  const handleExport = async (type?: DataType, fmt?: FileFormat) => {
    const exportType = type || selectedType;
    const exportFormat = fmt || format;
    setExporting(true);

    try {
      const params = new URLSearchParams();
      params.append("type", exportType);
      params.append("format", exportFormat);
      if (year) params.append("year", year);
      if (jenjang) params.append("jenjang", jenjang);
      if (statusVerifikasi)
        params.append("status_verifikasi", statusVerifikasi);
      if (statusKelulusan) params.append("status_kelulusan", statusKelulusan);

      const res = await fetch(getApiUrl(`api/v1/admin/super/export?${params}`), {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const ext = exportFormat === "excel" ? "xlsx" : "csv";
        const filename = `spmb_${exportType}_${year}.${ext}`;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

        // Add to history
        setHistory((prev) => [
          {
            id: Date.now().toString(),
            type: exportType,
            format: exportFormat,
            status: "success",
            timestamp: new Date(),
            filename,
          },
          ...prev.slice(0, 9),
        ]);
        showToast("success", `${filename} berhasil di-download!`);
      } else {
        let msg = "Unknown error";
        try {
          const errorData = await res.json();
          msg = errorData.message || msg;
        } catch {
          // ignore
        }
        setHistory((prev) => [
          {
            id: Date.now().toString(),
            type: exportType,
            format: exportFormat,
            status: "error",
            timestamp: new Date(),
            filename: `spmb_${exportType}_${year}.${exportFormat === "excel" ? "xlsx" : "csv"}`,
          },
          ...prev.slice(0, 9),
        ]);
        showToast("error", `Gagal: ${msg}`);
      }
    } catch (error: any) {
      console.error("Export error:", error);
      showToast("error", `Error: ${error?.message || error}`);
    } finally {
      setExporting(false);
    }
  };

  const handleReset = () => {
    setSelectedType("peserta");
    setFormat("excel");
    setYear(new Date().getFullYear().toString());
    setJenjang("");
    setStatusVerifikasi("");
    setStatusKelulusan("");
  };

  const getActiveTypeInfo = () =>
    DATA_TYPES.find((d) => d.id === selectedType)!;

  return (
    <AdminLayout title="" description="">
      <div className="space-y-6">
        {/* ── Header ──────────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Export Data</h1>
            <p className="text-slate-500 text-sm">
              Download data peserta, sekolah, jalur, dan admin dalam format
              Excel atau CSV
            </p>
          </div>
          <button
            onClick={fetchCounts}
            disabled={loadingCounts}
            className="h-9 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingCounts ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        {/* ── Quick Export Cards ───────────────────────── */}
        <div className="grid grid-cols-4 gap-4">
          {DATA_TYPES.map((dt) => {
            const Icon = dt.icon;
            const colors = COLOR_MAP[dt.color];
            const isActive = selectedType === dt.id;
            return (
              <button
                key={dt.id}
                onClick={() => setSelectedType(dt.id)}
                className={`bg-white rounded-xl p-5 border text-left transition-all ${isActive
                  ? "border-slate-900 ring-1 ring-slate-900"
                  : "border-slate-300 hover:border-slate-300"
                  }`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className={`h-10 w-10 rounded-lg ${colors.bg} flex items-center justify-center`}
                  >
                    <Icon className={`h-5 w-5 ${colors.icon}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {dt.label}
                    </p>
                    <p className="text-xs text-slate-400 truncate">{dt.desc}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-2xl font-bold text-slate-900">
                    {loadingCounts ? (
                      <span className="text-sm text-slate-400">·····</span>
                    ) : (
                      counts[dt.id]
                    )}
                  </p>
                  <span className="text-xs text-slate-400">data</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* ── Main Content ─────────────────────────────── */}
        <div className="grid grid-cols-12 gap-6">
          {/* Left: Export Config */}
          <div className="col-span-8">
            <div className="bg-white rounded-xl border border-slate-300">
              <div className="p-5 border-b border-slate-300">
                <h2 className="font-semibold text-slate-900">Konfigurasi Export</h2>
              </div>
              <div className="p-5 space-y-5">
                {/* Row 1: Format & Year */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">
                      Tipe Data
                    </label>
                    <select
                      value={selectedType}
                      onChange={(e) =>
                        setSelectedType(e.target.value as DataType)
                      }
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {DATA_TYPES.map((dt) => (
                        <option key={dt.id} value={dt.id}>
                          {dt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">
                      Format File
                    </label>
                    <select
                      value={format}
                      onChange={(e) =>
                        setFormat(e.target.value as FileFormat)
                      }
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="excel">Excel (.xlsx)</option>
                      <option value="csv">CSV (.csv)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">
                      Tahun
                    </label>
                    <input
                      type="number"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      min="2020"
                      max={new Date().getFullYear() + 1}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Row 2: Filters */}
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-3">
                    Filter Opsional
                  </p>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-500">Jenjang</label>
                      <select
                        value={jenjang}
                        onChange={(e) => setJenjang(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Semua Jenjang</option>
                        <option value="SD">SD</option>
                        <option value="SMP">SMP</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-500">
                        Status Verifikasi
                      </label>
                      <select
                        value={statusVerifikasi}
                        onChange={(e) => setStatusVerifikasi(e.target.value)}
                        disabled={selectedType !== "peserta"}
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <option value="">Semua</option>
                        <option value="verified">Terverifikasi</option>
                        <option value="unverified">Belum Verifikasi</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-500">
                        Status Kelulusan
                      </label>
                      <select
                        value={statusKelulusan}
                        onChange={(e) => setStatusKelulusan(e.target.value)}
                        disabled={selectedType !== "peserta"}
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <option value="">Semua</option>
                        <option value="lulus">Lulus</option>
                        <option value="tidak_lulus">Tidak Lulus</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Preview */}
                <div className="p-4 bg-slate-100 rounded-lg">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 text-slate-600">
                      <FileSpreadsheet className="h-4 w-4 text-slate-400" />
                      <span>
                        Export{" "}
                        <strong className="text-slate-900">
                          {getActiveTypeInfo().label}
                        </strong>{" "}
                        sebagai{" "}
                        <strong className="text-slate-900">
                          {format === "excel" ? "Excel (.xlsx)" : "CSV (.csv)"}
                        </strong>
                      </span>
                    </div>
                    <span className="text-slate-500">
                      ≈{" "}
                      {loadingCounts ? "..." : counts[selectedType]} data
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => handleExport()}
                    disabled={exporting}
                    className="flex-1 h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {exporting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Mengekspor...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        Export{" "}
                        {format === "excel" ? "Excel" : "CSV"}
                      </>
                    )}
                  </button>
                  <button
                    onClick={handleReset}
                    className="h-10 px-4 rounded-lg border border-slate-300 text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors flex items-center gap-2"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reset
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="col-span-4 space-y-6">
            {/* Quick Export */}
            <div className="bg-white rounded-xl border border-slate-300">
              <div className="p-5 border-b border-slate-300">
                <h2 className="font-semibold text-slate-900">Export Cepat</h2>
              </div>
              <div className="p-3 space-y-1">
                {DATA_TYPES.map((dt) => {
                  const Icon = dt.icon;
                  const colors = COLOR_MAP[dt.color];
                  return (
                    <div
                      key={dt.id}
                      className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`h-8 w-8 rounded-lg ${colors.bg} flex items-center justify-center`}
                        >
                          <Icon className={`h-4 w-4 ${colors.icon}`} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-700">
                            {dt.label}
                          </p>
                          <p className="text-xs text-slate-400">
                            {loadingCounts ? "..." : counts[dt.id]} data
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleExport(dt.id, "excel")}
                          disabled={exporting}
                          className="h-7 px-2.5 rounded-md bg-emerald-50 text-emerald-700 text-xs font-medium hover:bg-emerald-100 transition-colors disabled:opacity-50"
                          title="Download Excel"
                        >
                          .xlsx
                        </button>
                        <button
                          onClick={() => handleExport(dt.id, "csv")}
                          disabled={exporting}
                          className="h-7 px-2.5 rounded-md bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100 transition-colors disabled:opacity-50"
                          title="Download CSV"
                        >
                          .csv
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Export History */}
            <div className="bg-white rounded-xl border border-slate-300">
              <div className="p-5 border-b border-slate-300">
                <h2 className="font-semibold text-slate-900">
                  Riwayat Export
                </h2>
              </div>
              <div className="p-3">
                {history.length > 0 ? (
                  <div className="space-y-1">
                    {history.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-100 transition-colors"
                      >
                        <div
                          className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 ${h.status === "success"
                            ? "bg-emerald-50"
                            : "bg-red-50"
                            }`}
                        >
                          {h.status === "success" ? (
                            <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 text-red-600" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-slate-700 font-medium truncate">
                            {h.filename}
                          </p>
                          <p className="text-xs text-slate-400">
                            {h.timestamp.toLocaleTimeString("id-ID", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <Clock className="h-8 w-8 text-slate-200 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">
                      Belum ada riwayat export
                    </p>
                    <p className="text-xs text-slate-300 mt-1">
                      Export data akan muncul di sini
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Info */}
            <div className="bg-white rounded-xl border border-slate-300 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Informasi
              </h3>
              <div className="space-y-2.5 text-xs text-slate-500">
                <div className="flex items-start gap-2">
                  <FileSpreadsheet className="h-3.5 w-3.5 mt-0.5 text-slate-400 shrink-0" />
                  <p>
                    File <strong>Excel (.xlsx)</strong> mendukung formatting dan
                    multiple sheet
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <FileText className="h-3.5 w-3.5 mt-0.5 text-slate-400 shrink-0" />
                  <p>
                    File <strong>CSV</strong> cocok untuk import ke sistem lain
                    atau analisis data
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <Filter className="h-3.5 w-3.5 mt-0.5 text-slate-400 shrink-0" />
                  <p>
                    Filter verifikasi & kelulusan hanya berlaku untuk export{" "}
                    <strong>Data Peserta</strong>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Footer ───────────────────────────────────── */}
        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span>
            Data terakhir diperbarui:{" "}
            {new Date().toLocaleString("id-ID", {
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          <span>Tahun ajaran: {year}</span>
        </div>
      </div>

      {/* ── Toast Notification ──────────────────────── */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-4">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border ${toast.type === "success"
              ? "bg-white border-emerald-200"
              : "bg-white border-red-200"
              }`}
          >
            {toast.type === "success" ? (
              <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
            )}
            <p className="text-sm text-slate-700">{toast.message}</p>
            <button
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-slate-600 ml-2"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
