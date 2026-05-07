"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MessageCircle,
  QrCode,
  Link as LinkIcon,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Smartphone,
  Settings,
  Send,
  LogOut,
  Trash2,
  Copy,
  Edit2,
  Star,
  Power,
  Plus,
  Eye,
  EyeOff,
} from "lucide-react";

export const dynamic = "force-dynamic";

interface WhatsAppSession {
  id: string;
  name: string;
  phone_number: string;
  status: "connected" | "disconnected" | "connecting" | "scanning" | "pairing_code";
  qr_code?: string;
  pairing_code?: string;
  pairing_link?: string;
  business_number?: string;
  device_name?: string;
  last_connected?: string;
  created_at: string;
  is_default: boolean;
}

interface WhatsAppSessionList {
  sessions: WhatsAppSession[];
  total_active: number;
  max_sessions: number;
  can_add_more: boolean;
}

interface WhatsAppConfig {
  business_number: string;
  database_path: string;
  auto_reconnect: boolean;
  webhook_url?: string;
}

export default function SuperAdminWhatsApp() {
  const { token } = useAdminAuth();
  const [sessionsData, setSessionsData] = useState<WhatsAppSessionList | null>(null);
  const [config, setConfig] = useState<WhatsAppConfig>({
    business_number: "",
    database_path: "./whatsapp.db",
    auto_reconnect: true,
    webhook_url: "",
  });
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [testPhoneNumber, setTestPhoneNumber] = useState("");
  const [testMessage, setTestMessage] = useState("");
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [showQRMap, setShowQRMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!token) return;
    loadSessions();
    loadConfig();
  }, [token]);

  // Handle auto-refresh while scanning
  useEffect(() => {
    if (!token || !sessionsData) return;

    let interval: any = null;
    if (sessionsData.sessions.some(s => s.status === "scanning")) {
      interval = setInterval(() => {
        loadSessions();
      }, 5000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [token, sessionsData?.sessions]);

  const loadSessions = async () => {
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/whatsapp/sessions"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.status && data.data) {
          setSessionsData(data.data);
        }
      }
    } catch (error) {
      console.error("Error loading sessions:", error);
    } finally {
      setInitialLoading(false);
    }
  };

  const loadConfig = async () => {
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/whatsapp/config"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.status && data.data) {
          setConfig((prev) => ({ ...prev, ...data.data }));
        }
      }
    } catch (error) {
      console.error("Error loading config:", error);
    }
  };

  const connectWhatsApp = async () => {
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/whatsapp/connect"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: "Main Session", method: "qr" }),
      });
      const data = await res.json();
      if (data.status) {
        setMessage("✅ Menunggu scan QR code...");
        await loadSessions();
      } else {
        setMessage("❌ Gagal memulai koneksi: " + data.message);
      }
    } catch (error) {
      setMessage("❌ Gagal memulai koneksi WhatsApp");
    } finally {
      setLoading(false);
    }
  };

  const disconnectWhatsApp = async (sessionId: string) => {
    if (!confirm("Apakah Anda yakin ingin memutuskan koneksi WhatsApp?")) return;
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/whatsapp/disconnect"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ session_id: sessionId }),
      });
      const data = await res.json();
      if (data.status) {
        await loadSessions();
        setMessage("✅ Koneksi WhatsApp diputus");
      } else {
        setMessage("❌ Gagal memutus koneksi: " + data.message);
      }
    } catch (error) {
      setMessage("❌ Gagal memutus koneksi WhatsApp");
    } finally {
      setLoading(false);
    }
  };

  const sendTestMessage = async () => {
    if (!testPhoneNumber || !testMessage) {
      setMessage("❌ Masukkan nomor telepon dan pesan");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/whatsapp/send"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          session_id: selectedSession || undefined,
          to: testPhoneNumber,
          message: testMessage,
        }),
      });
      const data = await res.json();
      if (data.status) {
        setMessage("✅ Pesan test berhasil dikirim");
        setTestPhoneNumber("");
        setTestMessage("");
      } else {
        setMessage("❌ Gagal mengirim pesan: " + data.message);
      }
    } catch (error) {
      setMessage("❌ Gagal mengirim pesan test");
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { variant: any; icon: any; label: string }> = {
      connected: { variant: "default", icon: CheckCircle2, label: "Terhubung" },
      disconnected: { variant: "secondary", icon: XCircle, label: "Terputus" },
      connecting: { variant: "outline", icon: RefreshCw, label: "Menghubungkan..." },
      scanning: { variant: "outline", icon: QrCode, label: "Scan QR Code" },
    };
    return statusMap[status] || { variant: "outline", icon: AlertCircle, label: status };
  };

  if (initialLoading) {
    return (
      <AdminLayout title="WhatsApp" description="Memuat sesi WhatsApp...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="WhatsApp Session"
      description="Hubungkan WhatsApp Anda untuk notifikasi otomatis"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">WhatsApp Connection</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Hubungkan akun WhatsApp dengan scan QR code
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={loadSessions}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>

        {/* Message Alert */}
        {message && (
          <div
            className={`p-4 rounded-lg flex items-center gap-3 ${message.includes("✅")
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
              }`}
          >
            {message.includes("✅") ? (
              <CheckCircle2 className="h-5 w-5 flex-shrink-0" />
            ) : (
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
            )}
            <span>{message.replace(/^[✅❌]\s*/, "")}</span>
          </div>
        )}

        <div className="grid gap-6">
          {/* Sessions List */}
          {sessionsData?.sessions && sessionsData.sessions.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {sessionsData.sessions.map((session) => (
                <Card key={session.id} className={session.status === "connected" ? "border-emerald-200 bg-emerald-50/10" : ""}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-base">{session.name}</CardTitle>
                        <CardDescription className="text-xs mt-1">
                          {session.phone_number || "Belum Terhubung"}
                        </CardDescription>
                      </div>
                      <Badge variant={getStatusBadge(session.status).variant} className="gap-1">
                        {(() => {
                          const Icon = getStatusBadge(session.status).icon;
                          return <Icon className="h-3 w-3" />;
                        })()}
                        {getStatusBadge(session.status).label}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* QR Code Display */}
                    {session.status === "scanning" && session.qr_code && (
                      <div className="bg-white p-4 rounded-xl border border-dashed border-slate-300 flex flex-col items-center">
                        <div className="mb-3 text-[10px] uppercase font-bold text-slate-400 tracking-widest text-center">
                          Scan QR Code dengan WhatsApp Anda
                        </div>
                        <div className="bg-slate-100 p-4 rounded-lg">
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250\u0026data=${encodeURIComponent(session.qr_code)}`}
                            alt="WhatsApp QR Code"
                            className="w-48 h-48"
                          />
                        </div>
                        <div className="mt-3 text-xs text-slate-500 text-center italic">
                          QR Code diperbarui otomatis setiap beberapa detik
                        </div>
                      </div>
                    )}

                    {/* Session Details */}
                    <div className="text-sm space-y-2 text-slate-600">
                      {session.status === "connected" && (
                        <div className="flex items-center gap-2 text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" />
                          <span className="font-medium text-xs">WhatsApp Terhubung \u0026 Siap Digunakan</span>
                        </div>
                      )}
                      {session.status === "disconnected" && (
                        <div className="flex flex-col gap-3">
                          <p className="text-xs text-slate-500 text-center py-4 bg-slate-100 rounded-lg">
                            WhatsApp belum terhubung. Silakan klik tombol hubungkan untuk memunculkan QR Code.
                          </p>
                          <Button onClick={connectWhatsApp} disabled={loading} className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700">
                            <QrCode className="h-4 w-4" />
                            Hubungkan WhatsApp
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    {session.status === "connected" && (
                      <div className="flex gap-2 pt-2 border-t">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => disconnectWhatsApp(session.id)}
                          disabled={loading}
                          className="w-full gap-2"
                        >
                          <LogOut className="h-4 w-4" />
                          Putuskan Koneksi
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border-dashed border-2 py-12 flex flex-col items-center justify-center">
              <Smartphone className="h-12 w-12 text-slate-300 mb-4" />
              <h3 className="text-lg font-medium text-slate-700">Inisialisasi WhatsApp Gateway</h3>
              <p className="text-sm text-slate-500 mb-6 max-w-xs text-center">
                Klik tombol di bawah untuk menyiapkan koneksi WhatsApp utama Anda.
              </p>
              <Button onClick={connectWhatsApp} disabled={loading} className="gap-2">
                <Plus className="h-4 w-4" />
                Mulai Konfigurasi
              </Button>
            </Card>
          )}

          {/* Test Message Card - Only show if connected */}
          {sessionsData?.sessions.some(s => s.status === "connected") && (
            <Card className="shadow-sm border-slate-300">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Send className="h-5 w-5 text-emerald-500" />
                  Kirim Pesan Uji Coba
                </CardTitle>
                <CardDescription>
                  Kirim pesan ke nomor HP lain untuk mengetes apakah integras WhatsApp sudah berjalan dengan baik.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 md:grid-cols-4">
                  <div className="space-y-2 md:col-span-1">
                    <Label htmlFor="test_phone">Nomor HP Tujuan</Label>
                    <Input
                      id="test_phone"
                      value={testPhoneNumber}
                      onChange={(e) => setTestPhoneNumber(e.target.value)}
                      placeholder="628123456789"
                      className="h-10"
                    />
                    <p className="text-[10px] text-slate-500">
                      Gunakan kode negara (Contoh: 628xxx)
                    </p>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="test_message">Isi Pesan</Label>
                    <Input
                      id="test_message"
                      value={testMessage}
                      onChange={(e) => setTestMessage(e.target.value)}
                      placeholder="Halo, ini adalah pesan uji coba dari sistem SPMB Batam."
                      className="h-10"
                    />
                  </div>

                  <div className="flex items-end md:col-span-1">
                    <Button
                      onClick={sendTestMessage}
                      disabled={loading}
                      className="w-full h-10 gap-2 bg-emerald-600 hover:bg-emerald-700"
                    >
                      <Send className="h-4 w-4" />
                      Kirim Sekarang
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Help Info */}
          <div className="bg-slate-100 p-6 rounded-xl border border-slate-300">
            <h4 className="font-semibold text-slate-800 mb-2 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-blue-500" />
              Saran Penggunaan
            </h4>
            <ul className="text-sm text-slate-600 space-y-1 ml-6 list-disc">
              <li>Gunakan nomor WhatsApp khusus untuk sistem notifikasi agar tidak tercampur.</li>
              <li>Pastikan koneksi internet di HP Anda stabil saat proses scanning.</li>
              <li>Jika koneksi terputus, Anda bisa melakukan scan ulang kapan saja melalui halaman ini.</li>
              <li>Sistem ini menggunakan library WhatsMeow untuk koneksi peer-to-peer langsung ke server WhatsApp.</li>
            </ul>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
