"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Ticket, PlusCircle } from "lucide-react";
import { getApiUrl } from "@/lib/api";
import { toast } from "sonner";

interface CreateTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string;
  onSuccess: () => void;
  initialData?: {
    nik?: string;
    nama?: string;
    no_hp?: string;
    email?: string;
  };
}

export function CreateTicketModal({ isOpen, onClose, token, onSuccess, initialData }: CreateTicketModalProps) {
  const [form, setForm] = useState({
    nik: initialData?.nik || "", 
    nama: initialData?.nama || "", 
    no_hp: initialData?.no_hp || "", 
    email: initialData?.email || "",
    subjek: "", pengaduan: "", target: "DINAS" as "DINAS" | "SEKOLAH_1" | "SEKOLAH_2",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && initialData) {
      setForm(f => ({
        ...f,
        nik: initialData.nik || f.nik,
        nama: initialData.nama || f.nama,
        no_hp: initialData.no_hp || f.no_hp,
        email: initialData.email || f.email,
      }));
    }
  }, [isOpen, initialData]);

  const handle = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nik || !form.nama || !form.no_hp || !form.subjek || !form.pengaduan) {
      toast.error("Lengkapi semua field yang wajib diisi");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/pengaduan"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const result = await res.json();
      if (result.status) {
        toast.success("Tiket berhasil dibuat");
        setForm({ nik: "", nama: "", no_hp: "", email: "", subjek: "", pengaduan: "", target: "DINAS" });
        onSuccess();
        onClose();
      } else {
        toast.error(result.message || "Gagal membuat tiket");
      }
    } catch { toast.error("Koneksi error"); }
    finally { setLoading(false); }
  };

  const Field = ({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) => (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );

  const inputCls = "w-full h-9 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 bg-white";

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-orange-500" />
            Buat Tiket Pengaduan Baru
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3 mt-2">
          <div className="grid grid-cols-2 gap-3">
            <Field label="NIK Pelapor" required>
              <input value={form.nik} onChange={handle("nik")} maxLength={16}
                placeholder="16 digit NIK" className={inputCls} />
            </Field>
            <Field label="Nama Lengkap" required>
              <input value={form.nama} onChange={handle("nama")} placeholder="Nama pelapor" className={inputCls} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="No. WhatsApp" required>
              <input value={form.no_hp} onChange={handle("no_hp")} placeholder="628xxx" className={inputCls} />
            </Field>
            <Field label="Email">
              <input value={form.email} onChange={handle("email")} type="email" placeholder="Opsional" className={inputCls} />
            </Field>
          </div>

          <Field label="Tujuan Pengaduan" required>
            <select value={form.target} onChange={handle("target")} className={inputCls}>
              <option value="DINAS">🏛️ Dinas Pendidikan</option>
              <option value="SEKOLAH_1">🏫 Sekolah Pilihan 1</option>
              <option value="SEKOLAH_2">🏫 Sekolah Pilihan 2</option>
            </select>
          </Field>

          <Field label="Subjek / Judul" required>
            <input value={form.subjek} onChange={handle("subjek")} placeholder="Ringkasan singkat permasalahan" className={inputCls} />
          </Field>

          <Field label="Isi Pengaduan" required>
            <textarea value={form.pengaduan} onChange={handle("pengaduan")}
              placeholder="Jelaskan permasalahan secara detail..."
              rows={4} className={`${inputCls} h-auto pt-2 resize-none`} />
          </Field>

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1" disabled={loading}>
              Batal
            </Button>
            <Button type="submit" className="flex-1 bg-slate-900 hover:bg-slate-800" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Ticket className="h-4 w-4 mr-2" />}
              Buat Tiket
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
