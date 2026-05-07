"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Plus,
  Trash2,
  Edit,
  Save,
  X,
  Loader2,
  Link as LinkIcon,
  ExternalLink,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

interface Link {
  id: number;
  judul: string;
  url: string;
  deskripsi: string;
  kategori: string;
  urutan: number;
  is_active: boolean;
  created_at: string;
}

export default function ManageLinksPage() {
  const { token } = useAdminAuth();
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    judul: "",
    url: "",
    deskripsi: "",
    kategori: "umum",
    urutan: 0,
    is_active: true,
  });

  useEffect(() => {
    fetchLinks();
  }, [token]);

  const fetchLinks = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiUrl("/api/v1/admin/dinas/links"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setLinks(json.data || []);
      }
    } catch (err) {
      console.error("Error fetching links:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (link?: Link) => {
    if (link) {
      setEditingId(link.id);
      setFormData({
        judul: link.judul,
        url: link.url,
        deskripsi: link.deskripsi,
        kategori: link.kategori,
        urutan: link.urutan,
        is_active: link.is_active,
      });
    } else {
      setEditingId(null);
      setFormData({
        judul: "",
        url: "",
        deskripsi: "",
        kategori: "umum",
        urutan: links.length,
        is_active: true,
      });
    }
    setOpenDialog(true);
  };

  const handleSave = async () => {
    if (!formData.judul.trim() || !formData.url.trim()) {
      alert("Judul dan URL harus diisi");
      return;
    }

    try {
      const method = editingId ? "PUT" : "POST";
      const url = editingId
        ? getApiUrl(`/api/v1/admin/dinas/links/${editingId}`)
        : getApiUrl("/api/v1/admin/dinas/links");

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setOpenDialog(false);
        await fetchLinks();
      }
    } catch (err) {
      console.error("Error saving link:", err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus tautan ini?")) return;

    try {
      const res = await fetch(getApiUrl(`/api/v1/admin/dinas/links/${id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        await fetchLinks();
      }
    } catch (err) {
      console.error("Error deleting link:", err);
    }
  };

  return (
    <AdminLayout title="Kelola Tautan" description="Kelola tautan dan link eksternal">
      <div className="space-y-4">
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="mr-2 h-4 w-4" />
          Tambah Tautan Baru
        </Button>

        <div className="grid gap-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : links.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Belum ada tautan yang ditambahkan
              </CardContent>
            </Card>
          ) : (
            links.map((link) => (
              <Card key={link.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="flex items-center gap-2">
                        <LinkIcon className="h-4 w-4" />
                        {link.judul}
                      </CardTitle>
                      <CardDescription className="mt-2 break-all">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline flex items-center gap-1"
                        >
                          {link.url}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Badge variant={link.is_active ? "default" : "secondary"}>
                        {link.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {link.deskripsi && (
                    <p className="text-sm text-muted-foreground">{link.deskripsi}</p>
                  )}
                  <div className="flex items-center justify-between pt-4 border-t">
                    <div className="text-xs text-muted-foreground">
                      Kategori: <span className="font-medium">{link.kategori}</span>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenDialog(link)}
                      >
                        <Edit className="mr-1 h-4 w-4" />
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDelete(link.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Tautan" : "Tambah Tautan Baru"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Judul</label>
              <Input
                placeholder="Nama tautan"
                value={formData.judul}
                onChange={(e) => setFormData({ ...formData, judul: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium">URL</label>
              <Input
                placeholder="https://example.com"
                type="url"
                value={formData.url}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium">Deskripsi</label>
              <Textarea
                placeholder="Deskripsi tautan"
                value={formData.deskripsi}
                onChange={(e) => setFormData({ ...formData, deskripsi: e.target.value })}
                rows={3}
              />
            </div>

            <div>
              <label className="text-sm font-medium">Kategori</label>
              <Input
                placeholder="Contoh: umum, pedoman, dsb"
                value={formData.kategori}
                onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
              />
            </div>

            <div className="flex gap-4">
              <div className="flex-1">
                <label className="text-sm font-medium">Urutan</label>
                <Input
                  type="number"
                  min="0"
                  value={formData.urutan}
                  onChange={(e) =>
                    setFormData({ ...formData, urutan: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="flex items-end gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  />
                  <span className="text-sm font-medium">Aktif</span>
                </label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenDialog(false)}>
              <X className="mr-2 h-4 w-4" />
              Batal
            </Button>
            <Button onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" />
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
