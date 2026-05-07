"use client";

import { useState, useEffect, useMemo } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useParams, useRouter } from "next/navigation";
import { DataTable } from "@/components/data-table/data-table";
import { columns, PesertaList } from "./columns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { GoogleMap } from "@/components/google-map";
import {
  Building2, ChevronRight, Users, CheckCircle, Clock, AlertTriangle,
  School, MapPin, GraduationCap, Phone, Globe, Target, Info, PieChart, Printer, RefreshCw, Eye, Image as ImageIcon,
  Edit2, Trash2, Fingerprint, ExternalLink, Trophy, Ruler,
} from "lucide-react";
import Link from "next/link";

interface SekolahDetail {
  id: number;
  nama_sekolah: string;
  jenjang: "SD" | "SMP";
  npsn: string;
  no_telp: string;
  website: string;
  lat: number | null;
  long: number | null;
  alamat: string;
  kecamatan: string;
  kuota: number;
  total_pendaftar: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
  sisa_kuota: number;
  quota_zonasi: number;
  quota_afirmasi: number;
  quota_perpindahan: number;
  quota_prestasi: number;
  total_quota: number;
  status: number;
  photos?: string[];
  pesertas: PesertaList[];
  jalur_quotas?: any[];
}

export const dynamic = "force-dynamic";

export default function AdminDinasSekolahDetail() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const [sekolah, setSekolah] = useState<SekolahDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "DITERIMA" | "DITOLAK">("ALL");
  const [mainTab, setMainTab] = useState<"peserta" | "ranking">("peserta");
  const [rankingResult, setRankingResult] = useState<any>(null);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [selectedJalurId, setSelectedJalurId] = useState<number | null>(null);
  const [allJalurList, setAllJalurList] = useState<any[]>([]); // fallback jalur list

  useEffect(() => {
    if (id && token) fetchDetail();
  }, [id, token]);

  // Fetch semua jalur sebagai fallback jika sekolah.jalur_quotas kosong
  useEffect(() => {
    if (!token) return;
    fetch(getApiUrl("/api/v1/admin/dinas/jalur"), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.data) setAllJalurList(data.data);
      })
      .catch(() => {});
  }, [token]);

  const fetchDetail = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/sekolah/${id}/detail`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSekolah(data.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Apakah Anda yakin ingin menghapus sekolah "${sekolah?.nama_sekolah}"?`)) return;

    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/sekolah/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        alert("Sekolah berhasil dihapus!");
        router.push("/admin/dashboard/dinas/sekolah");
      } else {
        const err = await res.json();
        alert("Gagal menghapus: " + (err.message || "Unknown error"));
      }
    } catch (e) {
      alert("Terjadi kesalahan: " + e);
    }
  };

  const fetchRanking = async (jalurId: number) => {
    setRankingLoading(true);
    setRankingResult(null);
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/dinas/sekolah/${id}/ranking?jalur_id=${jalurId}`),
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.ok) {
        const data = await res.json();
        setRankingResult(data.data);
      }
    } finally {
      setRankingLoading(false);
    }
  };

  const handleJalurSelect = (jalurId: number) => {
    setSelectedJalurId(jalurId);
    fetchRanking(jalurId);
  };

  const handleMainTabChange = (tab: "peserta" | "ranking") => {
    setMainTab(tab);
    if (tab === "ranking" && !selectedJalurId) {
      const jalurSource = sekolah?.jalur_quotas?.length
        ? sekolah.jalur_quotas
        : allJalurList.filter((j: any) => !j.jenjang || j.jenjang === sekolah?.jenjang);
      if (jalurSource.length > 0) {
        const first = jalurSource[0];
        const firstId = first.idjalur ?? first.id;
        setSelectedJalurId(firstId);
        fetchRanking(firstId);
      }
    }
  };

  // Jalur yang tampil di selector — filter by jenjang sekolah agar tidak dobel
  const effectiveJalurList = sekolah?.jalur_quotas?.length
    ? sekolah.jalur_quotas
    : allJalurList
        .filter((j: any) => !j.jenjang || j.jenjang === sekolah?.jenjang)
        .map((j: any) => ({
          idjalur: j.idjalur ?? j.id,
          nama_jalur: j.nama_jalur ?? j.nama ?? "",
          kuota: 0,
          terisi: 0,
        }));

  const filteredPesertas = useMemo(() => {
    if (!sekolah) return [];
    if (filter === "ALL") return sekolah.pesertas || [];
    if (!sekolah.pesertas) return [];
    return sekolah.pesertas.filter((p) => {
      const dbStatus = (p.status_berkas || "pending").toLowerCase();
      let uiStatus = "PENDING";
      if (dbStatus === "approved" || dbStatus === "diterima") uiStatus = "DITERIMA";
      if (dbStatus === "rejected" || dbStatus === "ditolak") uiStatus = "DITOLAK";

      return uiStatus === filter;
    });
  }, [filter, sekolah]);

  if (loading) {
    return (
      <AdminLayout title="Detail Sekolah" description="Memuat data...">
        <div className="flex items-center justify-center p-12">
          <div className="flex flex-col items-center gap-4">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent"></div>
            <p className="text-sm text-slate-500 font-medium tracking-wide">Menghubungkan ke pusat data...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (!sekolah) {
    return (
      <AdminLayout title="Detail Sekolah" description="Error">
        <div className="flex flex-col items-center justify-center p-12 space-y-6 text-center">
          <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center">
            <AlertTriangle className="h-10 w-10 text-rose-500" />
          </div>
          <p className="text-lg font-bold text-slate-600">Data sekolah tidak ditemukan</p>
          <Button onClick={() => router.back()} variant="outline" className="rounded-xl px-10">
            Kembali
          </Button>
        </div>
      </AdminLayout>
    );
  }

  const fillPct = sekolah.kuota > 0 ? Math.round((sekolah.diterima / sekolah.kuota) * 100) : 0;

  return (
    <AdminLayout
      title="Detail Sekolah"
      description={`Manajemen pendaftaran ${sekolah.nama_sekolah}`}
    >
      <div className="space-y-8">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b pb-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full hover:bg-slate-100">
              <ChevronRight className="h-5 w-5 rotate-180" />
            </Button>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">{sekolah.nama_sekolah}</h1>
                <Badge variant={sekolah.status === 1 ? "default" : "secondary"} className="rounded-md font-black text-[10px] uppercase px-2 py-0.5">
                  {sekolah.status === 1 ? "Aktif" : "Nonaktif"}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-y-1 gap-x-4">
                <p className="text-sm text-slate-500 font-bold flex items-center gap-1.5 uppercase tracking-wider">
                  <Fingerprint className="h-3.5 w-3.5 text-teal-600" /> {sekolah.npsn || "Tanpa NPSN"}
                </p>
                <Badge variant="outline" className="text-[10px] font-black tracking-widest bg-slate-100 text-slate-500">
                  JENJANG {sekolah.jenjang}
                </Badge>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() => router.push(`/admin/dashboard/dinas/sekolah/${id}/zonasi`)}
              className="rounded-xl h-11 px-5 gap-2 font-black border-indigo-300 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 transition-all"
            >
              <MapPin className="h-4 w-4" /> Cakupan Kelurahan
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push(`/admin/dashboard/dinas/sekolah/${id}/edit`)}
              className="rounded-xl h-11 px-5 gap-2 font-black border-slate-300 text-slate-600 hover:bg-teal-50 hover:text-teal-600 hover:border-teal-200 transition-all"
            >
              <Edit2 className="h-4 w-4" /> Edit Data
            </Button>
            <Button
              variant="outline"
              onClick={handleDelete}
              className="rounded-xl h-11 px-5 gap-2 font-black border-rose-100 text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-all"
            >
              <Trash2 className="h-4 w-4" /> Hapus
            </Button>
            <div className="w-px h-8 bg-slate-200 mx-2 hidden md:block" />
            <Button
              variant="outline"
              onClick={fetchDetail}
              className="rounded-xl h-11 px-4 gap-2 font-black border-slate-300 text-slate-600 hover:bg-slate-100 shadow-sm"
              title="Perbarui data"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              onClick={() => window.print()}
              className="rounded-xl h-11 px-6 gap-2 font-black bg-slate-900 hover:bg-slate-800 text-white shadow-xl shadow-slate-200 transition-all hover:scale-[1.02]"
            >
              <Printer className="h-4 w-4 text-teal-400" /> Cetak Laporan
            </Button>
          </div>
        </div>

        {/* Dynamic Statistics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
          {[
            { label: "Total Kuota", value: sekolah.kuota, icon: Target, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-100" },
            { label: "Pendaftar", value: sekolah.total_pendaftar, icon: Users, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-100" },
            { label: "Dalam Verifikasi", value: sekolah.pending_verifikasi, icon: Clock, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
            { label: "Diterima", value: sekolah.diterima, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
            { label: "Ditolak", value: sekolah.ditolak, icon: AlertTriangle, color: "text-rose-600", bg: "bg-rose-50", border: "border-rose-100" },
            { label: "Sisa Kuota", value: sekolah.sisa_kuota, icon: GraduationCap, color: "text-teal-600", bg: "bg-teal-50", border: "border-teal-100" },
          ].map((item, i) => (
            <div key={i} className={`bg-white rounded-2xl border ${item.border} p-5 shadow-sm transition-all hover:shadow-md hover:scale-[1.02] group`}>
              <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center mb-4 shadow-inner group-hover:scale-110 transition-transform`}>
                <item.icon className={`h-5 w-5 ${item.color}`} />
              </div>
              <p className="text-3xl font-black text-slate-900 leading-none">
                {item.value || 0}
              </p>
              <p className="text-[10px] font-black text-slate-400 mt-2.5 uppercase tracking-widest">{item.label}</p>
            </div>
          ))}
        </div>

        {/* Photos Gallery */}
        {sekolah.photos && sekolah.photos.length > 0 && (
          <div className="border border-slate-300 rounded-3xl p-8 bg-white shadow-sm">
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-[0.2em] mb-8 flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-teal-600" />
              Galeri Visual Sekolah
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-6">
              {sekolah.photos.map((photo, index) => (
                <div
                  key={index}
                  className="group relative aspect-square rounded-2xl overflow-hidden border border-slate-100 bg-slate-100 shadow-sm transition-all duration-300 hover:shadow-xl hover:scale-[1.05]"
                >
                  <img
                    src={photo}
                    alt={`${sekolah.nama_sekolah} - ${index + 1}`}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-5">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="bg-white/95 text-slate-900 hover:bg-white rounded-xl font-black h-9 px-6 text-[11px] shadow-lg"
                    >
                      TAMPILKAN
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Main Content Sections */}
        <div className="grid grid-cols-12 gap-8">
          {/* Left: Participant Data */}
          <div className="col-span-12 lg:col-span-8 space-y-8">
            <div className="bg-white rounded-3xl border border-slate-300 shadow-sm overflow-hidden flex flex-col min-h-[600px]">
              {/* Main Tab: Peserta vs Ranking */}
              <div className="px-8 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-100/50">
                <div className="flex p-1 bg-white border border-slate-200 rounded-2xl shadow-inner self-start gap-1">
                  <button
                    onClick={() => handleMainTabChange("peserta")}
                    className={`flex items-center gap-2 px-5 py-2 rounded-xl text-[11px] font-black tracking-widest transition-all ${mainTab === "peserta" ? "bg-teal-600 text-white shadow-lg" : "text-slate-400 hover:text-slate-700"}`}
                  >
                    <Users className="h-3.5 w-3.5" /> PESERTA
                  </button>
                  <button
                    onClick={() => handleMainTabChange("ranking")}
                    className={`flex items-center gap-2 px-5 py-2 rounded-xl text-[11px] font-black tracking-widest transition-all ${mainTab === "ranking" ? "bg-amber-500 text-white shadow-lg shadow-amber-200" : "text-slate-400 hover:text-slate-700"}`}
                  >
                    <Trophy className="h-3.5 w-3.5" /> RANKING
                  </button>
                </div>
                {mainTab === "ranking" && (
                  <Link
                    href={`/admin/dashboard/dinas/ranking?sekolah_id=${id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-900 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka Halaman Ranking
                  </Link>
                )}

                {/* Sub-filter (hanya di tab peserta) */}
                {mainTab === "peserta" && (
                  <div className="flex p-1 bg-white border border-slate-300 rounded-2xl shadow-inner self-start">
                    {[
                      { key: "ALL", label: "SEMUA" },
                      { key: "PENDING", label: "PENDING" },
                      { key: "DITERIMA", label: "LOLOS" },
                      { key: "DITOLAK", label: "GAGAL" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        onClick={() => setFilter(tab.key as typeof filter)}
                        className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-[0.1em] transition-all duration-200 ${filter === tab.key ? "bg-teal-600 text-white shadow-lg shadow-teal-100" : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"}`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Jalur selector (hanya di tab ranking) */}
                {mainTab === "ranking" && (
                  <div className="flex flex-wrap gap-2">
                    {effectiveJalurList.map((j: any) => (
                      <button
                        key={j.idjalur}
                        onClick={() => handleJalurSelect(j.idjalur)}
                        className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-wider transition-all border ${
                          selectedJalurId === j.idjalur
                            ? "bg-amber-500 text-white border-amber-500 shadow-md"
                            : "bg-white text-slate-600 border-slate-200 hover:border-amber-300"
                        }`}
                      >
                        {j.nama_jalur}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Content: Peserta Table */}
              {mainTab === "peserta" && (
                <div className="p-2">
                  <DataTable
                    columns={columns}
                    data={filteredPesertas}
                    searchKey="nama"
                    searchPlaceholder="Input nama peserta untuk memfilter..."
                  />
                </div>
              )}

              {/* Content: Ranking */}
              {mainTab === "ranking" && (
                <div className="p-4">
                  {rankingLoading ? (
                    <div className="flex flex-col items-center justify-center py-24">
                      <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mb-3" />
                      <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Menghitung Ranking...</p>
                    </div>
                  ) : !rankingResult ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                      <Trophy className="w-12 h-12 text-slate-200 mb-4" />
                      <p className="text-slate-500 font-bold">Pilih jalur untuk melihat ranking</p>
                    </div>
                  ) : (
                    <>
                      {/* Summary */}
                      <div className="grid grid-cols-4 gap-3 mb-4">
                        {[
                          { label: "Total", val: rankingResult.total, c: "text-slate-700" },
                          { label: "Lolos", val: rankingResult.lolos, c: "text-emerald-700" },
                          { label: "Cadangan", val: rankingResult.cadangan, c: "text-amber-700" },
                          { label: "Menunggu", val: rankingResult.menunggu, c: "text-slate-400" },
                        ].map(s => (
                          <div key={s.label} className="bg-slate-50 rounded-2xl p-4 border border-slate-100 text-center">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</p>
                            <p className={`text-2xl font-black ${s.c}`}>{s.val}</p>
                          </div>
                        ))}
                      </div>
                      {/* Info banner */}
                      {(() => {
                        const nama = rankingResult.jalur?.nama ?? "";
                        const distBased = /domisili|afirmasi|zonasi/i.test(nama);
                        return (
                          <div className={`rounded-xl px-4 py-3 mb-4 flex items-center gap-3 text-xs font-medium ${distBased ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-blue-50 text-blue-800 border border-blue-200"}`}>
                            {distBased ? <Ruler className="h-4 w-4 shrink-0" /> : <Clock className="h-4 w-4 shrink-0" />}
                            {distBased
                              ? `Ranking berdasarkan jarak lurus rumah ke sekolah (haversine) — peserta terdekat = rank 1.`
                              : `Ranking berdasarkan waktu pendaftaran — peserta paling awal daftar = rank 1.`}
                          </div>
                        );
                      })()}
                      {/* Table */}
                      <div className="overflow-x-auto rounded-2xl border border-slate-100">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50">
                            <tr>
                              <th className="text-left px-4 py-3 font-black text-slate-400 text-[10px] uppercase tracking-wider w-12">#</th>
                              <th className="text-left px-4 py-3 font-black text-slate-400 text-[10px] uppercase tracking-wider">No. Daftar</th>
                              <th className="text-left px-4 py-3 font-black text-slate-400 text-[10px] uppercase tracking-wider">Nama</th>
                              {/domisili|afirmasi|zonasi/i.test(rankingResult.jalur?.nama ?? "") && (
                                <th className="text-left px-4 py-3 font-black text-slate-400 text-[10px] uppercase tracking-wider">Jarak</th>
                              )}
                              <th className="text-left px-4 py-3 font-black text-slate-400 text-[10px] uppercase tracking-wider">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {rankingResult.ranking.map((p: any) => (
                              <tr key={p.id} className={`hover:bg-slate-50/50 ${p.status_ranking === "LOLOS" ? "bg-emerald-50/20" : ""}`}>
                                <td className="px-4 py-3">
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black ${p.ranking <= 3 ? "bg-amber-400 text-white" : p.status_ranking === "LOLOS" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                                    {p.ranking}
                                  </div>
                                </td>
                                <td className="px-4 py-3 font-mono text-[11px] font-bold text-slate-600">{p.no_pendaftaran || "-"}</td>
                                <td className="px-4 py-3 font-bold text-slate-900">{p.nama_lengkap}</td>
                                {/domisili|afirmasi|zonasi/i.test(rankingResult.jalur?.nama ?? "") && (
                                  <td className="px-4 py-3">
                                    <span className={`flex items-center gap-1 font-bold text-xs ${p.jarak_km > 0 ? "text-emerald-700" : "text-slate-400"}`}>
                                      <Ruler className="h-3 w-3" /> {p.jarak_display}
                                    </span>
                                  </td>
                                )}
                                <td className="px-4 py-3">
                                  <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${
                                    p.status_ranking === "LOLOS" ? "bg-emerald-100 text-emerald-800 border-emerald-200" :
                                    p.status_ranking === "CADANGAN" ? "bg-amber-100 text-amber-800 border-amber-200" :
                                    "bg-slate-100 text-slate-600 border-slate-200"
                                  }`}>
                                    {p.status_ranking}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Detailed Information & Quota */}
          <div className="col-span-12 lg:col-span-4 space-y-8">
            {/* 1. Profile Card */}
            <Card className="border-slate-300 shadow-xl rounded-3xl overflow-hidden border-none ring-1 ring-slate-200">
              <CardHeader className="bg-slate-900 p-6 text-white relative">
                <div className="absolute top-0 right-0 p-8 opacity-5">
                  <School className="h-24 w-24" />
                </div>
                <div className="flex items-center gap-4">
                  <div className="p-2.5 bg-white/10 rounded-xl border border-white/20">
                    <Building2 className="h-5 w-5 text-teal-400" />
                  </div>
                  <CardTitle className="font-black text-lg tracking-tight uppercase">Profil Sekolah</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-8 space-y-8">
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1">
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Kecamatan</p>
                      <p className="text-sm font-bold text-slate-800 flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-rose-500" /> {sekolah.kecamatan || "-"}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Akreditasi</p>
                      <Badge className="bg-teal-50 text-teal-700 border-teal-100 hover:bg-teal-50 font-black px-3">UNGGUL</Badge>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-4 border-t border-slate-50 text-wrap">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Garis Alamat</p>
                    <p className="text-sm font-semibold text-slate-600 leading-relaxed italic">"{sekolah.alamat || "Alamat belum diperbarui"}"</p>
                  </div>

                  <div className="pt-6 space-y-5 border-t border-slate-50">
                    <div className="flex items-center gap-4 group cursor-pointer">
                      <div className="w-10 h-10 rounded-2xl bg-teal-50 flex items-center justify-center group-hover:bg-teal-600 group-hover:text-white transition-all">
                        <Phone className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Telepon Kantor</p>
                        <p className="text-sm font-black text-slate-800">{sekolah.no_telp || "-"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 group cursor-pointer">
                      <div className="w-10 h-10 rounded-2xl bg-blue-50 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                        <Globe className="h-4 w-4" />
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Portal Digital</p>
                        <a href={sekolah.website?.startsWith('http') ? sekolah.website : `https://${sekolah.website}`} target="_blank" className="text-sm font-black text-blue-600 truncate hover:text-blue-700 block transition-colors">
                          {sekolah.website || "-"}
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 2. Quota Distribution (EXACT STYLE REQUESTED) */}
            <div className="bg-white rounded-3xl border border-slate-300 shadow-sm overflow-hidden flex flex-col">
              <div className="px-8 py-6 border-b border-slate-100 bg-blue-50/30">
                <h2 className="font-black text-slate-800 flex items-center gap-2 text-xs uppercase tracking-[0.2em]">
                  <PieChart className="h-4 w-4 text-indigo-600" /> Pengaturan Kuota
                </h2>
              </div>
              <div className="p-8 space-y-6">
                {/* Total Capacity Box */}
                <div className="p-6 bg-slate-900 rounded-2xl text-white shadow-2xl relative overflow-hidden">
                  <div className="absolute -top-4 -right-4 opacity-5 rotate-12">
                    <Target className="h-32 w-32" />
                  </div>
                  <div className="relative z-10">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 font-mono">Capacity Dashboard</p>
                    <div className="text-5xl font-black tracking-tighter text-teal-400 mb-1">{sekolah.kuota}</div>
                    <p className="text-xs font-bold text-slate-400">TOTAL KURSI TERSEDIA</p>
                  </div>

                  <div className="mt-8 pt-5 border-t border-white/10 flex justify-between items-center">
                    <div className="text-center">
                      <p className="text-[9px] font-black text-slate-500 uppercase mb-1">TERISI</p>
                      <p className="text-sm font-black text-emerald-400">{sekolah.diterima}</p>
                    </div>
                    <div className="h-8 w-px bg-white/10" />
                    <div className="text-center">
                      <p className="text-[9px] font-black text-slate-500 uppercase mb-1">SISA</p>
                      <p className="text-sm font-black text-amber-400">{sekolah.sisa_kuota}</p>
                    </div>
                    <div className="h-8 w-px bg-white/10" />
                    <div className="text-center">
                      <p className="text-[9px] font-black text-slate-500 uppercase mb-1">RASIO</p>
                      <p className="text-sm font-black text-blue-400">{fillPct}%</p>
                    </div>
                  </div>
                </div>

                {/* Individual Jalur Boxes (DYNAMIC FROM BACKEND) */}
                <div className="grid grid-cols-2 gap-3">
                  {sekolah.jalur_quotas && sekolah.jalur_quotas.length > 0 ? (
                    sekolah.jalur_quotas.map((jq: any, i: number) => (
                      <div key={jq.idjalur || i} className="bg-blue-50 p-4 rounded-2xl border border-blue-100/50 shadow-sm">
                        <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-1.5">{jq.nama_jalur}</p>
                        <div className="flex items-end justify-between">
                          <div>
                            <p className="text-xl font-black text-blue-700 leading-none">
                              {jq.terisi || 0}
                              <span className="text-xs text-slate-400 font-bold ml-1">/ {jq.kuota || 0}</span>
                            </p>
                            <p className="text-[8px] font-black text-slate-300 uppercase mt-1 tracking-tighter">Siswa Terisi</p>
                          </div>
                          <Badge variant="outline" className="text-[9px] font-black bg-white border-blue-200 text-blue-600 h-6 px-1.5 shadow-sm">
                            {jq.kuota > 0 ? Math.round(((jq.terisi || 0) / jq.kuota) * 100) : 0}%
                          </Badge>
                        </div>
                      </div>
                    ))
                  ) : (
                    /* Fallback to legacy columns if no dynamic quotas found */
                    [
                      { label: "Zonasi", value: sekolah.quota_zonasi },
                      { label: "Afirmasi", value: sekolah.quota_afirmasi },
                      { label: "Mutasi", value: sekolah.quota_perpindahan },
                      { label: "Prestasi", value: sekolah.quota_prestasi },
                    ].map((item, i) => (
                      <div key={i} className="bg-blue-50 p-4 rounded-2xl border border-blue-100/50 shadow-sm">
                        <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-1.5">{item.label}</p>
                        <div className="flex items-center justify-between">
                          <p className="text-xl font-black text-blue-700">{item.value || 0}</p>
                          <Badge variant="outline" className="text-[8px] h-5 px-1.5 font-black bg-white border-blue-200 text-blue-600">
                            {sekolah.kuota > 0 ? Math.round(((item.value || 0) / sekolah.kuota) * 100) : 0}%
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="pt-2">
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`h-2.5 w-2.5 rounded-full ${fillPct >= 90 ? 'bg-red-500 animate-pulse' : 'bg-teal-500'}`} />
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Keterisian Server: {fillPct}%</p>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden p-0.5 shadow-inner border border-slate-50">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ${fillPct >= 90 ? "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.3)]" : "bg-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.3)]"}`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full Width Map Section */}
        {sekolah.lat && sekolah.long && (
          <div className="border border-slate-300 rounded-3xl p-8 bg-white shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-rose-50 rounded-2xl shadow-lg shadow-rose-50 border border-rose-100">
                  <MapPin className="h-6 w-6 text-rose-500" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900 tracking-tight">Geolokasi Terverifikasi</h3>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Pusat Titik Koordinat Radius Zonasi</p>
                </div>
              </div>
              <Button
                variant="outline"
                asChild
                className="rounded-2xl h-12 px-6 font-black uppercase tracking-wider text-[11px] border-slate-300 text-slate-600 hover:bg-slate-900 hover:text-white transition-all shadow-sm"
              >
                <a href={`https://www.google.com/maps?q=${sekolah.lat},${sekolah.long}`} target="_blank">
                  Navigasi Penuh Maps <ExternalLink className="h-3.5 w-3.5 ml-2" />
                </a>
              </Button>
            </div>
            <div className="h-[500px] rounded-3xl overflow-hidden border border-slate-100 shadow-2xl relative">
              <GoogleMap
                lat={sekolah.lat}
                lng={sekolah.long}
                zoom={16}
                markerTitle={sekolah.nama_sekolah}
              />
              <div className="absolute top-6 left-6 bg-white/90 backdrop-blur-md px-5 py-3 rounded-2xl border border-slate-300/50 shadow-xl z-10 hidden md:block">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Koordinat Presisi</p>
                <p className="text-xs font-black text-slate-900 font-mono">{sekolah.lat.toFixed(6)}, {sekolah.long.toFixed(6)}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
