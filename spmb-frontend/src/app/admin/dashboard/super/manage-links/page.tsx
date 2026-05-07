"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Link as LinkIcon, 
  Save, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle,
  Globe,
  Instagram,
  Facebook,
  Youtube,
  Mail,
  MessageCircle,
  FileText,
  Shield,
  HelpCircle
} from "lucide-react";

export const dynamic = "force-dynamic";

interface LinkSettings {
  facebook_url: string;
  instagram_url: string;
  youtube_url: string;
  email_url: string;
  website_url: string;
  whatsapp_url: string;
  privacy_url: string;
  terms_url: string;
  faq_url: string;
  privacy_content: string;
  terms_content: string;
}

export default function ManageLinksPage() {
  const { token } = useAdminAuth();
  const [links, setLinks] = useState<LinkSettings>({
    facebook_url: "",
    instagram_url: "",
    youtube_url: "",
    email_url: "",
    website_url: "",
    whatsapp_url: "",
    privacy_url: "",
    terms_url: "",
    faq_url: "",
    privacy_content: "",
    terms_content: "",
  });

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    loadLinks();
  }, [token]);

  const loadLinks = async () => {
    setInitialLoading(true);
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/settings"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data) {
          const s = data.data;
          setLinks({
            facebook_url: s.facebook_url || "",
            instagram_url: s.instagram_url || "",
            youtube_url: s.youtube_url || "",
            email_url: s.email_url || "",
            website_url: s.website_url || "",
            whatsapp_url: s.whatsapp_url || "",
            privacy_url: s.privacy_url || "",
            terms_url: s.terms_url || "",
            faq_url: s.faq_url || "",
            privacy_content: s.privacy_content || "",
            terms_content: s.terms_content || "",
          });
        }
      }
    } catch (error) {
      console.error("Error loading links:", error);
    } finally {
      setInitialLoading(false);
      setHasChanges(false);
    }
  };

  const saveLinks = async () => {
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/settings"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(links),
      });
      if (res.ok) {
        setMessage("✅ Tautan berhasil disimpan!");
        setHasChanges(false);
      } else {
        const result = await res.json();
        setMessage("❌ Gagal menyimpan tautan: " + result.message);
      }
    } catch (error) {
      setMessage("❌ Gagal menyimpan tautan");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 5000);
    }
  };

  const updateLink = (key: keyof LinkSettings, value: string) => {
    setLinks((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  if (initialLoading) {
    return (
      <AdminLayout title="Kelola Tautan" description="Memuat data...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Kelola Tautan Eksternal"
      description="Atur semua link yang digunakan di aplikasi Mobile dan Website"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Kelola Tautan</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Konfigurasi URL untuk Media Sosial, Kebijakan Privasi, dan FAQ
            </p>
          </div>
          <div className="flex items-center gap-3">
            {hasChanges && (
              <Badge variant="outline" className="gap-1 animate-pulse border-amber-500 text-amber-700 bg-amber-50">
                <AlertTriangle className="h-3 w-3" />
                Perubahan belum disimpan
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={loadLinks}
              className="gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Reset
            </Button>
            <Button
              onClick={saveLinks}
              disabled={loading || !hasChanges}
              className="gap-2 bg-blue-600 hover:bg-blue-700"
            >
              <Save className="h-4 w-4" />
              {loading ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </div>

        {message && (
          <div
            className={`p-4 rounded-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300 ${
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

        <div className="grid gap-6 md:grid-cols-2">
          {/* Mobile & Legal Links */}
          <Card className="border-slate-300 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-300">
            <CardHeader className="bg-slate-50 border-b border-slate-300">
              <CardTitle className="flex items-center gap-2 text-blue-700">
                <Shield className="h-5 w-5" />
                Aplikasi Mobile & Legal
              </CardTitle>
              <CardDescription>
                Tautan penting yang muncul di aplikasi mobile (Android/iOS)
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-2 group">
                <Label htmlFor="privacy_url" className="flex items-center gap-2 group-focus-within:text-blue-600 transition-colors">
                  <Shield className="h-4 w-4" />
                  Kebijakan Privasi (Privacy Policy)
                </Label>
                <Input
                  id="privacy_url"
                  value={links.privacy_url}
                  onChange={(e) => updateLink("privacy_url", e.target.value)}
                  placeholder="https://example.com/privacy-policy"
                  className="transition-all focus:ring-2 focus:ring-blue-100 border-slate-300"
                />
                <p className="text-[10px] text-muted-foreground">URL yang akan dibuka saat user menekan 'Kebijakan Privasi' di Mobile App.</p>
              </div>

              <div className="space-y-2 group">
                <Label htmlFor="terms_url" className="flex items-center gap-2 group-focus-within:text-blue-600 transition-colors">
                  <FileText className="h-4 w-4" />
                  Syarat & Ketentuan (Terms of Service)
                </Label>
                <Input
                  id="terms_url"
                  value={links.terms_url}
                  onChange={(e) => updateLink("terms_url", e.target.value)}
                  placeholder="https://example.com/terms-of-service"
                  className="transition-all focus:ring-2 focus:ring-blue-100 border-slate-300"
                />
              </div>

              <div className="space-y-2 group">
                <Label htmlFor="faq_url" className="flex items-center gap-2 group-focus-within:text-blue-600 transition-colors">
                  <HelpCircle className="h-4 w-4" />
                  Pusat Bantuan / FAQ
                </Label>
                <Input
                  id="faq_url"
                  value={links.faq_url}
                  onChange={(e) => updateLink("faq_url", e.target.value)}
                  placeholder="https://example.com/faq"
                  className="transition-all focus:ring-2 focus:ring-blue-100 border-slate-300"
                />
              </div>
            </CardContent>
          </Card>

          {/* Social Media Links */}
          <Card className="border-slate-300 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-300">
            <CardHeader className="bg-slate-50 border-b border-slate-300">
              <CardTitle className="flex items-center gap-2 text-indigo-700">
                <Globe className="h-5 w-5" />
                Media Sosial & Kontak
              </CardTitle>
              <CardDescription>
                Tautan yang muncul di Footer website dan menu kontak
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2 group">
                  <Label htmlFor="whatsapp_url" className="flex items-center gap-2 group-focus-within:text-emerald-600 transition-colors">
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </Label>
                  <Input
                    id="whatsapp_url"
                    value={links.whatsapp_url}
                    onChange={(e) => updateLink("whatsapp_url", e.target.value)}
                    placeholder="https://wa.me/62..."
                    className="transition-all focus:ring-2 focus:ring-emerald-100 border-slate-300"
                  />
                </div>
                <div className="space-y-2 group">
                  <Label htmlFor="instagram_url" className="flex items-center gap-2 group-focus-within:text-pink-600 transition-colors">
                    <Instagram className="h-4 w-4" />
                    Instagram
                  </Label>
                  <Input
                    id="instagram_url"
                    value={links.instagram_url}
                    onChange={(e) => updateLink("instagram_url", e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="transition-all focus:ring-2 focus:ring-pink-100 border-slate-300"
                  />
                </div>
                <div className="space-y-2 group">
                  <Label htmlFor="facebook_url" className="flex items-center gap-2 group-focus-within:text-blue-700 transition-colors">
                    <Facebook className="h-4 w-4" />
                    Facebook
                  </Label>
                  <Input
                    id="facebook_url"
                    value={links.facebook_url}
                    onChange={(e) => updateLink("facebook_url", e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="transition-all focus:ring-2 focus:ring-blue-100 border-slate-300"
                  />
                </div>
                <div className="space-y-2 group">
                  <Label htmlFor="youtube_url" className="flex items-center gap-2 group-focus-within:text-red-600 transition-colors">
                    <Youtube className="h-4 w-4" />
                    YouTube
                  </Label>
                  <Input
                    id="youtube_url"
                    value={links.youtube_url}
                    onChange={(e) => updateLink("youtube_url", e.target.value)}
                    placeholder="https://youtube.com/..."
                    className="transition-all focus:ring-2 focus:ring-red-100 border-slate-300"
                  />
                </div>
              </div>

              <div className="space-y-2 group">
                <Label htmlFor="email_url" className="flex items-center gap-2 group-focus-within:text-slate-600 transition-colors">
                  <Mail className="h-4 w-4" />
                  Email Support
                </Label>
                <Input
                  id="email_url"
                  value={links.email_url}
                  onChange={(e) => updateLink("email_url", e.target.value)}
                  placeholder="kontak@example.com"
                  className="transition-all focus:ring-2 focus:ring-slate-100 border-slate-300"
                />
              </div>

              <div className="space-y-2 group">
                <Label htmlFor="website_url" className="flex items-center gap-2 group-focus-within:text-blue-600 transition-colors">
                  <Globe className="h-4 w-4" />
                  Website Utama
                </Label>
                <Input
                  id="website_url"
                  value={links.website_url}
                  onChange={(e) => updateLink("website_url", e.target.value)}
                  placeholder="https://sekolah.sch.id"
                  className="transition-all focus:ring-2 focus:ring-blue-100 border-slate-300"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Legal Content Editors */}
        <div className="grid gap-6">
          <Card className="border-slate-300 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-300">
            <CardHeader className="bg-slate-50 border-b border-slate-300">
              <CardTitle className="flex items-center gap-2 text-indigo-700">
                <FileText className="h-5 w-5" />
                Konten Legal (Teks Kebijakan)
              </CardTitle>
              <CardDescription>
                Isi konten kebijakan privasi dan syarat ketentuan yang akan ditampilkan di aplikasi
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="space-y-3 group">
                <Label htmlFor="privacy_content" className="flex items-center gap-2 group-focus-within:text-blue-600 transition-colors font-semibold">
                  Isi Kebijakan Privasi
                </Label>
                <textarea
                  id="privacy_content"
                  className="flex min-h-[200px] w-full rounded-md border border-slate-300 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50 transition-all"
                  value={links.privacy_content}
                  onChange={(e) => updateLink("privacy_content", e.target.value)}
                  placeholder="Masukkan teks kebijakan privasi di sini..."
                ></textarea>
                <p className="text-[11px] text-muted-foreground italic">Gunakan format teks polos atau Markdown sederhana untuk konten ini.</p>
              </div>

              <div className="space-y-3 group border-t pt-6 border-slate-100">
                <Label htmlFor="terms_content" className="flex items-center gap-2 group-focus-within:text-blue-600 transition-colors font-semibold">
                  Isi Syarat & Ketentuan
                </Label>
                <textarea
                  id="terms_content"
                  className="flex min-h-[200px] w-full rounded-md border border-slate-300 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50 transition-all"
                  value={links.terms_content}
                  onChange={(e) => updateLink("terms_content", e.target.value)}
                  placeholder="Masukkan teks syarat & ketentuan di sini..."
                ></textarea>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 flex gap-4">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 flex-shrink-0">
            <LinkIcon className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-blue-900">Petunjuk Penggunaan</h4>
            <p className="text-sm text-blue-800 mt-1 leading-relaxed">
              Pastikan URL yang Anda masukkan valid dan diawali dengan <code className="bg-white px-1 rounded border">https://</code> untuk tautan eksternal. 
              Tautan ini digunakan secara dinamis oleh aplikasi Mobile untuk menampilkan menu Profil, Bantuan, dan Sosial Media tanpa perlu mengupdate aplikasi di Play Store/App Store.
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
