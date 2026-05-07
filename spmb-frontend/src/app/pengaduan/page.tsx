"use client";

import { useState, useEffect } from "react";
import {
  MessageSquare,
  Send,
  Loader2,
  CheckCircle2,
  School,
  Building2,
  RefreshCw,
  AlertCircle
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn, normalizePhoneNumber } from "@/lib/utils";
import { TechNavbar } from "@/components/home/tech/TechNavbar";

import { getApiUrl } from "@/lib/api";

const ticketSchema = z.object({
  target: z.enum(["DINAS", "SEKOLAH_1", "SEKOLAH_2"]),
  subjek: z.string().min(5, "Subjek minimal 5 karakter"),
  pengaduan: z.string().min(10, "Isi pengaduan minimal 10 karakter"),
  nik: z.string().min(16, "NIK harus 16 digit"),
  nama: z.string().min(3, "Nama minimal 3 karakter"),
  email: z.string().optional(),
  no_hp: z.string().min(10, "No HP minimal 10 digit"),
  captcha_answer: z.string().min(1, "Captcha wajib diisi"),
});

type TicketForm = z.infer<typeof ticketSchema>;

export default function PublicPengaduanPage() {
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  
  // Captcha State
  const [captchaData, setCaptchaData] = useState<{ id: string; image: string } | null>(null);
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [attachFiles, setAttachFiles] = useState<File[]>([]);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<TicketForm>({
    resolver: zodResolver(ticketSchema),
    defaultValues: { target: "DINAS" }
  });

  const fetchCaptcha = async () => {
    setLoadingCaptcha(true);
    setCaptchaData(null);
    try {
      const url = getApiUrl("/api/v1/info/captcha");
      const res = await fetch(url);
      if (res.ok) {
        const d = await res.json();
        if (d.status && d.data) {
          setCaptchaData(d.data);
        } else {
          setErrorMsg("Data captcha tidak valid dari server.");
        }
      } else {
        setErrorMsg("Gagal mengambil captcha dari server (HTTP " + res.status + ").");
      }
    } catch (err) {
      console.error("Failed to fetch captcha", err);
      setErrorMsg("Koneksi ke server captcha gagal.");
    } finally {
      setLoadingCaptcha(false);
    }
  };

  useEffect(() => {
    fetchCaptcha();
  }, []);

  const handleCreateTicket = async (data: TicketForm) => {
    if (!captchaData) {
      setErrorMsg("Sistem Captcha tidak tersedia. Muat ulang halaman.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    try {
      let message = data.pengaduan;
      for (const file of attachFiles) {
        const reader = new FileReader();
        const b64 = await new Promise<string>(resolve => {
          reader.onload = e => resolve(e.target?.result as string);
          reader.readAsDataURL(file);
        });
        message += `\n[LAMPIRAN:${b64}]`;
      }

      const payload = {
        ...data,
        no_hp: normalizePhoneNumber(data.no_hp),
        pengaduan: message,
        captcha_id: captchaData.id,
      };
      
      const resp = await fetch(getApiUrl("/api/v1/public/pengaduan"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const result = await resp.json();

      if (resp.ok && result.status) {
        setSuccess(true);
        setAttachFiles([]);
        reset();
      } else {
        setErrorMsg(result.message || "Gagal mengirim pengaduan");
        fetchCaptcha(); // Refresh captcha if failed
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Terjadi kesalahan jaringan.");
      fetchCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <TechNavbar />
      
      <div className="flex-1 container mx-auto py-12 px-4 max-w-3xl mt-16">
        <div className="flex items-center gap-4 mb-8">
          <div className="bg-orange-100 p-3 rounded-2xl text-orange-600">
            <MessageSquare className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Pusat Pengaduan Publik</h1>
            <p className="text-slate-500 mt-1">Sampaikan kendala, keluhan, atau pertanyaan seputar SPMB.</p>
          </div>
        </div>

        {success ? (
          <Card className="border-green-200 bg-green-50/50 shadow-sm">
            <CardContent className="pt-12 pb-12 flex flex-col items-center text-center">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
                <CheckCircle2 className="h-10 w-10 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Pengaduan Berhasil Dikirim</h2>
              <p className="text-slate-600 max-w-md mx-auto mb-8">
                Terima kasih, laporan Anda telah kami terima. Petugas kami akan segera menindaklanjuti. 
                Anda dapat memantau balasan dengan masuk menggunakan akun Anda.
              </p>
              <Button onClick={() => setSuccess(false)} variant="outline" className="border-green-200 text-green-700 hover:bg-green-100">
                Buat Pengaduan Baru
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-slate-200 shadow-xl overflow-hidden">
            <CardHeader className="bg-white border-b px-6 py-5">
              <CardTitle>Formulir Pengaduan</CardTitle>
              <CardDescription>Isi data diri dan detail keluhan Anda dengan benar.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 px-6 pb-8 bg-white">
              {errorMsg && (
                <div className="mb-6 p-4 rounded-xl bg-red-50 text-red-600 border border-red-100 text-sm font-medium">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit(handleCreateTicket)} className="space-y-6">
                
                {/* Data Diri */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="nik" className="font-semibold text-slate-700">NIK (Nomor Induk Kependudukan)</Label>
                    <Input id="nik" {...register("nik")} placeholder="16 Digit NIK" className="h-11" />
                    {errors.nik && <p className="text-xs text-red-500 font-medium">{errors.nik.message}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nama" className="font-semibold text-slate-700">Nama Lengkap</Label>
                    <Input id="nama" {...register("nama")} placeholder="Nama sesuai KK" className="h-11" />
                    {errors.nama && <p className="text-xs text-red-500 font-medium">{errors.nama.message}</p>}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="no_hp" className="font-semibold text-slate-700">No. WhatsApp Aktif</Label>
                    <Input id="no_hp" {...register("no_hp")} placeholder="08..." className="h-11" />
                    {errors.no_hp && <p className="text-xs text-red-500 font-medium">{errors.no_hp.message}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email" className="font-semibold text-slate-700">Email <span className="font-normal text-slate-400">(Opsional)</span></Label>
                    <Input id="email" type="email" {...register("email")} placeholder="email@contoh.com" className="h-11" />
                  </div>
                </div>

                {/* Target - Fixed to DINAS */}
                <div className="space-y-2 pt-2">
                  <Label className="font-semibold text-slate-700">Ditujukan Ke</Label>
                  <div className="p-4 rounded-xl border-2 border-orange-500 bg-orange-50 text-orange-700 shadow-sm flex items-center gap-3">
                    <Building2 className="h-5 w-5" />
                    <span className="text-sm font-bold uppercase tracking-wider">Dinas Pendidikan</span>
                    <CheckCircle2 className="h-5 w-5 ml-auto text-orange-500" />
                  </div>
                  <p className="text-xs text-slate-500 mt-2">Semua pengaduan publik akan langsung ditangani oleh tim Dinas Pendidikan.</p>
                </div>

                {/* Detail Pengaduan */}
                <div className="space-y-2 pt-2">
                  <Label htmlFor="subjek" className="font-semibold text-slate-700">Subjek / Judul Kendala</Label>
                  <Input id="subjek" {...register("subjek")} placeholder="Contoh: NIK Tidak Terdaftar, Kesalahan Titik Koordinat..." className="h-11" />
                  {errors.subjek && <p className="text-xs text-red-500 font-medium">{errors.subjek.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pengaduan" className="font-semibold text-slate-700">Detail Permasalahan</Label>
                  <Textarea 
                    id="pengaduan" 
                    {...register("pengaduan")} 
                    rows={5} 
                    placeholder="Ceritakan keluhan Anda sejelas mungkin agar petugas kami mudah memahami masalah yang terjadi..."
                    className="resize-none text-base"
                  />
                  {errors.pengaduan && <p className="text-xs text-red-500 font-medium">{errors.pengaduan.message}</p>}
                </div>

                {/* Upload File / Lampiran */}
                <div className="space-y-2">
                  <Label className="font-semibold text-slate-700">Lampiran Bukti (Opsional)</Label>
                  <div className="flex flex-col gap-3">
                    <Input 
                      type="file" 
                      multiple
                      accept="image/*,video/*,.pdf" 
                      onChange={e => {
                        if (e.target.files) {
                          setAttachFiles(Array.from(e.target.files));
                        }
                      }}
                      className="cursor-pointer file:cursor-pointer file:bg-slate-100 file:text-slate-700 file:border-0 file:rounded-md file:px-4 file:py-1 hover:file:bg-slate-200"
                    />
                    {attachFiles.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {attachFiles.map((f, i) => (
                          <div key={i} className="bg-slate-100 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 flex items-center gap-2">
                            <span className="truncate max-w-[150px]">{f.name}</span>
                            <button type="button" onClick={() => setAttachFiles(prev => prev.filter((_, idx) => idx !== i))} className="text-red-500 hover:text-red-700 font-bold ml-1">&times;</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Anda dapat melampirkan gambar, video, atau PDF sebagai bukti tambahan.</p>
                </div>

                {/* Independent Captcha */}
                <div className="pt-4 border-t border-slate-100">
                  <Label className="font-semibold text-slate-700 mb-3 block">Verifikasi Keamanan</Label>
                  <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                    <div className="bg-slate-100 p-2 rounded-xl border border-slate-200 flex items-center gap-2">
                      {loadingCaptcha ? (
                        <div className="w-[150px] h-[64px] flex flex-col items-center justify-center bg-white rounded-lg border border-slate-100">
                          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                          <span className="text-[10px] text-slate-400 mt-1">Memuat...</span>
                        </div>
                      ) : captchaData ? (
                        <img 
                          src={captchaData.image} 
                          alt="Captcha" 
                          className="w-[150px] h-[64px] object-cover rounded-lg bg-white border border-slate-100"
                        />
                      ) : (
                        <div className="w-[150px] h-[64px] flex flex-col items-center justify-center bg-red-50 rounded-lg border border-red-100 text-red-500">
                          <AlertCircle className="h-5 w-5 mb-1" />
                          <button type="button" onClick={fetchCaptcha} className="text-[10px] font-bold underline hover:text-red-700">Gagal. Coba lagi?</button>
                        </div>
                      )}
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon" 
                        onClick={fetchCaptcha}
                        className="text-slate-500 hover:text-slate-900"
                        title="Muat ulang Captcha"
                        disabled={loadingCaptcha}
                      >
                        <RefreshCw className={cn("h-5 w-5", loadingCaptcha && "animate-spin")} />
                      </Button>
                    </div>
                    
                    <div className="flex-1 w-full space-y-2">
                      <Input 
                        {...register("captcha_answer")} 
                        placeholder="Masukkan hasil perhitungan di samping" 
                        className="h-11 border-slate-300"
                        autoComplete="off"
                      />
                      {errors.captcha_answer && <p className="text-xs text-red-500 font-medium">{errors.captcha_answer.message}</p>}
                    </div>
                  </div>
                </div>

                <div className="pt-6">
                  <Button type="submit" className="w-full h-12 text-base shadow-lg shadow-primary/20" disabled={submitting}>
                    {submitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Send className="h-5 w-5 mr-2" />}
                    Kirim Pengaduan Sekarang
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
