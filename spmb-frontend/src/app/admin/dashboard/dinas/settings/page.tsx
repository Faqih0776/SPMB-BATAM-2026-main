"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { TimelineManagement } from "@/components/admin/cms/TimelineManagement";
import { RequirementManagement } from "@/components/admin/cms/RequirementManagement";
import { FlowManagement } from "@/components/admin/cms/FlowManagement";
import { JuknisManagement } from "@/components/admin/cms/JuknisManagement";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Settings,
  Bell,
  Lock,
  Database,
  Globe,
  Mail,
  Calendar,
  Shield,
  Key,
  Server,
  Users,
  FileText,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Info,
  Upload,
  Video,
} from "lucide-react";

export const dynamic = "force-dynamic";

type SettingsTab =
  | "general"
  | "branding"
  | "cms"
  | "registration"
  | "age"
  | "security"
  | "notifications"
  | "system"
  | "advanced"
  | "ai";

interface SystemSettings {
  // General
  site_name: string;
  site_description: string;
  current_year: string;
  academic_year_start: string;
  academic_year_end: string;

  // Registration
  registration_open: boolean;
  registration_start: string;
  registration_end: string;
  max_schools: number;
  allow_multiple_choices: boolean;
  max_school_choices: number;
  enable_pilihan3: boolean;
  registration_cutoff_date: string;
  sd_min_age_years: number;
  sd_priority_age_years: number;
  sd_special_min_months: number;
  smp_max_age_years: number;
  age_validation_enabled: boolean;
  allow_age_override: boolean;

  // Security
  maintenance_mode: boolean;
  maintenance_message: string;
  enable_captcha: boolean;
  session_timeout: number;
  max_login_attempts: number;
  password_min_length: number;

  // Notifications
  email_notifications: boolean;
  sms_notifications: boolean;
  admin_email: string;
  notification_email: string;
  smtp_host: string;
  smtp_port: number;
  smtp_username: string;

  // System
  timezone: string;
  date_format: string;
  time_format: string;
  language: string;
  items_per_page: number;
  enable_audit_logs: boolean;
  log_retention_days: number;

  // Advanced
  enable_api: boolean;
  api_rate_limit: number;
  enable_cache: boolean;
  cache_ttl: number;
  backup_enabled: boolean;
  backup_schedule: string;
  backup_retention: number;

  // AI Settings
  ai_enabled: boolean;
  ai_provider: string;
  ai_model: string;
  ai_url: string;
  ai_api_key: string;
  verification_mode_kk: "ai_only" | "manual_only" | "hybrid";
  ollama_model: string;
  ollama_url: string;
  gemini_model: string;
  gemini_api_key: string;
  openai_api_key: string;
  openai_model: string;
  grok_api_key: string;
  grok_model: string;
  anthropic_api_key: string;
  anthropic_model: string;

  // Branding
  navbar_logo: string;
  footer_logo: string;
  sidebar_logo: string;
  admin_logo: string;
  login_logo: string;
  text_navbar: string;
  text_footer: string;
  copyright: string;
  running_text: string;
  facebook_url: string;
  instagram_url: string;
  youtube_url: string;
  email_url: string;
  website_url: string;
  privacy_url: string;
  terms_url: string;
  faq_url: string;
  about_us: string;
  contact_info: string;
}

export default function DinasAdminSettings() {
  const { token, admin } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [settings, setSettings] = useState<SystemSettings>({
    site_name: "SPMB System",
    site_description: "Sistem Penerimaan Peserta Didik Baru",
    current_year: "2025/2026",
    academic_year_start: "2025-07-01",
    academic_year_end: "2026-06-30",

    registration_open: true,
    registration_start: "2025-03-01",
    registration_end: "2025-06-30",
    max_schools: 0,
    allow_multiple_choices: true,
    max_school_choices: 3,
    enable_pilihan3: true,
    registration_cutoff_date: "",
    sd_min_age_years: 6,
    sd_priority_age_years: 7,
    sd_special_min_months: 66,
    smp_max_age_years: 15,
    age_validation_enabled: true,
    allow_age_override: true,

    maintenance_mode: false,
    maintenance_message:
      "Sistem sedang dalam pemeliharaan. Silakan coba lagi nanti.",
    enable_captcha: false,
    session_timeout: 60,
    max_login_attempts: 5,
    password_min_length: 8,

    email_notifications: true,
    sms_notifications: false,
    admin_email: "admin@spmb.local",
    notification_email: "noreply@spmb.local",
    smtp_host: "smtp.gmail.com",
    smtp_port: 587,
    smtp_username: "",

    timezone: "Asia/Jakarta",
    date_format: "DD/MM/YYYY",
    time_format: "24h",
    language: "id",
    items_per_page: 20,
    enable_audit_logs: true,
    log_retention_days: 90,

    enable_api: true,
    api_rate_limit: 100,
    enable_cache: true,
    cache_ttl: 3600,
    backup_enabled: true,
    backup_schedule: "daily",
    backup_retention: 30,
    ai_enabled: false,
    ai_provider: "ollama",
    ai_model: "glm-ocr:latest",
    ai_url: "",
    ai_api_key: "",
    verification_mode_kk: "hybrid",
    ollama_model: "glm-ocr:latest",
    ollama_url: "http://localhost:11434",
    gemini_model: "gemini-1.5-flash",
    gemini_api_key: "",
    openai_api_key: "",
    openai_model: "gpt-4-vision",
    grok_api_key: "",
    grok_model: "grok-vision-beta",
    anthropic_api_key: "",
    anthropic_model: "claude-3-5-sonnet-20241022",

    navbar_logo: "",
    footer_logo: "",
    sidebar_logo: "",
    admin_logo: "",
    login_logo: "",
    text_navbar: "SPMB Kota Batam",
    text_footer: "© 2025 Dinas Pendidikan Kota Batam. All rights reserved.",
    copyright: "© 2025 sanakcyber.com",
    running_text: "",
    facebook_url: "",
    instagram_url: "",
    youtube_url: "",
    email_url: "",
    website_url: "",
    privacy_url: "",
    terms_url: "",
    faq_url: "",
    about_us: "",
    contact_info: "",
  });

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [geminiModels, setGeminiModels] = useState<string[]>([]);
  const [openaiModels, setOpenaiModels] = useState<string[]>([]);
  const [grokModels, setGrokModels] = useState<string[]>([]);
  const [anthropicModels, setAnthropicModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);

  useEffect(() => {
    loadSettings();
  }, [token]);

  useEffect(() => {
    if (settings.ollama_url) fetchOllamaModels();
    if (settings.gemini_api_key) fetchGeminiModels();
    if (settings.openai_api_key) fetchOpenaiModels();
    if (settings.grok_api_key) fetchGrokModels();
    if (settings.anthropic_api_key) fetchAnthropicModels();
  }, [
    settings.ollama_url,
    settings.gemini_api_key,
    settings.openai_api_key,
    settings.grok_api_key,
    settings.anthropic_api_key,
  ]);

  const loadSettings = async () => {
    setInitialLoading(true);
    try {
      const res = await fetch(getApiUrl("api/v1/admin/dinas/settings"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data) {
          setSettings((prev) => ({ ...prev, ...data.data }));
        }
      }
    } catch (error) {
      console.error("Error loading settings:", error);
    } finally {
      setInitialLoading(false);
    }
  };

  const saveSettings = async () => {
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch(getApiUrl("api/v1/admin/dinas/settings"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setMessage("✅ Pengaturan berhasil disimpan!");
        setHasChanges(false);
        // Reload to get formatted dates and synchronized state
        loadSettings();
      } else {
        const result = await res.json();
        setMessage("❌ Gagal menyimpan pengaturan: " + result.message);
      }
    } catch (error) {
      setMessage("❌ Gagal menyimpan pengaturan");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 5000);
    }
  };

  const updateSetting = <K extends keyof SystemSettings>(
    key: K,
    value: SystemSettings[K],
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const fetchOllamaModels = async () => {
    setLoadingModels(true);
    try {
      const url = settings.ollama_url?.replace(/\/$/, "") + "/api/tags";
      const res = await fetch(url, { mode: "cors" });
      if (res.ok) {
        const data = await res.json();
        const models = data.models?.map((m: any) => m.name) || [];
        setOllamaModels(models.length > 0 ? models : []);
      } else {
        setOllamaModels([]);
      }
    } catch (error) {
      console.error("Gagal fetch Ollama models:", error);
      setOllamaModels([]);
    } finally {
      setLoadingModels(false);
    }
  };

  const fetchGeminiModels = async () => {
    try {
      const apiKey = settings.gemini_api_key;
      if (!apiKey) {
        setGeminiModels([]);
        return;
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
      );
      if (res.ok) {
        const data = await res.json();
        const models =
          data.models
            ?.filter((m: any) => m.name.includes("gemini"))
            ?.map((m: any) => m.name.replace("models/", ""))
            .sort() || [];
        setGeminiModels(models.length > 0 ? models : []);
      } else {
        setGeminiModels([]);
      }
    } catch (error) {
      console.error("Gagal fetch Gemini models:", error);
      setGeminiModels([]);
    }
  };

  const fetchOpenaiModels = async () => {
    try {
      const apiKey = settings.openai_api_key;
      if (!apiKey) {
        setOpenaiModels([]);
        return;
      }
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const data = await res.json();
        const models =
          data.data
            ?.filter(
              (m: any) => m.id.includes("gpt") || m.id.includes("vision"),
            )
            ?.map((m: any) => m.id)
            .sort() || [];
        setOpenaiModels(models.length > 0 ? models : []);
      } else {
        setOpenaiModels([]);
      }
    } catch (error) {
      console.error("Gagal fetch OpenAI models:", error);
      setOpenaiModels([]);
    }
  };

  const fetchGrokModels = async () => {
    try {
      const apiKey = settings.grok_api_key;
      if (!apiKey) {
        setGrokModels([]);
        return;
      }
      const res = await fetch("https://api.x.ai/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const data = await res.json();
        const models = data.data?.map((m: any) => m.id) || [];
        setGrokModels(models.length > 0 ? models : []);
      } else {
        setGrokModels([]);
      }
    } catch (error) {
      console.error("Gagal fetch Grok models:", error);
      setGrokModels([]);
    }
  };

  const fetchAnthropicModels = async () => {
    try {
      const apiKey = settings.anthropic_api_key;
      if (!apiKey) {
        setAnthropicModels([]);
        return;
      }
      const res = await fetch("https://api.anthropic.com/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const data = await res.json();
        const models = data.data?.map((m: any) => m.id).sort() || [];
        setAnthropicModels(models.length > 0 ? models : []);
      } else {
        setAnthropicModels([]);
      }
    } catch (error) {
      console.error("Gagal fetch Anthropic models:", error);
      setAnthropicModels([]);
    }
  };

  const tabs = [
    { id: "general" as SettingsTab, label: "Umum", icon: Settings },
    { id: "branding" as SettingsTab, label: "Tampilan", icon: Globe },
    { id: "cms" as SettingsTab, label: "Konten CMS", icon: FileText },
    { id: "registration" as SettingsTab, label: "Pendaftaran", icon: Calendar },
    { id: "age" as SettingsTab, label: "Umur Pendaftaran", icon: Users },
    { id: "security" as SettingsTab, label: "Keamanan", icon: Shield },
    { id: "notifications" as SettingsTab, label: "Notifikasi", icon: Bell },
    { id: "system" as SettingsTab, label: "Sistem", icon: Server },
    { id: "advanced" as SettingsTab, label: "Lanjutan", icon: Database },
    { id: "ai" as SettingsTab, label: "AI Verifikasi", icon: Server },
  ];

  if (initialLoading) {
    return (
      <AdminLayout title="Pengaturan Sistem" description="Memuat pengaturan...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Pengaturan Sistem"
      description="Konfigurasi sistem SPMB secara menyeluruh"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Pengaturan Sistem
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Kelola konfigurasi sistem SPMB Anda
            </p>
          </div>
          <div className="flex items-center gap-3">
            {hasChanges && (
              <Badge variant="outline" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                Perubahan belum disimpan
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={loadSettings}
              className="gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Reset
            </Button>
            <Button
              onClick={saveSettings}
              disabled={loading || !hasChanges}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              {loading ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl border border-slate-300">
          <div className="border-b border-slate-300 px-4">
            <div className="flex gap-1 overflow-x-auto">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                      activeTab === tab.id
                        ? "border-blue-600 text-blue-600"
                        : "border-transparent text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-6">
            {message && (
              <div
                className={`mb-6 p-4 rounded-lg flex items-center gap-3 ${
                  message.includes("✅")
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                {message.includes("✅") ? (
                  <CheckCircle2 className="h-5 w-5 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="h-5 w-5 flex-shrink-0" />
                )}
                <span>{message.replace(/^[✅❌]\s*/, "")}</span>
              </div>
            )}

            {/* Tab Content */}
            {activeTab === "branding" && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-5 w-5" />
                      Logo & Branding
                    </CardTitle>
                    <CardDescription>
                      Atur logo dan identitas visual aplikasi
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid gap-6 md:grid-cols-2">
                      {/* Logo Uploads */}
                      <LogoUploadItem
                        label="Logo Sidebar Admin"
                        description="Logo yang muncul di sidebar admin panel"
                        value={settings.sidebar_logo}
                        onUpload={(url) => updateSetting("sidebar_logo", url)}
                        type="sidebar"
                        token={token}
                      />
                      <LogoUploadItem
                        label="Logo Dashboard Utama"
                        description="Logo di Navbar publik"
                        value={settings.navbar_logo}
                        onUpload={(url) => updateSetting("navbar_logo", url)}
                        type="navbar"
                        token={token}
                      />
                      <LogoUploadItem
                        label="Logo Footer"
                        description="Logo di bagian bawah website publik"
                        value={settings.footer_logo}
                        onUpload={(url) => updateSetting("footer_logo", url)}
                        type="footer"
                        token={token}
                      />
                      <LogoUploadItem
                        label="Logo Halaman Login"
                        description="Logo di halaman login admin & peserta"
                        value={settings.login_logo}
                        onUpload={(url) => updateSetting("login_logo", url)}
                        type="login"
                        token={token}
                      />
                    </div>

                    <div className="border-t pt-6">
                      <div className="flex items-center justify-between p-4 bg-slate-100 rounded-xl border border-slate-300">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                            <Video className="w-6 h-6" />
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-900">
                              Video Sambutan
                            </h4>
                            <p className="text-sm text-slate-500">
                              Kelola video pop-up yang muncul di halaman utama
                              (halaman publik).
                            </p>
                          </div>
                        </div>
                        <Link href="/admin/dashboard/dinas/manage-greeting">
                          <Button variant="outline" className="gap-2">
                            Kelola Video
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </div>

                    <div className="border-t pt-6 space-y-6">
                      <div className="space-y-4">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Info className="h-4 w-4" />
                          Informasi Marquee (Running Text)
                        </h3>
                        <div className="space-y-2">
                          <Label htmlFor="running_text">Running Text</Label>
                          <Textarea
                            id="running_text"
                            value={settings.running_text}
                            onChange={(e) =>
                              updateSetting("running_text", e.target.value)
                            }
                            placeholder="Tulis running text di sini. Pisahkan dengan | untuk jeda..."
                            rows={2}
                          />
                          <p className="text-[10px] text-muted-foreground">
                            Running text akan muncul di bagian atas website
                            publik.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-4 border-t pt-6">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Globe className="h-4 w-4" />
                          Footer & Sosial Media
                        </h3>
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="copyright">Copyright Text</Label>
                            <Input
                              id="copyright"
                              value={settings.copyright}
                              onChange={(e) =>
                                updateSetting("copyright", e.target.value)
                              }
                              placeholder="© 2025 sanakcyber.com"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="email_url">Email Contact</Label>
                            <Input
                              id="email_url"
                              value={settings.email_url}
                              onChange={(e) =>
                                updateSetting("email_url", e.target.value)
                              }
                              placeholder="kontak@sekolah.sch.id"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="facebook_url">Facebook URL</Label>
                            <Input
                              id="facebook_url"
                              value={settings.facebook_url}
                              onChange={(e) =>
                                updateSetting("facebook_url", e.target.value)
                              }
                              placeholder="https://facebook.com/..."
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="instagram_url">Instagram URL</Label>
                            <Input
                              id="instagram_url"
                              value={settings.instagram_url}
                              onChange={(e) =>
                                updateSetting("instagram_url", e.target.value)
                              }
                              placeholder="https://instagram.com/..."
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="youtube_url">Youtube URL</Label>
                            <Input
                              id="youtube_url"
                              value={settings.youtube_url}
                              onChange={(e) =>
                                updateSetting("youtube_url", e.target.value)
                              }
                              placeholder="https://youtube.com/..."
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="website_url">
                              Main Website URL
                            </Label>
                            <Input
                              id="website_url"
                              value={settings.website_url}
                              onChange={(e) =>
                                updateSetting("website_url", e.target.value)
                              }
                              placeholder="https://sekolah.sch.id"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="privacy_url">
                              Privacy Policy URL
                            </Label>
                            <Input
                              id="privacy_url"
                              value={settings.privacy_url || ""}
                              onChange={(e) =>
                                updateSetting("privacy_url", e.target.value)
                              }
                              placeholder="https://example.com/privacy"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="terms_url">
                              Terms and Conditions URL
                            </Label>
                            <Input
                              id="terms_url"
                              value={settings.terms_url || ""}
                              onChange={(e) =>
                                updateSetting("terms_url", e.target.value)
                              }
                              placeholder="https://example.com/terms"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="faq_url">FAQ URL</Label>
                            <Input
                              id="faq_url"
                              value={settings.faq_url || ""}
                              onChange={(e) =>
                                updateSetting("faq_url", e.target.value)
                              }
                              placeholder="https://example.com/faq"
                            />
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2 mt-4">
                          <div className="space-y-2">
                            <Label htmlFor="about_us">
                              Tentang Kami (Tentang Dinas/Sekolah)
                            </Label>
                            <Textarea
                              id="about_us"
                              value={settings.about_us}
                              onChange={(e) =>
                                updateSetting("about_us", e.target.value)
                              }
                              placeholder="Tulis profil singkat..."
                              rows={4}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="contact_info">
                              Info Kontak (Alamat/Telp)
                            </Label>
                            <Textarea
                              id="contact_info"
                              value={settings.contact_info}
                              onChange={(e) =>
                                updateSetting("contact_info", e.target.value)
                              }
                              placeholder="Tulis alamat lengkap dan nomor telepon..."
                              rows={4}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
            {activeTab === "cms" && (
              <div className="space-y-6">
                <TimelineManagement token={token} />
                <RequirementManagement token={token} />
                <FlowManagement token={token} />
                <JuknisManagement token={token} />
              </div>
            )}
            {activeTab === "ai" && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Server className="h-5 w-5" />
                      Status AI Verifikasi
                    </CardTitle>
                    <CardDescription>
                      Aktifkan atau nonaktifkan fitur verifikasi otomatis
                      berbasis AI
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base text-slate-900 font-bold">
                          Aktifkan AI
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Gunakan AI untuk menganalisis dokumen peserta secara
                          otomatis
                        </p>
                      </div>
                      <Switch
                        checked={settings.ai_enabled}
                        onCheckedChange={(checked) =>
                          updateSetting("ai_enabled", checked)
                        }
                      />
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 mt-4">
                      <div className="space-y-2">
                        <Label>Mode Verifikasi KK</Label>
                        <select
                          value={settings.verification_mode_kk}
                          onChange={(e) =>
                            updateSetting(
                              "verification_mode_kk",
                              e.target.value as
                                | "ai_only"
                                | "manual_only"
                                | "hybrid",
                            )
                          }
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="ai_only">AI Saja</option>
                          <option value="manual_only">Manual Saja</option>
                          <option value="hybrid">Kombinasi (AI Assist)</option>
                        </select>
                        <p className="text-xs text-slate-500">
                          `ai_only` memakai hasil AI sebagai keputusan awal,
                          `manual_only` melewati AI, `hybrid` menjadikan AI
                          sebagai rekomendasi operator.
                        </p>
                      </div>

                      <div className="space-y-2 md:col-span-2">
                        <Label className="font-bold text-base">
                          Pilih AI Provider yang Akan Digunakan
                        </Label>
                        <p className="text-xs text-slate-500 mb-2">
                          Atur konfigurasi untuk setiap provider AI
                        </p>
                      </div>

                      <div className="md:col-span-2 grid gap-6 p-4 border rounded-xl bg-slate-50">
                        {/* Ollama */}
                        <div className="grid gap-4 md:grid-cols-2 pb-4 border-b">
                          <div className="space-y-2">
                            <Label className="text-blue-600 font-bold">
                              Ollama URL
                            </Label>
                            <Input
                              value={settings.ollama_url}
                              onChange={(e) =>
                                updateSetting("ollama_url", e.target.value)
                              }
                              placeholder="http://192.168.100.254:11434"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-blue-600 font-bold">
                              Ollama Model{" "}
                              {loadingModels &&
                                ollamaModels.length === 0 &&
                                "🔄"}
                            </Label>
                            {ollamaModels.length > 0 ? (
                              <select
                                value={settings.ollama_model}
                                onChange={(e) =>
                                  updateSetting("ollama_model", e.target.value)
                                }
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                              >
                                {ollamaModels.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Input
                                value={settings.ollama_model}
                                onChange={(e) =>
                                  updateSetting("ollama_model", e.target.value)
                                }
                                placeholder="glm-ocr:latest"
                              />
                            )}
                          </div>
                        </div>

                        {/* Gemini */}
                        <div className="grid gap-4 md:grid-cols-2 pb-4 border-b">
                          <div className="space-y-2">
                            <Label className="text-emerald-600 font-bold">
                              Gemini API Key
                            </Label>
                            <Input
                              value={settings.gemini_api_key}
                              onChange={(e) =>
                                updateSetting("gemini_api_key", e.target.value)
                              }
                              type="password"
                              placeholder="Gemini API Key..."
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-emerald-600 font-bold">
                              Gemini Model{" "}
                              {loadingModels &&
                                geminiModels.length === 0 &&
                                "🔄"}
                            </Label>
                            {geminiModels.length > 0 ? (
                              <select
                                value={settings.gemini_model}
                                onChange={(e) =>
                                  updateSetting("gemini_model", e.target.value)
                                }
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                              >
                                {geminiModels.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Input
                                value={settings.gemini_model}
                                onChange={(e) =>
                                  updateSetting("gemini_model", e.target.value)
                                }
                                placeholder="gemini-1.5-flash"
                              />
                            )}
                          </div>
                        </div>

                        {/* OpenAI */}
                        <div className="grid gap-4 md:grid-cols-2 pb-4 border-b">
                          <div className="space-y-2">
                            <Label className="text-orange-600 font-bold">
                              OpenAI API Key
                            </Label>
                            <Input
                              value={settings.openai_api_key}
                              onChange={(e) =>
                                updateSetting("openai_api_key", e.target.value)
                              }
                              type="password"
                              placeholder="sk-..."
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-orange-600 font-bold">
                              OpenAI Model{" "}
                              {loadingModels &&
                                openaiModels.length === 0 &&
                                "🔄"}
                            </Label>
                            {openaiModels.length > 0 ? (
                              <select
                                value={settings.openai_model}
                                onChange={(e) =>
                                  updateSetting("openai_model", e.target.value)
                                }
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                              >
                                {openaiModels.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Input
                                value={settings.openai_model}
                                onChange={(e) =>
                                  updateSetting("openai_model", e.target.value)
                                }
                                placeholder="gpt-4-vision"
                              />
                            )}
                          </div>
                        </div>

                        {/* Grok */}
                        <div className="grid gap-4 md:grid-cols-2 pb-4 border-b">
                          <div className="space-y-2">
                            <Label className="text-purple-600 font-bold">
                              Grok API Key
                            </Label>
                            <Input
                              value={settings.grok_api_key}
                              onChange={(e) =>
                                updateSetting("grok_api_key", e.target.value)
                              }
                              type="password"
                              placeholder="xai-..."
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-purple-600 font-bold">
                              Grok Model{" "}
                              {loadingModels && grokModels.length === 0 && "🔄"}
                            </Label>
                            {grokModels.length > 0 ? (
                              <select
                                value={settings.grok_model}
                                onChange={(e) =>
                                  updateSetting("grok_model", e.target.value)
                                }
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                              >
                                {grokModels.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Input
                                value={settings.grok_model}
                                onChange={(e) =>
                                  updateSetting("grok_model", e.target.value)
                                }
                                placeholder="grok-vision-beta"
                              />
                            )}
                          </div>
                        </div>

                        {/* Anthropic */}
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label className="text-red-600 font-bold">
                              Anthropic API Key
                            </Label>
                            <Input
                              value={settings.anthropic_api_key}
                              onChange={(e) =>
                                updateSetting(
                                  "anthropic_api_key",
                                  e.target.value,
                                )
                              }
                              type="password"
                              placeholder="sk-ant-..."
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-red-600 font-bold">
                              Anthropic Model{" "}
                              {loadingModels &&
                                anthropicModels.length === 0 &&
                                "🔄"}
                            </Label>
                            {anthropicModels.length > 0 ? (
                              <select
                                value={settings.anthropic_model}
                                onChange={(e) =>
                                  updateSetting(
                                    "anthropic_model",
                                    e.target.value,
                                  )
                                }
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                              >
                                {anthropicModels.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Input
                                value={settings.anthropic_model}
                                onChange={(e) =>
                                  updateSetting(
                                    "anthropic_model",
                                    e.target.value,
                                  )
                                }
                                placeholder="claude-3-5-sonnet-20241022"
                              />
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-500 italic">
                          * Pilih provider utama di dropdown "AI Provider" di
                          atas. Semua konfigurasi tersimpan dan tersinkronisasi
                          otomatis.
                        </p>
                      </div>

                      <div className="space-y-2 md:col-span-2">
                        <Label>Primary AI Provider</Label>
                        <select
                          value={settings.ai_provider}
                          onChange={(e) =>
                            updateSetting("ai_provider", e.target.value)
                          }
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="ollama">Ollama (Self-Hosted)</option>
                          <option value="gemini">Google Gemini</option>
                          <option value="openai">OpenAI</option>
                          <option value="grok">Grok (X.AI)</option>
                          <option value="anthropic">Anthropic Claude</option>
                        </select>
                        <p className="text-xs text-slate-500">
                          Provider yang dipilih di sini akan digunakan untuk
                          verifikasi dokumen
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          try {
                            const res = await fetch(
                              getApiUrl("api/v1/admin/ai/test"),
                              {
                                method: "POST",
                                headers: {
                                  "Content-Type": "application/json",
                                  Authorization: `Bearer ${token}`,
                                },
                                body: JSON.stringify({
                                  ai_provider: settings.ai_provider,
                                  ai_model: settings.ai_model,
                                  api_key: settings.ai_api_key,
                                  ollama_base_url: settings.ai_url,
                                }),
                              },
                            );
                            const data = await res.json();
                            if (res.ok) alert("✅ Koneksi AI Berhasil!");
                            else alert("❌ Koneksi AI Gagal: " + data.message);
                          } catch (e) {
                            alert("❌ Error menghubungi API");
                          }
                        }}
                      >
                        Tes Koneksi AI
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
            {activeTab === "general" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">
                    Informasi Sistem
                  </h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="site_name">Nama Sistem</Label>
                      <Input
                        id="site_name"
                        value={settings.site_name}
                        onChange={(e) =>
                          updateSetting("site_name", e.target.value)
                        }
                        placeholder="SPMB System"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="current_year">Tahun Ajaran</Label>
                      <Input
                        id="current_year"
                        value={settings.current_year}
                        onChange={(e) =>
                          updateSetting("current_year", e.target.value)
                        }
                        placeholder="2025/2026"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="site_description">Deskripsi Sistem</Label>
                      <Textarea
                        id="site_description"
                        value={settings.site_description}
                        onChange={(e) =>
                          updateSetting("site_description", e.target.value)
                        }
                        rows={3}
                        placeholder="Sistem Penerimaan Peserta Didik Baru"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t pt-6">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">
                    Tahun Akademik
                  </h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="academic_year_start">Tanggal Mulai</Label>
                      <Input
                        id="academic_year_start"
                        type="date"
                        value={settings.academic_year_start}
                        onChange={(e) =>
                          updateSetting("academic_year_start", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="academic_year_end">Tanggal Selesai</Label>
                      <Input
                        id="academic_year_end"
                        type="date"
                        value={settings.academic_year_end}
                        onChange={(e) =>
                          updateSetting("academic_year_end", e.target.value)
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "registration" && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      Status Pendaftaran
                    </CardTitle>
                    <CardDescription>
                      Atur periode dan status pendaftaran peserta didik baru
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Buka Pendaftaran</Label>
                        <p className="text-sm text-muted-foreground">
                          Izinkan pendaftaran baru saat sistem aktif
                        </p>
                      </div>
                      <Switch
                        checked={settings.registration_open}
                        onCheckedChange={(checked) =>
                          updateSetting("registration_open", checked)
                        }
                      />
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="registration_start">
                          Tanggal Mulai Pendaftaran
                        </Label>
                        <Input
                          id="registration_start"
                          type="date"
                          value={settings.registration_start}
                          onChange={(e) =>
                            updateSetting("registration_start", e.target.value)
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="registration_end">
                          Tanggal Selesai Pendaftaran
                        </Label>
                        <Input
                          id="registration_end"
                          type="date"
                          value={settings.registration_end}
                          onChange={(e) =>
                            updateSetting("registration_end", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-5 w-5" />
                      Cakupan Kelurahan
                    </CardTitle>
                    <CardDescription>
                      Jalur berbasis wilayah mengikuti irisan kelurahan, bukan
                      radius
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Gunakan pengaturan irisan di level sekolah atau halaman
                      cakupan kelurahan untuk menentukan sekolah mana yang valid
                      bagi peserta berdasarkan kelurahan.
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Pilihan Sekolah
                    </CardTitle>
                    <CardDescription>
                      Konfigurasi pilihan sekolah untuk peserta didik
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">
                          Izinkan Banyak Pilihan
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Peserta dapat memilih lebih dari satu sekolah
                        </p>
                      </div>
                      <Switch
                        checked={settings.allow_multiple_choices}
                        onCheckedChange={(checked) =>
                          updateSetting("allow_multiple_choices", checked)
                        }
                      />
                    </div>

                    {settings.allow_multiple_choices && (
                      <div className="space-y-2">
                        <Label htmlFor="max_school_choices">
                          Maksimum Pilihan Sekolah
                        </Label>
                        <Input
                          id="max_school_choices"
                          type="number"
                          min={1}
                          max={10}
                          value={settings.max_school_choices}
                          onChange={(e) =>
                            updateSetting(
                              "max_school_choices",
                              parseInt(e.target.value) || 1,
                            )
                          }
                        />
                        <p className="text-xs text-muted-foreground">
                          Peserta dapat memilih maksimal 2 sekolah.
                        </p>
                      </div>
                    )}


                    <div className="space-y-2">
                      <Label htmlFor="max_schools">
                        Maksimum Sekolah Aktif
                      </Label>
                      <Input
                        id="max_schools"
                        type="number"
                        min={0}
                        value={settings.max_schools}
                        onChange={(e) =>
                          updateSetting(
                            "max_schools",
                            parseInt(e.target.value) || 0,
                          )
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        0 = tidak ada batasan
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === "age" && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      Aturan Umur Pendaftaran
                    </CardTitle>
                    <CardDescription>
                      Atur batas usia SD dan SMP berdasarkan tanggal acuan
                      manual
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="registration_cutoff_date">
                          Tanggal Acuan Umur
                        </Label>
                        <Input
                          id="registration_cutoff_date"
                          type="date"
                          value={settings.registration_cutoff_date}
                          onChange={(e) =>
                            updateSetting(
                              "registration_cutoff_date",
                              e.target.value,
                            )
                          }
                        />
                        <p className="text-xs text-muted-foreground">
                          Umur dihitung berdasarkan tanggal ini (manual).
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sd_special_min_months">
                          SD Minimum Khusus (Bulan)
                        </Label>
                        <Input
                          id="sd_special_min_months"
                          type="number"
                          min={0}
                          value={settings.sd_special_min_months}
                          onChange={(e) =>
                            updateSetting(
                              "sd_special_min_months",
                              parseInt(e.target.value) || 0,
                            )
                          }
                        />
                        <p className="text-xs text-muted-foreground">
                          Contoh 66 bulan = 5,5 tahun (kasus khusus).
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="sd_min_age_years">
                          SD Minimal (Tahun)
                        </Label>
                        <Input
                          id="sd_min_age_years"
                          type="number"
                          min={0}
                          value={settings.sd_min_age_years}
                          onChange={(e) =>
                            updateSetting(
                              "sd_min_age_years",
                              parseInt(e.target.value) || 0,
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sd_priority_age_years">
                          SD Prioritas (Tahun)
                        </Label>
                        <Input
                          id="sd_priority_age_years"
                          type="number"
                          min={0}
                          value={settings.sd_priority_age_years}
                          onChange={(e) =>
                            updateSetting(
                              "sd_priority_age_years",
                              parseInt(e.target.value) || 0,
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="smp_max_age_years">
                          SMP Maksimal (Tahun)
                        </Label>
                        <Input
                          id="smp_max_age_years"
                          type="number"
                          min={0}
                          value={settings.smp_max_age_years}
                          onChange={(e) =>
                            updateSetting(
                              "smp_max_age_years",
                              parseInt(e.target.value) || 0,
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-3 border-t">
                      <div className="space-y-0.5">
                        <Label className="text-base">Validasi Umur Aktif</Label>
                        <p className="text-sm text-muted-foreground">
                          Jika dimatikan, validasi umur tidak dilakukan.
                        </p>
                      </div>
                      <Switch
                        checked={settings.age_validation_enabled}
                        onCheckedChange={(checked) =>
                          updateSetting("age_validation_enabled", checked)
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">
                          Izinkan Override Admin
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Admin dapat melewati validasi umur jika diperlukan.
                        </p>
                      </div>
                      <Switch
                        checked={settings.allow_age_override}
                        onCheckedChange={(checked) =>
                          updateSetting("allow_age_override", checked)
                        }
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === "security" && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="h-5 w-5" />
                      Mode Maintenance
                    </CardTitle>
                    <CardDescription>
                      Atur sistem dalam mode pemeliharaan
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Maintenance Mode</Label>
                        <p className="text-sm text-muted-foreground">
                          Sembunyikan sistem dari publik saat pemeliharaan
                        </p>
                      </div>
                      <Switch
                        checked={settings.maintenance_mode}
                        onCheckedChange={(checked) =>
                          updateSetting("maintenance_mode", checked)
                        }
                      />
                    </div>

                    {settings.maintenance_mode && (
                      <div className="space-y-2">
                        <Label htmlFor="maintenance_message">
                          Pesan Maintenance
                        </Label>
                        <Textarea
                          id="maintenance_message"
                          value={settings.maintenance_message}
                          onChange={(e) =>
                            updateSetting("maintenance_message", e.target.value)
                          }
                          rows={3}
                          placeholder="Sistem sedang dalam pemeliharaan..."
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Lock className="h-5 w-5" />
                      Keamanan Akun
                    </CardTitle>
                    <CardDescription>
                      Konfigurasi keamanan akses dan sesi
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Enable CAPTCHA</Label>
                        <p className="text-sm text-muted-foreground">
                          Gunakan CAPTCHA untuk mencegah bot
                        </p>
                      </div>
                      <Switch
                        checked={settings.enable_captcha}
                        onCheckedChange={(checked) =>
                          updateSetting("enable_captcha", checked)
                        }
                      />
                    </div>

                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="session_timeout">
                          Timeout Sesi (menit)
                        </Label>
                        <Input
                          id="session_timeout"
                          type="number"
                          min={5}
                          max={480}
                          value={settings.session_timeout}
                          onChange={(e) =>
                            updateSetting(
                              "session_timeout",
                              parseInt(e.target.value) || 60,
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="max_login_attempts">
                          Max Login Gagal
                        </Label>
                        <Input
                          id="max_login_attempts"
                          type="number"
                          min={3}
                          max={10}
                          value={settings.max_login_attempts}
                          onChange={(e) =>
                            updateSetting(
                              "max_login_attempts",
                              parseInt(e.target.value) || 5,
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="password_min_length">
                          Min. Password
                        </Label>
                        <Input
                          id="password_min_length"
                          type="number"
                          min={6}
                          max={32}
                          value={settings.password_min_length}
                          onChange={(e) =>
                            updateSetting(
                              "password_min_length",
                              parseInt(e.target.value) || 8,
                            )
                          }
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === "notifications" && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Bell className="h-5 w-5" />
                      Pengaturan Notifikasi
                    </CardTitle>
                    <CardDescription>
                      Konfigurasi notifikasi email dan SMS
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Notifikasi Email</Label>
                        <p className="text-sm text-muted-foreground">
                          Kirim notifikasi via email
                        </p>
                      </div>
                      <Switch
                        checked={settings.email_notifications}
                        onCheckedChange={(checked) =>
                          updateSetting("email_notifications", checked)
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Notifikasi SMS</Label>
                        <p className="text-sm text-muted-foreground">
                          Kirim notifikasi via SMS (memerlukan integrasi)
                        </p>
                      </div>
                      <Switch
                        checked={settings.sms_notifications}
                        onCheckedChange={(checked) =>
                          updateSetting("sms_notifications", checked)
                        }
                      />
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="admin_email">Email Admin</Label>
                        <Input
                          id="admin_email"
                          type="email"
                          value={settings.admin_email}
                          onChange={(e) =>
                            updateSetting("admin_email", e.target.value)
                          }
                          placeholder="admin@spmb.local"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="notification_email">
                          Email Notifikasi
                        </Label>
                        <Input
                          id="notification_email"
                          type="email"
                          value={settings.notification_email}
                          onChange={(e) =>
                            updateSetting("notification_email", e.target.value)
                          }
                          placeholder="noreply@spmb.local"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Mail className="h-5 w-5" />
                      Konfigurasi SMTP
                    </CardTitle>
                    <CardDescription>
                      Pengaturan server email untuk pengiriman notifikasi
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2 md:col-span-2">
                        <Label htmlFor="smtp_host">SMTP Host</Label>
                        <Input
                          id="smtp_host"
                          value={settings.smtp_host}
                          onChange={(e) =>
                            updateSetting("smtp_host", e.target.value)
                          }
                          placeholder="smtp.gmail.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="smtp_port">Port</Label>
                        <Input
                          id="smtp_port"
                          type="number"
                          value={settings.smtp_port}
                          onChange={(e) =>
                            updateSetting(
                              "smtp_port",
                              parseInt(e.target.value) || 587,
                            )
                          }
                          placeholder="587"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="smtp_username">SMTP Username</Label>
                      <Input
                        id="smtp_username"
                        value={settings.smtp_username}
                        onChange={(e) =>
                          updateSetting("smtp_username", e.target.value)
                        }
                        placeholder="username@email.com"
                      />
                    </div>

                    <div className="rounded-lg bg-blue-50 p-4 border border-blue-200">
                      <div className="flex gap-3">
                        <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-blue-800">
                          <p className="font-medium mb-1">Informasi Keamanan</p>
                          <p>
                            Password SMTP disimpan terenkripsi. Gunakan app
                            password untuk Gmail.
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === "system" && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-5 w-5" />
                      Lokalisasi & Format
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="timezone">Zona Waktu</Label>
                        <select
                          id="timezone"
                          value={settings.timezone}
                          onChange={(e) =>
                            updateSetting("timezone", e.target.value)
                          }
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="Asia/Jakarta">WIB (GMT+7)</option>
                          <option value="Asia/Makassar">WITA (GMT+8)</option>
                          <option value="Asia/Jayapura">WIT (GMT+9)</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="language">Bahasa</Label>
                        <select
                          id="language"
                          value={settings.language}
                          onChange={(e) =>
                            updateSetting("language", e.target.value)
                          }
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="id">Indonesia</option>
                          <option value="en">English</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="date_format">Format Tanggal</Label>
                        <select
                          id="date_format"
                          value={settings.date_format}
                          onChange={(e) =>
                            updateSetting("date_format", e.target.value)
                          }
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                          <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                          <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="time_format">Format Waktu</Label>
                        <select
                          id="time_format"
                          value={settings.time_format}
                          onChange={(e) =>
                            updateSetting("time_format", e.target.value)
                          }
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="24h">24 Jam</option>
                          <option value="12h">12 Jam (AM/PM)</option>
                        </select>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Tampilan & Logging
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="items_per_page">Item Per Halaman</Label>
                        <Input
                          id="items_per_page"
                          type="number"
                          min={10}
                          max={100}
                          step={10}
                          value={settings.items_per_page}
                          onChange={(e) =>
                            updateSetting(
                              "items_per_page",
                              parseInt(e.target.value) || 20,
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="log_retention_days">
                          Retensi Log (hari)
                        </Label>
                        <Input
                          id="log_retention_days"
                          type="number"
                          min={7}
                          max={365}
                          value={settings.log_retention_days}
                          onChange={(e) =>
                            updateSetting(
                              "log_retention_days",
                              parseInt(e.target.value) || 90,
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Enable Audit Logs</Label>
                        <p className="text-sm text-muted-foreground">
                          Catat semua aktivitas admin
                        </p>
                      </div>
                      <Switch
                        checked={settings.enable_audit_logs}
                        onCheckedChange={(checked) =>
                          updateSetting("enable_audit_logs", checked)
                        }
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === "advanced" && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Key className="h-5 w-5" />
                      Konfigurasi API
                    </CardTitle>
                    <CardDescription>
                      Pengaturan API untuk integrasi eksternal
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Enable API</Label>
                        <p className="text-sm text-muted-foreground">
                          Izinkan akses API untuk integrasi
                        </p>
                      </div>
                      <Switch
                        checked={settings.enable_api}
                        onCheckedChange={(checked) =>
                          updateSetting("enable_api", checked)
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="api_rate_limit">
                        Rate Limit (req/menit)
                      </Label>
                      <Input
                        id="api_rate_limit"
                        type="number"
                        min={10}
                        max={1000}
                        value={settings.api_rate_limit}
                        onChange={(e) =>
                          updateSetting(
                            "api_rate_limit",
                            parseInt(e.target.value) || 100,
                          )
                        }
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Database className="h-5 w-5" />
                      Konfigurasi Cache
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Enable Cache</Label>
                        <p className="text-sm text-muted-foreground">
                          Tingkatkan performa dengan caching
                        </p>
                      </div>
                      <Switch
                        checked={settings.enable_cache}
                        onCheckedChange={(checked) =>
                          updateSetting("enable_cache", checked)
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="cache_ttl">Cache TTL (detik)</Label>
                      <Input
                        id="cache_ttl"
                        type="number"
                        min={60}
                        max={86400}
                        value={settings.cache_ttl}
                        onChange={(e) =>
                          updateSetting(
                            "cache_ttl",
                            parseInt(e.target.value) || 3600,
                          )
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Berapa lama cache disimpan sebelum refresh
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Server className="h-5 w-5" />
                      Konfigurasi Backup
                    </CardTitle>
                    <CardDescription>
                      Pengaturan otomatisasi backup database
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between py-3 border-b">
                      <div className="space-y-0.5">
                        <Label className="text-base">Backup Otomatis</Label>
                        <p className="text-sm text-muted-foreground">
                          Aktifkan backup terjadwal
                        </p>
                      </div>
                      <Switch
                        checked={settings.backup_enabled}
                        onCheckedChange={(checked) =>
                          updateSetting("backup_enabled", checked)
                        }
                      />
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="backup_schedule">Jadwal Backup</Label>
                        <select
                          id="backup_schedule"
                          value={settings.backup_schedule}
                          onChange={(e) =>
                            updateSetting("backup_schedule", e.target.value)
                          }
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="hourly">Setiap Jam</option>
                          <option value="daily">Harian</option>
                          <option value="weekly">Mingguan</option>
                          <option value="monthly">Bulanan</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="backup_retention">
                          Retensi Backup (hari)
                        </Label>
                        <Input
                          id="backup_retention"
                          type="number"
                          min={7}
                          max={365}
                          value={settings.backup_retention}
                          onChange={(e) =>
                            updateSetting(
                              "backup_retention",
                              parseInt(e.target.value) || 30,
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="rounded-lg bg-emerald-50 p-4 border border-amber-200">
                      <div className="flex gap-3">
                        <AlertTriangle className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-amber-800">
                          <p className="font-medium mb-1">Penting</p>
                          <p>
                            Pastikan penyimpanan mencukupi untuk backup. Backup
                            lama akan otomatis dihapus sesuai retensi.
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

interface LogoUploadItemProps {
  label: string;
  description: string;
  value: string;
  onUpload: (url: string) => void;
  type: string;
  token: string | null;
}

function LogoUploadItem({
  label,
  description,
  value,
  onUpload,
  type,
  token,
}: LogoUploadItemProps) {
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type);

      const res = await fetch(getApiUrl("api/v1/admin/dinas/settings/logo"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        onUpload(data.url);
      } else {
        const err = await res.json();
        alert("Gagal upload: " + err.message);
      }
    } catch (error) {
      console.error("Upload error:", error);
      alert("Terjadi kesalahan saat upload");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3 p-4 rounded-xl border border-slate-300 bg-slate-100/50">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <Label className="text-sm font-semibold text-slate-900">
            {label}
          </Label>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        {value && (
          <div className="relative h-12 w-12 rounded-lg border bg-white overflow-hidden flex-shrink-0">
            <img
              src={value}
              alt={label}
              className="h-full w-full object-contain"
            />
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            id={`logo-upload-${type}`}
            disabled={uploading}
          />
          <Label
            htmlFor={`logo-upload-${type}`}
            className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors"
          >
            <Upload
              className={`h-3.5 w-3.5 ${uploading ? "animate-bounce" : ""}`}
            />
            {uploading ? "Mendugah..." : "Pilih Logo"}
          </Label>
        </div>
        {value && (
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
            onClick={() => onUpload("")}
          >
            Hapus
          </Button>
        )}
      </div>
    </div>
  );
}
