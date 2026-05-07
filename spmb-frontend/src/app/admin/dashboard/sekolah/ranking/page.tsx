"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import {
  Trophy,
  Ruler,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  MapPin,
  Target,
  ArrowRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatsCard } from "@/components/dashboard/stats-card";
import { DataTable } from "@/components/data-table/data-table";
import { columns, type PesertaRankingItem } from "./columns";

interface JalurOption {
  idjalur: number;
  nama_jalur: string;
  kuota: number;
  terisi: number;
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
  LOLOS: { label: "LOLOS", color: "bg-emerald-100 text-emerald-800 border-emerald-200", icon: CheckCircle2 },
  CADANGAN: { label: "CADANGAN", color: "bg-amber-100 text-amber-800 border-amber-200", icon: Clock },
  MENUNGGU: { label: "MENUNGGU", color: "bg-slate-100 text-slate-600 border-slate-200", icon: AlertCircle },
};

function isDistanceBased(jalurName: string) {
  const n = jalurName.toLowerCase();
  return n.includes("domisili") || n.includes("afirmasi") || n.includes("zonasi");
}

export default function RankingSekolahPage() {
  const { token } = useAdminAuth();
  const [jalurList, setJalurList] = useState<JalurOption[]>([]);
  const [selectedJalurId, setSelectedJalurId] = useState<number | null>(null);
  const [result, setResult] = useState<RankingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [jalurLoading, setJalurLoading] = useState(true);

  useEffect(() => {
    fetchJalurList();
  }, [token]);

  useEffect(() => {
    if (selectedJalurId) fetchRanking(selectedJalurId);
  }, [selectedJalurId]);

  const fetchJalurList = async () => {
    setJalurLoading(true);
    try {
      const [jalurRes, statRes] = await Promise.all([
        fetch(getApiUrl("/api/v1/admin/sekolah/jalur"), {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(getApiUrl("/api/v1/admin/sekolah/statistik"), {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const kuotaMap: Record<number, { kuota: number; terisi: number }> = {};
      if (statRes.ok) {
        const statData = await statRes.json();
        for (const jq of statData.data?.jalur_quotas ?? []) {
          kuotaMap[jq.idjalur] = { kuota: jq.kuota, terisi: jq.terisi };
        }
      }

      if (jalurRes.ok) {
        const jalurData = await jalurRes.json();
        const raw: any[] = jalurData.data ?? jalurData ?? [];
        const hasKuotaData = Object.keys(kuotaMap).length > 0;
        const list: JalurOption[] = raw
          .map((j: any) => ({
            idjalur: j.idjalur ?? j.id ?? 0,
            nama_jalur: j.nama_jalur ?? j.nama ?? "",
            kuota: kuotaMap[j.idjalur ?? j.id]?.kuota ?? j.kuota ?? 0,
            terisi: kuotaMap[j.idjalur ?? j.id]?.terisi ?? j.terisi ?? 0,
          }))
          .filter((j, idx, arr) => {
            if (hasKuotaData) {
              return j.idjalur in kuotaMap;
            }
            return arr.findIndex((x) => x.nama_jalur === j.nama_jalur) === idx;
          });
        setJalurList(list);
        if (list.length > 0) setSelectedJalurId(list[0].idjalur);
      }
    } finally {
      setJalurLoading(false);
    }
  };

  const fetchRanking = async (jalurId: number) => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/sekolah/peserta/ranking?jalur_id=${jalurId}`),
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setResult(data.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const selectedJalur = jalurList.find((j) => j.idjalur === selectedJalurId);
  const showJarak = selectedJalur ? isDistanceBased(selectedJalur.nama_jalur) : false;

  return (
    <AdminLayout
      title="Ranking & Seleksi"
      description="Posisi ranking peserta berdasarkan perhitungan real-time sistem"
    >
      <div className="space-y-8">
        {/* Jalur Selector & Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 sm:gap-6">
          <div className="bg-white p-1 rounded-2xl shadow-sm border border-slate-300 w-full lg:w-fit flex overflow-x-auto no-scrollbar">
            {jalurLoading ? (
              <div className="flex gap-2 p-2 w-full">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-9 w-24 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="flex min-w-max sm:min-w-0">
                {jalurList.map((j) => (
                  <button
                    key={j.idjalur}
                    onClick={() => setSelectedJalurId(j.idjalur)}
                    className={`px-4 sm:px-6 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap ${
                      selectedJalurId === j.idjalur
                        ? "bg-slate-900 text-white shadow-lg"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {j.nama_jalur}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button
            onClick={() => selectedJalurId && fetchRanking(selectedJalurId)}
            disabled={loading || !selectedJalurId}
            className="bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 h-10 sm:h-12 rounded-xl px-4 sm:px-6 font-bold gap-2 w-full lg:w-auto text-xs sm:text-sm"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Update Ranking
          </Button>
        </div>

        {/* Stats Section */}
        {result && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatsCard
              title="Total Pendaftar"
              value={String(result.total)}
              icon={Users}
              description="Di jalur ini"
            />
            <StatsCard
              title="Lolos (Kapasitas)"
              value={String(result.lolos)}
              icon={CheckCircle2}
              description={`Kuota: ${result.kuota}`}
            />
            <StatsCard
              title="Cadangan"
              value={String(result.cadangan)}
              icon={Clock}
              description="Luar kuota"
            />
            <StatsCard
              title="Metode Ranking"
              value={showJarak ? "JARAK" : "WAKTU"}
              icon={showJarak ? Ruler : Target}
              description={showJarak ? "Haversine" : "Pendaftaran"}
            />
          </div>
        )}

        {/* Ranking Logic Info */}
        {selectedJalur && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start gap-4">
            <div className="h-10 w-10 rounded-xl bg-white border border-blue-100 flex items-center justify-center shrink-0">
              <AlertCircle className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-bold text-blue-900">Mekanisme Seleksi Otomatis</p>
              <p className="text-xs text-blue-700 mt-1 leading-relaxed">
                {showJarak
                  ? `Jalur ${selectedJalur.nama_jalur} menggunakan ranking berdasarkan jarak lurus rumah ke sekolah. Peserta dengan jarak terdekat akan menempati ranking tertinggi.`
                  : `Jalur ${selectedJalur.nama_jalur} menggunakan ranking berdasarkan waktu pendaftaran. Peserta yang mendaftar lebih awal akan menempati ranking tertinggi.`}
                Ranking dihitung secara real-time.
              </p>
            </div>
          </div>
        )}

        {/* Table Container */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-300 overflow-hidden">
          <div className="p-0 sm:p-6">
            {loading ? (
              <div className="text-center py-12 flex flex-col items-center gap-2">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
                <p className="text-slate-500 font-bold text-sm">Menghitung ranking...</p>
              </div>
            ) : !result || result.ranking.length === 0 ? (
              <div className="text-center py-20 sm:py-24 bg-slate-50/50">
                <Trophy className="h-12 w-12 sm:h-16 sm:w-16 text-slate-200 mx-auto mb-4" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900">Belum Ada Data</h3>
                <p className="text-xs sm:text-sm text-slate-500 max-w-[200px] sm:max-w-xs mx-auto">
                  Belum ada peserta yang diverifikasi pada jalur ini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <DataTable
                  columns={columns}
                  data={result.ranking}
                  searchKey="nama_lengkap"
                  searchPlaceholder="Cari nama peserta..."
                />
              </div>
            )}
          </div>
          
          {result && result.ranking.length > 0 && (
            <div className="px-4 sm:px-8 py-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 sm:gap-4 text-center sm:text-left">
                <p className="text-[10px] sm:text-xs text-slate-500 font-bold">
                  Total <span className="text-slate-900">{result.total}</span> Peserta
                </p>
                <div className="h-4 w-px bg-slate-300"></div>
                <p className="text-[10px] sm:text-xs text-slate-500 font-bold">
                  Kapasitas <span className="text-blue-600">{result.kuota}</span> Kursi
                </p>
              </div>
              <div className="flex items-center gap-2 text-[8px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <RefreshCw className="h-3 w-3" />
                Updated: {new Date().toLocaleTimeString()}
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
