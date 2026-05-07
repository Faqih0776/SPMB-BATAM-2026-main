"use client";

import { useEffect, useState, use } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";
import { GoogleMap } from "@/components/google-map";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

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
  photos?: string[];
  total_quota: number;
  kecamatan?: string;
  status: number;
  jalur_quotas?: Array<{
    idjalur: number;
    nama_jalur: string;
    kuota: number;
    terisi: number;
  }>;
  total_pendaftar?: number;
  pending?: number;
  diterima?: number;
  ditolak?: number;
  irisan?: string | null;
}

interface KelurahanCoverage {
  idkelurahan: number;
  namekelurahan: string;
  nama_kecamatan?: string;
}

export default function SekolahDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [sekolah, setSekolah] = useState<Sekolah | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coverage, setCoverage] = useState<KelurahanCoverage[]>([]);
  const resolvedParams = use(params);

  useEffect(() => {
    if (!token) return;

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
          setSekolah(data.data || data);
        } else {
          setError("Gagal memuat data sekolah");
        }
      } catch (error) {
        console.error("Error fetching sekolah:", error);
        setError("Terjadi kesalahan saat memuat data");
      } finally {
        setLoading(false);
      }
    };

    fetchSekolah();
  }, [token, resolvedParams.id]);

  useEffect(() => {
    if (!token) return;

    const fetchCoverage = async () => {
      try {
        const res = await fetch(
          getApiUrl(`/api/v1/admin/dinas/sekolah/${resolvedParams.id}/zones`),
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (res.ok) {
          const data = await res.json();
          setCoverage(data.data || []);
        }
      } catch (coverageError) {
        console.error("Error fetching coverage:", coverageError);
      }
    };

    fetchCoverage();
  }, [token, resolvedParams.id]);

  if (loading) {
    return (
      <AdminLayout title="Detail Sekolah" description="Loading...">
        <div className="flex items-center justify-center p-12">
          <div className="flex flex-col items-center gap-4">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            <p className="text-sm text-muted-foreground">Memuat data...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (error || !sekolah) {
    return (
      <AdminLayout title="Detail Sekolah" description="Error">
        <div className="flex flex-col items-center justify-center p-12 space-y-6">
          <p className="text-lg font-medium">
            {error || "Data sekolah tidak ditemukan"}
          </p>
          <Button onClick={() => router.back()} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Kembali
          </Button>
        </div>
      </AdminLayout>
    );
  }

  const totalKuota = sekolah.total_quota || 0;

  let photos: string[] = [];
  try {
    if (Array.isArray(sekolah.photos)) {
      photos = sekolah.photos;
    } else if (typeof sekolah.photos === "string") {
      photos = JSON.parse(sekolah.photos);
    }
  } catch (e) {
    console.warn("Failed to parse photos:", e);
  }

  return (
    <AdminLayout
      title="Detail Sekolah"
      description={`Detail ${sekolah.nama_sekolah}`}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">{sekolah.nama_sekolah}</h1>
              <p className="text-sm text-muted-foreground">
                NPSN: {sekolah.npsn} • {sekolah.jenjang}
              </p>
            </div>
          </div>
          <Button
            onClick={() =>
              router.push(
                `/admin/dashboard/dinas/manage-sekolah/${sekolah.id}/edit`,
              )
            }
          >
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Button>
        </div>

        {/* Images */}
        {photos && photos.length > 0 && (
          <div className="border rounded-xl p-6 bg-card shadow-sm">
            <h3 className="text-lg font-semibold mb-6 flex items-center gap-2 justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-primary" />
                Foto Sekolah ({photos.length})
              </div>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {photos.slice(0, 4).map((photo, index) => (
                <div
                  key={index}
                  className="group relative aspect-video rounded-xl overflow-hidden border bg-muted shadow-sm transition-all duration-300 hover:shadow-md hover:scale-[1.02]"
                >
                  <img
                    src={
                      photo.startsWith("/") ? `${getApiUrl("")}${photo}` : photo
                    }
                    alt={`${sekolah.nama_sekolah} foto ${index + 1}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "https://placehold.co/600x400?text=No+Image";
                    }}
                  />
                  {index === 3 && photos.length > 4 && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center cursor-pointer hover:bg-black/70 transition-colors">
                      <span className="text-white font-bold text-lg">
                        +{photos.length - 4} Lainnya
                      </span>
                    </div>
                  )}
                  {!(index === 3 && photos.length > 4) && (
                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="bg-white/90 text-black hover:bg-white"
                        onClick={() =>
                          window.open(
                            photo.startsWith("/")
                              ? `${getApiUrl("")}${photo}`
                              : photo,
                            "_blank",
                          )
                        }
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Perbesar
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left - Info */}
          <div className="lg:col-span-2 border rounded-xl p-6 space-y-6">
            <h3 className="text-lg font-semibold">Informasi Sekolah</h3>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">ID Sekolah</p>
                <p className="text-sm font-medium">{sekolah.id}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge variant={sekolah.status === 1 ? "default" : "secondary"}>
                  {sekolah.status === 1 ? "Aktif" : "Nonaktif"}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">NPSN</p>
                <p className="text-sm font-medium">{sekolah.npsn}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Jenjang</p>
                <p className="text-sm font-medium">{sekolah.jenjang}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Kecamatan</p>
                <p className="text-sm font-medium">
                  {sekolah.kecamatan || "-"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Cakupan Kelurahan
                  </h4>
                  <p className="text-xs text-slate-500">
                    Dipakai untuk jalur zonasi dan domisili berbasis irisan.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    router.push(
                      `/admin/dashboard/dinas/sekolah/${sekolah.id}/zonasi`,
                    )
                  }
                >
                  <MapPinned className="mr-2 h-4 w-4" />
                  Kelola Irisan
                </Button>
              </div>
              {coverage.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Belum ada kelurahan yang dicakup sekolah ini.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {coverage.map((item) => (
                    <Badge
                      key={item.idkelurahan}
                      variant="secondary"
                      className="py-1"
                    >
                      {item.namekelurahan}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-sm text-muted-foreground mb-2">Alamat</p>
              <p className="text-sm">{sekolah.alamat || "-"}</p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Telepon</p>
                {sekolah.no_telp ? (
                  <a
                    href={`tel:${sekolah.no_telp}`}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {sekolah.no_telp}
                  </a>
                ) : (
                  <p className="text-sm">-</p>
                )}
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Website</p>
                {sekolah.website ? (
                  <a
                    href={sekolah.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {sekolah.website}
                  </a>
                ) : (
                  <p className="text-sm">-</p>
                )}
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Koordinat</p>
                {sekolah.lat && sekolah.long ? (
                  <p className="text-sm font-mono text-xs">
                    {sekolah.lat.toFixed(7)}, {sekolah.long.toFixed(7)}
                  </p>
                ) : (
                  <p className="text-sm">-</p>
                )}
              </div>
            </div>

            {/* Statistics Section */}
            <div className="pt-6 border-t">
              <h4 className="text-sm font-semibold mb-4 text-slate-700">
                Statistik Pendaftaran
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100 flex flex-col items-center justify-center text-center">
                  <div className="text-2xl font-bold text-blue-700">
                    {sekolah.total_pendaftar || 0}
                  </div>
                  <div className="text-[10px] uppercase font-bold text-blue-500 mt-1">
                    Total Pendaftar
                  </div>
                </div>
                <div className="bg-emerald-50/50 p-4 rounded-xl border border-amber-100 flex flex-col items-center justify-center text-center">
                  <div className="text-2xl font-bold text-amber-700">
                    {sekolah.pending || 0}
                  </div>
                  <div className="text-[10px] uppercase font-bold text-emerald-500 mt-1">
                    Dalam Verifikasi
                  </div>
                </div>
                <div className="bg-green-50/50 p-4 rounded-xl border border-green-100 flex flex-col items-center justify-center text-center">
                  <div className="text-2xl font-bold text-green-700">
                    {sekolah.diterima || 0}
                  </div>
                  <div className="text-[10px] uppercase font-bold text-green-500 mt-1">
                    Diterima
                  </div>
                </div>
                <div className="bg-red-50/50 p-4 rounded-xl border border-red-100 flex flex-col items-center justify-center text-center">
                  <div className="text-2xl font-bold text-red-700">
                    {sekolah.ditolak || 0}
                  </div>
                  <div className="text-[10px] uppercase font-bold text-red-500 mt-1">
                    Ditolak
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right - Quota */}
          <div className="border rounded-xl p-6 space-y-4">
            <h3 className="text-lg font-semibold">Kuota Penerimaan</h3>

            <div className="p-4 bg-slate-100 rounded-lg">
              <p className="text-sm text-muted-foreground">Total Kuota</p>
              <p className="text-2xl font-bold">{totalKuota}</p>
            </div>

            <div className="space-y-5">
              {sekolah.jalur_quotas && sekolah.jalur_quotas.length > 0 ? (
                sekolah.jalur_quotas.map((jq, idx) => {
                  const percentage =
                    jq.kuota > 0 ? (jq.terisi / jq.kuota) * 100 : 0;
                  return (
                    <div key={`${jq.idjalur}-${idx}`} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-700">
                          {jq.nama_jalur}
                        </span>
                        <div className="text-right">
                          <span className="text-xs font-bold text-blue-600">
                            {jq.terisi || 0} / {jq.kuota || 0}
                          </span>
                          <span className="text-[10px] text-muted-foreground ml-1">
                            Siswa
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${percentage >= 90 ? "bg-red-500" : percentage >= 70 ? "bg-emerald-500" : "bg-blue-500"}`}
                          style={{ width: `${Math.min(percentage, 100)}%` }}
                        />
                      </div>
                      <div className="flex justify-between items-center">
                        <p className="text-[9px] text-muted-foreground uppercase font-bold">
                          Kapasitas Terisi
                        </p>
                        <p className="text-[9px] font-bold text-slate-500">
                          {Math.round(percentage)}%
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-muted-foreground text-center py-4 italic">
                  Data kuota jalur belum tersedia untuk sekolah ini.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Map */}
        {sekolah.lat && sekolah.long && (
          <div className="border rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-4">Lokasi Sekolah</h3>
            <div className="h-[700px] rounded-lg overflow-hidden border">
              <GoogleMap
                lat={sekolah.lat}
                lng={sekolah.long}
                zoom={16}
                markerTitle={sekolah.nama_sekolah}
              />
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
