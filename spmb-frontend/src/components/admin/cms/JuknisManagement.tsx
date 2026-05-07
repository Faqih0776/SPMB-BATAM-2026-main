"use client";

import { useState, useEffect } from "react";
import {
    Plus,
    Trash2,
    Edit,
    BookOpen,
    Loader2,
    Save,
    Download,
    ExternalLink
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";
import { getApiUrl } from "@/lib/api";

interface Juknis {
    id: number;
    judul: string;
    deskripsi: string;
    file_url: string;
    kategori: string;
    urutan: number;
    is_active: boolean;
}

interface JuknisManagementProps {
    token: string | null;
}

export function JuknisManagement({ token }: JuknisManagementProps) {
    const [loading, setLoading] = useState(true);
    const [juknis, setJuknis] = useState<Juknis[]>([]);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editItem, setEditItem] = useState<any>(null);
    const [submitLoading, setSubmitLoading] = useState(false);

    useEffect(() => {
        if (token) {
            fetchJuknis();
        }
    }, [token]);

    const fetchJuknis = async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiUrl("/api/v1/admin/super/cms/juknis"), {
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                setJuknis(data.data || []);
            }
        } catch (error) {
            console.error("Error fetching juknis:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = () => {
        setEditItem({
            judul: "",
            deskripsi: "",
            file_url: "",
            kategori: "PETUNJUK PENDAFTARAN",
            urutan: 0,
            is_active: true
        });
        setIsDialogOpen(true);
    };

    const handleEdit = (item: Juknis) => {
        setEditItem({ ...item });
        setIsDialogOpen(true);
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Hapus juknis ini?")) return;

        try {
            const res = await fetch(getApiUrl(`/api/v1/admin/super/cms/juknis/${id}`), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.ok) {
                setJuknis(juknis.filter(j => j.id !== id));
            }
        } catch (error) {
            alert("Gagal menghapus juknis");
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitLoading(true);

        const isEdit = !!editItem.id;
        const url = isEdit
            ? getApiUrl(`/api/v1/admin/super/cms/juknis/${editItem.id}`)
            : getApiUrl("/api/v1/admin/super/cms/juknis");
        const method = isEdit ? "PUT" : "POST";

        try {
            const res = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(editItem)
            });

            if (res.ok) {
                await fetchJuknis();
                setIsDialogOpen(false);
                setEditItem(null);
            } else {
                const data = await res.json();
                alert(data.message || "Gagal menyimpan juknis");
            }
        } catch (error) {
            alert("Terjadi kesalahan koneksi");
        } finally {
            setSubmitLoading(false);
        }
    };

    return (
        <>
            <Card className="border-none shadow-sm bg-card/60 backdrop-blur-md">
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Petunjuk Teknis (Juknis)</CardTitle>
                        <CardDescription>Kelola dokumen panduan dan petunjuk teknis pelaksanaan SPMB</CardDescription>
                    </div>
                    <Button onClick={handleAdd} className="gap-2 shadow-lg shadow-primary/20">
                        <Plus className="h-4 w-4" /> Tambah Juknis
                    </Button>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                    ) : juknis.length === 0 ? (
                        <div className="text-center py-10 text-muted-foreground italic">Belum ada data juknis.</div>
                    ) : (
                        <div className="space-y-4">
                            {juknis.sort((a, b) => a.urutan - b.urutan).map((j) => (
                                <div key={j.id} className="group relative flex items-center justify-between p-4 rounded-xl border bg-background/50 hover:border-primary/50 transition-all hover:shadow-md">
                                    <div className="flex items-center gap-4">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-black">
                                            <BookOpen className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h4 className="font-bold text-lg">{j.judul}</h4>
                                                <Badge variant={j.is_active ? "default" : "outline"} className="text-[10px] uppercase font-bold tracking-wider">
                                                    {j.is_active ? "Aktif" : "Nonaktif"}
                                                </Badge>
                                            </div>
                                            <p className="text-xs font-bold text-primary uppercase">{j.kategori}</p>
                                            <p className="text-sm text-muted-foreground line-clamp-2 max-w-2xl">{j.deskripsi}</p>
                                            {j.file_url && (
                                                <a href={j.file_url} target="_blank" rel="noopener noreferrer" className="text-[10px] mt-1 text-primary hover:underline flex items-center gap-1">
                                                    <Download className="h-3 w-3" /> File Lampiran: {j.file_url}
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleEdit(j)}>
                                            <Edit className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button variant="outline" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => handleDelete(j.id)}>
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>{editItem?.id ? "Edit Juknis" : "Tambah Juknis"}</DialogTitle>
                        <DialogDescription>
                            Lengkapi detail informasi petunjuk teknis di bawah ini.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4 py-4">
                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase text-muted-foreground">Kategori</label>
                            <select
                                className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                value={editItem?.kategori || "PETUNJUK PENDAFTARAN"}
                                onChange={(e) => setEditItem({ ...editItem, kategori: e.target.value })}
                                required
                            >
                                <option value="PETUNJUK PENDAFTARAN">PETUNJUK PENDAFTARAN</option>
                                <option value="JUMLAH PILIHAN SEKOLAH">JUMLAH PILIHAN SEKOLAH</option>
                                <option value="PERSYARATAN SPMB">PERSYARATAN SPMB</option>
                                <option value="DASAR HUKUM">DASAR HUKUM</option>
                                <option value="PERSYARATAN SD">PERSYARATAN SD</option>
                                <option value="PERSYARATAN SMP">PERSYARATAN SMP</option>
                                <option value="FAQ">FAQ</option>
                                <option value="DOKUMEN PENDUKUNG">DOKUMEN PENDUKUNG</option>
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase text-muted-foreground">Judul Juknis</label>
                            <Input
                                value={editItem?.judul || ""}
                                onChange={(e) => setEditItem({ ...editItem, judul: e.target.value })}
                                placeholder="Contoh: Persyaratan Umum SMP"
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase text-muted-foreground">Deskripsi (Mendukung HTML)</label>
                            <Textarea
                                value={editItem?.deskripsi || ""}
                                onChange={(e) => setEditItem({ ...editItem, deskripsi: e.target.value })}
                                placeholder="Gunakan tag HTML untuk tabel atau daftar..."
                                rows={6}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase text-muted-foreground">URL File (Opsional)</label>
                            <Input
                                value={editItem?.file_url || ""}
                                onChange={(e) => setEditItem({ ...editItem, file_url: e.target.value })}
                                placeholder="https://..."
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase text-muted-foreground">Status</label>
                                <select
                                    className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                                    value={editItem?.is_active ? "true" : "false"}
                                    onChange={(e) => setEditItem({ ...editItem, is_active: e.target.value === "true" })}
                                >
                                    <option value="true">Aktif</option>
                                    <option value="false">Nonaktif</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase text-muted-foreground">Urutan Tampil</label>
                                <Input
                                    type="number"
                                    value={editItem?.urutan || 0}
                                    onChange={(e) => setEditItem({ ...editItem, urutan: parseInt(e.target.value) })}
                                    required
                                />
                            </div>
                        </div>

                        <DialogFooter className="pt-4">
                            <Button type="button" variant="ghost" onClick={() => setIsDialogOpen(false)} disabled={submitLoading}>
                                Batal
                            </Button>
                            <Button type="submit" className="gap-2 px-8 font-bold shadow-lg shadow-primary/20" disabled={submitLoading}>
                                {submitLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                Simpan Juknis
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
