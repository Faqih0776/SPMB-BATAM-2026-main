"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Edit, Save, X, GripVertical } from "lucide-react";
import { getApiUrl } from "@/lib/api";

interface FlowStep {
    id: number;
    langkah: number;
    judul: string;
    deskripsi: string;
    urutan: number;
}

interface FlowManagementProps {
    token: string | null;
}

export function FlowManagement({ token }: FlowManagementProps) {
    const [flows, setFlows] = useState<FlowStep[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editForm, setEditForm] = useState<Partial<FlowStep>>({});
    const [isAdding, setIsAdding] = useState(false);

    const fetchFlows = async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/flow"), {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setFlows(data.data || []);
            }
        } catch (error) {
            console.error("Error fetching flows:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (token) fetchFlows();
    }, [token]);

    const handleEdit = (item: FlowStep) => {
        setEditingId(item.id);
        setEditForm(item);
    };

    const handleSave = async (id: number) => {
        try {
            const res = await fetch(getApiUrl(`api/v1/admin/super/cms/flow/${id}`), {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(editForm)
            });
            if (res.ok) {
                setEditingId(null);
                fetchFlows();
            }
        } catch (error) {
            console.error("Error saving flow step:", error);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Apakah Anda yakin ingin menghapus item ini?")) return;
        try {
            const res = await fetch(getApiUrl(`api/v1/admin/super/cms/flow/${id}`), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                fetchFlows();
            }
        } catch (error) {
            console.error("Error deleting flow step:", error);
        }
    };

    const handleDeleteAll = async () => {
        if (!confirm("Apakah Anda yakin ingin menghapus SEMUA alur? Tindakan ini tidak dapat dibatalkan.")) return;
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/flow"), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                fetchFlows();
            }
        } catch (error) {
            console.error("Error deleting all flows:", error);
        }
    };

    const handleAdd = async () => {
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/cms/flow"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    langkah: flows.length + 1,
                    judul: editForm.judul || "Tahapan Baru",
                    deskripsi: editForm.deskripsi || "Penjelasan tahapan...",
                    urutan: flows.length + 1
                })
            });
            if (res.ok) {
                setIsAdding(false);
                setEditForm({});
                fetchFlows();
            }
        } catch (error) {
            console.error("Error adding flow step:", error);
        }
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle>Alur Pendaftaran</CardTitle>
                    <CardDescription>Kelola urutan langkah-langkah pendaftaran online</CardDescription>
                </div>
                <div className="flex gap-2">
                    <Button onClick={handleDeleteAll} variant="destructive" size="sm" className="gap-2" disabled={flows.length === 0}>
                        <Trash2 className="h-4 w-4" />
                        Hapus Semua
                    </Button>
                    <Button onClick={() => { setIsAdding(true); setEditForm({}); }} size="sm" className="gap-2">
                        <Plus className="h-4 w-4" />
                        Tambah Langkah
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {isAdding && (
                        <div className="p-4 border-2 border-dashed border-primary/30 rounded-lg bg-primary/5 space-y-4">
                            <h4 className="font-bold text-sm">Tambah Langkah Baru</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Nomor Langkah</Label>
                                    <Input type="number" value={editForm.langkah || (flows.length + 1)} onChange={e => setEditForm({ ...editForm, langkah: parseInt(e.target.value) })} />
                                </div>
                                <div className="space-y-2 col-span-2">
                                    <Label>Judul Langkah</Label>
                                    <Input value={editForm.judul || ""} onChange={e => setEditForm({ ...editForm, judul: e.target.value })} placeholder="Contoh: Isi Formulir" />
                                </div>
                                <div className="space-y-2 col-span-2">
                                    <Label>Deskripsi</Label>
                                    <Textarea value={editForm.deskripsi || ""} onChange={e => setEditForm({ ...editForm, deskripsi: e.target.value })} placeholder="Keterangan singkat..." />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2">
                                <Button variant="ghost" size="sm" onClick={() => setIsAdding(false)}>Batal</Button>
                                <Button size="sm" onClick={handleAdd}>Simpan Langkah</Button>
                            </div>
                        </div>
                    )}

                    {flows.map((item) => (
                        <div key={item.id} className="group p-4 border rounded-lg hover:border-primary/30 transition-all bg-white">
                            {editingId === item.id ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>Langkah Ke-</Label>
                                            <Input type="number" value={editForm.langkah || 0} onChange={e => setEditForm({ ...editForm, langkah: parseInt(e.target.value) })} />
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
                                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold shrink-0">
                                        {item.langkah}
                                    </div>
                                    <div className="flex-1">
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

                    {!loading && flows.length === 0 && !isAdding && (
                        <div className="text-center py-12 border-2 border-dashed rounded-lg bg-slate-100/50">
                            <p className="text-muted-foreground">Belum ada data alur.</p>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
