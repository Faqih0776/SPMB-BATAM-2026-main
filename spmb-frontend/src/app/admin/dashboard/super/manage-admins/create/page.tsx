"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const dynamic = "force-dynamic";

type AdminRole = "sekolah" | "dinas" | "superadmin" | "kepala_sekolah";

interface Sekolah {
  id: number;
  nama_sekolah: string;
  jenjang: string;
}

export default function CreateAdminPage() {
  const { token } = useAdminAuth();
  const router = useRouter();
  const [sekolahs, setSekolahs] = useState<Sekolah[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    full_name: "",
    role: "sekolah" as AdminRole,
    sekolah_id: "" as string,
    phone: "",
  });

  useEffect(() => {
    if (!token) return;
    loadSekolahs();
  }, [token]);

  const loadSekolahs = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiUrl("/api/v1/admin/super/sekolah"), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setSekolahs(data.data || []);
      } else {
        console.error("Failed to load sekolahs:", res.status);
      }
    } catch (error) {
      console.error("Error loading sekolahs:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload: any = {
        username: formData.username,
        email: formData.email,
        password: formData.password,
        full_name: formData.full_name,
        role: formData.role,
        phone: formData.phone || undefined,
      };

      // Sertakan sekolah_id untuk role sekolah dan kepala_sekolah
      if ((formData.role === "sekolah" || formData.role === "kepala_sekolah") && formData.sekolah_id) {
        payload.sekolah_id = parseInt(formData.sekolah_id);
      }

      const res = await fetch(getApiUrl("/api/v1/admin/super/admins"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        alert("Akun admin berhasil dibuat!");
        router.back();
      } else {
        const error = await res.json();
        alert(`Gagal membuat akun: ${error.message || "Terjadi kesalahan"}`);
      }
    } catch (error) {
      alert("Gagal membuat akun: " + error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Tambah Akun Admin" description="Buat akun admin baru">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Tambah Akun Admin Baru</CardTitle>
            <CardDescription>
              Isi form di bawah untuk membuat akun admin baru
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Username */}
              <div className="space-y-2">
                <Label htmlFor="username">Username *</Label>
                <Input
                  id="username"
                  type="text"
                  value={formData.username}
                  onChange={(e) =>
                    setFormData({ ...formData, username: e.target.value })
                  }
                  placeholder="Masukkan username"
                  required
                  minLength={3}
                />
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="admin@contoh.com"
                  required
                />
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password">Password *</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  placeholder="Minimal 6 karakter"
                  required
                  minLength={6}
                />
              </div>

              {/* Full Name */}
              <div className="space-y-2">
                <Label htmlFor="full_name">Nama Lengkap *</Label>
                <Input
                  id="full_name"
                  type="text"
                  value={formData.full_name}
                  onChange={(e) =>
                    setFormData({ ...formData, full_name: e.target.value })
                  }
                  placeholder="Nama lengkap admin"
                  required
                />
              </div>

              {/* Role */}
              <div className="space-y-2">
                <Label htmlFor="role">Role *</Label>
                <Select
                  value={formData.role}
                  onValueChange={(value: AdminRole) =>
                    setFormData({ ...formData, role: value, sekolah_id: "" })
                  }
                >
                  <SelectTrigger id="role">
                    <SelectValue placeholder="Pilih role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kepala_sekolah">Kepala Sekolah</SelectItem>
                    <SelectItem value="sekolah">Admin Sekolah (Operator)</SelectItem>
                    <SelectItem value="dinas">Admin Dinas</SelectItem>
                    <SelectItem value="superadmin">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Sekolah - untuk role sekolah dan kepala_sekolah */}
              {(formData.role === "sekolah" || formData.role === "kepala_sekolah") && (
                <div className="space-y-2">
                  <Label htmlFor="sekolah">Sekolah *</Label>
                  <Select
                    value={formData.sekolah_id}
                    onValueChange={(value) =>
                      setFormData({ ...formData, sekolah_id: value })
                    }
                    disabled={loading || sekolahs.length === 0}
                  >
                    <SelectTrigger id="sekolah">
                      <SelectValue placeholder={loading ? "Memuat sekolah..." : "Pilih sekolah"} />
                    </SelectTrigger>
                    <SelectContent>
                      {sekolahs.length > 0 ? (
                        sekolahs.map((sekolah) => (
                          <SelectItem key={sekolah.id} value={sekolah.id.toString()}>
                            {sekolah.nama_sekolah} ({sekolah.jenjang})
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="_disabled" disabled>
                          Tidak ada sekolah tersedia
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Phone */}
              <div className="space-y-2">
                <Label htmlFor="phone">No. Telepon</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                  placeholder="08xxxxxxxxxx"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                  className="flex-1 gap-2"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="flex-1 gap-2"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Menyimpan..." : "Simpan"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
