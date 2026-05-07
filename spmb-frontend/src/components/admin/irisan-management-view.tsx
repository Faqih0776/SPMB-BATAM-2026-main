"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Upload, FileSpreadsheet, MapPinned, Download, CheckCircle2, AlertTriangle } from "lucide-react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { KelurahanCoverageView } from "@/components/admin/kelurahan-coverage-view";

interface ImportResult {
  mode: string;
  processed_rows: number;
  updated_schools: number;
  error_count: number;
  errors: string[];
  synced_quotas?: number;
  matched_schools?: number;
  matched_coverage?: number;
}

export function IrisanManagementView({ scope }: { scope: "super" | "dinas" }) {
  const { token } = useAdminAuth();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"replace" | "append">("replace");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [decreeText, setDecreeText] = useState("");
  const [decreeImporting, setDecreeImporting] = useState(false);
  const [decreeResult, setDecreeResult] = useState<ImportResult | null>(null);
  const [allowCreateMissing, setAllowCreateMissing] = useState(true);

  const template = useMemo(
    () =>
      [
        ["npsn", "nama_sekolah", "idkelurahan", "kelurahan"],
        ["11001729", "SDN CONTOH 1", "1001", "TELUK TERING"],
        ["11001729", "SDN CONTOH 1", "1002", "SUNGAI PANAS"],
        ["11001730", "SMPN CONTOH 2", "1003", "BALOI INDAH"],
      ]
        .map((row) => row.join(","))
        .join("\n"),
    []
  );

  const handleDownloadTemplate = () => {
    const blob = new Blob([template], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "template-import-irisan.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (!file || !token) return;

    setUploading(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", mode);

      const response = await fetch(getApiUrl("/api/v1/admin/sekolah/zones/import"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const json = await response.json();
      if (!response.ok || !json.status) {
        throw new Error(json.message || "Import irisan gagal");
      }

      setResult(json.data);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (error) {
      setResult({
        mode,
        processed_rows: 0,
        updated_schools: 0,
        error_count: 1,
        errors: [error instanceof Error ? error.message : "Import irisan gagal"],
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDecreeImport = async () => {
    if (!token || !decreeText.trim()) return;

    setDecreeImporting(true);
    setDecreeResult(null);
    try {
      const response = await fetch(getApiUrl("/api/v1/admin/sekolah/decree-import"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          raw_text: decreeText,
          mode: "replace",
          allow_create_missing: allowCreateMissing,
        }),
      });

      const json = await response.json();
      if (!response.ok || !json.status) {
        throw new Error(json.message || "Import lampiran gagal");
      }

      setDecreeResult(json.data);
    } catch (error) {
      setDecreeResult({
        mode: "replace",
        processed_rows: 0,
        updated_schools: 0,
        error_count: 1,
        errors: [error instanceof Error ? error.message : "Import lampiran gagal"],
      });
    } finally {
      setDecreeImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-700">
              <MapPinned className="h-3.5 w-3.5" />
              Source of Truth Irisan
            </div>
            <div>
              <h2 className="text-2xl font-black tracking-tight text-slate-900">Kelola Cakupan Sekolah per Kelurahan</h2>
              <p className="mt-2 max-w-3xl text-sm text-slate-600">
                Rule aktif sistem memakai field `ms_sekolah.irisan`, bukan tabel master `ms_irisan`. Tab ini
                menampilkan cakupan aktual dan mendukung import massal dari CSV/Excel untuk pengisian sekolah
                ke kelurahan sekaligus.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href={`/admin/dashboard/${scope}/cakupan-kelurahan`}
                className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Buka Halaman Cakupan Penuh
              </Link>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Unduh Template CSV
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="mt-1 h-5 w-5 text-emerald-600" />
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-black text-slate-900">Import Excel / CSV Irisan</h3>
              <p className="mt-1 text-sm text-slate-600">
                Kolom yang didukung: `idsekolah` atau `npsn` atau `nama_sekolah`, lalu `idkelurahan` atau `kelurahan`.
                Satu baris = satu relasi sekolah ke kelurahan.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-[1fr_220px_auto]">
              <label className="flex h-12 cursor-pointer items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 text-sm text-slate-600 transition hover:border-blue-400 hover:bg-white">
                <Upload className="mr-2 h-4 w-4" />
                <span className="truncate">{file ? file.name : "Pilih file .csv atau .xlsx"}</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>

              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as "replace" | "append")}
                className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              >
                <option value="replace">Replace per sekolah</option>
                <option value="append">Append ke irisan lama</option>
              </select>

              <Button onClick={handleImport} disabled={!file || uploading} className="h-12 rounded-2xl">
                {uploading ? "Mengimpor..." : "Import"}
              </Button>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Mode `replace` akan mengganti daftar irisan untuk sekolah yang muncul di file.
              Mode `append` akan menambahkan ke daftar irisan lama tanpa menghapus yang sudah ada.
            </div>

            {result && (
              <div className={`rounded-2xl border p-4 ${result.error_count > 0 ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
                <div className="flex items-start gap-3">
                  {result.error_count > 0 ? (
                    <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                  )}
                  <div className="space-y-2 text-sm">
                    <p className="font-bold text-slate-900">
                      Import selesai. {result.updated_schools} sekolah diperbarui dari {result.processed_rows} baris.
                    </p>
                    <p className="text-slate-600">Mode: {result.mode}. Error: {result.error_count}.</p>
                    {result.errors.length > 0 && (
                      <div className="space-y-1 rounded-xl bg-white/70 p-3 text-xs text-slate-700">
                        {result.errors.slice(0, 10).map((error, index) => (
                          <p key={`${index}-${error}`}>{error}</p>
                        ))}
                        {result.errors.length > 10 && <p>Dan {result.errors.length - 10} error lainnya.</p>}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="mt-1 h-5 w-5 text-blue-600" />
          <div className="w-full space-y-4">
            <div>
              <h3 className="text-lg font-black text-slate-900">Import Lampiran Daya Tampung</h3>
              <p className="mt-1 text-sm text-slate-600">
                Tempel teks lampiran keputusan yang berisi sekolah, kelurahan basis, kapasitas, dan penetapan wilayah.
                Sistem akan memperbarui `total_quota`, `idkelurahan`, `irisan`, lalu sinkron kuota per jalur secara otomatis.
              </p>
            </div>

            <textarea
              value={decreeText}
              onChange={(event) => setDecreeText(event.target.value)}
              placeholder="Tempel lampiran keputusan di sini..."
              className="min-h-[260px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-blue-400 focus:bg-white"
            />

            <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={allowCreateMissing}
                onChange={(event) => setAllowCreateMissing(event.target.checked)}
                className="mt-1 h-4 w-4"
              />
              <div className="space-y-1">
                <p className="font-semibold text-slate-900">Buat sekolah baru jika belum ada di master</p>
                <p className="text-xs text-slate-600">
                  Dipakai saat master sekolah kosong. Sistem akan membuat sekolah baru dengan NPSN otomatis agar data
                  lampiran tetap bisa diimpor.
                </p>
              </div>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={handleDecreeImport} disabled={decreeImporting || !decreeText.trim()} className="h-11 rounded-2xl">
                {decreeImporting ? "Mengimpor Lampiran..." : "Import Daya Tampung + Cakupan + Jalur"}
              </Button>
              <p className="text-xs text-slate-500">
                Mode aktif: `replace`. Import ini mengganti cakupan sekolah yang muncul di lampiran agar sesuai keputusan resmi.
              </p>
            </div>

            {decreeResult && (
              <div className={`rounded-2xl border p-4 ${decreeResult.error_count > 0 ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
                <div className="flex items-start gap-3">
                  {decreeResult.error_count > 0 ? (
                    <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                  )}
                  <div className="space-y-2 text-sm">
                    <p className="font-bold text-slate-900">
                      Import lampiran selesai. {decreeResult.updated_schools} sekolah diperbarui dari {decreeResult.processed_rows} baris.
                    </p>
                    <p className="text-slate-600">
                      Sinkron kuota jalur: {decreeResult.synced_quotas ?? 0}. Sekolah cocok: {decreeResult.matched_schools ?? 0}. Relasi cakupan: {decreeResult.matched_coverage ?? 0}.
                    </p>
                    {decreeResult.errors.length > 0 && (
                      <div className="space-y-1 rounded-xl bg-white/70 p-3 text-xs text-slate-700">
                        {decreeResult.errors.slice(0, 12).map((error, index) => (
                          <p key={`${index}-${error}`}>{error}</p>
                        ))}
                        {decreeResult.errors.length > 12 && <p>Dan {decreeResult.errors.length - 12} error lainnya.</p>}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <KelurahanCoverageView scope={scope} title="Cakupan Kelurahan ke Sekolah" />
    </div>
  );
}
