"use client";

import { useEffect, useState, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Activity,
  MapPin,
  Phone,
  Globe,
  ArrowLeft,
  Edit,
  Users,
  School,
  Image as ImageIcon,
  Eye,
  MapPinned,
  Save,
  Search,
  Plus,
  Loader2,
  XCircle,
  Building,
  GraduationCap,
  ShieldCheck,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { GoogleMap } from "@/components/google-map";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
  alamat?: string;
  idkelurahan?: number;
  lat?: number;
  long?: number;
  no_telp?: string;
  website?: string;
  photos?: string | string[];
  logo?: string;
  total_quota: number;
  kecamatan?: string;
  status: number;
  jalur_quotas?: JalurQuota[];
}

interface SekolahStats {
  total_pendaftar: number;
  pending_verifikasi: number;
  diterima: number;
  ditolak: number;
}

interface KelurahanCoverage {
  idkelurahan: number;
  namekelurahan: string;
  nama_kecamatan?: string;
}

export default function SekolahBiodataPage() {
  const { token, admin } = useAdminAuth();
  const router = useRouter();
  const [sekolah, setSekolah] = useState<Sekolah | null>(null);
  const [stats, setStats] = useState<SekolahStats>({
    total_pendaftar: 0,
    pending_verifikasi: 0,
    diterima: 0,
    ditolak: 0,
  });
  const [coverage, setCoverage] = useState<KelurahanCoverage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [fetchingKemdikbud, setFetchingKemdikbud] = useState(false);

  const [allJalur, setAllJalur] = useState<any[]>([]);
  const [allKelurahans, setAllKelurahans] = useState<any[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchSekolahData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah/my"), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setSekolah(json.data);
        
        // Fetch coverage
        const covRes = await fetch(getApiUrl("/api/v1/admin/sekolah/coverage"), {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (covRes.ok) {
          const covJson = await covRes.json();
          setCoverage(covJson.data?.kelurahans || []);
        }

        // Fetch stats
        const statsRes = await fetch(getApiUrl(`/api/v1/admin/sekolah/statistik`), {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (statsRes.ok) {
          const statsJson = await statsRes.json();
          if (statsJson.data) {
            setStats({
              total_pendaftar: statsJson.data.total_pendaftar || 0,
              pending_verifikasi: statsJson.data.pending_verifikasi || 0,
              diterima: statsJson.data.diterima || 0,
              ditolak: statsJson.data.ditolak || 0,
            });
          }
        }
      } else {
        const errorData = await res.json();
        setErrorMsg(errorData.message || "Gagal mengambil data sekolah");
        setSekolah(null);
      }
    } catch {
      setErrorMsg("Gagal sinkronisasi data dengan server");
      setSekolah(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      const fetchAllJalur = async () => {
        try {
          const res = await fetch(getApiUrl("/api/v1/admin/super/jalur"), {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const result = await res.json();
            setAllJalur(result.data || []);
          }
        } catch (error) {
          console.error("Error fetching jalur data:", error);
        }
      };
      const fetchAllKelurahans = async () => {
        try {
          const res = await fetch(getApiUrl("/api/v1/info/kelurahan"));
          if (res.ok) {
            const result = await res.json();
            setAllKelurahans(result.data || []);
          }
        } catch (error) {
          console.error("Error fetching kelurahan data:", error);
        }
      };
      fetchAllJalur();
      fetchAllKelurahans();
      fetchSekolahData();
    }
  }, [token, fetchSekolahData]);

  // Quota Auto-calculation only if empty, DO NOT wipe existing 'terisi' data
  useEffect(() => {
    if (!allJalur.length || !sekolah || !isEdit || sekolah.total_quota === 0) return;

    const currentJalur = allJalur.filter(
      (j: any) => (j.jenjang || "").toUpperCase() === (sekolah.jenjang || "").toUpperCase()
    );

    const existingQuotas = sekolah.jalur_quotas || [];

    const newJalurQuotas = currentJalur.map((j: any) => {
      const existing = existingQuotas.find(eq => eq.idjalur === j.idjalur);
      return {
        idjalur: j.idjalur,
        nama_jalur: j.nama_jalur,
        kuota: Math.floor((sekolah.total_quota * (j.kuota || 0)) / 100),
        terisi: existing ? existing.terisi : 0
      };
    });

    // Only update if quotas actually changed to prevent infinite loops
    const quotasChanged = JSON.stringify(newJalurQuotas) !== JSON.stringify(existingQuotas);
    
    if (quotasChanged) {
        setSekolah(prev => {
        if (!prev) return null;
        return { ...prev, jalur_quotas: newJalurQuotas };
        });
    }
  }, [sekolah?.total_quota, sekolah?.jenjang, allJalur, isEdit]);

  const handleSave = async () => {
    if (!sekolah) return;
    setSaving(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah/my"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(sekolah)
      });
      if (res.ok) {
        toast.success("Profil berhasil disimpan!");
        setIsEdit(false);
        fetchSekolahData();
      } else {
        const err = await res.json();
        toast.error(err.message || "Gagal menyimpan data");
      }
    } catch {
      toast.error("Kesalahan koneksi saat menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleFetchKemdikbud = async () => {
    if (!sekolah?.npsn) return toast.error("NPSN harus diisi");
    setFetchingKemdikbud(true);
    try {
      const res = await fetch(`/api/kemdikbud?npsn=${sekolah.npsn}`);
      const json = await res.json();
      if (res.ok && json.data) {
        const d = json.data;
        setSekolah(prev => prev ? ({
          ...prev,
          nama_sekolah: d.nama_sekolah || d.nama || prev.nama_sekolah,
          alamat: d.alamat || d.alamat_jalan || prev.alamat,
          lat: d.lat || d.lintang || prev.lat,
          long: d.long || d.bujur || prev.long,
          website: d.website || prev.website,
          no_telp: d.no_telp || d.nomor_telepon || d.nomor_fax || prev.no_telp,
          kecamatan: d.kecamatan || prev.kecamatan,
        }) : null);
        toast.success("Data berhasil ditarik dari Kemdikbud!");
      } else {
        toast.error(json.message || "Data tidak ditemukan di Kemdikbud");
      }
    } catch {
      toast.error("Gagal menghubungi layanan Kemdikbud");
    } finally {
      setFetchingKemdikbud(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout title="Detail Sekolah" description="Memuat...">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <div className="h-12 w-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Menyinkronkan Data Profil...</p>
        </div>
      </AdminLayout>
    );
  }

  if (errorMsg || !sekolah) {
    return (
      <AdminLayout title="Detail Sekolah" description="Error">
        <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-300">
          <XCircle className="h-20 w-20 text-slate-200 mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Profil Tidak Ditemukan</h2>
          <p className="text-slate-500 max-w-md mx-auto">{errorMsg || "Anda mungkin masuk dengan akun Superadmin/Dinas yang tidak terkait dengan satu sekolah spesifik."}</p>
          <Button onClick={() => router.back()} className="mt-6 rounded-xl">Kembali</Button>
        </div>
      </AdminLayout>
    );
  }

  const photos: string[] = Array.isArray(sekolah.photos) 
    ? sekolah.photos 
    : typeof sekolah.photos === 'string' 
      ? JSON.parse(sekolah.photos || '[]') 
      : [];

  return (
    <AdminLayout
      title="Profil Sekolah"
      description={`Manajemen biodata, galeri, dan statistik pendaftaran ${sekolah.nama_sekolah}`}
    >
      <div className="space-y-8 pb-20">
        {/* Header Section */}
        <div className="bg-white rounded-[1.5rem] sm:rounded-[2.5rem] border border-slate-300 shadow-sm overflow-hidden p-4 sm:p-8 relative">
           <div className="absolute top-4 right-4 sm:top-8 sm:right-8 flex gap-3">
              {sekolah.status === 1 ? (
                 <Badge className="px-2 sm:px-4 py-1 sm:py-2 rounded-xl sm:rounded-2xl text-[8px] sm:text-[10px] font-black uppercase tracking-widest gap-1 sm:gap-2 bg-emerald-500 shadow-emerald-100">
                   <CheckCircle2 className="w-3 h-3 sm:w-4 sm:h-4" /> AKTIF
                 </Badge>
              ) : (
                 <Badge className="px-2 sm:px-4 py-1 sm:py-2 rounded-xl sm:rounded-2xl text-[8px] sm:text-[10px] font-black uppercase tracking-widest gap-1 sm:gap-2 bg-slate-400 shadow-slate-100">
                   <Clock className="w-3 h-3 sm:w-4 sm:h-4" /> NONAKTIF
                 </Badge>
              )}
           </div>
           
           <div className="flex flex-col sm:flex-row gap-6 sm:gap-10 items-center sm:items-start text-center sm:text-left">
              <div className="group relative h-24 w-24 sm:h-32 sm:w-32 rounded-2xl sm:rounded-[2rem] bg-gradient-to-br from-blue-500 to-indigo-600 border-4 border-white shadow-xl flex items-center justify-center text-white shrink-0 overflow-hidden">
                {sekolah.logo ? (
                  <img src={sekolah.logo} alt="Logo" className="w-full h-full object-contain" />
                ) : (
                  <School size={48} className="sm:size-64" strokeWidth={1.5} />
                )}
                
                {isEdit && (
                   <div 
                    className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                    onClick={() => {
                      const input = document.createElement('input');
                      input.type = 'file';
                      input.accept = 'image/*';
                      input.onchange = (e) => {
                        const file = (e.target as HTMLInputElement).files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = () => {
                            setSekolah({...sekolah, logo: reader.result as string});
                          };
                          reader.readAsDataURL(file);
                        }
                      };
                      input.click();
                    }}
                  >
                    <Plus className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                  </div>
                )}
              </div>
              
              <div className="space-y-3 sm:space-y-4 w-full">
                 <div className="pt-2">
                    <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight mb-1">{sekolah.nama_sekolah}</h1>
                    <div className="flex flex-wrap justify-center sm:justify-start gap-3 sm:gap-4 text-[10px] sm:text-sm font-medium text-slate-500">
                       <span className="flex items-center gap-1.5"><Building className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600" /> NPSN: {sekolah.npsn}</span>
                       <span className="flex items-center gap-1.5"><GraduationCap className="w-3 h-3 sm:w-4 sm:h-4 text-purple-600" /> Jenjang: {sekolah.jenjang}</span>
                    </div>
                 </div>
                 
                 <div className="flex flex-col sm:flex-row gap-3">
                    {!isEdit ? (
                      <Button onClick={() => setIsEdit(true)} className="rounded-xl font-bold bg-slate-900 text-white hover:bg-black w-full sm:w-auto">
                        <Edit className="h-4 w-4 mr-2" />
                        Edit Profil
                      </Button>
                    ) : (
                      <>
                        <Button variant="outline" className="rounded-xl font-bold w-full sm:w-auto" onClick={() => { setIsEdit(false); fetchSekolahData(); }}>Batal</Button>
                        <Button onClick={handleSave} disabled={saving} className="rounded-xl font-bold bg-blue-600 hover:bg-blue-700 w-full sm:w-auto">
                          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                          Simpan
                        </Button>
                      </>
                    )}
                 </div>
              </div>
           </div>
        </div>

        {/* Kemdikbud Sync (Only in Edit Mode) */}
        {isEdit && (
          <div className="p-4 sm:p-6 bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-200 rounded-[1.5rem] sm:rounded-[2rem] shadow-inner flex flex-col lg:flex-row gap-4 sm:gap-6 items-start lg:items-center justify-between">
            <div className="space-y-1">
               <div className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-yellow-600" />
                  <Label className="text-xs sm:text-sm font-black text-yellow-900 uppercase tracking-widest">Auto-Sync Kemdikbud</Label>
               </div>
               <p className="text-[10px] sm:text-[11px] text-yellow-700 font-medium ml-8">Tarik Nama, Alamat, dan Koordinat resmi secara otomatis.</p>
            </div>
            <div className="flex gap-2 w-full lg:w-auto">
              <Input 
                value={sekolah.npsn || ''} 
                onChange={e => setSekolah({...sekolah, npsn: e.target.value})}
                placeholder="NPSN..."
                className="bg-white border-yellow-300 rounded-xl h-10 sm:h-12 flex-1 lg:w-48 font-bold text-xs sm:text-sm"
              />
              <Button onClick={handleFetchKemdikbud} disabled={fetchingKemdikbud} className="bg-yellow-600 hover:bg-yellow-700 text-white rounded-xl h-10 sm:h-12 font-bold uppercase tracking-widest px-4 sm:px-6 text-[10px] sm:text-xs">
                {fetchingKemdikbud ? <Loader2 className="h-3 h-3 sm:h-4 sm:w-4 animate-spin mr-2" /> : <Search className="h-3 h-3 sm:h-4 sm:w-4 mr-2" />}
                Tarik
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          {/* Main Content Area */}
          <div className="lg:col-span-8 space-y-6 sm:space-y-8">
            <Card className="rounded-[1.5rem] sm:rounded-[2.5rem] border-slate-300 shadow-sm overflow-hidden">
              <CardHeader className="bg-slate-50 border-b border-slate-200 px-5 sm:px-8 py-4 sm:py-6">
                <CardTitle className="text-base sm:text-lg font-black uppercase tracking-tighter flex items-center gap-3">
                  <Activity className="w-5 h-5 text-blue-600" /> Informasi Dasar
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 sm:p-8 grid gap-6 sm:gap-8 grid-cols-1 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Nama Sekolah</p>
                  {isEdit ? <Input value={sekolah.nama_sekolah || ''} onChange={e => setSekolah({...sekolah, nama_sekolah: e.target.value})} className="rounded-xl font-bold bg-slate-50 border-slate-300 h-10 text-sm" /> : <p className="font-bold text-slate-800 text-sm sm:text-base">{sekolah.nama_sekolah}</p>}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">NPSN</p>
                  {isEdit ? <Input value={sekolah.npsn || ''} onChange={e => setSekolah({...sekolah, npsn: e.target.value})} className="rounded-xl font-bold bg-slate-50 border-slate-300 h-10 text-sm" /> : <p className="font-bold text-slate-800 text-sm sm:text-base">{sekolah.npsn}</p>}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Jenjang</p>
                  {isEdit ? (
                    <select value={sekolah.jenjang} onChange={e => setSekolah({...sekolah, jenjang: e.target.value as any})} className="flex h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="SD">SD</option>
                      <option value="SMP">SMP</option>
                    </select>
                  ) : <p className="font-bold text-slate-800 text-sm sm:text-base">{sekolah.jenjang}</p>}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Kecamatan</p>
                  {isEdit ? <Input value={sekolah.kecamatan || ''} onChange={e => setSekolah({...sekolah, kecamatan: e.target.value})} className="rounded-xl font-bold bg-slate-50 border-slate-300 h-10 text-sm" /> : <p className="font-bold text-slate-800 text-sm sm:text-base">{sekolah.kecamatan || "-"}</p>}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Kelurahan (Domisili)</p>
                  {isEdit ? (
                    <select 
                      value={sekolah.idkelurahan || ""} 
                      onChange={e => setSekolah({ ...sekolah, idkelurahan: parseInt(e.target.value) || undefined })} 
                      className="flex h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Pilih Kelurahan</option>
                      {allKelurahans.map(k => <option key={k.idkelurahan} value={k.idkelurahan}>{k.namekelurahan}</option>)}
                    </select>
                  ) : (
                    <p className="font-bold text-slate-800 text-sm sm:text-base">
                      {allKelurahans.find(k => k.idkelurahan === sekolah.idkelurahan)?.namekelurahan || "-"}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Alamat Lengkap</p>
                  {isEdit ? <Textarea value={sekolah.alamat || ''} onChange={e => setSekolah({...sekolah, alamat: e.target.value})} className="min-h-[80px] sm:min-h-[100px] rounded-xl font-medium bg-slate-50 border-slate-300 resize-none text-sm" /> : <p className="font-bold text-slate-800 text-sm sm:text-base leading-relaxed">{sekolah.alamat || "-"}</p>}
                </div>
              </CardContent>
            </Card>

            {/* Photos Area */}
            {(photos.length > 0 || isEdit) && (
              <Card className="rounded-[1.5rem] sm:rounded-[2.5rem] border-slate-300 shadow-sm overflow-hidden">
                <CardHeader className="bg-slate-50 border-b border-slate-200 px-5 sm:px-8 py-4 sm:py-6">
                  <CardTitle className="text-base sm:text-lg font-black uppercase tracking-tighter flex items-center gap-3">
                    <ImageIcon className="w-5 h-5 text-blue-600" /> Galeri Sekolah
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 sm:p-8">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {photos.map((photo, index) => (
                      <div key={index} className="group relative aspect-video rounded-xl sm:rounded-[1.5rem] overflow-hidden border-2 border-slate-200 shadow-sm transition-all hover:border-blue-400 hover:shadow-md">
                        <img src={photo} alt={`Sekolah ${index}`} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                          <Button variant="secondary" size="sm" className="rounded-xl text-[10px] font-bold w-16" onClick={() => window.open(photo, '_blank')}>Lihat</Button>
                          {isEdit && (
                            <Button variant="destructive" size="sm" className="rounded-xl text-[10px] font-bold w-16" onClick={() => {
                                const next = photos.filter((_, i) => i !== index);
                                setSekolah({...sekolah, photos: JSON.stringify(next)});
                            }}>Hapus</Button>
                          )}
                        </div>
                      </div>
                    ))}
                    {isEdit && (
                      <div className="border-2 border-dashed border-slate-300 rounded-xl sm:rounded-[1.5rem] flex items-center justify-center bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer min-h-[80px] sm:min-h-[100px] aspect-video" onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.onchange = (e) => {
                            const file = (e.target as HTMLInputElement).files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = () => {
                                const current = Array.isArray(sekolah.photos) ? sekolah.photos : JSON.parse(sekolah.photos || '[]');
                                setSekolah({...sekolah, photos: JSON.stringify([...current, reader.result as string])});
                              };
                              reader.readAsDataURL(file);
                            }
                          };
                          input.click();
                      }}>
                        <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center">
                           <Plus className="h-4 w-4 sm:h-5 sm:w-5" />
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Statistics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] border border-blue-200 shadow-sm flex flex-col items-center justify-center text-center">
                  <div className="text-xl sm:text-3xl font-black text-blue-700">{stats.total_pendaftar}</div>
                  <div className="text-[8px] sm:text-[10px] uppercase font-bold text-blue-500 mt-1 sm:mt-2 tracking-widest">Total Pendaftar</div>
                </div>
                <div className="bg-white p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] border border-amber-200 shadow-sm flex flex-col items-center justify-center text-center">
                  <div className="text-xl sm:text-3xl font-black text-amber-600">{stats.pending_verifikasi}</div>
                  <div className="text-[8px] sm:text-[10px] uppercase font-bold text-amber-500 mt-1 sm:mt-2 tracking-widest">Pending Validasi</div>
                </div>
                <div className="bg-white p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] border border-emerald-200 shadow-sm flex flex-col items-center justify-center text-center">
                  <div className="text-xl sm:text-3xl font-black text-emerald-600">{stats.diterima}</div>
                  <div className="text-[8px] sm:text-[10px] uppercase font-bold text-emerald-500 mt-1 sm:mt-2 tracking-widest">Siswa Diterima</div>
                </div>
                <div className="bg-white p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] border border-rose-200 shadow-sm flex flex-col items-center justify-center text-center">
                  <div className="text-xl sm:text-3xl font-black text-rose-600">{stats.ditolak}</div>
                  <div className="text-[8px] sm:text-[10px] uppercase font-bold text-rose-500 mt-1 sm:mt-2 tracking-widest">Siswa Ditolak</div>
                </div>
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="lg:col-span-4 space-y-6 sm:space-y-8">
            <Card className="rounded-[1.5rem] sm:rounded-[2.5rem] border-slate-300 shadow-md overflow-hidden bg-slate-900 text-white">
              <CardHeader className="border-b border-slate-800 px-5 sm:px-8 py-4 sm:py-6">
                <CardTitle className="text-base sm:text-lg font-black uppercase tracking-tighter flex items-center gap-3">
                  <Globe className="w-5 h-5 text-emerald-400" /> Kuota & Zonasi
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 sm:p-8 space-y-6">
                <div className="space-y-4">
                  <div className="flex justify-between items-center bg-slate-800 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-700">
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-slate-400">Total Kuota</span>
                    {isEdit ? (
                      <Input 
                        type="number" 
                        value={sekolah.total_quota} 
                        onChange={e => setSekolah({...sekolah, total_quota: parseInt(e.target.value) || 0})}
                        className="w-16 sm:w-20 h-7 sm:h-8 rounded-lg sm:rounded-xl bg-slate-900 border-slate-600 text-white font-bold text-center text-xs"
                      />
                    ) : (
                      <span className="text-lg sm:text-xl font-black text-white">{sekolah.total_quota}</span>
                    )}
                  </div>

                  <div className="space-y-4 sm:space-y-5 pt-2">
                    {sekolah.jalur_quotas?.map((jq) => {
                      const percentage = jq.kuota > 0 ? (jq.terisi / jq.kuota) * 100 : 0;
                      return (
                        <div key={jq.idjalur} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] sm:text-xs font-bold text-slate-300 uppercase tracking-wide truncate pr-2">{jq.nama_jalur}</span>
                            <div className="text-right flex items-center gap-1">
                              <span className="text-[10px] sm:text-xs font-black text-white">{jq.terisi} <span className="text-slate-500 font-medium text-[9px]">/</span> {jq.kuota}</span>
                            </div>
                          </div>
                          <div className="h-1.5 sm:h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-500 ${percentage >= 90 ? 'bg-rose-500' : percentage >= 70 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                              style={{ width: `${Math.min(percentage, 100)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 sm:pt-6 border-t border-slate-800 space-y-4">
                  <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-slate-400">Cakupan Wilayah</span>
                  {coverage.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 sm:gap-2">
                      {coverage.map(c => <Badge key={c.idkelurahan} variant="outline" className="border-slate-700 text-slate-300 bg-slate-800 rounded-lg text-[8px] sm:text-[10px]">{c.namekelurahan}</Badge>)}
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-500 italic text-center">Belum ada wilayah zonasi.</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Map Section */}
            <Card className="rounded-[1.5rem] sm:rounded-[2.5rem] border-slate-300 shadow-sm overflow-hidden">
              <CardHeader className="bg-slate-50 border-b border-slate-200 px-5 sm:px-8 py-3 sm:py-5">
                <CardTitle className="text-[10px] sm:text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <MapPin className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600" /> Koordinat Lokasi
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="p-4 sm:p-6 grid grid-cols-2 gap-3 sm:gap-4 border-b border-slate-100">
                  <div className="space-y-1">
                    <Label className="text-[8px] sm:text-[9px] text-slate-400 font-black uppercase tracking-widest">LATITUDE</Label>
                    {isEdit ? <Input value={sekolah.lat || ''} onChange={e => setSekolah({...sekolah, lat: parseFloat(e.target.value) || 0})} className="h-8 sm:h-9 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-mono font-bold" /> : <p className="text-[11px] sm:text-sm font-mono font-bold text-slate-800">{sekolah.lat?.toFixed(6) || "-"}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[8px] sm:text-[9px] text-slate-400 font-black uppercase tracking-widest">LONGITUDE</Label>
                    {isEdit ? <Input value={sekolah.long || ''} onChange={e => setSekolah({...sekolah, long: parseFloat(e.target.value) || 0})} className="h-8 sm:h-9 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-mono font-bold" /> : <p className="text-[11px] sm:text-sm font-mono font-bold text-slate-800">{sekolah.long?.toFixed(6) || "-"}</p>}
                  </div>
                </div>
                <div className="h-[200px] sm:h-[250px] w-full">
                  {sekolah.lat && sekolah.long ? (
                    <GoogleMap lat={sekolah.lat} lng={sekolah.long} zoom={15} markerTitle={sekolah.nama_sekolah} />
                  ) : (
                    <div className="h-full bg-slate-100 flex items-center justify-center text-slate-400 flex-col gap-2">
                       <MapPinned className="w-6 h-6 sm:w-8 sm:h-8 opacity-20" />
                       <span className="text-[10px] font-bold uppercase tracking-widest text-center px-4">Lokasi Belum Diatur</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
