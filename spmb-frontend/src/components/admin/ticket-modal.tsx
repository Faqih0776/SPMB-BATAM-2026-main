"use client";

import { useState, useEffect, useRef } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2, Send, Clock, User, ShieldCheck, School, Building2,
  CheckCircle2, XCircle, AlertCircle, FileImage, ZoomIn, ZoomOut,
  RotateCw, RotateCcw, Maximize2, X, Download, Trash2, Paperclip,
} from "lucide-react";
import { getApiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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
  no_hp: string;
  email?: string;
  file_ktp?: string | null;
  created_at: string;
  responses?: Response[];
}

interface TicketModalProps {
  ticketId: number | null;
  isOpen: boolean;
  onClose: () => void;
  token: string;
  onUpdate?: () => void;
}

// ── Render pesan: ubah <br> jadi baris baru, escape tag berbahaya
function renderMessage(raw: string) {
  const safe = raw
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
  return safe.replace(/<br\s*\/?>/gi, "\n");
}

// ── Document Preview Fullscreen
function DocPreview({ url, onClose }: { url: string; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [rotate, setRotate] = useState(0);
  const isPdf = /\.pdf$/i.test(url);
  return (
    <div className="fixed inset-0 z-[200] bg-black/95 flex flex-col" onClick={onClose}>
      <div className="flex items-center justify-between px-5 py-3 bg-black/50 border-b border-white/10 shrink-0" onClick={e => e.stopPropagation()}>
        <span className="text-white text-sm font-bold">Preview Dokumen Lampiran</span>
        <div className="flex items-center gap-1">
          {!isPdf && (<>
            <button onClick={() => setZoom(z => Math.max(0.2, z - 0.25))} className="p-2 text-white hover:bg-white/10 rounded-lg" title="Zoom Out"><ZoomOut className="h-4 w-4" /></button>
            <span className="text-white text-xs w-12 text-center font-mono">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(z => Math.min(5, z + 0.25))} className="p-2 text-white hover:bg-white/10 rounded-lg" title="Zoom In"><ZoomIn className="h-4 w-4" /></button>
            <div className="w-px h-5 bg-white/20 mx-1" />
            <button onClick={() => setRotate(r => (r - 90 + 360) % 360)} className="p-2 text-white hover:bg-white/10 rounded-lg"><RotateCcw className="h-4 w-4" /></button>
            <button onClick={() => setRotate(r => (r + 90) % 360)} className="p-2 text-white hover:bg-white/10 rounded-lg"><RotateCw className="h-4 w-4" /></button>
            <div className="w-px h-5 bg-white/20 mx-1" />
          </>)}
          <a href={url} download target="_blank" rel="noopener noreferrer" className="p-2 text-white hover:bg-white/10 rounded-lg"><Download className="h-4 w-4" /></a>
          <button onClick={onClose} className="p-2 text-white hover:bg-red-500/60 rounded-lg ml-1"><X className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="flex-1 overflow-auto flex items-center justify-center p-6" onClick={e => e.stopPropagation()}>
        {isPdf ? (
          <iframe src={url} className="w-full max-w-4xl min-h-[600px] h-full rounded-xl bg-white" title="PDF" />
        ) : (
          <div style={{ transform: `scale(${zoom}) rotate(${rotate}deg)`, transition: "transform 0.2s", transformOrigin: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="Lampiran" className="max-w-[85vw] max-h-[80vh] rounded-lg shadow-2xl object-contain select-none" draggable={false} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main TicketModal
export function TicketModal({ ticketId, isOpen, onClose, token, onUpdate }: TicketModalProps) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [attachFile, setAttachFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (isOpen && ticketId) fetchTicket(); }, [isOpen, ticketId]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [ticket?.responses]);

  const fetchTicket = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/pengaduan/${ticketId}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setTicket((await res.json()).data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const submitReply = async () => {
    if (!replyText.trim() || !ticketId) return;
    setSubmitting(true);
    try {
      // If there's an attached file, convert to base64 and include in message
      let message = replyText;
      if (attachFile) {
        const reader = new FileReader();
        const b64 = await new Promise<string>(resolve => {
          reader.onload = e => resolve(e.target?.result as string);
          reader.readAsDataURL(attachFile);
        });
        message = `${replyText}\n[LAMPIRAN:${b64}]`;
      }

      const res = await fetch(getApiUrl(`/api/v1/admin/pengaduan/${ticketId}/reply`), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message }),
      });
      if (res.ok) {
        setReplyText(""); setAttachFile(null);
        await fetchTicket(); onUpdate?.();
        toast.success("Balasan terkirim");
      } else {
        toast.error("Gagal mengirim balasan");
      }
    } catch (e) { toast.error("Koneksi error"); }
    finally { setSubmitting(false); }
  };

  const deleteReply = async (replyId: number) => {
    if (!confirm("Hapus pesan ini?")) return;
    setDeletingId(replyId);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/pengaduan/reply/${replyId}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) { await fetchTicket(); onUpdate?.(); toast.success("Pesan dihapus"); }
      else toast.error("Gagal menghapus pesan");
    } catch (e) { toast.error("Koneksi error"); }
    finally { setDeletingId(null); }
  };

  const deleteTicket = async () => {
    if (!confirm("Hapus SELURUH tiket ini beserta semua diskusinya? Tindakan ini tidak dapat dibatalkan.")) return;
    setLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/pengaduan/${ticketId}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        toast.success("Tiket berhasil dihapus");
        onUpdate?.();
        onClose();
      } else {
        toast.error("Gagal menghapus tiket");
      }
    } catch (e) { toast.error("Koneksi error"); }
    finally { setLoading(false); }
  };

  const updateStatus = async (status: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/pengaduan/${ticketId}/status`), {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      if (res.ok) { await fetchTicket(); onUpdate?.(); }
    } catch (e) { console.error(e); }
    finally { setSubmitting(false); }
  };

  const statusBadge: Record<string, React.ReactNode> = {
    OPEN: <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50">Menunggu</Badge>,
    RESPONDED: <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">Dibalas</Badge>,
    RESOLVED: <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">Selesai</Badge>,
    CLOSED: <Badge variant="secondary">Ditutup</Badge>,
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl h-[90vh] flex flex-col p-0 overflow-hidden border-none shadow-2xl">
          {/* Header */}
          <DialogHeader className="p-5 bg-slate-900 text-white shrink-0">
            <div className="flex justify-between items-start gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-[10px] font-mono text-slate-400">{ticket?.ticket_no}</span>
                  {ticket && (statusBadge[ticket.status] ?? <Badge variant="outline">{ticket.status}</Badge>)}
                </div>
                <DialogTitle className="text-lg font-bold leading-tight">{ticket?.subjek || "Memuat..."}</DialogTitle>
                <DialogDescription className="text-slate-400 text-xs mt-0.5">
                  {ticket?.nama} · {ticket?.nik}
                </DialogDescription>
              </div>
              {ticket && (
                <div className="flex gap-1.5 shrink-0 flex-wrap">
                  {ticket.status !== "RESOLVED" && (
                    <Button size="sm" variant="outline" onClick={() => updateStatus("RESOLVED")} disabled={submitting}
                      className="bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-700 hover:text-white h-8 text-[10px]">
                      <CheckCircle2 className="h-3 w-3 mr-1" />Selesai
                    </Button>
                  )}
                  {ticket.status !== "CLOSED" && (
                    <Button size="sm" variant="outline" onClick={() => updateStatus("CLOSED")} disabled={submitting}
                      className="bg-slate-700 border-slate-600 text-white hover:bg-slate-800 h-8 text-[10px]">
                      <XCircle className="h-3 w-3 mr-1" />Tutup
                    </Button>
                  )}
                  {ticket.status === "CLOSED" && (
                    <Button size="sm" variant="outline" onClick={() => updateStatus("OPEN")} disabled={submitting}
                      className="bg-yellow-600 border-yellow-500 text-white hover:bg-yellow-700 hover:text-white h-8 text-[10px]">
                      Buka Kembali
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={deleteTicket} disabled={loading}
                    className="bg-red-600 border-red-500 text-white hover:bg-red-700 hover:text-white h-8 text-[10px]">
                    <Trash2 className="h-3 w-3 mr-1" />Hapus
                  </Button>
                </div>
              )}
            </div>
          </DialogHeader>

          <div className="flex-1 flex overflow-hidden min-h-0">
            {/* Sidebar */}
            <div className="w-56 bg-slate-50 border-r p-4 space-y-4 hidden md:flex md:flex-col overflow-y-auto shrink-0 text-xs">
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">Pelapor</p>
                <p className="font-bold text-slate-900">{ticket?.nama}</p>
                <div className="mt-2 space-y-1.5">
                  {[
                    { l: "NIK", v: ticket?.nik, mono: true },
                    { l: "HP", v: ticket?.no_hp },
                    { l: "Email", v: ticket?.email || "—" },
                  ].map(({ l, v, mono }) => (
                    <div key={l} className="bg-white p-2 rounded-lg border border-slate-100">
                      <p className="text-[9px] text-slate-400 font-bold uppercase">{l}</p>
                      <p className={cn("text-slate-700 truncate", mono && "font-mono")}>{v}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="border-t pt-3">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">Tiket</p>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded bg-purple-50 flex items-center justify-center">
                    {ticket?.target === "DINAS" ? <Building2 className="h-3 w-3 text-purple-600" /> : <School className="h-3 w-3 text-teal-600" />}
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-400 font-bold uppercase">Tujuan</p>
                    <p className="font-bold text-slate-900 text-[10px]">
                      {ticket?.target === "DINAS" ? "Dinas" : ticket?.target === "SEKOLAH_1" ? "Sekolah P1" : "Sekolah P2"}
                    </p>
                  </div>
                </div>
                <p className="text-[9px] text-slate-400">
                  {ticket && new Date(ticket.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                </p>
              </div>
              {ticket?.file_ktp && (
                <div className="border-t pt-3">
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">Lampiran</p>
                  <div onClick={() => setDocUrl(ticket.file_ktp!)}
                    className="rounded-lg border border-slate-200 overflow-hidden cursor-pointer hover:border-teal-400 transition-all group">
                    <div className="h-20 bg-slate-100 relative flex items-center justify-center">
                      {/\.(jpg|jpeg|png|gif|webp)$/i.test(ticket.file_ktp) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={ticket.file_ktp} alt="Lampiran" className="h-full w-full object-cover" />
                      ) : <FileImage className="h-8 w-8 text-slate-300" />}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center">
                        <Maximize2 className="h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                    <p className="text-center text-[9px] text-teal-600 font-bold py-1.5">Klik Preview</p>
                  </div>
                </div>
              )}
            </div>

            {/* Chat Area */}
            <div className="flex-1 flex flex-col min-w-0">
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/30">
                {loading ? (
                  <div className="h-full flex items-center justify-center">
                    <Loader2 className="h-7 w-7 animate-spin text-slate-400" />
                  </div>
                ) : (
                  <>
                    {/* Pesan awal */}
                    <div className="flex flex-col gap-1 max-w-[85%]">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center">
                          <User className="h-3 w-3 text-slate-600" />
                        </div>
                        <span className="text-xs font-bold text-slate-700">{ticket?.nama}</span>
                        <span className="text-[10px] text-slate-400">
                          {ticket && new Date(ticket.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <div className="bg-white text-slate-800 p-3.5 rounded-2xl rounded-tl-none shadow-sm border border-slate-200">
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{ticket && renderMessage(ticket.pengaduan)}</p>
                        {ticket?.file_ktp && (
                          <div onClick={() => setDocUrl(ticket.file_ktp!)}
                            className="mt-2 flex items-center gap-2 cursor-pointer bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 rounded-lg p-2 transition-all">
                            <FileImage className="h-4 w-4 text-teal-600 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-[10px] font-bold text-teal-700">Dokumen Lampiran</p>
                              <p className="text-[9px] text-slate-400">Klik untuk preview (zoom & rotate)</p>
                            </div>
                            <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Replies */}
                    {ticket?.responses?.map((res) => (
                      <div key={res.id} className={cn("flex flex-col gap-1 max-w-[85%] group", res.sender_type === "ADMIN" ? "self-end items-end" : "self-start")}>
                        <div className={cn("flex items-center gap-2 mb-0.5", res.sender_type === "ADMIN" && "flex-row-reverse")}>
                          <div className={cn("w-5 h-5 rounded-full flex items-center justify-center", res.sender_type === "PESERTA" ? "bg-slate-200" : "bg-slate-900")}>
                            {res.sender_type === "PESERTA" ? <User className="h-3 w-3 text-slate-600" /> : <ShieldCheck className="h-3 w-3 text-white" />}
                          </div>
                          <span className="text-xs font-bold text-slate-700">{res.sender_type === "PESERTA" ? ticket?.nama : "Petugas Admin"}</span>
                          <span className="text-[10px] text-slate-400">{new Date(res.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span>
                          {/* Delete button - only for ADMIN messages */}
                          {res.sender_type === "ADMIN" && (
                            <button
                              onClick={() => deleteReply(res.id)}
                              disabled={deletingId === res.id}
                              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-red-100 text-red-400 hover:text-red-600"
                              title="Hapus pesan"
                            >
                              {deletingId === res.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                            </button>
                          )}
                        </div>
                        <div className={cn(
                          "p-3.5 rounded-2xl shadow-sm border text-sm leading-relaxed",
                          res.sender_type === "PESERTA" ? "bg-white text-slate-800 rounded-tl-none border-slate-200" : "bg-slate-900 text-white rounded-tr-none border-slate-800"
                        )}>
                          {/* Render pesan: cek jika ada lampiran base64 */}
                          {res.pesan.includes("[LAMPIRAN:") ? (() => {
                            const parts = res.pesan.split("[LAMPIRAN:");
                            const msgPart = parts[0];
                            const attachments = parts.slice(1).map(p => p.substring(0, p.indexOf("]")));
                            return (
                              <>
                                {msgPart.trim() && <p className="whitespace-pre-wrap mb-2">{renderMessage(msgPart.trim())}</p>}
                                <div className="flex flex-wrap gap-2 mt-2">
                                  {attachments.map((b64, idx) => (
                                    <div key={idx} onClick={() => setDocUrl(b64)} className="cursor-pointer relative group">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img src={b64} alt={`Lampiran ${idx+1}`} className="max-h-24 max-w-[150px] rounded-lg object-cover hover:opacity-90 transition-opacity border border-slate-200" />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                                        <ZoomIn className="text-white w-5 h-5" />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </>
                            );
                          })() : <p className="whitespace-pre-wrap">{renderMessage(res.pesan)}</p>}
                        </div>
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </>
                )}
              </div>

              {/* Reply Input */}
              <div className="p-3 border-t bg-white shrink-0">
                {attachFile && (
                  <div className="flex items-center gap-2 mb-2 px-2 py-1.5 bg-teal-50 border border-teal-200 rounded-lg">
                    <Paperclip className="h-3.5 w-3.5 text-teal-600" />
                    <span className="text-xs text-teal-700 font-medium flex-1 truncate">{attachFile.name}</span>
                    <button onClick={() => setAttachFile(null)} className="text-teal-500 hover:text-red-500">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                <div className="flex items-end gap-2 max-w-3xl mx-auto">
                  <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden"
                    onChange={e => setAttachFile(e.target.files?.[0] ?? null)} />
                  <button onClick={() => fileInputRef.current?.click()}
                    className="shrink-0 p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-teal-600 transition-colors"
                    title="Lampirkan file/foto" disabled={ticket?.status === "CLOSED"}>
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <Textarea
                    placeholder={ticket?.status === "CLOSED" ? "Tiket ditutup..." : "Ketik balasan... (Ctrl+Enter kirim)"}
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submitReply(); }}
                    className="min-h-[52px] max-h-[120px] resize-none border-slate-200 focus-visible:ring-slate-900 rounded-xl text-sm"
                    disabled={submitting || ticket?.status === "CLOSED"}
                  />
                  <Button onClick={submitReply}
                    disabled={submitting || (!replyText.trim() && !attachFile) || ticket?.status === "CLOSED"}
                    className="h-[52px] w-[52px] shrink-0 rounded-xl bg-slate-900 hover:bg-slate-800">
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </div>
                {ticket?.status === "CLOSED" && (
                  <p className="text-center text-[10px] text-slate-400 mt-1.5 flex items-center justify-center gap-1">
                    <AlertCircle className="h-3 w-3" /> Buka kembali tiket untuk membalas
                  </p>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {docUrl && <DocPreview url={docUrl} onClose={() => setDocUrl(null)} />}
    </>
  );
}
