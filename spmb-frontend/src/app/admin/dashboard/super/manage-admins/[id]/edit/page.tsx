"use client";

import { useState, useEffect, use } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/switch";

export const dynamic = "force-dynamic";

interface Admin {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: string;
  sekolah_id?: number | null;
  phone?: string;
  is_active: boolean;
}

interface SekolahOption {
  id: number;
  nama_sekolah: string;
  jenjang?: string;
}

export default function EditAdminPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { token } = useAdminAuth();
  const router = useRouter();
  const resolvedParams = use(params);

  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sekolahList, setSekolahList] = useState<SekolahOption[]>([]);

  const [formData, setFormData] = useState({
    email: "",
    full_name: "",
    phone: "",
    is_active: true,
    sekolah_id: null as number | null,
  });

  useEffect(() => {
    if (!token) return;
    loadAdmin();
    loadSekolahList();
  }, [token, resolvedParams.id]);

  const loadSekolahList = async () => {
    try {
      const res = await fetch(getApiUrl("/api/v1/admin/sekolah?jenjang=ALL"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSekolahList(data.data || data || []);
      }
    } catch {
      // silently fail — dropdown will be empty
    }
  };

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/v1/admin/super/admins/${resolvedParams.id}`),
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (res.ok) {
        const data = await res.json();
        const adminData = data.data || data;
        setAdmin(adminData);

        setFormData({
          email: adminData.email || "",
          full_name: adminData.full_name || "",
          phone: adminData.phone || "",
          is_active: adminData.is_active ?? true,
          sekolah_id: adminData.sekolah_id ?? null,
        });
      }
    } catch (error) {
      console.error("Error loading admin:", error);
      alert("Gagal memuat data admin");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload: any = {
        email: formData.email,
        full_name: formData.full_name,
        phone: formData.phone || undefined,
        is_active: formData.is_active,
      };
      if (admin && (admin.role === "sekolah" || admin.role === "kepala_sekolah")) {
        payload.sekolah_id = formData.sekolah_id;
      }

      const res = await fetch(
        getApiUrl(`/api/v1/admin/super/admins/${resolvedParams.id}`),
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      );

      if (res.ok) {
        alert("Akun admin berhasil diupdate!");
        await loadAdmin();
      } else {
        const error = await res.json();
        alert(`Gagal update akun: ${error.message || "Terjadi kesalahan"}`);
      }
    } catch (error) {
      alert("Gagal update akun: " + error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout title="Edit Akun Admin" description="Memuat data...">
        <div className="flex items-center justify-center p-12">
          <div className="flex flex-col items-center gap-4">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            <p className="text-sm text-muted-foreground">Memuat data...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (!admin) {
    return (
      <AdminLayout title="Edit Akun Admin" description="Data tidak ditemukan">
        <div className="flex items-center justify-center p-12">
          <p className="text-muted-foreground">Data admin tidak ditemukan</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Edit Akun Admin"
      description={`Edit akun ${admin.username}`}
    >
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Edit Akun Admin</CardTitle>
            <CardDescription>
              Update informasi akun admin {admin.username}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Username (Read Only) */}
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  type="text"
                  value={admin.username}
                  disabled
                  className="bg-muted"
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

              {/* Role (Read Only) */}
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Input
                  id="role"
                  type="text"
                  value={
                    admin.role === "superadmin"
                      ? "Super Admin"
                      : admin.role === "dinas"
                        ? "Admin Dinas"
                        : "Admin Sekolah"
                  }
                  disabled
                  className="bg-muted"
                />
              </div>

              {/* Sekolah (only for sekolah/kepala_sekolah role) */}
              {(admin.role === "sekolah" || admin.role === "kepala_sekolah") && (
                <div className="space-y-2">
                  <Label htmlFor="sekolah_id">
                    Sekolah <span className="text-red-500">*</span>
                  </Label>
                  <select
                    id="sekolah_id"
                    value={formData.sekolah_id ?? ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        sekolah_id: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full h-10 px-3 py-2 rounded-md border border-input bg-background text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">-- Pilih Sekolah --</option>
                    {sekolahList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.jenjang ? `[${s.jenjang}] ` : ""}{s.nama_sekolah}
                      </option>
                    ))}
                  </select>
                  {!formData.sekolah_id && (
                    <p className="text-xs text-amber-600">
                      Admin sekolah harus terhubung ke sekolah agar dapat mengakses fitur sekolah.
                    </p>
                  )}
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

              {/* Status Active */}
              <div className="flex items-center justify-between space-y-0 p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label htmlFor="is_active" className="text-base">
                    Status Aktif
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Admin dapat login jika status aktif
                  </p>
                </div>
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_active: checked })
                  }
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

        {/* Password Reset Section */}
        <Card className="mt-8 border-emerald-200 bg-emerald-50/30">
          <CardHeader>
            <CardTitle className="text-orange-800">Ganti Password</CardTitle>
            <CardDescription>
              Reset password untuk akun ini. Password harus minimal 6 karakter.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const newPassword = (e.target as any).new_password.value;
                if (newPassword.length < 6) {
                  alert("Password minimal 6 karakter");
                  return;
                }

                if (!confirm("Apakah Anda yakin ingin mengganti password admin ini?")) return;

                try {
                  const res = await fetch(
                    getApiUrl(`/api/v1/admin/super/admins/${resolvedParams.id}/reset-password`),
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({ new_password: newPassword }),
                    }
                  );

                  if (res.ok) {
                    alert("Password berhasil direset!");
                    (e.target as any).reset();
                  } else {
                    const err = await res.json();
                    alert(`Gagal reset password: ${err.message || "Terjadi kesalahan"}`);
                  }
                } catch (error) {
                  alert("Gagal reset password: " + error);
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="new_password">Password Baru</Label>
                <Input
                  id="new_password"
                  name="new_password"
                  type="password"
                  placeholder="••••••••"
                  required
                />
              </div>
              <Button type="submit" variant="outline" className="w-full border-emerald-300 text-orange-800 hover:bg-emerald-100">
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
