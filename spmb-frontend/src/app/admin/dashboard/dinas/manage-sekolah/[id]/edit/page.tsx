"use client";

import React from "react";
import { useEffect, useState, use } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Save, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { GooglePlacesAutocomplete } from "@/components/google-places-autocomplete";
import { GoogleMap } from "@/components/google-map";

export const dynamic = "force-dynamic";

type Jenjang = "SD" | "SMP";

interface Sekolah {
  id: number;
  npsn: string;
  nama_sekolah: string;
  jenjang: "SD" | "SMP";
  quota_zonasi: number;
  quota_afirmasi: number;
  quota_perpindahan: number;
  quota_prestasi: number;
  alamat?: string;
  lat?: number;
  long?: number;
  no_telp?: string;
  website?: string;
  total_quota: number;
  kecamatan?: string;
  status: number;
  jalur_quotas?: Array<{
    idjalur: number;
    nama_jalur: string;
    kuota: number;
    terisi: number;
  }>;
}

interface Props {
  params: Promise<{ id: string }>;
}

export default function EditSekolahPage({ params }: Props) {
  const resolvedParams = React.use(params);
  const { token } = useAdminAuth();
  const router = useRouter();
  const [sekolah, setSekolah] = useState<Sekolah | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fetchingKemdikbud, setFetchingKemdikbud] = useState(false);
  const [npsn, setNpsn] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [mapLocation, setMapLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [allJalur, setAllJalur] = useState<any[]>([]);
  const [jalurLoading, setJalurLoading] = useState(false);

  const [formData, setFormData] = useState({
    nama: "",
    jenjang: "SD" as Jenjang,
    quota_zonasi: 30,
    quota_afirmasi: 0,
    quota_perpindahan: 0,
    quota_prestasi: 0,
    alamat: "",
    lat: "",
    long: "",
    no_telp: "",
    website: "",
    total_quota: 0,
    detectedKecamatan: "",
  });

  useEffect(() => {
    if (!token || !resolvedParams.id) return;

    const fetchSekolah = async () => {
      try {
        const res = await fetch(
          getApiUrl(`/api/v1/admin/dinas/sekolah/${resolvedParams.id}`),
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        if (res.ok) {
          const data = await res.json();
          const sekolahData = data.data || data;
          setSekolah(sekolahData);
          setFormData({
            nama: sekolahData.nama_sekolah,
            jenjang: sekolahData.jenjang,
            quota_zonasi: sekolahData.quota_zonasi || 30,
            quota_afirmasi: sekolahData.quota_afirmasi || 0,
            quota_perpindahan: sekolahData.quota_perpindahan || 0,
            quota_prestasi: sekolahData.quota_prestasi || 0,
            alamat: sekolahData.alamat || "",
            lat: sekolahData.lat?.toString() || "",
            long: sekolahData.long?.toString() || "",
            no_telp: sekolahData.no_telp || "",
            website: sekolahData.website || "",
            total_quota: sekolahData.total_quota || 0,
            detectedKecamatan: sekolahData.kecamatan || "",
          });

          if (sekolahData.lat && sekolahData.long) {
            setMapLocation({ lat: sekolahData.lat, lng: sekolahData.long });
            setShowMap(true);
          }

          if (sekolahData.photos) {
            if (Array.isArray(sekolahData.photos)) {
              setImagePreviews(sekolahData.photos);
            } else if (typeof sekolahData.photos === "string") {
              try {
                setImagePreviews(JSON.parse(sekolahData.photos));
              } catch (e) {
                console.warn("Failed to parse photos:", e);
              }
            }
          }
        } else {
          const errorData = await res
            .json()
            .catch(() => ({ message: "Gagal memuat data" }));
          alert(`Gagal memuat data: ${errorData.message}`);
        }
      } catch (error) {
        console.error("Error fetching sekolah:", error);
        alert("Gagal memuat data sekolah");
      } finally {
        setLoading(false);
      }
    };

    fetchSekolah();
  }, [token, resolvedParams.id]);

  useEffect(() => {
    if (token) {
      const fetchAllJalur = async () => {
        setJalurLoading(true);
        try {
          const res = await fetch(getApiUrl("/api/v1/admin/dinas/jalur"), {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const result = await res.json();
            setAllJalur(result.data || []);
          }
        } catch (error) {
          console.error("Error fetching jalur data:", error);
        } finally {
          setJalurLoading(false);
        }
      };
      fetchAllJalur();
    }
  }, [token]);

  // Automatically update path quotas when total_quota or jenjang or allJalur changes
  useEffect(() => {
    if (!allJalur.length || formData.total_quota === 0) return;

    const currentJalur = allJalur.filter(
      (j: any) =>
        (j.jenjang || "").toUpperCase() === formData.jenjang.toUpperCase(),
    );

    let zonasi = 0;
    let afirmasi = 0;
    let perpindahan = 0;
    let prestasi = 0;

    currentJalur.forEach((j: any) => {
      const calculated = Math.floor(
        (formData.total_quota * (j.kuota || 0)) / 100,
      );
      const jName = (j.nama_jalur || "").toLowerCase();

      if (jName.includes("zonasi") || jName.includes("domisili")) {
        zonasi += calculated;
      } else if (jName.includes("afirmasi")) {
        afirmasi += calculated;
      } else if (jName.includes("perpindahan") || jName.includes("mutasi")) {
        perpindahan += calculated;
      } else if (jName.includes("prestasi")) {
        prestasi += calculated;
      }
    });

    setFormData((prev) => ({
      ...prev,
      quota_zonasi: zonasi,
      quota_afirmasi: afirmasi,
      quota_perpindahan: perpindahan,
      quota_prestasi: prestasi,
    }));
  }, [formData.total_quota, formData.jenjang, allJalur]);

  const handleFetchKemdikbud = async () => {
    if (!npsn) {
      alert("Masukkan NPSN terlebih dahulu!");
      return;
    }
    setFetchingKemdikbud(true);
    try {
      const res = await fetch(`/api/kemdikbud?npsn=${npsn}`);
      const result = await res.json();
      if (res.ok && result.data) {
        const { data } = result;
        setFormData((prev) => ({
          ...prev,
          nama: data.nama || prev.nama,
          alamat: data.alamat_jalan || prev.alamat,
          lat: data.lintang ? data.lintang.toString() : prev.lat,
          long: data.bujur ? data.bujur.toString() : prev.long,
          website: data.website || prev.website,
          no_telp: data.nomor_telepon || data.nomor_fax || prev.no_telp,
        }));

        let detectedJenjang: Jenjang = formData.jenjang;
        const upperBentuk = (data.bentuk_pendidikan || "").toUpperCase();
        if (upperBentuk.includes("SMP") || upperBentuk.includes("MTS")) {
          detectedJenjang = "SMP";
        } else if (upperBentuk.includes("SD") || upperBentuk.includes("MI")) {
          detectedJenjang = "SD";
        }
        setFormData((prev) => ({ ...prev, jenjang: detectedJenjang }));

        if (data.lintang && data.bujur) {
          setMapLocation({
            lat: parseFloat(data.lintang),
            lng: parseFloat(data.bujur),
          });
          setShowMap(true);
        }

        if (data.foto_sekolah && data.foto_sekolah.length > 0) {
          const newPhotos = data.foto_sekolah.map((f: any) => f.path_file);
          setImagePreviews((prev) =>
            Array.from(new Set([...newPhotos, ...prev])),
          );
        }

        alert("Data berhasil ditarik dan disinkronkan dengan data Kemdikbud!");
      } else {
        alert(
          "Gagal menarik data: " +
            (result.message || "Sekolah tidak ditemukan"),
        );
      }
    } catch (error) {
      console.error(error);
      alert("Terjadi kesalahan saat menghubungi API Kemdikbud.");
    } finally {
      setFetchingKemdikbud(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const submitData = {
      nama: formData.nama,
      jenjang: formData.jenjang,
      npsn: npsn || sekolah?.npsn || "",
      quota_zonasi: formData.quota_zonasi,
      quota_afirmasi: formData.quota_afirmasi,
      quota_perpindahan: formData.quota_perpindahan,
      quota_prestasi: formData.quota_prestasi,
      total_quota: formData.total_quota,
      alamat: formData.alamat || null,
      lat: formData.lat ? parseFloat(formData.lat) : null,
      long: formData.long ? parseFloat(formData.long) : null,
      no_telp: formData.no_telp || null,
      website: formData.website || null,
      photos: imagePreviews,
    };

    setSubmitting(true);

    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/dinas/sekolah/${resolvedParams.id}`),
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(submitData),
        },
      );

      if (res.ok) {
        alert("Sekolah berhasil diperbarui!");
        router.push("/admin/dashboard/dinas/manage-sekolah");
      } else {
        const result = await res.json();
        alert(`Gagal: ${result.message}`);
      }
    } catch (error) {
      console.error("Error updating sekolah:", error);
      alert("Gagal memperbarui sekolah: " + error);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout title="Edit Sekolah" description="Loading...">
        <div className="flex items-center justify-center p-12">
          <div className="flex flex-col items-center gap-4">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            <p className="text-sm text-muted-foreground">Memuat data...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (!sekolah) {
    return (
      <AdminLayout title="Edit Sekolah" description="Data tidak ditemukan">
        <div className="flex items-center justify-center p-12">
          <p className="text-muted-foreground">Data sekolah tidak ditemukan</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Edit Sekolah"
      description={`Edit ${sekolah.nama_sekolah}`}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.back()}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">Edit Sekolah</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {sekolah.nama_sekolah}
            </p>
          </div>
        </div>

        {/* Form */}
        <div className="border rounded-xl bg-card p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Tarik Data Kemdikbud */}
            <div className="space-y-2 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <label className="text-sm font-bold text-yellow-900 leading-none">
                Tarik Data dari Kemdikbud (Otomatis)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={npsn}
                  onChange={(e) => setNpsn(e.target.value)}
                  className="flex h-10 flex-1 rounded-md border border-yellow-300 bg-white px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder={
                    sekolah?.npsn ||
                    "Masukkan 8 digit NPSN Sekolah (ex: 11001860)"
                  }
                />
                <Button
                  type="button"
                  onClick={handleFetchKemdikbud}
                  disabled={fetchingKemdikbud}
                  className="bg-yellow-600 hover:bg-yellow-700 text-white gap-2"
                >
                  <Search className="h-4 w-4" />
                  {fetchingKemdikbud ? "Sedang mencari..." : "Cari & Isi Data"}
                </Button>
              </div>
              <p className="text-xs text-yellow-800">
                💡 Tarik foto dan data sekolah langsung dari server Data Pokok
                Pendidikan Nasional. Jika gambar di Google Earth
                kadaluarsa/tidak valid, sangat disarankan menggunakan opsi ini.
              </p>
            </div>

            {/* Google Places Autocomplete */}
            <div className="space-y-2">
              <label className="text-sm font-medium">
                Cari Sekolah di Google Maps (Opsional)
              </label>
              <GooglePlacesAutocomplete
                onPlaceSelected={(place) => {
                  let detectedKecamatan = "";

                  if (place.address_components) {
                    const kecComp = place.address_components.find((comp: any) =>
                      comp.types.includes("administrative_area_level_3"),
                    );
                    if (kecComp) {
                      detectedKecamatan = kecComp.long_name
                        .replace(/Kecamatan\s+|Kec\.\s+/gi, "")
                        .trim();
                    }
                  }

                  if (!detectedKecamatan) {
                    const kecamatanMatch =
                      place.alamat.match(/Kec\.\s+([^,]+)/i);
                    if (kecamatanMatch) {
                      detectedKecamatan = kecamatanMatch[1].trim();
                    }
                  }

                  setFormData({
                    ...formData,
                    nama: place.nama,
                    alamat: place.alamat,
                    lat: place.lat.toString(),
                    long: place.long.toString(),
                    no_telp: place.noTelp || formData.no_telp,
                    website: place.website || formData.website,
                    detectedKecamatan: detectedKecamatan,
                  });
                  setMapLocation({ lat: place.lat, lng: place.long });
                  setShowMap(true);
                }}
                defaultValue={formData.nama}
                label="Ketik nama sekolah untuk mencari..."
              />

              {showMap && mapLocation && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">
                      Lokasi Sekolah di Peta
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowMap(false)}
                    >
                      Tutup Peta
                    </Button>
                  </div>
                  <div className="h-[600px] rounded-lg overflow-hidden border">
                    <GoogleMap
                      lat={mapLocation.lat}
                      lng={mapLocation.lng}
                      zoom={16}
                      markerTitle={formData.nama || "Lokasi Sekolah"}
                    />
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                💡 Cari sekolah di Google Maps untuk mengisi nama, alamat, dan
                koordinat otomatis
              </p>
            </div>

            {/* Nama & Jenjang */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Nama Sekolah</label>
                <input
                  type="text"
                  value={formData.nama}
                  onChange={(e) =>
                    setFormData({ ...formData, nama: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  Jenjang
                </label>
                <select
                  value={formData.jenjang}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      jenjang: e.target.value as Jenjang,
                    })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  required
                >
                  <option value="SD">SD</option>
                  <option value="SMP">SMP</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  Kecamatan (Otomatis)
                </label>
                <input
                  type="text"
                  value={formData.detectedKecamatan}
                  className="flex h-10 w-full rounded-md border border-input bg-slate-100 px-3 py-2 text-sm text-blue-600 font-bold"
                  readOnly
                  placeholder="Terdeteksi dari alamat..."
                />
                <p className="text-[10px] text-muted-foreground italic">
                  Sistem memetakan kecamatan dari Map.
                </p>
              </div>
            </div>

            {/* Daya Tampung Section */}
            <div className="p-4 bg-blue-50 border border-blue-100 rounded-lg space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-blue-900">
                    Daya Tampung (Total Kuota)
                  </h3>
                  <p className="text-xs text-blue-700">
                    Jumlah total siswa yang dapat diterima sekolah ini
                  </p>
                </div>
                <div className="w-32">
                  <input
                    type="number"
                    value={formData.total_quota}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        total_quota: parseInt(e.target.value) || 0,
                      })
                    }
                    className="flex h-10 w-full rounded-md border border-blue-200 px-3 py-2 bg-white text-lg font-bold text-center"
                    required
                    min="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {allJalur
                  .filter(
                    (j: any) =>
                      (j.jenjang || "").toUpperCase() ===
                      formData.jenjang.toUpperCase(),
                  )
                  .map((jq) => {
                    const calculated = Math.floor(
                      (formData.total_quota * (jq.kuota || 0)) / 100,
                    );
                    return (
                      <div
                        key={jq.idjalur}
                        className="bg-white p-3 rounded border border-blue-100 shadow-sm"
                      >
                        <div className="text-[10px] uppercase font-bold text-slate-500">
                          {jq.nama_jalur}
                        </div>
                        <div className="text-lg font-bold text-blue-600">
                          {calculated}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            Siswa
                          </span>
                          <div className="text-[10px] text-slate-400 font-normal">
                            ({jq.kuota}%)
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
              <p className="text-[10px] text-blue-600 italic">
                * Kuota per jalur akan diperbarui secara otomatis setelah Anda
                menyimpan perubahan berdasarkan persentase aturan dinas.
              </p>
            </div>

            {/*Alamat, Lat, Long */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Alamat</label>
                <input
                  type="text"
                  value={formData.alamat}
                  onChange={(e) =>
                    setFormData({ ...formData, alamat: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border px-3 py-2"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={formData.lat}
                  onChange={(e) =>
                    setFormData({ ...formData, lat: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border px-3 py-2"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={formData.long}
                  onChange={(e) =>
                    setFormData({ ...formData, long: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border px-3 py-2"
                />
              </div>
            </div>

            {/* Image Upload */}
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none">
                Gambar Sekolah
              </label>
              <div className="space-y-3">
                {imagePreviews.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {imagePreviews.map((preview, index) => (
                      <div
                        key={index}
                        className="relative aspect-video rounded-lg overflow-hidden border border-slate-300"
                      >
                        <img
                          src={preview}
                          alt={`Preview ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setImagePreviews(
                              imagePreviews.filter((_, i) => i !== index),
                            );
                          }}
                          className="absolute top-1 right-1 bg-red-500 text-white w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-600 transition-colors text-xs"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="w-full aspect-video rounded-lg border-2 border-dashed border-slate-300 flex flex-col items-center justify-center cursor-pointer hover:border-slate-400 transition-colors">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        if (files.length > 0) {
                          setImageFile(files[0]);
                          files.forEach((file) => {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setImagePreviews((prev) => [
                                ...prev,
                                reader.result as string,
                              ]);
                            };
                            reader.readAsDataURL(file);
                          });
                        }
                      }}
                      className="hidden"
                      id="image-upload"
                    />
                    <label
                      htmlFor="image-upload"
                      className="cursor-pointer flex flex-col items-center"
                    >
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-2">
                        <svg
                          className="w-6 h-6 text-slate-400"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                      <p className="text-sm text-slate-600 font-medium">
                        Klik untuk upload gambar
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        PNG, JPG hingga 5MB (bisa multiple)
                      </p>
                    </label>
                  </div>
                )}
                {imagePreviews.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setImagePreviews([])}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    Hapus semua gambar
                  </button>
                )}
              </div>
            </div>

            {/* Telepon & Website */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">No. Telepon</label>
                <input
                  type="tel"
                  value={formData.no_telp}
                  onChange={(e) =>
                    setFormData({ ...formData, no_telp: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border px-3 py-2"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Website</label>
                <input
                  type="url"
                  value={formData.website}
                  onChange={(e) =>
                    setFormData({ ...formData, website: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border px-3 py-2"
                  placeholder="https://sekolah.sch.id"
                />
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </AdminLayout>
  );
}
