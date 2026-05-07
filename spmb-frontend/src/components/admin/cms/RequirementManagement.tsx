"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Edit, Save, X, GripVertical, FileText, MapPin, Award, ClipboardList, UserCheck, CheckCircle, Send, Search } from "lucide-react";
import { getApiUrl } from "@/lib/api";

interface Requirement {
    id: number;
    judul: string;
    deskripsi: string;
    icon: string;
    urutan: number;
    is_active: boolean;
}

const AvailableIcons = [
    { id: "file-text", icon: FileText, label: "Dokumen" },
    { id: "map-pin", icon: MapPin, label: "Lokasi / Zonasi" },
    { id: "award", icon: Award, label: "Prestasi / Piala" },
    { id: "clipboard-list", icon: ClipboardList, label: "Formulir" },
    { id: "user-check", icon: UserCheck, label: "Verifikasi User" },
    { id: "check-circle", icon: CheckCircle, label: "Selesai / Ok" },
    { id: "send", icon: Send, label: "Kirim / Submit" },
    { id: "search", icon: Search, label: "Cari / Cek" },
];

interface RequirementManagementProps {
    token: string | null;
}

export function RequirementManagement({ token }: RequirementManagementProps) {
    const [requirements, setRequirements] = useState<Requirement[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editForm, setEditForm] = useState<Partial<Requirement>>({});
    const [isAdding, setIsAdding] = useState(false);

    const fetchRequirements = async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/requirements"), {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setRequirements(data.data || []);
            }
        } catch (error) {
            console.error("Error fetching requirements:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (token) fetchRequirements();
    }, [token]);

    const handleEdit = (item: Requirement) => {
        setEditingId(item.id);
        setEditForm(item);
    };

    const handleSave = async (id: number) => {
        try {
            const res = await fetch(getApiUrl(`api/v1/admin/super/cms/requirements/${id}`), {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(editForm)
            });
            if (res.ok) {
                setEditingId(null);
                fetchRequirements();
            }
        } catch (error) {
            console.error("Error saving requirement:", error);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Apakah Anda yakin ingin menghapus item ini?")) return;
        try {
            const res = await fetch(getApiUrl(`api/v1/admin/super/cms/requirements/${id}`), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                fetchRequirements();
            }
        } catch (error) {
            console.error("Error deleting requirement:", error);
        }
    };

    const handleDeleteAll = async () => {
        if (!confirm("Apakah Anda yakin ingin menghapus SEMUA persyaratan? Tindakan ini tidak dapat dibatalkan.")) return;
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/requirements"), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                fetchRequirements();
            }
        } catch (error) {
            console.error("Error deleting all requirements:", error);
        }
    };

    const handleAdd = async () => {
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/requirements"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    judul: editForm.judul || "Persyaratan Baru",
                    deskripsi: editForm.deskripsi || "Deskripsi persyaratan...",
                    icon: editForm.icon || "file-text",
                    is_active: true,
                    urutan: requirements.length + 1
                })
            });
            if (res.ok) {
                setIsAdding(false);
                setEditForm({});
                fetchRequirements();
            }
        } catch (error) {
            console.error("Error adding requirement:", error);
        }
    };

    const getIconComp = (id: string) => {
        const item = AvailableIcons.find(i => i.id === id);
        if (!item) return <FileText className="h-5 w-5" />;
        const IconComp = item.icon;
        return <IconComp className="h-5 w-5" />;
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle>Persyaratan Pendaftaran</CardTitle>
                    <CardDescription>Kelola daftar persyaratan dokumen dan prosedur</CardDescription>
                </div>
                <div className="flex gap-2">
                    <Button onClick={handleDeleteAll} variant="destructive" size="sm" className="gap-2" disabled={requirements.length === 0}>
                        <Trash2 className="h-4 w-4" />
                        Hapus Semua
                    </Button>
                    <Button onClick={() => { setIsAdding(true); setEditForm({ icon: 'file-text' }); }} size="sm" className="gap-2">
                        <Plus className="h-4 w-4" />
                        Tambah Persyaratan
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {isAdding && (
                        <div className="p-4 border-2 border-dashed border-primary/30 rounded-lg bg-primary/5 space-y-4">
                            <h4 className="font-bold text-sm">Tambah Item Baru</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2 col-span-2">
                                    <Label>Judul Persyaratan</Label>
                                    <Input value={editForm.judul || ""} onChange={e => setEditForm({ ...editForm, judul: e.target.value })} placeholder="Contoh: Akta Kelahiran" />
                                </div>
                                <div className="space-y-2 col-span-2">
                                    <Label>Pilih Ikon</Label>
                                    <div className="flex flex-wrap gap-2">
                                        {AvailableIcons.map((i) => (
                                            <button
                                                key={i.id}
                                                onClick={() => setEditForm({ ...editForm, icon: i.id })}
                                                className={`p-3 rounded-lg border-2 transition-all ${editForm.icon === i.id ? "border-primary bg-primary/10" : "border-slate-300 hover:border-primary/30"
                                                    }`}
                                                title={i.label}
                                            >
                                                <i.icon className={`h-5 w-5 ${editForm.icon === i.id ? "text-primary" : "text-slate-500"}`} />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="space-y-2 col-span-2">
                                    <Label>Deskripsi</Label>
                                    <Textarea value={editForm.deskripsi || ""} onChange={e => setEditForm({ ...editForm, deskripsi: e.target.value })} placeholder="Keterangan singkat persyaratan..." />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2">
                                <Button variant="ghost" size="sm" onClick={() => setIsAdding(false)}>Batal</Button>
                                <Button size="sm" onClick={handleAdd}>Simpan Item</Button>
                            </div>
                        </div>
                    )}

                    {requirements.map((item) => (
                        <div key={item.id} className="group p-4 border rounded-lg hover:border-primary/30 transition-all bg-white">
                            {editingId === item.id ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2 col-span-2">
                                            <Label>Judul</Label>
                                            <Input value={editForm.judul || ""} onChange={e => setEditForm({ ...editForm, judul: e.target.value })} />
                                        </div>
                                        <div className="space-y-2 col-span-2">
                                            <Label>Pilih Ikon</Label>
                                            <div className="flex flex-wrap gap-2">
                                                {AvailableIcons.map((i) => (
                                                    <button
                                                        key={i.id}
                                                        onClick={() => setEditForm({ ...editForm, icon: i.id })}
                                                        className={`p-3 rounded-lg border-2 transition-all ${editForm.icon === i.id ? "border-primary bg-primary/10" : "border-slate-300 hover:border-primary/30"
                                                            }`}
                                                        title={i.label}
                                                    >
                                                        <i.icon className={`h-5 w-5 ${editForm.icon === i.id ? "text-primary" : "text-slate-500"}`} />
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="space-y-2 col-span-2">
                                            <Label>Deskripsi</Label>
                                            <Textarea value={editForm.deskripsi || ""} onChange={e => setEditForm({ ...editForm, deskripsi: e.target.value })} />
                                        </div>
                                        <div className="space-y-4 col-span-2">
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    id="is_active"
                                                    checked={editForm.is_active}
                                                    onChange={e => setEditForm({ ...editForm, is_active: e.target.checked })}
                                                    className="rounded border-slate-300 text-primary"
                                                />
                                                <Label htmlFor="is_active">Aktif dan ditampilkan</Label>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Urutan</Label>
                                            <Input type="number" value={editForm.urutan || 0} onChange={e => setEditForm({ ...editForm, urutan: parseInt(e.target.value) })} />
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-2 border-t pt-4">
                                        <Button variant="ghost" size="sm" onClick={() => setEditingId(null)} className="gap-2">
                                            <X className="h-4 w-4" /> Batal
                                        </Button>
                                        <Button size="sm" onClick={() => handleSave(item.id)} className="gap-2">
                                            <Save className="h-4 w-4" /> Simpan
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-start gap-4">
                                    <div className="mt-1 cursor-grab text-slate-300 group-hover:text-slate-400">
                                        <GripVertical className="h-5 w-5" />
                                    </div>
                                    <div className="w-10 h-10 bg-slate-100 border rounded-lg flex items-center justify-center text-slate-600 shrink-0">
                                        {getIconComp(item.icon)}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <h4 className="font-bold text-slate-900">{item.judul}</h4>
                                            {!item.is_active && <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-red-100 text-red-700">Non-aktif</span>}
                                        </div>
                                        <p className="text-sm text-muted-foreground">{item.deskripsi}</p>
                                    </div>
                                    <div className="flex gap-1">
                                        <Button variant="ghost" size="icon" onClick={() => handleEdit(item)} className="h-8 w-8 text-blue-600 bg-blue-50 hover:bg-blue-100">
                                            <Edit className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)} className="h-8 w-8 text-red-600 bg-red-50 hover:bg-red-100">
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}

                    {!loading && requirements.length === 0 && !isAdding && (
                        <div className="text-center py-12 border-2 border-dashed rounded-lg bg-slate-100/50">
                            <p className="text-muted-foreground">Belum ada data persyaratan.</p>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
