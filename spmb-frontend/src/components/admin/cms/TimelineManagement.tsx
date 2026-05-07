"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Edit, Save, X, GripVertical } from "lucide-react";
import { getApiUrl } from "@/lib/api";

interface Timeline {
    id: number;
    tanggal: string;
    judul: string;
    deskripsi: string;
    status: "done" | "active" | "upcoming";
    urutan: number;
}

interface TimelineManagementProps {
    token: string | null;
}

export function TimelineManagement({ token }: TimelineManagementProps) {
    const [timelines, setTimelines] = useState<Timeline[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editForm, setEditForm] = useState<Partial<Timeline>>({});
    const [isAdding, setIsAdding] = useState(false);

    const fetchTimelines = async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/timeline"), {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setTimelines(data.data || []);
            }
        } catch (error) {
            console.error("Error fetching timelines:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (token) fetchTimelines();
    }, [token]);

    const handleEdit = (item: Timeline) => {
        setEditingId(item.id);
        setEditForm(item);
    };

    const handleSave = async (id: number) => {
        try {
            const res = await fetch(getApiUrl(`api/v1/admin/super/cms/timeline/${id}`), {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(editForm)
            });
            if (res.ok) {
                setEditingId(null);
                fetchTimelines();
            }
        } catch (error) {
            console.error("Error saving timeline:", error);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Apakah Anda yakin ingin menghapus item ini?")) return;
        try {
            const res = await fetch(getApiUrl(`api/v1/admin/super/cms/timeline/${id}`), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                fetchTimelines();
            }
        } catch (error) {
            console.error("Error deleting timeline:", error);
        }
    };
    const handleDeleteAll = async () => {
        if (!confirm("Apakah Anda yakin ingin menghapus SEMUA jadwal? Tindakan ini tidak dapat dibatalkan.")) return;
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/timeline"), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                fetchTimelines();
            }
        } catch (error) {
            console.error("Error deleting all timelines:", error);
        }
    };

    const handleAdd = async () => {
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/timeline"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    tanggal: editForm.tanggal || "Tgl ...",
                    judul: editForm.judul || "Judul ...",
                    deskripsi: editForm.deskripsi || "",
                    status: editForm.status || "upcoming",
                    urutan: timelines.length + 1
                })
            });
            if (res.ok) {
                setIsAdding(false);
                setEditForm({});
                fetchTimelines();
            }
        } catch (error) {
            console.error("Error adding timeline:", error);
        }
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle>Jadwal Pendaftaran</CardTitle>
                    <CardDescription>Kelola timeline pendaftaran peserta didik baru</CardDescription>
                </div>
                <div className="flex gap-2">
                    <Button onClick={handleDeleteAll} variant="destructive" size="sm" className="gap-2" disabled={timelines.length === 0}>
                        <Trash2 className="h-4 w-4" />
                        Hapus Semua
                    </Button>
                    <Button onClick={() => { setIsAdding(true); setEditForm({}); }} size="sm" className="gap-2">
                        <Plus className="h-4 w-4" />
                        Tambah Jadwal
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {isAdding && (
                        <div className="p-4 border-2 border-dashed border-primary/30 rounded-lg bg-primary/5 space-y-4">
                            <h4 className="font-bold text-sm">Tambah Item Baru</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Range Tanggal</Label>
                                    <Input value={editForm.tanggal || ""} onChange={e => setEditForm({ ...editForm, tanggal: e.target.value })} placeholder="Contoh: 1 - 10 Juni 2025" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Status</Label>
                                    <select
                                        value={editForm.status || "upcoming"}
                                        onChange={e => setEditForm({ ...editForm, status: e.target.value as any })}
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    >
                                        <option value="done">Selesai</option>
                                        <option value="active">Sedang Berlangsung</option>
                                        <option value="upcoming">Mendatang</option>
                                    </select>
                                </div>
                                <div className="space-y-2 col-span-2">
                                    <Label>Judul Tahapan</Label>
                                    <Input value={editForm.judul || ""} onChange={e => setEditForm({ ...editForm, judul: e.target.value })} placeholder="Nama tahapan pendaftaran" />
                                </div>
                                <div className="space-y-2 col-span-2">
                                    <Label>Deskripsi</Label>
                                    <Textarea value={editForm.deskripsi || ""} onChange={e => setEditForm({ ...editForm, deskripsi: e.target.value })} placeholder="Keterangan singkat..." />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2">
                                <Button variant="ghost" size="sm" onClick={() => setIsAdding(false)}>Batal</Button>
                                <Button size="sm" onClick={handleAdd}>Simpan Item</Button>
                            </div>
                        </div>
                    )}

                    {timelines.map((item) => (
                        <div key={item.id} className="group p-4 border rounded-lg hover:border-primary/30 transition-all bg-white">
                            {editingId === item.id ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>Range Tanggal</Label>
                                            <Input value={editForm.tanggal || ""} onChange={e => setEditForm({ ...editForm, tanggal: e.target.value })} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Status</Label>
                                            <select
                                                value={editForm.status || "upcoming"}
                                                onChange={e => setEditForm({ ...editForm, status: e.target.value as any })}
                                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                            >
                                                <option value="done">Selesai</option>
                                                <option value="active">Sedang Berlangsung</option>
                                                <option value="upcoming">Mendatang</option>
                                            </select>
                                        </div>
                                        <div className="space-y-2 col-span-2">
                                            <Label>Judul</Label>
                                            <Input value={editForm.judul || ""} onChange={e => setEditForm({ ...editForm, judul: e.target.value })} />
                                        </div>
                                        <div className="space-y-2 col-span-2">
                                            <Label>Deskripsi</Label>
                                            <Textarea value={editForm.deskripsi || ""} onChange={e => setEditForm({ ...editForm, deskripsi: e.target.value })} />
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
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-sm font-bold text-primary">{item.tanggal}</span>
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${item.status === 'done' ? 'bg-emerald-100 text-emerald-700' :
                                                item.status === 'active' ? 'bg-amber-100 text-amber-700 animate-pulse' :
                                                    'bg-slate-100 text-slate-600'
                                                }`}>
                                                {item.status}
                                            </span>
                                        </div>
                                        <h4 className="font-bold text-slate-900">{item.judul}</h4>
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

                    {!loading && timelines.length === 0 && !isAdding && (
                        <div className="text-center py-12 border-2 border-dashed rounded-lg bg-slate-100/50">
                            <p className="text-muted-foreground">Belum ada data jadwal.</p>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
