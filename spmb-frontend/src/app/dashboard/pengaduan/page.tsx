"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  MessageSquare,
  Send,
  History,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  School,
  Building2,
  ChevronRight,
  ArrowLeft,
  User,
  ShieldCheck
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn, normalizePhoneNumber } from "@/lib/utils";

const ticketSchema = z.object({
  target: z.enum(["DINAS", "SEKOLAH_1", "SEKOLAH_2"]),
  subjek: z.string().min(5, "Subjek minimal 5 karakter"),
  pengaduan: z.string().min(10, "Isi pengaduan minimal 10 karakter"),
  nik: z.string(),
  nama: z.string(),
  email: z.string().optional(),
  no_hp: z.string().min(10, "No HP minimal 10 digit"),
});

type TicketForm = z.infer<typeof ticketSchema>;

interface Response {
  id: number;
  sender_type: "PESERTA" | "ADMIN";
  pesan: string;
  created_at: string;
}

interface Ticket {
  id: number;
  ticket_no: string;
  nik: string;
  nama: string;
  subjek: string;
  target: string;
  status: string;
  pengaduan: string;
  sekolah_id?: number;
  nama_sekolah?: string;
  created_at: string;
  responses?: Response[];
}

export default function PengaduanPage() {
  const { token, isAuthenticated } = useAuth();
  const [activeView, setActiveView] = useState<"LIST" | "CREATE" | "DETAIL">("LIST");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [profile, setProfile] = useState<any>(null);
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<TicketForm>({
    resolver: zodResolver(ticketSchema),
    defaultValues: { target: "DINAS" }
  });

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchData();
    }
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (activeView === "DETAIL") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [selectedTicket, activeView]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      const headers = { Authorization: `Bearer ${token}` };

      // 1. Fetch Profile
      const profResp = await fetch(`${baseUrl}/api/v1/peserta/profile`, { headers });
      if (profResp.ok) {
        const d = await profResp.json();
        setProfile(d.data);
        setValue("nik", d.data.nik);
        setValue("nama", d.data.nama_lengkap);
        setValue("no_hp", d.data.no_hp || "");
      }

      // 2. Fetch Tickets
      const tktResp = await fetch(`${baseUrl}/api/v1/pengaduan/my`, { headers });
      if (tktResp.ok) {
        const d = await tktResp.json();
        setTickets(d.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (data: TicketForm) => {
    setSubmitting(true);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

      // Normalize phone number to international format (62xxx)
      const payload: any = {
        ...data,
        no_hp: normalizePhoneNumber(data.no_hp)
      };
      if (data.target === "SEKOLAH_1" && profile?.idsekolah1) payload.sekolah_id = profile.idsekolah1;
      if (data.target === "SEKOLAH_2" && profile?.idsekolah2) payload.sekolah_id = profile.idsekolah2;
      
      const resp = await fetch(`${baseUrl}/api/v1/pengaduan`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (resp.ok) {
        reset({ ...data, pengaduan: "", subjek: "" });
        await fetchData();
        setActiveView("LIST");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const viewTicket = async (id: number) => {
    setLoading(true);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      const resp = await fetch(`${baseUrl}/api/v1/pengaduan/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (resp.ok) {
        const d = await resp.json();
        setSelectedTicket(d.data);
        setActiveView("DETAIL");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const submitReply = async () => {
    if (!replyText.trim() || !selectedTicket) return;
    setSubmitting(true);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      const resp = await fetch(`${baseUrl}/api/v1/pengaduan/${selectedTicket.id}/reply`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ message: replyText })
      });

      if (resp.ok) {
        setReplyText("");
        await viewTicket(selectedTicket.id); // Refresh ticket data
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "OPEN": return <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50">Menunggu</Badge>;
      case "RESPONDED": return <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">Dibalas</Badge>;
      case "RESOLVED": return <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">Selesai</Badge>;
      case "CLOSED": return <Badge variant="secondary">Ditutup</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="container mx-auto py-6 max-w-5xl">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="bg-slate-100 p-2.5 rounded-xl">
            <MessageSquare className="h-7 w-7 text-slate-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pusat Bantuan</h1>
            <p className="text-slate-500 text-sm">Sampaikan keluhan atau pertanyaan Anda di sini.</p>
          </div>
        </div>
        {activeView !== "CREATE" && (
          <Button onClick={() => setActiveView("CREATE")} className="shadow-sm">
            Buat Tiket Baru
          </Button>
        )}
      </div>

      {activeView === "LIST" && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Riwayat Tiket</CardTitle>
            <CardDescription>Daftar pengaduan yang telah Anda ajukan.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-slate-300" /></div>
            ) : tickets.length === 0 ? (
              <div className="text-center py-16 bg-slate-50/50 rounded-xl border border-dashed border-slate-300">
                <div className="bg-slate-100 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4">
                  <History className="h-6 w-6 text-slate-400" />
                </div>
                <h3 className="text-slate-900 font-medium">Belum ada tiket</h3>
                <p className="text-slate-500 text-sm mt-1 mb-6">Anda belum pernah membuat tiket pengaduan.</p>
                <Button variant="outline" onClick={() => setActiveView("CREATE")}>Buat Tiket Sekarang</Button>
              </div>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div 
                    key={t.id} 
                    onClick={() => viewTicket(t.id)}
                    className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-white hover:bg-slate-50 hover:border-slate-200 transition-all cursor-pointer group shadow-sm"
                  >
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold",
                        t.target === "DINAS" ? "bg-amber-50 text-amber-600" : "bg-indigo-50 text-indigo-600"
                      )}>
                        {t.target === "DINAS" ? <Building2 className="h-5 w-5" /> : <School className="h-5 w-5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-mono text-slate-400">{t.ticket_no || `#${t.id}`}</span>
                          <h4 className="font-semibold text-slate-900">{t.subjek}</h4>
                        </div>
                        <p className="text-sm text-slate-500 line-clamp-1">{t.pengaduan}</p>
                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                           <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {new Date(t.created_at).toLocaleDateString('id-ID')}</span>
                           <span className="bullet text-slate-200">•</span>
                           <span>Tujuan: {t.target === "DINAS" ? "Dinas Pendidikan" : `Sekolah ${t.target.split('_')[1]}`}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      {getStatusBadge(t.status)}
                      <ChevronRight className="h-5 w-5 text-slate-300 group-hover:text-slate-500 transition-colors" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeView === "CREATE" && (
        <Card className="max-w-2xl mx-auto border-slate-200 shadow-lg overflow-hidden">
          <CardHeader className="bg-slate-50 border-b">
            <Button variant="ghost" size="sm" onClick={() => setActiveView("LIST")} className="w-fit mb-2 -ml-2 text-slate-500">
              <ArrowLeft className="h-4 w-4 mr-1" /> Kembali
            </Button>
            <CardTitle>Buat Tiket Baru</CardTitle>
            <CardDescription>Pilih tujuan pengaduan dan jelaskan kendala Anda.</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit(handleCreateTicket)} className="space-y-5">
              <div className="space-y-2">
                <Label>Ditujukan Ke</Label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: "DINAS", label: "Dinas Pendidikan", icon: <Building2 className="h-4 w-4" /> },
                    { id: "SEKOLAH_1", label: "Sekolah Pilihan 1", icon: <School className="h-4 w-4" />, disabled: !profile?.idsekolah1 },
                    { id: "SEKOLAH_2", label: "Sekolah Pilihan 2", icon: <School className="h-4 w-4" />, disabled: !profile?.idsekolah2 },
                  ].map((opt) => (
                    <div 
                      key={opt.id}
                      onClick={() => !opt.disabled && setValue("target", opt.id as any)}
                      className={cn(
                        "relative flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition-all gap-2 text-center",
                        watch("target") === opt.id ? "border-slate-900 bg-slate-50" : "border-slate-100 bg-white hover:border-slate-200",
                        opt.disabled && "opacity-50 cursor-not-allowed bg-slate-50 border-none"
                      )}
                    >
                      {opt.icon}
                      <span className="text-[11px] font-bold uppercase tracking-wider">{opt.label}</span>
                      {watch("target") === opt.id && (
                        <div className="absolute top-1 right-1">
                          <CheckCircle2 className="h-3.5 w-3.5 text-slate-900" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="subjek">Subjek / Judul</Label>
                <Input id="subjek" {...register("subjek")} placeholder="Contoh: Kesalahan Data Alamat" />
                {errors.subjek && <p className="text-xs text-red-500">{errors.subjek.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="no_hp">WhatsApp Aktif</Label>
                <Input id="no_hp" {...register("no_hp")} placeholder="08..." />
                {errors.no_hp && <p className="text-xs text-red-500">{errors.no_hp.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pengaduan">Detail Permasalahan</Label>
                <Textarea 
                  id="pengaduan" 
                  {...register("pengaduan")} 
                  rows={6} 
                  placeholder="Jelaskan secara detail masalah yang Anda hadapi..."
                  className="resize-none"
                />
                {errors.pengaduan && <p className="text-xs text-red-500">{errors.pengaduan.message}</p>}
              </div>

              <div className="pt-2">
                <Button type="submit" className="w-full h-11 text-base shadow-md" disabled={submitting}>
                  {submitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Send className="h-5 w-5 mr-2" />}
                  Kirim Pengaduan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {activeView === "DETAIL" && selectedTicket && (
        <div className="grid md:grid-cols-3 gap-6">
          {/* Ticket Info Sidebar */}
          <div className="md:col-span-1 space-y-4">
            <Button variant="ghost" onClick={() => setActiveView("LIST")} className="w-fit mb-2 text-slate-500 hover:bg-slate-100">
              <ArrowLeft className="h-4 w-4 mr-2" /> Kembali ke Daftar
            </Button>
            
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-mono text-slate-400">{selectedTicket.ticket_no}</span>
                  {getStatusBadge(selectedTicket.status)}
                </div>
                <CardTitle className="text-lg leading-tight">{selectedTicket.subjek}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                    {selectedTicket.target === "DINAS" ? <Building2 className="h-4 w-4 text-amber-600" /> : <School className="h-4 w-4 text-indigo-600" />}
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Ditujukan Ke</p>
                    <p className="font-medium text-slate-900">
                      {selectedTicket.target === "DINAS" ? "Dinas Pendidikan" : (selectedTicket.nama_sekolah || `Sekolah Pilihan ${selectedTicket.target.split('_')[1]}`)}
                    </p>
                  </div>
                </div>
                
                <div className="space-y-3 pt-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Dibuat Pada</span>
                    <span className="text-slate-900 font-medium">{new Date(selectedTicket.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">No. WhatsApp</span>
                    <span className="text-slate-900 font-medium">0821-xxxx-xxxx</span>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="pt-4 border-t bg-slate-50/50">
                 <p className="text-[11px] text-slate-400 text-center w-full italic">
                   Gunakan fitur chat untuk berdiskusi dengan petugas.
                 </p>
              </CardFooter>
            </Card>
          </div>

          {/* Chat / Responses */}
          <div className="md:col-span-2">
            <Card className="h-[600px] flex flex-col border-slate-200 shadow-md">
              <CardHeader className="py-4 border-b">
                 <CardTitle className="text-base flex items-center gap-2">
                   <MessageSquare className="h-4 w-4 text-slate-400" /> Percakapan
                 </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Initial Message */}
                <div className="flex flex-col gap-2 max-w-[85%] self-start">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center">
                      <User className="h-3 w-3 text-slate-600" />
                    </div>
                    <span className="text-xs font-bold text-slate-700">{selectedTicket.nama}</span>
                    <span className="text-[10px] text-slate-400">{new Date(selectedTicket.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="bg-slate-100 text-slate-800 p-4 rounded-2xl rounded-tl-none shadow-sm border border-slate-200/50">
                    <p className="text-sm leading-relaxed">{selectedTicket.pengaduan}</p>
                  </div>
                </div>

                {/* Responses */}
                {selectedTicket.responses?.map((res) => (
                  <div 
                    key={res.id} 
                    className={cn(
                      "flex flex-col gap-2 max-w-[85%]",
                      res.sender_type === "PESERTA" ? "self-start" : "self-end items-end"
                    )}
                  >
                    <div className={cn("flex items-center gap-2 mb-1", res.sender_type === "ADMIN" && "flex-row-reverse")}>
                      <div className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center",
                        res.sender_type === "PESERTA" ? "bg-slate-200" : "bg-slate-900"
                      )}>
                        {res.sender_type === "PESERTA" ? <User className="h-3 w-3 text-slate-600" /> : <ShieldCheck className="h-3 w-3 text-white" />}
                      </div>
                      <span className="text-xs font-bold text-slate-700">{res.sender_type === "PESERTA" ? "Anda" : "Petugas Admin"}</span>
                      <span className="text-[10px] text-slate-400">{new Date(res.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className={cn(
                      "p-4 rounded-2xl shadow-sm border",
                      res.sender_type === "PESERTA" 
                        ? "bg-slate-100 text-slate-800 rounded-tl-none border-slate-200/50" 
                        : "bg-slate-900 text-white rounded-tr-none border-slate-800"
                    )}>
                      <p className="text-sm leading-relaxed">{res.pesan}</p>
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </CardContent>
              <CardFooter className="p-4 border-t bg-slate-50/50">
                <div className="flex items-end gap-2 w-full">
                  <Textarea 
                    placeholder="Tulis balasan..." 
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="min-h-[44px] h-[44px] max-h-[120px] resize-none bg-white border-slate-200 focus:ring-slate-900"
                  />
                  <Button 
                    size="icon" 
                    className="h-11 w-11 shrink-0 rounded-xl" 
                    onClick={submitReply}
                    disabled={submitting || !replyText.trim()}
                  >
                    {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
