"use client";

import { useState, useEffect, use } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, Save, MapPin, X, Plus } from "lucide-react";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

interface Kelurahan {
  idkelurahan: number;
  namekelurahan: string;
  nama_kecamatan: string;
}

export default function PetaZonasiPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { token, admin } = useAdminAuth();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedZones, setSelectedZones] = useState<Kelurahan[]>([]);
  const [allKelurahan, setAllKelurahan] = useState<Kelurahan[]>([]);
  const [sekolah, setSekolah] = useState<{id: number, nama_sekolah: string} | null>(null);
  
  const [selectedKelurahanToAdd, setSelectedKelurahanToAdd] = useState<string>("");

  useEffect(() => {
    if (token && resolvedParams.id) {
      fetchData();
    }
  }, [token, resolvedParams.id]);

  const fetchData = async () => {
    try {
      setLoading(true);
      // Get school detail
      const resSekolah = await fetch(getApiUrl(`/api/v1/admin/sekolah/${resolvedParams.id}`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (resSekolah.ok) {
        const data = await resSekolah.json();
        setSekolah(data.data);
      }

      // Get zones
      const resZones = await fetch(getApiUrl(`/api/v1/admin/sekolah/${resolvedParams.id}/zones`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (resZones.ok) {
        const data = await resZones.json();
        setSelectedZones(data.data || []);
        setAllKelurahan(data.all_kelurahan || []);
      }
    } catch (error) {
      console.error("Error fetching zones:", error);
      alert("Gagal memuat data zonasi");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const irisanIds = selectedZones.map(z => z.idkelurahan).join(",");
      
      const res = await fetch(getApiUrl(`/api/v1/admin/sekolah/${resolvedParams.id}/zones`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ irisan: irisanIds }),
      });

      if (res.ok) {
        alert("Peta zonasi berhasil diperbarui!");
        router.push(`/admin/dashboard/${admin?.role === 'dinas' ? 'dinas' : 'super'}/sekolah/${resolvedParams.id}`);
      } else {
        const errData = await res.json();
        alert(`Gagal menyimpan: ${errData.message}`);
      }
    } catch (error) {
      console.error(error);
      alert("Terjadi kesalahan saat menyimpan data");
    } finally {
      setSaving(false);
    }
  };

  const handleAddZone = () => {
    if (!selectedKelurahanToAdd) return;
    
    const id = parseInt(selectedKelurahanToAdd);
    if (selectedZones.some(z => z.idkelurahan === id)) {
      alert("Kelurahan ini sudah ada dalam zonasi");
      return;
    }
    
    const kelToAdd = allKelurahan.find(k => k.idkelurahan === id);
    if (kelToAdd) {
      setSelectedZones([...selectedZones, kelToAdd]);
      setSelectedKelurahanToAdd("");
    }
  };

  const handleRemoveZone = (idkelurahan: number) => {
    setSelectedZones(selectedZones.filter(z => z.idkelurahan !== idkelurahan));
  };

  if (loading) {
    return (
      <AdminLayout title="Cakupan Kelurahan" description="Memuat...">
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Atur Cakupan Kelurahan"
      description={`Kelola cakupan kelurahan untuk ${sekolah?.nama_sekolah || "Sekolah"}`}
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali
          </Button>
          <Button onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </div>

        <Card className="border-indigo-100 shadow-md">
          <CardHeader className="bg-indigo-50/50 border-b border-indigo-100">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-xl text-indigo-900">Cakupan Kelurahan Sekolah</CardTitle>
                <CardDescription>
                  Tambahkan kelurahan yang dicakup sekolah ini untuk jalur berbasis wilayah seperti zonasi atau domisili.
                  Peserta dari kelurahan di luar daftar ini tidak dapat memilih sekolah ini pada jalur berbasis wilayah.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-end gap-4">
              <div className="flex-1 space-y-2">
                <label className="text-sm font-semibold text-slate-700">Tambah Kelurahan ke Cakupan Sekolah</label>
                <select 
                  className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm"
                  value={selectedKelurahanToAdd}
                  onChange={(e) => setSelectedKelurahanToAdd(e.target.value)}
                >
                  <option value="">-- Pilih Kelurahan --</option>
                  {allKelurahan.map(k => (
                    <option key={k.idkelurahan} value={k.idkelurahan}>
                      {k.nama_kecamatan} - {k.namekelurahan}
                    </option>
                  ))}
                </select>
              </div>
              <Button onClick={handleAddZone} type="button" className="bg-slate-900 hover:bg-slate-800">
                <Plus className="h-4 w-4 mr-2" />
                Tambah
              </Button>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">
                Kelurahan Terpilih ({selectedZones.length})
              </h3>
              
              {selectedZones.length === 0 ? (
                <div className="p-8 border-2 border-dashed border-slate-200 rounded-xl text-center flex flex-col items-center">
                  <MapPin className="h-8 w-8 text-slate-300 mb-2" />
                  <p className="text-slate-500 font-medium">Belum ada kelurahan yang ditambahkan ke cakupan sekolah.</p>
                  <p className="text-xs text-slate-400 mt-1">Gunakan form di atas untuk menambahkan kelurahan.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {selectedZones.map(zone => (
                    <div key={zone.idkelurahan} className="flex items-center justify-between p-3 border border-indigo-100 bg-white rounded-lg shadow-sm hover:border-indigo-300 transition-colors">
                      <div className="flex flex-col overflow-hidden">
                        <span className="text-sm font-bold text-slate-800 truncate">{zone.namekelurahan}</span>
                        <span className="text-[10px] uppercase font-bold text-indigo-500 truncate">{zone.nama_kecamatan}</span>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 h-8 w-8 rounded-full ml-2 flex-shrink-0"
                        onClick={() => handleRemoveZone(zone.idkelurahan)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
