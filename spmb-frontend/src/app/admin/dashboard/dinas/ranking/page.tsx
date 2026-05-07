"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { useSearchParams } from "next/navigation";
import { getApiUrl } from "@/lib/api";
import { socketClient } from "@/lib/socket";
import { AdminLayout } from "@/components/admin/admin-layout";
import {
  Trophy, Ruler, Users, CheckCircle2, Clock,
  AlertCircle, RefreshCw, MapPin, Building2, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface SekolahOption {
  id: number;
  nama_sekolah: string;
  jenjang: string;
}

interface JalurOption {
  idjalur: number;
  nama_jalur: string;
  kuota: number;
  jenjang: string;
}

interface PesertaRankingItem {
  ranking: number;
  id: number;
  idps: number;
  no_pendaftaran: string;
  nama_lengkap: string;
  status_berkas: string;
  jalur: string;
  jarak_km: number;
  jarak_display: string;
  status_ranking: string;
  created_at: string;
}

interface RankingResult {
  sekolah: { id: number; nama: string; lat: number | null; long: number | null };
  jalur: { id: number; nama: string; kuota: number };
  ranking: PesertaRankingItem[];
  total: number;
  kuota: number;
  lolos: number;
  cadangan: number;
  menunggu: number;
}

export const dynamic = "force-dynamic";

const STATUS_RANKING_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  LOLOS:    { label: "LOLOS",    color: "bg-emerald-100 text-emerald-800 border-emerald-200", icon: CheckCircle2 },
  CADANGAN: { label: "CADANGAN", color: "bg-amber-100 text-amber-800 border-amber-200",      icon: Clock },
  MENUNGGU: { label: "MENUNGGU", color: "bg-slate-100 text-slate-600 border-slate-200",       icon: AlertCircle },
};

function isDistanceBased(jalurName: string) {
  const n = jalurName.toLowerCase();
  return n.includes("domisili") || n.includes("afirmasi") || n.includes("zonasi");
}

export default function DinaRankingPage() {
  const { token } = useAdminAuth();
  const searchParams = useSearchParams();
  const [sekolahList, setSekolahList] = useState<SekolahOption[]>([]);
  const [jalurList, setJalurList] = useState<JalurOption[]>([]);
  const [selectedSekolahId, setSelectedSekolahId] = useState<number | null>(null);
  const [selectedJalurId, setSelectedJalurId] = useState<number | null>(null);
  const [result, setResult] = useState<RankingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [sekolahLoading, setSekolahLoading] = useState(true);
  const [jalurLoading, setJalurLoading] = useState(false);
  const [jenjangFilter, setJenjangFilter] = useState<"" | "SD" | "SMP">("");
  const [searchSekolah, setSearchSekolah] = useState("");

  useEffect(() => { fetchSekolah(); fetchJalur(); }, [token]);

  // Auto-select sekolah dari URL param ?sekolah_id=
  useEffect(() => {
    const paramId = searchParams.get("sekolah_id");
    if (paramId && sekolahList.length > 0) {
      const id = parseInt(paramId);
      if (sekolahList.find(s => s.id === id)) {
        setSelectedSekolahId(id);
      }
    }
  }, [searchParams, sekolahList]);

  // Auto-pilih jalur pertama ketika sekolah dipilih
  useEffect(() => {
    if (!selectedSekolahId) return;
    const sekolah = sekolahList.find(s => s.id === selectedSekolahId);
    if (!sekolah || jalurList.length === 0) return;
    const available = jalurList.filter(j => !j.jenjang || j.jenjang === sekolah.jenjang);
    if (available.length > 0) {
      setSelectedJalurId(available[0].idjalur);
    }
  }, [selectedSekolahId, jalurList, sekolahList]);

  useEffect(() => {
    if (selectedSekolahId && selectedJalurId) {
      fetchRanking(selectedSekolahId, selectedJalurId);
    }
  }, [selectedSekolahId, selectedJalurId]);

  useEffect(() => {
    socketClient?.connect();
    const unsub = socketClient?.subscribe("PRESTASI_RECALCULATED", () => {
      if (selectedSekolahId && selectedJalurId) {
        fetchRanking(selectedSekolahId, selectedJalurId);
      }
    });
    return () => { unsub?.(); };
  }, [selectedSekolahId, selectedJalurId]);

  const fetchSekolah = async () => {
    setSekolahLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/dinas/sekolah"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const raw: any[] = data.data ?? data ?? [];
      setSekolahList(raw.map((s: any) => ({
        id: s.id ?? s.idsekolah,
        nama_sekolah: s.nama_sekolah ?? s.nama ?? "",
        jenjang: s.jenjang ?? "",
      })));
    } finally {
      setSekolahLoading(false);
    }
  };

  const fetchJalur = async () => {
    setJalurLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/dinas/jalur"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const raw: any[] = data.data ?? data ?? [];
      setJalurList(
        raw.map((j: any) => ({
          idjalur: j.idjalur ?? j.id,
          nama_jalur: j.nama_jalur ?? j.nama ?? "",
          kuota: j.kuota ?? 0,
          jenjang: j.jenjang ?? "",
        }))
      );
    } finally {
      setJalurLoading(false);
    }
  };

  const fetchRanking = async (sekolahId: number, jalurId: number) => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/dinas/sekolah/${sekolahId}/ranking?jalur_id=${jalurId}`),
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.ok) {
        const data = await res.json();
        setResult(data.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const filteredSekolah = sekolahList.filter(s => {
    const matchJenjang = !jenjangFilter || s.jenjang === jenjangFilter;
    const matchSearch = !searchSekolah || s.nama_sekolah.toLowerCase().includes(searchSekolah.toLowerCase());
    return matchJenjang && matchSearch;
  });

  const selectedSekolah = sekolahList.find(s => s.id === selectedSekolahId);
  // Filter jalur berdasarkan jenjang sekolah yang dipilih agar tidak dobel
  const filteredJalur = selectedSekolah
    ? jalurList.filter(j => !j.jenjang || j.jenjang === selectedSekolah.jenjang)
    : [];
  const selectedJalur = filteredJalur.find(j => j.idjalur === selectedJalurId);
  const showJarak = selectedJalur ? isDistanceBased(selectedJalur.nama_jalur) : false;

  return (
    <AdminLayout title="Ranking Peserta" description="Lihat ranking peserta per sekolah dan jalur pendaftaran">
      <div className="space-y-6 max-w-[1400px] mx-auto pb-10">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-400/30">
              <Trophy className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900">Ranking Peserta</h1>
              <p className="text-slate-500 text-sm">
                {selectedSekolah ? (
                  <span className="flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {selectedSekolah.nama_sekolah}
                    {selectedJalur && (
                      <>
                        <ChevronRight className="h-3 w-3 text-slate-400" />
                        {selectedJalur.nama_jalur}
                      </>
                    )}
                  </span>
                ) : "Pilih sekolah dan jalur untuk melihat ranking"}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="gap-2 font-bold rounded-xl"
            onClick={() => selectedSekolahId && selectedJalurId && fetchRanking(selectedSekolahId, selectedJalurId)}
            disabled={loading || !selectedSekolahId || !selectedJalurId}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Sekolah Selector */}
          <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
              <p className="text-xs font-black text-slate-500 uppercase tracking-widest">Pilih Sekolah</p>
            </div>
            <div className="p-3 border-b border-slate-100 space-y-2">
              <input
                type="text"
                placeholder="Cari sekolah..."
                value={searchSekolah}
                onChange={e => setSearchSekolah(e.target.value)}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <div className="flex gap-1.5">
                {(["", "SD", "SMP"] as const).map(j => (
                  <button
                    key={j}
                    onClick={() => setJenjangFilter(j)}
                    className={`flex-1 text-xs font-bold py-1.5 rounded-lg transition-colors ${
                      jenjangFilter === j ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {j || "Semua"}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-y-auto max-h-[400px] divide-y divide-slate-50">
              {sekolahLoading ? (
                <div className="p-4 text-center text-sm text-slate-400">Memuat...</div>
              ) : filteredSekolah.length === 0 ? (
                <div className="p-4 text-center text-sm text-slate-400">Tidak ada sekolah</div>
              ) : filteredSekolah.map(s => (
                <button
                  key={s.id}
                  onClick={() => { setSelectedSekolahId(s.id); setResult(null); }}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                    selectedSekolahId === s.id ? "bg-blue-50 border-l-2 border-blue-600" : ""
                  }`}
                >
                  <div className="font-semibold text-sm text-slate-800 truncate">{s.nama_sekolah}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{s.jenjang}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Jalur + Ranking */}
          <div className="lg:col-span-2 space-y-4">
            {/* Jalur Selector */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
              <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3">Pilih Jalur</p>
              {jalurLoading ? (
                <div className="flex gap-2">
                  {[1,2,3].map(i => <div key={i} className="h-9 w-24 rounded-xl bg-slate-100 animate-pulse" />)}
                </div>
              ) : !selectedSekolahId ? (
                <p className="text-sm text-slate-400">Pilih sekolah terlebih dahulu</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {filteredJalur.map(j => (
                    <button
                      key={j.idjalur}
                      onClick={() => setSelectedJalurId(j.idjalur)}
                      className={`px-4 py-2 rounded-xl font-bold text-sm transition-all border ${
                        selectedJalurId === j.idjalur
                          ? "bg-slate-900 text-white border-slate-900 shadow-md"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                      }`}
                    >
                      {j.nama_jalur}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Info sistem ranking */}
            {selectedJalur && (
              <div className={`rounded-2xl border p-3.5 flex items-start gap-3 ${
                showJarak ? "bg-emerald-50 border-emerald-200" : "bg-blue-50 border-blue-200"
              }`}>
                {showJarak ? (
                  <Ruler className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                ) : (
                  <Clock className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                )}
                <p className={`text-sm font-medium ${showJarak ? "text-emerald-800" : "text-blue-800"}`}>
                  {showJarak
                    ? `Jalur ${selectedJalur.nama_jalur}: ranking berdasarkan jarak lurus ke sekolah — peserta terdekat = ranking 1.`
                    : `Jalur ${selectedJalur.nama_jalur}: ranking berdasarkan waktu pendaftaran — yang lebih awal daftar = ranking 1.`}
                </p>
              </div>
            )}

            {/* Summary Cards */}
            {result && (
              <div className="grid grid-cols-4 gap-3">
                {[
                  { label: "Total",    value: result.total,    color: "text-slate-700",   bg: "bg-slate-50" },
                  { label: "Lolos",    value: result.lolos,    color: "text-emerald-700", bg: "bg-emerald-50" },
                  { label: "Cadangan", value: result.cadangan, color: "text-amber-700",   bg: "bg-amber-50" },
                  { label: "Menunggu", value: result.menunggu, color: "text-slate-500",   bg: "bg-slate-100" },
                ].map(card => (
                  <div key={card.label} className={`${card.bg} rounded-2xl p-4 border border-slate-100`}>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">{card.label}</p>
                    <p className={`text-2xl font-black ${card.color}`}>{card.value}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Ranking Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {!selectedSekolahId || !selectedJalurId ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                  <div className="h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                    <Trophy className="w-8 h-8 text-slate-300" />
                  </div>
                  <p className="text-slate-500 font-medium">Pilih sekolah dan jalur untuk melihat ranking</p>
                </div>
              ) : loading ? (
                <div className="flex flex-col items-center justify-center py-24">
                  <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mb-3" />
                  <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Menghitung Ranking...</p>
                </div>
              ) : !result || result.ranking.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                  <div className="h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                    <Users className="w-8 h-8 text-slate-300" />
                  </div>
                  <p className="text-slate-600 font-bold">Belum ada data ranking</p>
                  <p className="text-slate-400 text-sm mt-1">Belum ada peserta terkonfirmasi untuk jalur ini</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        <th className="text-left px-5 py-3.5 font-black text-slate-500 text-xs uppercase tracking-wider w-14">#</th>
                        <th className="text-left px-4 py-3.5 font-black text-slate-500 text-xs uppercase tracking-wider">No. Pendaftaran</th>
                        <th className="text-left px-4 py-3.5 font-black text-slate-500 text-xs uppercase tracking-wider">Nama</th>
                        {showJarak && (
                          <th className="text-left px-4 py-3.5 font-black text-slate-500 text-xs uppercase tracking-wider">
                            <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> Jarak</span>
                          </th>
                        )}
                        <th className="text-left px-4 py-3.5 font-black text-slate-500 text-xs uppercase tracking-wider">Status Berkas</th>
                        <th className="text-left px-4 py-3.5 font-black text-slate-500 text-xs uppercase tracking-wider">Status Ranking</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {result.ranking.map((p) => {
                        const cfg = STATUS_RANKING_CONFIG[p.status_ranking] ?? STATUS_RANKING_CONFIG.MENUNGGU;
                        const Icon = cfg.icon;
                        const isLolos = p.status_ranking === "LOLOS";
                        return (
                          <tr key={p.id} className={`hover:bg-slate-50/50 transition-colors ${isLolos ? "bg-emerald-50/30" : ""}`}>
                            <td className="px-5 py-3.5">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm ${
                                p.ranking <= 3
                                  ? "bg-amber-400 text-white shadow-md shadow-amber-300/40"
                                  : isLolos
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-slate-100 text-slate-600"
                              }`}>
                                {p.ranking}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="font-mono text-xs font-bold text-slate-700">{p.no_pendaftaran || "-"}</span>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="font-bold text-slate-900">{p.nama_lengkap}</span>
                            </td>
                            {showJarak && (
                              <td className="px-4 py-3.5">
                                <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                                  p.jarak_km > 0 ? "text-emerald-700" : "text-slate-400"
                                }`}>
                                  <Ruler className="h-3.5 w-3.5" />
                                  {p.jarak_display}
                                </span>
                              </td>
                            )}
                            <td className="px-4 py-3.5">
                              <span className="text-xs font-bold text-slate-500 uppercase">{p.status_berkas}</span>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${cfg.color}`}>
                                <Icon className="h-3.5 w-3.5" />
                                {cfg.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between">
                    <p className="text-xs text-slate-500 font-medium">
                      Total <strong>{result.total}</strong> peserta · Kuota <strong>{result.kuota}</strong>
                    </p>
                    <p className="text-xs text-slate-400">
                      Ranking: {showJarak ? "jarak lurus (haversine)" : "waktu pendaftaran"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
