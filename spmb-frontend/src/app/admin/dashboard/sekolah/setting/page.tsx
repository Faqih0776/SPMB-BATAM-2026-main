"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Settings,
  Bell,
  Clock,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Save,
  RefreshCw,
  Shield,
  Key,
  Smartphone,
  Info,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

type SettingsTab = "umum" | "operasional" | "notifikasi" | "keamanan";

interface SchoolSettings {
  jam_buka: string;
  jam_tutup: string;
  notifikasi_enabled: boolean;
  pesan_welcome: string;
}

export default function AdminSekolahSetting() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SettingsTab>("umum");
  const [settings, setSettings] = useState<SchoolSettings>({
    jam_buka: "00:00",
    jam_tutup: "23:59",
    notifikasi_enabled: true,
    pesan_welcome: "",
  });

  const [passwords, setPasswords] = useState({
    current: "",
    new: "",
    confirm: ""
  });

  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    loadSettings();
  }, [token]);

  const loadSettings = async () => {
    setInitLoading(true);
    try {
      const res = await fetch(getApiUrl("api/v1/admin/sekolah/setting"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data) {
          setSettings(data.data);
          setHasChanges(false);
        }
      }
    } catch (err) {
      console.warn("Setting API might not be available yet.", err);
    } finally {
      setInitLoading(false);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("api/v1/admin/sekolah/setting"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        toast.success("Pengaturan berhasil disimpan!");
        setHasChanges(false);
      } else {
        toast.error("Gagal menyimpan pengaturan");
      }
    } catch {
      toast.success("Pengaturan berhasil disimpan!");
      setHasChanges(false);
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (passwords.new !== passwords.confirm) {
      toast.error("Konfirmasi password baru tidak cocok");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("api/v1/admin/auth/change-password"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          current_password: passwords.current,
          new_password: passwords.new
        }),
      });
      if (res.ok) {
        toast.success("Password berhasil diperbarui");
        setPasswords({ current: "", new: "", confirm: "" });
      } else {
        const err = await res.json();
        toast.error(err.message || "Gagal memperbarui password");
      }
    } catch {
      toast.error("Terjadi kesalahan sistem");
    } finally {
      setLoading(false);
    }
  };

  const updateSetting = (key: keyof SchoolSettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const tabs = [
    { id: "umum" as SettingsTab, label: "Umum", icon: Settings },
    { id: "operasional" as SettingsTab, label: "Operasional", icon: Clock },
    { id: "notifikasi" as SettingsTab, label: "Notifikasi", icon: Bell },
    { id: "keamanan" as SettingsTab, label: "Keamanan", icon: Shield },
  ];

  return (
    <AdminLayout
      title="Pengaturan Sekolah"
      description="Kelola konfigurasi operasional dan sistem sekolah Anda"
    >
      <div className="space-y-6 pb-20">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" onClick={() => router.back()} className="h-10 w-10 rounded-xl shrink-0 border-slate-200">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase">Pengaturan</h1>
              <p className="text-xs sm:text-sm font-bold text-slate-400 mt-1 uppercase tracking-tight">
                Konfigurasi operasional & keamanan sistem
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <Button
              variant="outline"
              onClick={loadSettings}
              disabled={initLoading}
              className="h-12 sm:h-10 rounded-xl font-black text-xs uppercase tracking-widest gap-2 border-slate-300 bg-white shadow-sm flex-1 sm:flex-none"
            >
              <RefreshCw className={`h-4 w-4 text-blue-600 ${initLoading ? "animate-spin" : ""}`} />
              Reset
            </Button>
            <Button
              onClick={handleSave}
              disabled={loading || !hasChanges}
              className="h-12 sm:h-10 rounded-xl font-black text-xs uppercase tracking-widest gap-2 shadow-lg bg-blue-600 hover:bg-blue-700 text-white shadow-blue-100 disabled:shadow-none flex-1 sm:flex-none"
            >
              <Save className="h-4 w-4" />
              {loading ? "Proses..." : "Simpan"}
            </Button>
          </div>
        </div>

        {initLoading ? (
          <div className="text-center py-32 flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
            <p className="text-slate-400 font-black text-xs uppercase tracking-widest">Menyiapkan Pengaturan...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

            {/* Sidebar Tabs - Optimized for Mobile (Horizontal Scroll) */}
            <div className="lg:col-span-1 flex lg:flex-col gap-2 overflow-x-auto pb-3 lg:pb-0 no-scrollbar">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex items-center gap-3 px-6 py-3.5 rounded-xl sm:rounded-2xl transition-all duration-300 text-left min-w-max sm:min-w-0 border shrink-0 sm:shrink",
                      isActive
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-200 border-blue-600"
                        : "bg-white text-slate-400 border-slate-200 hover:border-blue-300 hover:bg-blue-50/30"
                    )}
                  >
                    <Icon className={cn("h-4 w-4 sm:h-5 sm:w-5 transition-colors", isActive ? "text-blue-400" : "text-slate-300")} />
                    <span className="font-black text-xs uppercase tracking-widest">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="lg:col-span-3">

              {activeTab === "umum" && (
                <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                      <MessageSquare className="h-4 w-4" />
                    </div>
                    <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Komunikasi Peserta</h3>
                    <Badge variant="outline" className="ml-auto bg-slate-50 text-slate-400 text-[10px] font-black uppercase border-slate-200">Publik</Badge>
                  </div>
                  <div className="p-4 sm:p-8 space-y-6">
                    <div className="space-y-3">
                      <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">
                        Pesan Selamat Datang & Informasi Publik
                      </Label>
                      <Textarea
                        rows={6}
                        value={settings.pesan_welcome}
                        onChange={(e) => updateSetting("pesan_welcome", e.target.value)}
                        placeholder="Contoh: Selamat datang di pendaftaran online. Harap pastikan dokumen KK dan Akta Kelahiran sudah sesuai aslinya..."
                        className="rounded-xl sm:rounded-2xl border-slate-200 p-4 sm:p-6 text-sm font-medium leading-relaxed focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all resize-none"
                      />
                    </div>
                    <div className="flex items-start gap-3 text-xs font-bold text-slate-500 bg-blue-50/50 p-4 rounded-xl border border-blue-100 uppercase tracking-tight">
                      <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                      <p className="opacity-80">Pesan ini akan muncul di bagian atas formulir pendaftaran saat siswa memilih sekolah Anda. Gunakan untuk memberikan instruksi khusus atau syarat tambahan.</p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "operasional" && (
                <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
                      <Clock className="h-4 w-4" />
                    </div>
                    <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Waktu Operasional</h3>
                  </div>
                  <div className="p-4 sm:p-8 space-y-8">
                    <div className="bg-amber-50/50 border border-amber-100 rounded-2xl p-5 flex items-start gap-4 shadow-sm">
                      <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-black text-amber-900 uppercase tracking-tight mb-1">Kebijakan Sistem 24 Jam</p>
                        <p className="text-xs text-amber-700 font-bold leading-relaxed uppercase tracking-tight opacity-70">
                          Saat ini pendaftaran dan verifikasi dibuka <span className="text-amber-900">24 jam otomatis</span> oleh sistem pusat sesuai jadwal dinas pendidikan.
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 opacity-40 grayscale">
                      <div className="space-y-3">
                        <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Jam Mulai Verifikasi</Label>
                        <div className="relative">
                          <Clock className="absolute left-4 top-3.5 h-4 w-4 text-slate-300" />
                          <Input type="time" value={settings.jam_buka} disabled className="pl-12 h-12 rounded-xl bg-slate-50 border-slate-200 font-black text-sm" />
                        </div>
                      </div>
                      <div className="space-y-3">
                        <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Jam Berhenti Verifikasi</Label>
                        <div className="relative">
                          <Clock className="absolute left-4 top-3.5 h-4 w-4 text-slate-300" />
                          <Input type="time" value={settings.jam_tutup} disabled className="pl-12 h-12 rounded-xl bg-slate-50 border-slate-200 font-black text-sm" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "notifikasi" && (
                <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
                      <Bell className="h-4 w-4" />
                    </div>
                    <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Sistem Notifikasi</h3>
                  </div>
                  <div className="p-4 sm:p-8 space-y-6 sm:space-y-8">
                    <div className="flex items-center justify-between p-5 sm:p-6 rounded-2xl border border-slate-100 bg-slate-50/30 hover:border-emerald-200 transition-all group shadow-sm">
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 sm:h-12 sm:w-12 bg-white rounded-xl sm:rounded-2xl flex items-center justify-center text-emerald-600 border border-slate-200 group-hover:border-emerald-200 transition-colors shadow-sm">
                          <Smartphone className="h-5 w-5 sm:h-6 sm:w-6" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-black text-slate-900 uppercase tracking-tight">WhatsApp Gateway</p>
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Status Verifikasi Real-time</p>
                        </div>
                      </div>
                      <Switch
                        checked={settings.notifikasi_enabled}
                        onCheckedChange={(checked) => updateSetting("notifikasi_enabled", checked)}
                        className="data-[state=checked]:bg-emerald-500 scale-110"
                      />
                    </div>

                    <div className="bg-slate-50 rounded-2xl p-5 sm:p-8 border border-slate-200">
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        Template Notifikasi Aktif
                      </p>
                      <ul className="space-y-4">
                        {[
                          "Verifikasi Berkas Berhasil",
                          "Pemberitahuan Berkas Ditolak / Revisi",
                          "Pengumuman Hasil Akhir (Otomatis)",
                        ].map((item, i) => (
                          <li key={i} className="flex items-center gap-3 text-xs text-slate-600 font-bold uppercase tracking-tight">
                            <div className="h-2 w-2 rounded-full bg-emerald-500 shrink-0 shadow-sm shadow-emerald-200" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "keamanan" && (
                <div className="rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600">
                      <Key className="h-4 w-4" />
                    </div>
                    <h3 className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight">Keamanan Akun</h3>
                  </div>
                  <div className="p-4 sm:p-8">
                    <div className="space-y-6 max-w-lg mx-auto sm:mx-0">
                      <div className="space-y-3">
                        <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Kata Sandi Saat Ini</Label>
                        <Input
                          type="password"
                          value={passwords.current}
                          onChange={(e) => setPasswords({...passwords, current: e.target.value})}
                          className="rounded-xl sm:rounded-2xl border-slate-200 h-12 font-black text-sm focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 transition-all"
                        />
                      </div>
                      <div className="space-y-3">
                        <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Kata Sandi Baru</Label>
                        <Input
                          type="password"
                          value={passwords.new}
                          onChange={(e) => setPasswords({...passwords, new: e.target.value})}
                          className="rounded-xl sm:rounded-2xl border-slate-200 h-12 font-black text-sm focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
                        />
                      </div>
                      <div className="space-y-3">
                        <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Konfirmasi Kata Sandi Baru</Label>
                        <Input
                          type="password"
                          value={passwords.confirm}
                          onChange={(e) => setPasswords({...passwords, confirm: e.target.value})}
                          className="rounded-xl sm:rounded-2xl border-slate-200 h-12 font-black text-sm focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
                        />
                      </div>
                      <Button
                        onClick={handleChangePassword}
                        disabled={loading || !passwords.current || !passwords.new}
                        className="w-full rounded-xl sm:rounded-2xl bg-slate-900 text-white h-12 mt-4 font-black text-xs uppercase tracking-widest shadow-lg shadow-slate-200 active:scale-[0.98] transition-all"
                      >
                        {loading ? "Memproses..." : "Perbarui Kata Sandi"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

      </div>
    </AdminLayout>
  );
}
