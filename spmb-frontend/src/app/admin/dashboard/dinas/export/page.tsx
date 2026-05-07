"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { Download, ChevronRight, FileDown, CheckCircle, Building2, Users, RefreshCcw, Filter, Info } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const KECAMATAN_LIST = [
  "Batam Kota", "Batu Aji", "Bengkong", "Bulang", "Galang",
  "Lubuk Baja", "Nongsa", "Sagulung", "Sei Beduk", "Sekupang",
  "Batu Ampar", "Belakang Padang"
];

export default function AdminDinasExport() {
  const { token } = useAdminAuth();
  const [jenjang, setJenjang] = useState<"SD" | "SMP">("SMP");
  const [kecamatan, setKecamatan] = useState<string>("ALL");
  const [sekolahId, setSekolahId] = useState<string>("0");
  const [jalurId, setJalurId] = useState<string>("0");
  const [status, setStatus] = useState<string>("ALL");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const fetchExportPreview = async () => {
    setLoading(true);
    try {
      const url = new URL(getApiUrl("/api/v1/admin/dinas/export-laporan"));
      url.searchParams.append("jenjang", jenjang);
      if (kecamatan !== "ALL") url.searchParams.append("kecamatan", kecamatan);

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setData(await res.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchExportPreview();
      setSekolahId("0");
      setJalurId("0");
      setStatus("ALL");
    }
  }, [jenjang, kecamatan, token]);

  const handleDownload = async (type: "sekolah" | "peserta" | "jalur", format: "excel" | "csv") => {
    setDownloading(`${type}-${format}`);
    try {
      let query = `/api/v1/admin/dinas/export-laporan?jenjang=${jenjang}&format=${format}&type=${type}&status=${status}`;
      if (sekolahId !== "0") query += `&sekolah_id=${sekolahId}`;
      if (jalurId !== "0") query += `&jalur_id=${jalurId}`;
      if (kecamatan !== "ALL") query += `&kecamatan=${kecamatan}`;

      const res = await fetch(getApiUrl(query), { headers: { Authorization: `Bearer ${token}` } });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const ext = format === "excel" ? "xlsx" : "csv";

        let filterSfx = "";
        if (kecamatan !== "ALL") filterSfx += `_${kecamatan.replace(/\s+/g, "_")}`;
        if (sekolahId !== "0") {
          const sName = data?.sekolah?.find((s: any) => s.id.toString() === sekolahId)?.nama_sekolah;
          if (sName) filterSfx += `_${sName.replace(/\s+/g, "_")}`;
        }
        if (jalurId !== "0") {
          const jName = data?.laporan_jalur?.find((j: any) => j.idjalur?.toString() === jalurId)?.jalur;
          if (jName) filterSfx += `_${jName.replace(/\s+/g, "_")}`;
        }
        if (status !== "ALL") filterSfx += `_${status}`;

        a.download = `Laporan_${type}_${jenjang}${filterSfx}_${new Date().toISOString().slice(0, 10)}.${ext}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        alert("Gagal mengunduh file. Silakan coba lagi.");
      }
    } catch (e) {
      console.error(e);
      alert("Terjadi kesalahan saat mengunduh.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <AdminLayout title="Export Laporan" description="Pusat unduhan data pendaftaran SPMB">
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link href="/admin/dashboard/dinas" className="text-slate-500 hover:text-teal-600 text-xs font-semibold flex items-center gap-1 group">
                Dashboard <ChevronRight className="h-3 w-3" />
              </Link>
              <span className="text-xs text-slate-400 font-medium">Laporan & Export</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
              <div className="p-2 bg-slate-900 rounded-lg">
                <Download className="h-5 w-5 text-white" />
              </div>
              Pusat Unduhan Laporan
            </h1>
          </div>

          <div className="flex bg-white border border-slate-300 rounded-xl p-1 shadow-sm">
            {(["SD", "SMP"] as const).map((j) => (
              <button
                key={j}
                onClick={() => setJenjang(j)}
                className={`px-6 py-2 rounded-lg text-sm font-black transition-all ${jenjang === j ? "bg-slate-900 text-white shadow-md" : "text-slate-500 hover:bg-slate-100"}`}
              >
                {j}
              </button>
            ))}
          </div>
        </div>

        {/* Advanced Filter Panel */}
        <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm overflow-hidden relative">
          <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
            <Filter className="h-4 w-4 text-slate-400" />
            <h2 className="text-xs font-black text-slate-800 uppercase tracking-widest">Kriteria Export</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Kecamatan</label>
              <select
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:ring-4 focus:ring-slate-500/10 focus:border-slate-400 appearance-none"
              >
                <option value="ALL">Seluruh Batam</option>
                {KECAMATAN_LIST.map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Pilih Sekolah</label>
              <select
                value={sekolahId}
                onChange={(e) => setSekolahId(e.target.value)}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:ring-4 focus:ring-slate-500/10 focus:border-slate-400 appearance-none"
              >
                <option value="0">Semua Unit</option>
                {data?.sekolah?.map((s: any) => (
                  <option key={s.id} value={s.id}>{s.nama_sekolah}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Jalur Masuk</label>
              <select
                value={jalurId}
                onChange={(e) => setJalurId(e.target.value)}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:ring-4 focus:ring-slate-500/10 focus:border-slate-400 appearance-none"
              >
                <option value="0">Semua Jalur</option>
                {data?.jalur_master?.map((j: any, i: number) => (
                  <option key={`jalur-${i}-${j.idjalur}`} value={j.idjalur}>{j.nama_jalur}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Status Verifikasi</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:ring-4 focus:ring-slate-500/10 focus:border-slate-400 appearance-none"
              >
                <option value="ALL">Seluruh Status</option>
                <option value="PENDING">Dalam Verifikasi (Draft)</option>
                <option value="DITERIMA">Diterima (Verified)</option>
                <option value="DITOLAK">Ditolak</option>
              </select>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={() => { setSekolahId("0"); setJalurId("0"); setStatus("ALL"); setKecamatan("ALL"); }}
              className="flex items-center gap-2 px-4 py-2 text-xs font-black text-slate-400 hover:text-slate-600 transition-colors uppercase"
            >
              <RefreshCcw className="h-3 w-3" /> Reset Filter
            </button>
          </div>
        </div>

        {/* Global Stats Preview */}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Unit Sekolah", value: data.statistik?.total_sekolah ?? 0, icon: Building2, color: "slate" },
              { label: "Volume Peserta", value: data.statistik?.total_peserta ?? 0, icon: Users, color: "slate" },
              { label: "Validasi Lolos", value: data.statistik?.diterima ?? 0, icon: CheckCircle, color: "slate" },
              { label: "Jalur Aktif", value: data.laporan_jalur?.length ?? 0, icon: FileDown, color: "slate" },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i} className="bg-white rounded-2xl border border-slate-300 p-5 shadow-sm hover:border-slate-300 transition-all group">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center border border-slate-100 group-hover:bg-slate-900 group-hover:text-white transition-all">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xl font-black text-slate-900 leading-none tabular-nums">{item.value.toLocaleString("id-ID")}</p>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5">{item.label}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Export Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              id: "sekolah",
              title: "Dataset Master Sekolah",
              desc: "Statistik kuota, pendaftar, dan sisa daya tampung per unit sekolah.",
              available: !!data?.sekolah?.length,
              theme: "bg-slate-900"
            },
            {
              id: "peserta",
              title: "Dataset Detail Peserta",
              desc: "Daftar lengkap pendaftar beserta status verifikasi dan pilihan jalur.",
              available: data?.statistik?.total_peserta > 0,
              theme: "bg-indigo-600"
            },
            {
              id: "jalur",
              title: "Dataset Distribusi Jalur",
              desc: "Analisis persebaran peserta per jalur pendaftaran (Zonasi, Afirmasi, dll).",
              available: !!data?.laporan_jalur?.length,
              theme: "bg-teal-600"
            }
          ].map((card) => {
            return (
              <div key={card.id} className="bg-white rounded-3xl border border-slate-300 p-8 flex flex-col shadow-sm hover:shadow-xl hover:translate-y-[-4px] transition-all duration-300 group">
                <div className={`w-12 h-12 ${card.theme} rounded-2xl mb-6 flex items-center justify-center text-white shadow-lg`}>
                  <Download className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-black text-slate-900 mb-2">{card.title}</h3>
                <p className="text-xs text-slate-400 font-medium leading-relaxed mb-8 flex-1">
                  {card.desc}
                </p>

                <div className="space-y-3">
                  <button
                    onClick={() => handleDownload(card.id as any, "excel")}
                    disabled={!card.available || !!downloading}
                    className={`w-full flex items-center justify-center gap-3 py-4 ${card.theme} hover:opacity-90 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-lg disabled:opacity-20`}
                  >
                    {downloading === `${card.id}-excel` ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <><Download className="h-4 w-4" /> Download Excel</>
                    )}
                  </button>
                  <button
                    onClick={() => handleDownload(card.id as any, "csv")}
                    disabled={!card.available || !!downloading}
                    className="w-full flex items-center justify-center gap-3 py-4 bg-white border-2 border-slate-100 hover:border-slate-300 text-slate-600 rounded-2xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-20"
                  >
                    {downloading === `${card.id}-csv` ? (
                      <div className="w-4 h-4 border-2 border-slate-300 border-t-slate-500 rounded-full animate-spin" />
                    ) : (
                      <><FileDown className="h-4 w-4" /> Download CSV</>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Guidance */}
        <div className="bg-emerald-50 rounded-2xl p-6 border border-emerald-100 flex items-start gap-4">
          <div className="p-2 bg-emerald-100 rounded-lg">
            <Info className="h-5 w-5 text-emerald-600" />
          </div>
          <div>
            <h4 className="text-sm font-black text-amber-900 uppercase tracking-widest">Catatan Penting</h4>
            <p className="text-xs text-amber-800 mt-1 leading-relaxed font-medium">
              Data yang diunduh bersifat rahasia dan mengandung informasi sensitif peserta (NIK, Alamat).
              Gunakan data ini secara bijak selaras dengan kebijakan privasi dan keamanan data yang berlaku.
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
