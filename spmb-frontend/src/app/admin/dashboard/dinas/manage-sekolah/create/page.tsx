"use client";

import { useEffect, useState, Suspense } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Save, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { GooglePlacesAutocomplete } from "@/components/google-places-autocomplete";
import { GoogleMap } from "@/components/google-map";

export const dynamic = "force-dynamic";

type Jenjang = "SD" | "SMP";

function CreateSekolahContent() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawJenjang = searchParams.get("jenjang")?.toUpperCase();
  const initialJenjang = (
    ["SD", "SMP"].includes(rawJenjang || "") ? rawJenjang : "SD"
  ) as Jenjang;

  const [submitting, setSubmitting] = useState(false);
  const [fetchingKemdikbud, setFetchingKemdikbud] = useState(false);

  const [showMap, setShowMap] = useState(false);
  const [mapLocation, setMapLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [npsn, setNpsn] = useState("");

  const [formData, setFormData] = useState({
    nama: "",
    jenjang: initialJenjang,
    quota_zonasi: 0,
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

  const [jalurLoading, setJalurLoading] = useState(false);
  const [allJalur, setAllJalur] = useState<any[]>([]);

  // Fetch all jalur once
  useEffect(() => {
    if (token && allJalur.length === 0) {
      fetchAllJalur();
    }
  }, [token]);

  // Update quotas instantly when jenjang or cached data changes
  useEffect(() => {
    if (allJalur.length > 0) {
      updateQuotasFromCache(formData.jenjang, formData.total_quota);
    }
  }, [formData.jenjang, formData.total_quota, allJalur]);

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

  const updateQuotasFromCache = (jenjang: Jenjang, totalQuota: number) => {
    const filteredJalur = allJalur.filter(
      (j: any) => (j.jenjang || "").toUpperCase() === jenjang.toUpperCase(),
    );

    const newQuotas = {
      quota_zonasi: 0,
      quota_afirmasi: 0,
      quota_perpindahan: 0,
      quota_prestasi: 0,
    };

    filteredJalur.forEach((j: any) => {
      const name = (j.nama_jalur || j.namaJalur || "").toLowerCase();
      const kuotaPersen = j.kuota || j.quota || 0;
      const calculated = Math.floor((totalQuota * kuotaPersen) / 100);

      if (name.includes("zonasi") || name.includes("domisili"))
        newQuotas.quota_zonasi = calculated;
      else if (name.includes("afirmasi")) newQuotas.quota_afirmasi = calculated;
      else if (name.includes("perpindahan") || name.includes("mutasi"))
        newQuotas.quota_perpindahan = calculated;
      else if (name.includes("prestasi")) newQuotas.quota_prestasi = calculated;
    });

    setFormData((prev) => ({
      ...prev,
      ...newQuotas,
    }));
  };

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
          setImagePreviews(data.foto_sekolah.map((f: any) => f.path_file));
        }

        alert("Data berhasil ditarik dari Kemdikbud!");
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

    if (!token) {
      alert("Token tidak tersedia. Silakan login ulang.");
      return;
    }

    const submitData = {
      ...formData,
      npsn: npsn,
      lat: formData.lat ? parseFloat(formData.lat) : null,
      long: formData.long ? parseFloat(formData.long) : null,
      photos: imagePreviews,
      total_quota: formData.total_quota,
    };

    setSubmitting(true);

    try {
      const res = await fetch(getApiUrl("/api/v1/admin/dinas/sekolah"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(submitData),
      });

      if (res.ok) {
        alert("Sekolah berhasil ditambahkan!");
        router.push("/admin/dashboard/dinas/manage-sekolah");
      } else {
        const result = await res.json();
        alert("Gagal: " + result.message);
      }
    } catch (error) {
      alert("Gagal menyimpan data: " + error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout
      title="Tambah Sekolah"
      description="Tambah sekolah baru ke sistem"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">Tambah Sekolah</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Isi form di bawah untuk menambah sekolah baru
            </p>
          </div>
        </div>

        {/* Form */}
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
          <div className="p-6">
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
                    placeholder="Masukkan 8 digit NPSN Sekolah (ex: 11001860)"
                  />
                  <Button
                    type="button"
                    onClick={handleFetchKemdikbud}
                    disabled={fetchingKemdikbud}
                    className="bg-yellow-600 hover:bg-yellow-700 text-white gap-2"
                  >
                    <Search className="h-4 w-4" />
                    {fetchingKemdikbud
                      ? "Sedang mencari..."
                      : "Cari & Isi Data"}
                  </Button>
                </div>
                <p className="text-xs text-yellow-800">
                  💡 Tarik foto dan data sekolah langsung dari server Data Pokok
                  Pendidikan Nasional. Jika gambar di Google Earth
                  kadaluarsa/tidak valid, sangat disarankan menggunakan opsi
                  ini.
                </p>
              </div>

              {/* Google Places Autocomplete */}
              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  Cari Sekolah di Google Maps (Opsional)
                </label>
                <GooglePlacesAutocomplete
                  onPlaceSelected={(place) => {
                    let cleanName = place.nama;
                    cleanName = cleanName.replace(
                      /Public Elementary School/gi,
                      "SD Negeri",
                    );
                    cleanName = cleanName.replace(
                      /Junior High School/gi,
                      "SMP Negeri",
                    );
                    cleanName = cleanName.replace(
                      /State Elementary School/gi,
                      "SD Negeri",
                    );
                    cleanName = cleanName.replace(
                      /State Junior High School/gi,
                      "SMP Negeri",
                    );

                    let detectedJenjang: Jenjang = formData.jenjang;
                    const upperName = cleanName.toUpperCase();
                    if (
                      upperName.includes("SMP") ||
                      upperName.includes("JUNIOR HIGH")
                    ) {
                      detectedJenjang = "SMP";
                    } else if (
                      upperName.includes("SD ") ||
                      upperName.includes("SDN ") ||
                      upperName.includes("ELEMENTARY")
                    ) {
                      detectedJenjang = "SD";
                    }

                    let detectedKecamatan = "";

                    if (place.address_components) {
                      const kecComp = place.address_components.find(
                        (comp: any) =>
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

                    setFormData((prev) => ({
                      ...prev,
                      nama: cleanName,
                      jenjang: detectedJenjang,
                      alamat: place.alamat,
                      lat: place.lat.toString(),
                      long: place.long.toString(),
                      no_telp: place.noTelp || prev.no_telp,
                      website: place.website || prev.website,
                      detectedKecamatan: detectedKecamatan,
                    }));
                    setMapLocation({ lat: place.lat, lng: place.long });

                    if (place.photos && place.photos.length > 0) {
                      setImagePreviews(place.photos);
                    }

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
                    <GoogleMap
                      lat={mapLocation.lat}
                      lng={mapLocation.lng}
                      zoom={16}
                      markerTitle={formData.nama || "Lokasi Sekolah"}
                    />
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  💡 Cari sekolah di Google Maps untuk mengisi nama, alamat, and
                  koordinat otomatis
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium leading-none">
                    Nama Sekolah
                  </label>
                  <input
                    type="text"
                    value={formData.nama}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        nama: e.target.value,
                      })
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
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
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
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
                    Sistem memetakan kecamatan dari alamat Map.
                  </p>
                </div>
              </div>

              {/* Daya Tampung Section */}
              <div className="md:col-span-2 p-4 bg-blue-50 border border-blue-100 rounded-lg space-y-4">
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
                  * Kuota per jalur dihitung otomatis berdasarkan persentase
                  (Master Data Jalur).
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  No. Telepon
                </label>
                <input
                  type="text"
                  value={formData.no_telp}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      no_telp: e.target.value,
                    })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="08xxxxxxxxxx"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  Website
                </label>
                <input
                  type="url"
                  value={formData.website}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      website: e.target.value,
                    })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="https://sekolah.sch.id"
                />
              </div>

              {/* Image Upload */}
              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  Gambar Sekolah
                </label>
                <div className="space-y-3">
                  {imagePreviews.length > 0 ? (
                    <div className="grid grid-cols-3 gap-3">
                      {imagePreviews.map((preview, index) => (
                        <div
                          key={index}
                          className="relative aspect-square rounded-lg overflow-hidden border border-slate-300"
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

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium leading-none">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formData.lat}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        lat: e.target.value,
                      })
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    placeholder="Contoh: 1.1304"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium leading-none">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formData.long}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        long: e.target.value,
                      })
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  Alamat
                </label>
                <textarea
                  value={formData.alamat}
                  onChange={(e) =>
                    setFormData({ ...formData, alamat: e.target.value })
                  }
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  rows={3}
                />
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" disabled={submitting} className="gap-2">
                  <Save className="h-4 w-4" />
                  {submitting ? "Menyimpan..." : "Simpan Sekolah"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                >
                  Batal
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

export default function CreateSekolahPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading...</div>}>
      <CreateSekolahContent />
    </Suspense>
  );
}
