"use client";

import { useEffect, useState } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Trash2, Megaphone } from "lucide-react";

interface JalurOption {
  idjalur: number;
  nama_jalur: string;
}

interface AnnouncementConfig {
  id?: number;
  jalur_id: number | null;
  jenjang: string;
  is_open: boolean;
  tanggal_kelulusan: string;
  tanggal_diterima: string;
  tanggal_ditolak: string;
  keterangan: string;
}

const emptyConfig = (): AnnouncementConfig => ({
  jalur_id: null,
  jenjang: "",
  is_open: false,
  tanggal_kelulusan: "",
  tanggal_diterima: "",
  tanggal_ditolak: "",
  keterangan: "",
});

export default function PengumumanConfigPage() {
  const { token } = useAdminAuth();
  const [configs, setConfigs] = useState<AnnouncementConfig[]>([]);
  const [jalurList, setJalurList] = useState<JalurOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<AnnouncementConfig>(emptyConfig());
  const [editID, setEditID] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [cfgRes, jalurRes] = await Promise.all([
        fetch(getApiUrl("/api/v1/admin/super/announcement-config"), {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(getApiUrl("/api/v1/admin/sekolah/jalur"), {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      const cfgData = await cfgRes.json();
      const jalurData = await jalurRes.json();
      if (cfgData.status) setConfigs(cfgData.data || []);
      if (jalurData.status) setJalurList(jalurData.data || []);
    } catch {
      toast.error("Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchAll();
  }, [token]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editID
        ? getApiUrl(`/api/v1/admin/super/announcement-config/${editID}`)
        : getApiUrl("/api/v1/admin/super/announcement-config");
      const method = editID ? "PUT" : "POST";
      const payload = { ...form, id: editID ?? undefined };
      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.status) {
        toast.success("Konfigurasi disimpan");
        setShowForm(false);
        setForm(emptyConfig());
        setEditID(null);
        fetchAll();
      } else {
        toast.error(data.message || "Gagal menyimpan");
      }
    } catch {
      toast.error("Terjadi kesalahan");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus konfigurasi ini?")) return;
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/super/announcement-config/${id}`),
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.status) {
        toast.success("Dihapus");
        fetchAll();
      }
    } catch {
      toast.error("Terjadi kesalahan");
    }
  };

  const handleEdit = (cfg: AnnouncementConfig) => {
    setForm({
      jalur_id: cfg.jalur_id,
      jenjang: cfg.jenjang,
      is_open: cfg.is_open,
      tanggal_kelulusan: cfg.tanggal_kelulusan
        ? cfg.tanggal_kelulusan.substring(0, 10)
        : "",
      tanggal_diterima: cfg.tanggal_diterima
        ? cfg.tanggal_diterima.substring(0, 10)
        : "",
      tanggal_ditolak: cfg.tanggal_ditolak
        ? cfg.tanggal_ditolak.substring(0, 10)
        : "",
      keterangan: cfg.keterangan,
    });
    setEditID(cfg.id ?? null);
    setShowForm(true);
  };

  const jalurName = (id: number | null) =>
    id == null
      ? "Semua Jalur"
      : jalurList.find((j) => j.idjalur === id)?.nama_jalur ?? `Jalur #${id}`;

  return (
    <AdminLayout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-800">
              Pengumuman per Jalur & Jenjang
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Atur kapan pengumuman kelulusan dibuka untuk setiap jalur dan jenjang
            </p>
          </div>
          <Button
            onClick={() => {
              setForm(emptyConfig());
              setEditID(null);
              setShowForm(true);
            }}
            className="gap-2"
          >
            <Plus className="w-4 h-4" />
            Tambah Config
          </Button>
        </div>

        {showForm && (
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-6 space-y-4">
            <h3 className="font-bold text-slate-800">
              {editID ? "Edit Konfigurasi" : "Tambah Konfigurasi"}
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Jalur</Label>
                <Select
                  value={form.jalur_id == null ? "all" : String(form.jalur_id)}
                  onValueChange={(v) =>
                    setForm({ ...form, jalur_id: v === "all" ? null : Number(v) })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih Jalur" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Jalur</SelectItem>
                    {jalurList.map((j) => (
                      <SelectItem key={j.idjalur} value={String(j.idjalur)}>
                        {j.nama_jalur}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Jenjang</Label>
                <Select
                  value={form.jenjang || "all"}
                  onValueChange={(v) =>
                    setForm({ ...form, jenjang: v === "all" ? "" : v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih Jenjang" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Jenjang</SelectItem>
                    <SelectItem value="SD">SD</SelectItem>
                    <SelectItem value="SMP">SMP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tanggal Kelulusan</Label>
                <Input
                  type="date"
                  value={form.tanggal_kelulusan}
                  onChange={(e) =>
                    setForm({ ...form, tanggal_kelulusan: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>Tanggal Diterima</Label>
                <Input
                  type="date"
                  value={form.tanggal_diterima}
                  onChange={(e) =>
                    setForm({ ...form, tanggal_diterima: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>Tanggal Ditolak</Label>
                <Input
                  type="date"
                  value={form.tanggal_ditolak}
                  onChange={(e) =>
                    setForm({ ...form, tanggal_ditolak: e.target.value })
                  }
                />
              </div>
              <div className="flex items-center gap-3 pt-6">
                <Switch
                  checked={form.is_open}
                  onCheckedChange={(v) => setForm({ ...form, is_open: v })}
                />
                <Label>Pengumuman Terbuka</Label>
              </div>
            </div>
            <div>
              <Label>Keterangan (opsional)</Label>
              <Input
                value={form.keterangan}
                onChange={(e) =>
                  setForm({ ...form, keterangan: e.target.value })
                }
                placeholder="Catatan tambahan"
              />
            </div>
            <div className="flex gap-3">
              <Button
                variant="ghost"
                onClick={() => {
                  setShowForm(false);
                  setEditID(null);
                }}
              >
                Batal
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-center py-12 text-slate-400">Memuat...</div>
        ) : configs.length === 0 ? (
          <div className="text-center py-12 rounded-2xl border border-dashed border-slate-200">
            <Megaphone className="w-10 h-10 mx-auto text-slate-300 mb-3" />
            <p className="text-slate-500">
              Belum ada konfigurasi. Tambahkan untuk mengatur jadwal pengumuman.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {configs.map((cfg) => (
              <div
                key={cfg.id}
                className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-slate-800">
                      {jalurName(cfg.jalur_id)}
                    </span>
                    <span className="text-xs bg-slate-100 text-slate-600 rounded-full px-2 py-0.5 font-semibold">
                      {cfg.jenjang || "Semua Jenjang"}
                    </span>
                    <span
                      className={`text-xs rounded-full px-2 py-0.5 font-bold ${
                        cfg.is_open
                          ? "bg-green-100 text-green-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {cfg.is_open ? "Terbuka" : "Tutup"}
                    </span>
                  </div>
                  {(cfg.tanggal_kelulusan ||
                    cfg.tanggal_diterima ||
                    cfg.tanggal_ditolak) && (
                    <div className="text-xs text-slate-500 space-y-0.5">
                      {cfg.tanggal_kelulusan && (
                        <p>
                          Tgl Kelulusan:{" "}
                          {new Date(cfg.tanggal_kelulusan).toLocaleDateString(
                            "id-ID",
                            { day: "numeric", month: "long", year: "numeric" },
                          )}
                        </p>
                      )}
                      {cfg.tanggal_diterima && (
                        <p>
                          Tgl Diterima:{" "}
                          {new Date(cfg.tanggal_diterima).toLocaleDateString(
                            "id-ID",
                            { day: "numeric", month: "long", year: "numeric" },
                          )}
                        </p>
                      )}
                      {cfg.tanggal_ditolak && (
                        <p>
                          Tgl Ditolak:{" "}
                          {new Date(cfg.tanggal_ditolak).toLocaleDateString(
                            "id-ID",
                            { day: "numeric", month: "long", year: "numeric" },
                          )}
                        </p>
                      )}
                    </div>
                  )}
                  {cfg.keterangan && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      {cfg.keterangan}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleEdit(cfg)}
                  >
                    Edit
                  </Button>
                  <button
                    onClick={() => handleDelete(cfg.id!)}
                    className="text-red-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
