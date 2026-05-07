"use client";

import { useState, useEffect, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Loader2,
  Save,
  RefreshCw,
  Target,
  Users,
  Info,
  ArrowLeft,
} from "lucide-react";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

interface JalurQuota {
  idjalur: number;
  nama_jalur: string;
  kuota: number;
  terisi: number;
}

interface Sekolah {
  id: number;
  npsn: string;
  nama_sekolah: string;
  jenjang: "SD" | "SMP";
  total_quota: number;
  jalur_quotas: JalurQuota[];
}

export default function SekolahKuotaPage() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [sekolah, setSekolah] = useState<Sekolah | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSekolah = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah/my"), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSekolah(data.data);
      }
    } catch {
      toast.error("Gagal memuat data kuota");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchSekolah();
  }, [fetchSekolah]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sekolah) return;
    setSaving(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah/my"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          total_quota: sekolah.total_quota,
          jalur_quotas: sekolah.jalur_quotas,
        })
      });
      if (res.ok) {
        toast.success("Daya tampung berhasil diperbarui!");
      } else {
        toast.error("Gagal memperbarui daya tampung");
      }
    } catch {
      toast.error("Terjadi kesalahan koneksi");
    } finally {
      setSaving(false);
    }
  };

  const totalTerisi = sekolah?.jalur_quotas?.reduce((acc, curr) => acc + curr.terisi, 0) || 0;
  const sisaKuota = Math.max(0, (sekolah?.total_quota || 0) - totalTerisi);
  const persen = sekolah && sekolah.total_quota > 0
    ? Math.min(100, Math.round((totalTerisi / sekolah.total_quota) * 100))
    : 0;

  return (
    <AdminLayout
      title="Daya Tampung"
      description={`Manajemen alokasi kuota pendaftaran ${sekolah?.nama_sekolah || "Sekolah"}`}
    >
      <form onSubmit={handleSave} className="space-y-6 pb-20">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-start gap-4">
            <Button type="button" variant="outline" size="icon" onClick={() => router.back()} className="h-10 w-10 rounded-xl shrink-0 border-slate-200">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">Daya Tampung</h1>
              <p className="text-xs sm:text-sm font-bold text-slate-400 mt-1 uppercase tracking-tight">
                {sekolah?.nama_sekolah || "Memuat data sekolah..."}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={fetchSekolah}
              disabled={loading}
              className="h-12 sm:h-10 rounded-xl font-black gap-2 border-slate-300 bg-white shadow-sm text-xs uppercase tracking-widest flex-1 sm:flex-none"
            >
              <RefreshCw className={`h-4 w-4 text-blue-600 ${loading ? "animate-spin" : ""}`} />
              Sync
            </Button>
            <Button
              type="submit"
              disabled={saving || loading}
              className="h-12 sm:h-10 rounded-xl font-black gap-2 shadow-lg text-xs uppercase tracking-widest bg-blue-600 hover:bg-blue-700 text-white shadow-blue-100 flex-1 sm:flex-none"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Simpan
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-32 flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
            <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Memuat Data Kuota...</p>
          </div>
        ) : !sekolah ? null : (
          <>
            {/* Overview Card */}
            <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-2">
                <Target className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Utilisasi Kuota</h3>
                <span className="ml-auto text-xs font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100 uppercase tracking-widest">
                  {persen}% terisi
                </span>
              </div>
              <div className="p-4 sm:p-8 space-y-6 sm:space-y-8">
                <div>
                  <div className="flex justify-between text-xs text-slate-400 font-black uppercase tracking-widest mb-3">
                    <span>Progres Pengisian</span>
                    <span className="text-slate-900">{totalTerisi} / {sekolah.total_quota} Siswa</span>
                  </div>
                  <div className="h-4 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 shadow-sm ${persen >= 90 ? "bg-rose-500" : persen >= 70 ? "bg-amber-500" : "bg-emerald-500"}`}
                      style={{ width: `${persen}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  {[
                    { label: "Total Kuota", value: sekolah.total_quota, color: "text-slate-700", bg: "bg-slate-50", border: "border-slate-200" },
                    { label: "Terisi", value: totalTerisi, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-100" },
                    { label: "Sisa Slot", value: sisaKuota, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
                  ].map((item) => (
                    <div key={item.label} className={`${item.bg} border ${item.border} rounded-xl sm:rounded-2xl p-5 text-center shadow-sm`}>
                      <p className={`text-2xl sm:text-3xl font-black ${item.color}`}>{item.value}</p>
                      <p className="text-xs text-slate-400 font-bold uppercase mt-1.5 tracking-widest">{item.label}</p>
                    </div>
                  ))}
                </div>

                {/* Total Quota Edit */}
                <div className="flex flex-col sm:flex-row items-center justify-between p-5 bg-slate-50 rounded-xl sm:rounded-2xl border border-slate-200 gap-4">
                  <div className="text-center sm:text-left">
                    <p className="text-base font-black text-slate-900 uppercase tracking-tight">Kapasitas Global</p>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Total daya tampung sekolah</p>
                  </div>
                  <div className="flex items-center gap-3 bg-white p-1.5 rounded-xl border border-slate-200 w-full sm:w-auto shadow-sm">
                    <Input
                      type="number"
                      value={sekolah.total_quota}
                      onChange={e => setSekolah({ ...sekolah, total_quota: parseInt(e.target.value) || 0 })}
                      className="h-10 w-full sm:w-28 text-right font-black text-lg border-0 focus-visible:ring-0 rounded-lg bg-transparent"
                    />
                    <span className="text-xs font-black text-slate-400 uppercase tracking-widest pr-4 shrink-0 border-l pl-4">Siswa</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Per-Jalur Allocation */}
            {sekolah.jalur_quotas && sekolah.jalur_quotas.length > 0 && (
              <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-2">
                  <Users className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                  <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Alokasi Per Jalur</h3>
                  <Badge variant="outline" className="ml-auto text-xs font-black uppercase tracking-widest bg-slate-50 text-slate-400 border-slate-200 px-3 py-1">
                    {sekolah.jalur_quotas.length} Jalur
                  </Badge>
                </div>
                <div className="divide-y divide-slate-100">
                  {sekolah.jalur_quotas.map((jq, idx) => {
                    const progress = jq.kuota > 0 ? Math.min(100, Math.round((jq.terisi / jq.kuota) * 100)) : 0;
                    return (
                      <div key={jq.idjalur} className="p-5 sm:p-8 hover:bg-slate-50/50 transition-colors group">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-5 gap-4">
                          <div className="min-w-0">
                            <p className="font-black text-slate-900 text-base uppercase tracking-tight truncate">{jq.nama_jalur}</p>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Terisi: <span className="text-blue-600 font-black">{jq.terisi} Siswa</span></p>
                          </div>
                          <div className="flex items-center gap-3 bg-slate-50 p-1.5 rounded-xl border border-slate-200 w-full sm:w-auto group-hover:bg-white transition-colors">
                            <Input
                              type="number"
                              value={jq.kuota}
                              onChange={e => {
                                const newJalur = [...(sekolah.jalur_quotas || [])];
                                newJalur[idx].kuota = parseInt(e.target.value) || 0;
                                setSekolah({ ...sekolah, jalur_quotas: newJalur });
                              }}
                              className="h-10 w-full sm:w-24 text-right font-black border-0 focus-visible:ring-0 rounded-lg text-base bg-transparent"
                            />
                            <span className="text-xs font-black text-slate-400 uppercase tracking-widest pr-4 shrink-0 border-l pl-4">Slot</span>
                          </div>
                        </div>
                        <div className="h-3 bg-slate-100 rounded-full overflow-hidden mb-3 shadow-inner">
                          <div
                            className={`h-full rounded-full transition-all duration-700 shadow-sm ${progress >= 90 ? "bg-rose-500" : progress >= 70 ? "bg-amber-500" : "bg-blue-600"}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-xs font-black uppercase tracking-widest">
                          <span className="text-slate-400">Aktual: {jq.terisi}</span>
                          <span className={progress >= 90 ? "text-rose-600" : "text-blue-600"}>{progress}% Terisi</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Info Notice */}
            <div className="p-5 sm:p-6 bg-blue-50 border border-blue-100 rounded-xl sm:rounded-2xl flex gap-4 items-start shadow-sm">
              <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm sm:text-base font-black text-blue-900 uppercase tracking-tight">Regulasi Kuota</p>
                <p className="text-xs text-blue-700 leading-relaxed mt-1.5 font-bold uppercase tracking-tight opacity-70">
                  Pembagian kuota harus mematuhi juknis dinas pendidikan daerah. Perubahan kuota akan dicatat pada sistem audit log secara otomatis untuk transparansi data.
                </p>
              </div>
            </div>
          </>
        )}

      </form>
    </AdminLayout>
  );
}
