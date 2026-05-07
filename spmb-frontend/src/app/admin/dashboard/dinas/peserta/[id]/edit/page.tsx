"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft,
  Save,
  User,
  Phone,
  MapPin,
  IdCard,
  School,
  Eye,
  ShieldAlert,
  Users,
  Compass,
  BadgeCheck,
  CheckCircle,
  XCircle,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import PrestasiInputDisplay from "@/components/admin/PrestasiInputDisplay";

export const dynamic = "force-dynamic";

const fieldCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all";

type SchoolOption = {
  id: number;
  nama_sekolah: string;
  npsn: string;
  jenjang: string;
};

type FormData = {
  full_name: string;
  nama_panggilan: string;
  phone: string;
  email: string;
  address: string;
  nisn: string;
  tanggal_lahir: string;
  tempat_lahir: string;
  jenis_kelamin: string;
  idagama: number;
  idkelurahan: number;
  lat: number;
  long: number;
  asal_sekolah: string;
  kurang_mampu: number;
  desil: number;
  khusus: number;
  keterangan_khusus: string;
  nama_ayah: string;
  nik_ayah: string;
  pekerjaan_ayah: number;
  pendidikan_ayah: number;
  no_hp_ayah: string;
  alamat_ayah: string;
  nama_ibu: string;
  nik_ibu: string;
  pekerjaan_ibu: number;
  pendidikan_ibu: number;
  no_hp_ibu: string;
  alamat_ibu: string;
  status_ayah: string;
  status_ibu: string;
  kota: string;
  provinsi: string;
  alamat_no_hp: string;
  status_berkas: string;
  catatan_berkas: string;
  complete_datadiri: number;
  complete_perwalian: number;
  complete_berkas: number;
  idjalur: number;
  idsekolah1: number;
  idsekolah2: number;
  idsekolah3: number;
  accepted_school_id: number;
  accepted_jalur_id: number;
  kip: string;
  pkh: string;
  transportasi: number;
  kk_url: string;
  akte_url: string;
  kip_url: string;
  pkh_url: string;
  kurang_mampu_url: string;
  raport_url: string;
  skl_url: string;
  sertifikat_prestasi: string;
  nilai_rapor_avg: number;
  skor_akademik: number;
  skor_non_akademik: number;
  skor_tka: number;
  total_skor_prestasi: number;
  prestasi_items_json: string;
};

type DocumentField = {
  key: keyof Pick<
    FormData,
    | "kk_url"
    | "akte_url"
    | "kip_url"
    | "pkh_url"
    | "kurang_mampu_url"
    | "raport_url"
    | "skl_url"
    | "sertifikat_prestasi"
  >;
  label: string;
};

const documentFields: DocumentField[] = [
  { key: "kk_url", label: "Kartu Keluarga" },
  { key: "akte_url", label: "Akte Kelahiran" },
  { key: "kip_url", label: "KIP" },
  { key: "pkh_url", label: "PKH" },
  { key: "kurang_mampu_url", label: "Surat Keterangan Miskin" },
  { key: "raport_url", label: "Raport" },
  { key: "skl_url", label: "Ijazah / SKL" },
  { key: "sertifikat_prestasi", label: "Sertifikat Prestasi" },
];

export default function EditParticipantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { token } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [participantName, setParticipantName] = useState("");
  const [participantFound, setParticipantFound] = useState(false);
  const [jenjang, setJenjang] = useState<string | null>(null);
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [jalurs, setJalurs] = useState<{ idjalur: number; nama_jalur: string; jenjang: string }[]>([]);
  const [agamas, setAgamas] = useState<{ idagama: number; nama_agama: string }[]>([]);
  const [kelurahans, setKelurahans] = useState<{ idkelurahan: number; namekelurahan: string }[]>([]);
  const [pekerjaans, setPekerjaans] = useState<{ idpekerjaan: number; nama_pekerjaan: string }[]>([]);
  const [pendidikans, setPendidikans] = useState<{ idpendidikan: number; nama_pendidikan: string }[]>([]);

  const [formData, setFormData] = useState<FormData>({
    full_name: "",
    nama_panggilan: "",
    phone: "",
    email: "",
    address: "",
    nisn: "",
    tanggal_lahir: "",
    tempat_lahir: "",
    jenis_kelamin: "L",
    idagama: 0,
    idkelurahan: 0,
    lat: 0,
    long: 0,
    asal_sekolah: "",
    kurang_mampu: 0,
    desil: 0,
    khusus: 0,
    keterangan_khusus: "",
    nama_ayah: "",
    nik_ayah: "",
    pekerjaan_ayah: 0,
    pendidikan_ayah: 0,
    no_hp_ayah: "",
    alamat_ayah: "",
    nama_ibu: "",
    nik_ibu: "",
    pekerjaan_ibu: 0,
    pendidikan_ibu: 0,
    no_hp_ibu: "",
    alamat_ibu: "",
    alamat_no_hp: "",
    status_berkas: "PENDING",
    catatan_berkas: "",
    complete_datadiri: 0,
    complete_perwalian: 0,
    complete_berkas: 0,
    idjalur: 0,
    idsekolah1: 0,
    idsekolah2: 0,
    idsekolah3: 0,
    accepted_school_id: 0,
    accepted_jalur_id: 0,
    kip: "",
    pkh: "",
    transportasi: 0,
    kota: "",
    provinsi: "",
    status_ayah: "",
    status_ibu: "",
    kk_url: "",
    akte_url: "",
    kip_url: "",
    pkh_url: "",
    kurang_mampu_url: "",
    raport_url: "",
    skl_url: "",
    sertifikat_prestasi: "",
    nilai_rapor_avg: 0,
    skor_akademik: 0,
    skor_non_akademik: 0,
    skor_tka: 0,
    total_skor_prestasi: 0,
    prestasi_items_json: "",
  });

  useEffect(() => {
    if (token && id) {
      void fetchDetail();
      void fetchMasterData();
    }
  }, [token, id]);

  const fetchMasterData = async () => {
    try {
      const [jRes, sRes, aRes, kRes, pkRes, pdRes] = await Promise.all([
        fetch(getApiUrl("api/v1/info/jalur")),
        fetch(getApiUrl("api/v1/sekolah")),
        fetch(getApiUrl("api/v1/info/agama")),
        fetch(getApiUrl("api/v1/info/kelurahan")),
        fetch(getApiUrl("api/v1/info/pekerjaan")),
        fetch(getApiUrl("api/v1/info/pendidikan")),
      ]);

      if (jRes.ok) setJalurs((await jRes.json()).data || []);
      if (sRes.ok) setSchools((await sRes.json()).data || []);
      if (aRes.ok) setAgamas((await aRes.json()).data || []);
      if (kRes.ok) setKelurahans((await kRes.json()).data || []);
      if (pkRes.ok) setPekerjaans((await pkRes.json()).data || []);
      if (pdRes.ok) setPendidikans((await pdRes.json()).data || []);
    } catch (err) {
      console.error("Error fetching master data:", err);
    }
  };

  const fetchDetail = async () => {
    try {
      const res = await fetch(getApiUrl(`api/v1/admin/dinas/peserta/${id}/detail`), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        setParticipantFound(false);
        throw new Error("Gagal mengambil detail peserta");
      }

      const data = await res.json();
      const p = data.data;
      if (!p) {
        setParticipantFound(false);
        throw new Error("Data peserta tidak ditemukan");
      }

      setParticipantFound(true);
      setParticipantName(p.nama_lengkap || p.nama || p.full_name || `Peserta #${id}`);
      setJenjang(p.jenjang || null);
      setFormData({
        full_name: p.nama_lengkap || p.nama || p.full_name || "",
        nama_panggilan: p.nama_panggilan || "",
        phone: p.no_hp || "",
        email: p.email || "",
        address: p.alamat || "",
        nisn: p.nisn || "",
        tanggal_lahir: p.tanggal_lahir ? p.tanggal_lahir.substring(0, 10) : "",
        tempat_lahir: p.tempat_lahir || "",
        jenis_kelamin: p.jenis_kelamin || "L",
        idagama: Number(p.idagama) || 0,
        idkelurahan: Number(p.idkelurahan) || 0,
        lat: Number(p.lat) || 0,
        long: Number(p.long) || 0,
        asal_sekolah: p.asal_sekolah || "",
        kurang_mampu: Number(p.kurang_mampu) || 0,
        desil: Number(p.desil) || 0,
        khusus: Number(p.khusus) || 0,
        keterangan_khusus: p.keterangan_khusus || "",
        nama_ayah: p.nama_ayah || "",
        nik_ayah: p.nik_ayah || "",
        status_ayah: p.status_ayah || "hidup",
        pekerjaan_ayah: Number(p.pekerjaan_ayah) || 0,
        pendidikan_ayah: Number(p.pendidikan_ayah) || 0,
        no_hp_ayah: p.no_hp_ayah || "",
        alamat_ayah: p.alamat_ayah || "",
        nama_ibu: p.nama_ibu || "",
        nik_ibu: p.nik_ibu || "",
        status_ibu: p.status_ibu || "hidup",
        pekerjaan_ibu: Number(p.pekerjaan_ibu) || 0,
        pendidikan_ibu: Number(p.pendidikan_ibu) || 0,
        no_hp_ibu: p.no_hp_ibu || "",
        alamat_ibu: p.alamat_ibu || "",
        kota: p.kota || "",
        provinsi: p.provinsi || "",
        alamat_no_hp: p.alamat_no_hp || "",
        status_berkas: p.status_berkas || "PENDING",
        catatan_berkas: p.catatan_berkas || "",
        complete_datadiri: Number(p.complete_datadiri) || 0,
        complete_perwalian: Number(p.complete_perwalian) || 0,
        complete_berkas: Number(p.complete_berkas) || 0,
        idjalur: Number(p.idjalur_applied || p.idjalur) || 0,
        idsekolah1: Number(p.idsekolah1) || 0,
        idsekolah2: Number(p.idsekolah2) || 0,
        idsekolah3: Number(p.idsekolah3) || 0,
        accepted_school_id: Number(p.accepted_school_id) || 0,
        accepted_jalur_id: Number(p.accepted_jalur_id) || 0,
        kip: p.kip || "",
        pkh: p.pkh || "",
        transportasi: Number(p.transportasi) || 0,
        kk_url: p.kk_url || "",
        akte_url: p.akte_url || "",
        kip_url: p.kip_url || "",
        pkh_url: p.pkh_url || "",
        kurang_mampu_url: p.kurang_mampu_url || "",
        raport_url: p.raport_url || "",
        skl_url: p.skl_url || "",
        sertifikat_prestasi: p.sertifikat_prestasi || "",
        nilai_rapor_avg: Number(p.nilai_rapor_avg) || 0,
        skor_akademik: Number(p.skor_akademik) || 0,
        skor_non_akademik: Number(p.skor_non_akademik) || 0,
        skor_tka: Number(p.skor_tka) || 0,
        total_skor_prestasi: Number(p.total_skor_prestasi) || 0,
        prestasi_items_json: p.prestasi_items_json || "",
      });
    } catch (err) {
      console.error("Error fetching detail:", err);
      setParticipantFound(false);
      toast.error("Gagal mengambil detail peserta");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateItemStatus = (idx: number, status: string) => {
    try {
      const items = JSON.parse(formData.prestasi_items_json || "[]");
      let reason = "";
      
      if (status === 'REJECTED') {
        const input = prompt("Masukkan alasan penolakan (Wajib):");
        if (!input) return;
        reason = input;
      } else {
        const confirmVerify = confirm("Verifikasi prestasi ini?");
        if (!confirmVerify) return;
      }

      items[idx] = { 
        ...items[idx], 
        status: status,
        catatan: reason || items[idx].catatan || ""
      };
      
      setFormData(prev => ({
        ...prev,
        prestasi_items_json: JSON.stringify(items)
      }));
      
      toast.info(`Status prestasi diperbarui ke ${status}. Jangan lupa klik Simpan Perubahan.`);
    } catch (e) {
      console.error("Error updating item status:", e);
      toast.error("Gagal memperbarui status item");
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value } as FormData;
      const nextValue = Number(value);
      if (name === "idsekolah1" && nextValue !== 0 && nextValue === Number(prev.idsekolah2)) {
        next.idsekolah2 = 0;
      }
      if (name === "idsekolah2" && nextValue !== 0 && nextValue === Number(prev.idsekolah1)) {
        next.idsekolah1 = 0;
      }
      return next;
    });
  };

  const handleCheckbox = (
    field: keyof Pick<FormData, "complete_datadiri" | "complete_perwalian" | "complete_berkas">,
    checked: boolean,
  ) => {
    setFormData((prev) => ({ ...prev, [field]: checked ? 1 : 0 }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...formData,
        idagama: Number(formData.idagama),
        idkelurahan: Number(formData.idkelurahan),
        lat: Number(formData.lat) || 0,
        long: Number(formData.long) || 0,
        kurang_mampu: Number(formData.kurang_mampu),
        desil: Number(formData.desil),
        khusus: Number(formData.khusus),
        pekerjaan_ayah: Number(formData.pekerjaan_ayah),
        pendidikan_ayah: Number(formData.pendidikan_ayah),
        pekerjaan_ibu: Number(formData.pekerjaan_ibu),
        pendidikan_ibu: Number(formData.pendidikan_ibu),
        idjalur: Number(formData.idjalur),
        idsekolah1: Number(formData.idsekolah1),
        idsekolah2: Number(formData.idsekolah2),
        idsekolah3: Number(formData.idsekolah3),
        accepted_school_id: Number(formData.accepted_school_id),
        accepted_jalur_id: Number(formData.accepted_jalur_id),
        complete_datadiri: Number(formData.complete_datadiri),
        complete_perwalian: Number(formData.complete_perwalian),
        complete_berkas: Number(formData.complete_berkas),
        transportasi: Number(formData.transportasi),
        nilai_rapor_avg: Number(formData.nilai_rapor_avg) || 0,
        skor_akademik: Number(formData.skor_akademik) || 0,
        skor_non_akademik: Number(formData.skor_non_akademik) || 0,
        skor_tka: Number(formData.skor_tka) || 0,
        total_skor_prestasi: Number(formData.total_skor_prestasi) || 0,
      };

      const res = await fetch(getApiUrl(`api/v1/admin/dinas/peserta/${id}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status) {
        toast.success("Data peserta berhasil diperbarui");
        router.push(`/admin/dashboard/dinas/peserta/${id}`);
        return;
      }

      toast.error(data.message || "Gagal memperbarui data peserta");
    } catch (err) {
      console.error("Update participant error:", err);
      toast.error("Terjadi kesalahan saat menyimpan data");
    } finally {
      setSaving(false);
    }
  };

  const schoolOptions = schools.filter((s) => !jenjang || s.jenjang === jenjang);
  const filteredJalurs = jalurs.filter((j) => !jenjang || j.jenjang === jenjang);
  const statusLabel = (formData.status_berkas || "PENDING").toUpperCase();
  const statusBadgeMap: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-700",
    TERVERIFIKASI: "bg-blue-100 text-blue-700",
    DITERIMA: "bg-emerald-100 text-emerald-700",
    DITOLAK: "bg-rose-100 text-rose-700",
    REVISI: "bg-orange-100 text-orange-700",
  };
  const statusBadge = statusBadgeMap[statusLabel] || "bg-slate-100 text-slate-700";

  if (loading) {
    return (
      <AdminLayout title="Edit Peserta" description="Memuat data...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </AdminLayout>
    );
  }

  if (!participantFound) {
    return (
      <AdminLayout title="Edit Peserta" description="Data tidak ditemukan">
        <div className="mx-auto max-w-2xl rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <ShieldAlert className="mx-auto mb-4 h-16 w-16 text-slate-200" />
          <h1 className="text-2xl font-black text-slate-900">Peserta Tidak Ditemukan</h1>
          <p className="mt-2 text-sm text-slate-500">Pastikan data peserta masih tersedia.</p>
          <Button onClick={() => router.back()} className="mt-6 rounded-xl font-bold">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali
          </Button>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Edit Peserta" description={`Ubah data untuk ${participantName}`}>
      <div className="mb-6">
        <Button variant="ghost" onClick={() => router.back()} className="pl-0">
          <ArrowLeft className="mr-2 h-4 w-4" /> Batal
        </Button>
      </div>

      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 p-6 text-white shadow-xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.35em] text-blue-200">Edit Data Peserta Dinas</p>
              <h1 className="mt-2 text-3xl font-black">{participantName}</h1>
              <p className="mt-2 text-sm text-slate-300">
                Jalur, pilihan sekolah, kelulusan, dan berkas peserta dapat diperbarui dari sini.
              </p>
            </div>
            <div className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-black uppercase ${statusBadge}`}>
              <BadgeCheck className="h-4 w-4" />
              {statusLabel}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
              <User className="h-5 w-5 text-blue-600" />
              Identitas Peserta
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1 md:col-span-2">
                <Label htmlFor="full_name">Nama Lengkap</Label>
                <Input id="full_name" name="full_name" value={formData.full_name} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nama_panggilan">Nama Panggilan</Label>
                <Input id="nama_panggilan" name="nama_panggilan" value={formData.nama_panggilan} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="jenis_kelamin">Jenis Kelamin</Label>
                <select id="jenis_kelamin" name="jenis_kelamin" value={formData.jenis_kelamin} onChange={handleChange} className={fieldCls}>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="tempat_lahir">Tempat Lahir</Label>
                <Input id="tempat_lahir" name="tempat_lahir" value={formData.tempat_lahir} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tanggal_lahir">Tanggal Lahir</Label>
                <Input id="tanggal_lahir" name="tanggal_lahir" type="date" value={formData.tanggal_lahir} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nisn">NISN</Label>
                <Input id="nisn" name="nisn" value={formData.nisn} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="idagama">Agama</Label>
                <select id="idagama" name="idagama" value={formData.idagama} onChange={handleChange} className={fieldCls}>
                  <option value={0}>-- Pilih Agama --</option>
                  {agamas.map((a) => (
                    <option key={a.idagama} value={a.idagama}>
                      {a.nama_agama}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="asal_sekolah">Asal Sekolah</Label>
                <Input id="asal_sekolah" name="asal_sekolah" value={formData.asal_sekolah} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label htmlFor="khusus">Kebutuhan Khusus</Label>
                <select id="khusus" name="khusus" value={formData.khusus} onChange={handleChange} className={fieldCls}>
                  <option value={0}>Tidak Ada</option>
                  <option value={1}>Ada (Disabilitas / Khusus)</option>
                </select>
              </div>
              {Number(formData.khusus) === 1 && (
                <div className="space-y-1 md:col-span-2">
                  <Label htmlFor="keterangan_khusus">Keterangan Khusus</Label>
                  <Input id="keterangan_khusus" name="keterangan_khusus" value={formData.keterangan_khusus} onChange={handleChange} className={fieldCls} />
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
              <MapPin className="h-5 w-5 text-emerald-600" />
              Alamat, Desil, dan Bantuan
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1 md:col-span-2">
                <Label htmlFor="address">Alamat Lengkap</Label>
                <Textarea id="address" name="address" value={formData.address} onChange={handleChange} className="min-h-[88px] rounded-xl" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="idkelurahan">Kelurahan</Label>
                <select id="idkelurahan" name="idkelurahan" value={formData.idkelurahan} onChange={handleChange} className={fieldCls}>
                  <option value={0}>-- Pilih Kelurahan --</option>
                  {kelurahans.map((k) => (
                    <option key={k.idkelurahan} value={k.idkelurahan}>
                      {k.namekelurahan}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="kota">Kota / Kabupaten</Label>
                <Input id="kota" name="kota" value={formData.kota} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="provinsi">Provinsi</Label>
                <Input id="provinsi" name="provinsi" value={formData.provinsi} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="desil">Desil DTSEN</Label>
                <select id="desil" name="desil" value={formData.desil} onChange={handleChange} className={fieldCls}>
                  <option value={0}>-- Pilih Desil --</option>
                  <option value={1}>Desil 1</option>
                  <option value={2}>Desil 2</option>
                  <option value={3}>Desil 3</option>
                  <option value={4}>Desil 4</option>
                  <option value={5}>Desil 5</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="kurang_mampu">Status Ekonomi</Label>
                <select id="kurang_mampu" name="kurang_mampu" value={formData.kurang_mampu} onChange={handleChange} className={fieldCls}>
                  <option value={0}>Mampu</option>
                  <option value={1}>Kurang Mampu</option>
                </select>
              </div>
              {Number(formData.kurang_mampu) === 1 && (
                <>
                  <div className="space-y-1">
                    <Label htmlFor="kip">Nomor KIP</Label>
                    <Input id="kip" name="kip" value={formData.kip} onChange={handleChange} className={fieldCls} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pkh">Nomor PKH</Label>
                    <Input id="pkh" name="pkh" value={formData.pkh} onChange={handleChange} className={fieldCls} />
                  </div>
                </>
              )}
              <div className="space-y-1">
                <Label htmlFor="transportasi">Transportasi</Label>
                <select id="transportasi" name="transportasi" value={formData.transportasi} onChange={handleChange} className={fieldCls}>
                  <option value={0}>-- Pilih Transportasi --</option>
                  <option value={1}>Jalan Kaki</option>
                  <option value={2}>Sepeda</option>
                  <option value={3}>Sepeda Motor</option>
                  <option value={4}>Mobil Pribadi</option>
                  <option value={5}>Antar Jemput / Ojek</option>
                  <option value={6}>Angkutan Umum</option>
                  <option value={7}>Lainnya</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="lat">Latitude</Label>
                <Input id="lat" name="lat" type="number" step="any" value={formData.lat} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="long">Longitude</Label>
                <Input id="long" name="long" type="number" step="any" value={formData.long} onChange={handleChange} className={fieldCls} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
              <Users className="h-5 w-5 text-indigo-600" />
              Data Orang Tua
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-4 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <h3 className="text-sm font-black uppercase tracking-wide text-slate-500">Ayah</h3>
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="nama_ayah">Nama Ayah</Label>
                    <Input id="nama_ayah" name="nama_ayah" value={formData.nama_ayah} onChange={handleChange} className={fieldCls} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="status_ayah">Status Ayah</Label>
                    <select id="status_ayah" name="status_ayah" value={formData.status_ayah} onChange={handleChange} className={fieldCls}>
                      <option value="hidup">Hidup</option>
                      <option value="meninggal">Meninggal</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="nik_ayah">NIK Ayah</Label>
                    <Input id="nik_ayah" name="nik_ayah" value={formData.nik_ayah} onChange={handleChange} className={fieldCls} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pekerjaan_ayah">Pekerjaan Ayah</Label>
                    <select id="pekerjaan_ayah" name="pekerjaan_ayah" value={formData.pekerjaan_ayah} onChange={handleChange} className={fieldCls}>
                      <option value={0}>-- Pilih Pekerjaan --</option>
                      {pekerjaans.map((p) => (
                        <option key={p.idpekerjaan} value={p.idpekerjaan}>
                          {p.nama_pekerjaan}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pendidikan_ayah">Pendidikan Ayah</Label>
                    <select id="pendidikan_ayah" name="pendidikan_ayah" value={formData.pendidikan_ayah} onChange={handleChange} className={fieldCls}>
                      <option value={0}>-- Pilih Pendidikan --</option>
                      {pendidikans.map((p) => (
                        <option key={p.idpendidikan} value={p.idpendidikan}>
                          {p.nama_pendidikan}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="no_hp_ayah">No. HP Ayah</Label>
                    <Input id="no_hp_ayah" name="no_hp_ayah" value={formData.no_hp_ayah} onChange={handleChange} className={fieldCls} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="alamat_ayah">Alamat Ayah</Label>
                    <Input id="alamat_ayah" name="alamat_ayah" value={formData.alamat_ayah} onChange={handleChange} className={fieldCls} />
                  </div>
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <h3 className="text-sm font-black uppercase tracking-wide text-slate-500">Ibu</h3>
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="nama_ibu">Nama Ibu</Label>
                    <Input id="nama_ibu" name="nama_ibu" value={formData.nama_ibu} onChange={handleChange} className={fieldCls} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="status_ibu">Status Ibu</Label>
                    <select id="status_ibu" name="status_ibu" value={formData.status_ibu} onChange={handleChange} className={fieldCls}>
                      <option value="hidup">Hidup</option>
                      <option value="meninggal">Meninggal</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="nik_ibu">NIK Ibu</Label>
                    <Input id="nik_ibu" name="nik_ibu" value={formData.nik_ibu} onChange={handleChange} className={fieldCls} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pekerjaan_ibu">Pekerjaan Ibu</Label>
                    <select id="pekerjaan_ibu" name="pekerjaan_ibu" value={formData.pekerjaan_ibu} onChange={handleChange} className={fieldCls}>
                      <option value={0}>-- Pilih Pekerjaan --</option>
                      {pekerjaans.map((p) => (
                        <option key={p.idpekerjaan} value={p.idpekerjaan}>
                          {p.nama_pekerjaan}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pendidikan_ibu">Pendidikan Ibu</Label>
                    <select id="pendidikan_ibu" name="pendidikan_ibu" value={formData.pendidikan_ibu} onChange={handleChange} className={fieldCls}>
                      <option value={0}>-- Pilih Pendidikan --</option>
                      {pendidikans.map((p) => (
                        <option key={p.idpendidikan} value={p.idpendidikan}>
                          {p.nama_pendidikan}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="no_hp_ibu">No. HP Ibu</Label>
                    <Input id="no_hp_ibu" name="no_hp_ibu" value={formData.no_hp_ibu} onChange={handleChange} className={fieldCls} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="alamat_ibu">Alamat Ibu</Label>
                    <Input id="alamat_ibu" name="alamat_ibu" value={formData.alamat_ibu} onChange={handleChange} className={fieldCls} />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
              <Phone className="h-5 w-5 text-emerald-600" />
              Kontak Darurat
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="phone">No. HP Aktif / WA</Label>
                <Input id="phone" name="phone" value={formData.phone} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="alamat_no_hp">Nama Pemilik No. HP</Label>
                <Input id="alamat_no_hp" name="alamat_no_hp" value={formData.alamat_no_hp} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" name="email" value={formData.email} onChange={handleChange} className={fieldCls} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
              <School className="h-5 w-5 text-blue-600" />
              Status, Validasi, dan Kelengkapan
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="status_berkas">Status Berkas</Label>
                <select id="status_berkas" name="status_berkas" value={formData.status_berkas} onChange={handleChange} className={fieldCls}>
                  <option value="PENDING">PENDING</option>
                  <option value="TERVERIFIKASI">TERVERIFIKASI</option>
                  <option value="DITERIMA">DITERIMA</option>
                  <option value="REVISI">REVISI</option>
                  <option value="DITOLAK">DITOLAK</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="catatan_berkas">Catatan Verifikator</Label>
                <Textarea id="catatan_berkas" name="catatan_berkas" value={formData.catatan_berkas} onChange={handleChange} className="min-h-[88px] rounded-xl" placeholder="Alasan revisi atau penolakan..." />
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <p className="mb-3 text-sm font-bold text-slate-700">Tandai Kelengkapan Data</p>
              <div className="flex flex-wrap gap-4">
                {[
                  { key: "complete_datadiri", label: "Data Diri" },
                  { key: "complete_perwalian", label: "Data Perwalian" },
                  { key: "complete_berkas", label: "Upload Berkas" },
                ].map(({ key, label }) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2 select-none">
                    <input
                      type="checkbox"
                      checked={formData[key as "complete_datadiri" | "complete_perwalian" | "complete_berkas"] === 1}
                      onChange={(e) => handleCheckbox(key as "complete_datadiri" | "complete_perwalian" | "complete_berkas", e.target.checked)}
                      className="h-4 w-4 rounded accent-blue-600"
                    />
                    <span className="text-sm text-slate-700">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
              <BadgeCheck className="h-5 w-5 text-amber-600" />
              Skor Jalur Prestasi
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="nilai_rapor_avg">Rata-rata Rapor</Label>
                <Input id="nilai_rapor_avg" name="nilai_rapor_avg" type="number" step="0.01" value={formData.nilai_rapor_avg} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="skor_akademik">Skor Akademik</Label>
                <Input id="skor_akademik" name="skor_akademik" type="number" value={formData.skor_akademik} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="skor_non_akademik">Skor Non-Akademik</Label>
                <Input id="skor_non_akademik" name="skor_non_akademik" type="number" value={formData.skor_non_akademik} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="skor_tka">Skor TKA / Hafidz</Label>
                <Input id="skor_tka" name="skor_tka" type="number" value={formData.skor_tka} onChange={handleChange} className={fieldCls} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="total_skor_prestasi">Total Skor Akhir</Label>
                <Input id="total_skor_prestasi" name="total_skor_prestasi" type="number" step="0.01" value={formData.total_skor_prestasi} onChange={handleChange} className={fieldCls} />
              </div>
            </div>
            <p className="mt-4 text-[10px] text-slate-400 italic">
              * Nilai ini akan digunakan langsung dalam pemeringkatan jalur prestasi.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
              <Compass className="h-5 w-5 text-purple-600" />
              Pilihan Jalur dan Sekolah
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1 md:col-span-2">
                <Label htmlFor="idjalur">Jalur Pendaftaran</Label>
                <select id="idjalur" name="idjalur" value={formData.idjalur} onChange={handleChange} className={fieldCls}>
                  <option value={0}>-- Pilih Jalur --</option>
                  {filteredJalurs.map((j) => (
                    <option key={j.idjalur} value={j.idjalur}>
                      {j.nama_jalur}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="idsekolah1">Pilihan Sekolah 1</Label>
                <select id="idsekolah1" name="idsekolah1" value={formData.idsekolah1} onChange={handleChange} className={fieldCls}>
                  <option value={0}>-- Pilih Sekolah --</option>
                  {schoolOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.jenjang}] {s.nama_sekolah}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="idsekolah2">Pilihan Sekolah 2</Label>
                <select id="idsekolah2" name="idsekolah2" value={formData.idsekolah2} onChange={handleChange} className={fieldCls}>
                  <option value={0}>-- Pilih Sekolah --</option>
                  {schoolOptions
                    .filter((s) => Number(s.id) !== Number(formData.idsekolah1))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.jenjang}] {s.nama_sekolah}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/30 p-4">
              <p className="mb-3 text-sm font-black text-emerald-800">Penetapan Kelulusan</p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="accepted_school_id">Diterima di Sekolah</Label>
                  <select id="accepted_school_id" name="accepted_school_id" value={formData.accepted_school_id} onChange={handleChange} className={`${fieldCls} border-emerald-200 bg-emerald-50/20`}>
                    <option value={0}>-- Pilih Sekolah Diterima --</option>
                    {schoolOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.jenjang}] {s.nama_sekolah}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="accepted_jalur_id">Diterima di Jalur</Label>
                  <select id="accepted_jalur_id" name="accepted_jalur_id" value={formData.accepted_jalur_id} onChange={handleChange} className={`${fieldCls} border-emerald-200 bg-emerald-50/20`}>
                    <option value={0}>-- Pilih Jalur Diterima --</option>
                    {filteredJalurs.map((j) => (
                      <option key={j.idjalur} value={j.idjalur}>
                        {j.nama_jalur}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
              <IdCard className="h-5 w-5 text-emerald-600" />
              Berkas Digital Peserta
            </h2>
            <p className="mb-4 text-xs italic text-slate-500">
              Tautan berkas bisa diubah di sini. Perubahan akan ikut terbaca di sisi siswa dan halaman verifikasi lain.
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {documentFields.map((doc) => {
                const value = formData[doc.key];
                return (
                  <div key={doc.key} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <p className="text-sm font-black uppercase tracking-wide text-slate-700">{doc.label}</p>
                      {value ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 rounded-full px-3 text-xs font-bold text-blue-600 hover:bg-blue-50"
                          onClick={() => window.open(value, "_blank")}
                        >
                          <Eye className="mr-1 h-3.5 w-3.5" />
                          Buka
                        </Button>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Kosong</span>
                      )}
                    </div>
                    <Input
                      value={value}
                      onChange={handleChange}
                      name={doc.key}
                      placeholder={`Tempel tautan ${doc.label.toLowerCase()}`}
                      className={fieldCls}
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {formData.prestasi_items_json && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-black text-slate-900">
                <BadgeCheck className="h-5 w-5 text-indigo-600" />
                Rincian Prestasi & Skor (Otomatis)
              </h2>
              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 font-black uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">Nama Sertifikat</th>
                      <th className="px-4 py-3">Jenis/Tingkat</th>
                      <th className="px-4 py-3">Kategori/Juara</th>
                      <th className="px-4 py-3">Status/Aksi</th>
                      <th className="px-4 py-3 text-right">Skor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      try {
                        const items = JSON.parse(formData.prestasi_items_json);
                        if (!Array.isArray(items)) return null;
                        return items.map((it: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3 font-bold text-slate-900">
                              {it.nama || "Tanpa Nama"}
                              {it.file_url && (
                                <a href={getApiUrl(it.file_url)} target="_blank" className="ml-2 text-blue-600 hover:underline">
                                  [Lihat Berkas]
                                </a>
                              )}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              <span className="capitalize">{it.jenis_prestasi}</span> / <span className="capitalize">{it.tingkat_prestasi}</span>
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              <span className="capitalize">{it.kategori_prestasi || it.kategori_tka}</span> / <span className="capitalize">{it.jenis_juara}</span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {it.status === 'REJECTED' ? (
                                  <Badge variant="destructive" className="text-[9px]">DITOLAK</Badge>
                                ) : it.status === 'VERIFIED' ? (
                                  <Badge className="bg-emerald-500 text-[9px]">VALID</Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[9px] opacity-50">PENDING</Badge>
                                )}
                                
                                <div className="flex items-center gap-1 border-l pl-2 border-slate-200">
                                   <button 
                                     type="button" 
                                     onClick={() => handleUpdateItemStatus(idx, 'VERIFIED')}
                                     title="Verifikasi"
                                     className="p-1 rounded-md hover:bg-emerald-50 text-emerald-600 transition-colors"
                                   >
                                     <CheckCircle className="h-4 w-4" />
                                   </button>
                                   <button 
                                     type="button"
                                     onClick={() => handleUpdateItemStatus(idx, 'REJECTED')}
                                     title="Tolak"
                                     className="p-1 rounded-md hover:bg-red-50 text-red-600 transition-colors"
                                   >
                                     <XCircle className="h-4 w-4" />
                                   </button>
                                </div>
                              </div>
                              {it.catatan && (
                                <p className="mt-1 text-[9px] font-bold text-red-500 bg-red-50 p-1 rounded border border-red-100">
                                  ALASAN: {it.catatan}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-black text-indigo-600">{it.nilai || 0}</td>
                          </tr>
                        ));
                      } catch (e) {
                        return <tr><td colSpan={4} className="px-4 py-3 text-slate-400">Data prestasi tidak dapat dibaca</td></tr>;
                      }
                    })()}
                  </tbody>
                  <tfoot className="bg-slate-50/50">
                    <tr className="font-bold border-t border-slate-200">
                      <td colSpan={4} className="px-4 py-3 text-right text-slate-500 uppercase tracking-widest">Total Skor Prestasi</td>
                      <td className="px-4 py-3 text-right text-base text-indigo-600">{formData.total_skor_prestasi}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="rounded-xl border border-slate-100 p-3 bg-blue-50/30">
                  <p className="text-[10px] font-black text-blue-500 uppercase">Skor Akademik</p>
                  <p className="text-lg font-black text-blue-700">{formData.skor_akademik}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-emerald-50/30">
                  <p className="text-[10px] font-black text-emerald-500 uppercase">Skor Non-Akad</p>
                  <p className="text-lg font-black text-emerald-700">{formData.skor_non_akademik}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-purple-50/30">
                  <p className="text-[10px] font-black text-purple-500 uppercase">Skor TKA</p>
                  <p className="text-lg font-black text-purple-700">{formData.skor_tka}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3 bg-slate-900 text-white">
                  <p className="text-[10px] font-black opacity-60 uppercase">Rata-rata Rapor</p>
                  <p className="text-lg font-black">{formData.nilai_rapor_avg}</p>
                </div>
              </div>
            </section>
          )}

          {/* Preview Pusat Prestasi */}
          <div className="mt-10 pt-10 border-t border-slate-200">
            <h3 className="text-xl font-black text-slate-900 mb-6 flex items-center gap-3">
              <Trophy className="h-6 w-6 text-indigo-600" />
              Pratinjau Pusat Prestasi Siswa
            </h3>
            <p className="text-sm text-slate-500 mb-6">
              Berikut adalah tampilan "Pusat Prestasi" yang akan dilihat oleh siswa dan admin lainnya berdasarkan data yang Anda simpan.
            </p>
            <PrestasiInputDisplay pesertaId={Number(id)} />
          </div>

          <div className="flex flex-col gap-3 pb-10 sm:flex-row">
            <Button type="submit" className="flex-1 bg-blue-600 hover:bg-blue-700" disabled={saving}>
              {saving ? <div className="mr-2 h-4 w-4 animate-spin rounded-full border-b-2 border-white" /> : <Save className="mr-2 h-4 w-4" />}
              Simpan Perubahan
            </Button>
            <Button type="button" variant="outline" onClick={() => router.back()}>
              Batal
            </Button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}
