"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/contexts/AuthContext";
import {
  Users,
  Baby,
  UserCheck,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Phone,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { normalizePhoneNumber } from "@/lib/utils";

// Schema validasi - Bypassed to make all fields optional system-wise
const perwalianSchema = z.any();
type PerwalianForm = any;

export default function PerwalianPage() {
  const { token, isAuthenticated } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PerwalianForm>({
    resolver: zodResolver(perwalianSchema),
    defaultValues: {
      status_ayah: "hidup",
      status_ibu: "hidup",
    }
  });

  const [pekerjaans, setPekerjaans] = useState<{ idpekerjaan: number; nama_pekerjaan: string }[]>([]);
  const [pendidikans, setPendidikans] = useState<{ idpendidikan: number; nama_pendidikan: string }[]>([]);
  const statusAyah = watch("status_ayah");
  const statusIbu = watch("status_ibu");

  useEffect(() => {
    if (statusAyah !== "meninggal") return;
    setValue("nama_ayah", "");
    setValue("nik_ayah", "");
    setValue("pekerjaan_ayah", 0);
    setValue("pendidikan_ayah", 0);
    setValue("no_hp_ayah", "");
    setValue("alamat_ayah", "");
  }, [setValue, statusAyah]);

  useEffect(() => {
    if (statusIbu !== "meninggal") return;
    setValue("nama_ibu", "");
    setValue("nik_ibu", "");
    setValue("pekerjaan_ibu", 0);
    setValue("pendidikan_ibu", 0);
    setValue("no_hp_ibu", "");
    setValue("alamat_ibu", "");
  }, [setValue, statusIbu]);

  useEffect(() => {
    const fetchData = async () => {
      if (!token) return;
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const result = await response.json();
          const data = result.data;
          const fields = [
            "nama_ayah", "nik_ayah", "status_ayah", "pekerjaan_ayah", "pendidikan_ayah", "no_hp_ayah", "alamat_ayah",
            "nama_ibu", "nik_ibu", "status_ibu", "pekerjaan_ibu", "pendidikan_ibu", "no_hp_ibu", "alamat_ibu",
            "no_hp", "alamat_no_hp"
          ];
          fields.forEach(f => setValue(f, data[f] || (f.includes('pekerjaan') || f.includes('pendidikan') ? 0 : "")));
          if (data.status_ayah) setValue("status_ayah", data.status_ayah);
          if (data.status_ibu) setValue("status_ibu", data.status_ibu);
        }
      } catch (error) { console.error("Error fetching profile:", error); }
      finally { setIsFetching(false); }
    };

    const fetchMasterData = async () => {
      try {
        const [pRes, eRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/info/pekerjaan`),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/info/pendidikan`),
        ]);
        if (pRes.ok) setPekerjaans((await pRes.json()).data || []);
        if (eRes.ok) setPendidikans((await eRes.json()).data || []);
      } catch (err) { console.error("Error master data:", err); }
    };

    if (isAuthenticated) { fetchData(); fetchMasterData(); }
  }, [isAuthenticated, token, setValue]);

  const onSubmit = async (data: PerwalianForm) => {
    setIsLoading(true);
    setMessage(null);
    try {
      // Normalize all phone numbers to international format (62xxx)
      const normalizedData = {
        ...data,
        no_hp_ayah: data.no_hp_ayah ? normalizePhoneNumber(data.no_hp_ayah) : "",
        no_hp_ibu: data.no_hp_ibu ? normalizePhoneNumber(data.no_hp_ibu) : "",
        no_hp: data.no_hp ? normalizePhoneNumber(data.no_hp) : "",
      };

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/perwalian`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(normalizedData),
      });
      const res = await response.json();
      if (response.ok) {
        toast.success("Berhasil menyimpan data!");
        setTimeout(() => {
          router.push("/dashboard/sekolah");
        }, 900);
      } else {
        throw new Error(res.message || "Gagal update data");
      }
    } catch (error: any) {
      toast.error(error.message || "Gagal menyimpan data");
    } finally { setIsLoading(false); }
  };

  if (isFetching) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12 px-4 sm:px-0">
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-purple-600 to-indigo-600 p-8 text-white shadow-xl">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <Users className="h-8 w-8" />
            <h1 className="text-3xl font-bold tracking-tight">Data Orang Tua / Wali</h1>
          </div>
          <p className="text-purple-100 opacity-90 text-lg">Lengkapi data orang tua atau wali sesuai dengan Kartu Keluarga (KK) atau Akte Kelahiran.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Section Ayah */}
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 shadow-sm border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4 mb-8 border-b border-slate-50 pb-6">
              <div className="h-12 w-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600"><UserCheck className="h-6 w-6" /></div>
              <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">Informasi Ayah</h3>
            </div>
            
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Nama Lengkap Ayah</label>
                <input {...register("nama_ayah")} className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-purple-500 outline-none" placeholder="Sesuai KK / Akte" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Status</label>
                  <select {...register("status_ayah")} className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl outline-none"><option value="hidup">Masih Hidup</option><option value="meninggal">Meninggal Dunia</option></select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">NIK Ayah</label>
                  <input {...register("nik_ayah")} maxLength={16} className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl outline-none" placeholder="16 Digit NIK" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Pekerjaan</label>
                  <select {...register("pekerjaan_ayah", { valueAsNumber: true })} className="w-full px-4 py-4 bg-slate-50 border-none rounded-2xl text-xs outline-none">
                    <option value="0">Pilih Pekerjaan</option>
                    {pekerjaans.map(p => <option key={p.idpekerjaan} value={p.idpekerjaan}>{p.nama_pekerjaan}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Pendidikan</label>
                  <select {...register("pendidikan_ayah", { valueAsNumber: true })} className="w-full px-4 py-4 bg-slate-50 border-none rounded-2xl text-xs outline-none">
                    <option value="0">Pilih Pendidikan</option>
                    {pendidikans.map(p => <option key={p.idpendidikan} value={p.idpendidikan}>{p.nama_pendidikan}</option>)}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Nomor HP / WhatsApp</label>
                <div className="relative"><Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" /><input {...register("no_hp_ayah")} className="w-full pl-12 pr-5 py-4 bg-slate-50 border-none rounded-2xl outline-none" placeholder="Contoh: 081234..." /></div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Alamat Domisili</label>
                <textarea {...register("alamat_ayah")} rows={3} className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl outline-none resize-none" placeholder="Alamat lengkap sesuai KK" />
              </div>
            </div>
          </div>

          {/* Section Ibu */}
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 shadow-sm border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4 mb-8 border-b border-slate-50 pb-6">
              <div className="h-12 w-12 rounded-2xl bg-pink-50 flex items-center justify-center text-pink-600"><Baby className="h-6 w-6" /></div>
              <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">Informasi Ibu</h3>
            </div>
            
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Nama Lengkap Ibu</label>
                <input {...register("nama_ibu")} className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-purple-500 outline-none" placeholder="Sesuai KK / Akte" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Status</label>
                  <select {...register("status_ibu")} className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl outline-none"><option value="hidup">Masih Hidup</option><option value="meninggal">Meninggal Dunia</option></select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">NIK Ibu</label>
                  <input {...register("nik_ibu")} maxLength={16} className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl outline-none" placeholder="16 Digit NIK" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Pekerjaan</label>
                  <select {...register("pekerjaan_ibu", { valueAsNumber: true })} className="w-full px-4 py-4 bg-slate-50 border-none rounded-2xl text-xs outline-none">
                    <option value="0">Pilih Pekerjaan</option>
                    {pekerjaans.map(p => <option key={p.idpekerjaan} value={p.idpekerjaan}>{p.nama_pekerjaan}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Pendidikan</label>
                  <select {...register("pendidikan_ibu", { valueAsNumber: true })} className="w-full px-4 py-4 bg-slate-50 border-none rounded-2xl text-xs outline-none">
                    <option value="0">Pilih Pendidikan</option>
                    {pendidikans.map(p => <option key={p.idpendidikan} value={p.idpendidikan}>{p.nama_pendidikan}</option>)}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Nomor HP / WhatsApp</label>
                <div className="relative"><Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" /><input {...register("no_hp_ibu")} className="w-full pl-12 pr-5 py-4 bg-slate-50 border-none rounded-2xl outline-none" placeholder="Contoh: 081234..." /></div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Alamat Domisili</label>
                <textarea {...register("alamat_ibu")} rows={3} className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl outline-none resize-none" placeholder="Alamat lengkap sesuai KK" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-6 items-center justify-between bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl">
          <div className="flex items-center gap-4 text-slate-500">
            <AlertCircle className="h-6 w-6 text-blue-500" />
            <p className="text-sm font-medium text-slate-600">Pastikan data yang Anda masukkan sudah benar dan sesuai dengan dokumen resmi.</p>
          </div>
          <button type="submit" disabled={isLoading} className="w-full sm:w-auto px-16 py-5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black rounded-3xl hover:scale-105 transition-all shadow-lg shadow-purple-200 uppercase tracking-widest text-sm">
            {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Simpan & Lanjut"}
          </button>
        </div>
      </form>
    </div>
  );
}
