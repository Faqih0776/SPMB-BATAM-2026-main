"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Plus,
    Trash2,
    Edit,
    Calendar,
    FileText,
    GitMerge,
    Save,
    X,
    GripVertical,
    Loader2,
    CheckCircle2,
    AlertCircle,
    Info,
    Activity,
    HelpCircle,
    BookOpen
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { id } from "date-fns/locale";

interface Timeline {
    id: number;
    tanggal: string;
    judul: string;
    deskripsi: string;
    status: "done" | "active" | "upcoming";
    urutan: number;
}

interface Requirement {
    id: number;
    judul: string;
    deskripsi: string;
    is_active: boolean;
    urutan: number;
}

interface RegistrationFlow {
    id: number;
    langkah: number;
    judul: string;
    deskripsi: string;
    urutan: number;
}

interface Faq {
    id: number;
    pertanyaan: string;
    jawaban: string;
    kategori: string;
    urutan: number;
    is_active: boolean;
}

interface Juknis {
    id: number;
    judul: string;
    deskripsi: string;
    file_url: string;
    kategori: string;
    urutan: number;
    is_active: boolean;
}

export default function ManageCMSPage() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <ManageCMSContent />
        </Suspense>
    );
}

function ManageCMSContent() {
    const { token } = useAdminAuth();
    const searchParams = useSearchParams();
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState("timeline");

    // Listen to tab param
    useEffect(() => {
        const tab = searchParams.get("tab");
        if (tab) {
            setActiveTab(tab);
        }
    }, [searchParams]);

    // Data states
    const [timelines, setTimelines] = useState<Timeline[]>([]);
    const [requirements, setRequirements] = useState<Requirement[]>([]);
    const [flows, setFlows] = useState<RegistrationFlow[]>([]);
    const [faqs, setFaqs] = useState<Faq[]>([]);
    const [juknis, setJuknis] = useState<Juknis[]>([]);

    // Form states
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editItem, setEditItem] = useState<any>(null);
    const [submitLoading, setSubmitLoading] = useState(false);

    useEffect(() => {
        if (token) {
            fetchAllData();
        }
    }, [token]);

    const fetchAllData = async () => {
        setLoading(true);
        try {
            const [resTimeline, resReq, resFlow, resFaq, resJuknis] = await Promise.all([
                fetch(getApiUrl("/api/v1/admin/cms/timeline"), { headers: { Authorization: `Bearer ${token}` } }),
                fetch(getApiUrl("/api/v1/admin/cms/requirements"), { headers: { Authorization: `Bearer ${token}` } }),
                fetch(getApiUrl("/api/v1/admin/cms/flow"), { headers: { Authorization: `Bearer ${token}` } }),
                fetch(getApiUrl("/api/v1/admin/cms/faq"), { headers: { Authorization: `Bearer ${token}` } }),
                fetch(getApiUrl("/api/v1/admin/cms/juknis"), { headers: { Authorization: `Bearer ${token}` } })
            ]);

            if (resTimeline.ok) {
                const data = await resTimeline.json();
                setTimelines(data.data || []);
            }
            if (resReq.ok) {
                const data = await resReq.json();
                setRequirements(data.data || []);
            }
            if (resFlow.ok) {
                const data = await resFlow.json();
                setFlows(data.data || []);
            }
            if (resFaq.ok) {
                const data = await resFaq.json();
                setFaqs(data.data || []);
            }
            if (resJuknis.ok) {
                const data = await resJuknis.json();
                setJuknis(data.data || []);
            }
        } catch (error) {
            console.error("Error fetching CMS data:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = (type: string) => {
        setEditItem({ type, urutan: 0, status: "upcoming", is_active: true });
        setIsDialogOpen(true);
    };

    const handleEdit = (item: any, type: string) => {
        setEditItem({ ...item, type });
        setIsDialogOpen(true);
    };

    const handleDelete = async (id: number, type: string) => {
        if (!confirm(`Hapus item ini dari ${type}?`)) return;

        try {
            const endpoint = type === "timeline" ? `timeline/${id}` : type === "requirements" ? `requirements/${id}` : type === "faq" ? `faq/${id}` : type === "juknis" ? `juknis/${id}` : `flow/${id}`;
            const res = await fetch(getApiUrl(`/api/v1/admin/cms/${endpoint}`), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.ok) {
                if (type === "timeline") setTimelines(timelines.filter(t => t.id !== id));
                if (type === "requirements") setRequirements(requirements.filter(r => r.id !== id));
                if (type === "flow") setFlows(flows.filter(f => f.id !== id));
                if (type === "faq") setFaqs(faqs.filter(f => f.id !== id));
                if (type === "juknis") setJuknis(juknis.filter(j => j.id !== id));
            }
        } catch (error) {
            alert("Gagal menghapus item");
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitLoading(true);

        const type = editItem.type;
        const isEdit = !!editItem.id;
        const endpoint = type === "timeline" ? "timeline" : type === "requirements" ? "requirements" : type === "faq" ? "faq" : type === "juknis" ? "juknis" : "flow";
        const url = isEdit ? getApiUrl(`/api/v1/admin/cms/${endpoint}/${editItem.id}`) : getApiUrl(`/api/v1/admin/cms/${endpoint}`);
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
                await fetchAllData();
                setIsDialogOpen(false);
                setEditItem(null);
            } else {
                const data = await res.json();
                alert(data.message || "Gagal menyimpan data");
            }
        } catch (error) {
            alert("Terjadi kesalahan koneksi");
        } finally {
            setSubmitLoading(false);
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case "done": return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
            case "active": return <Activity className="h-4 w-4 text-emerald-500 animate-pulse" />;
            default: return <Calendar className="h-4 w-4 text-slate-400" />;
        }
    };

    return (
        <AdminLayout
            title="Manajemen Konten (CMS)"
            description="Kelola jadwal, persyaratan, dan alur pendaftaran yang tampil di halaman publik."
        >
            <div className="space-y-6">
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Manajemen Konten (CMS)</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Atur konten publik seperti jadwal, persyaratan, alur, FAQ, dan juknis.
                        </p>
                    </div>
                    <Badge variant="outline" className="w-fit border-emerald-200 bg-emerald-50 text-emerald-700">
                        Live Content
                    </Badge>
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="grid gap-6 lg:grid-cols-[220px_1fr]">
                    <TabsList className="flex h-fit flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                        <TabsTrigger value="timeline" className="w-full justify-start gap-2 rounded-xl px-3 py-2 text-sm font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                            <Calendar className="h-4 w-4" />
                            Jadwal
                        </TabsTrigger>
                        <TabsTrigger value="requirements" className="w-full justify-start gap-2 rounded-xl px-3 py-2 text-sm font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                            <FileText className="h-4 w-4" />
                            Persyaratan
                        </TabsTrigger>
                        <TabsTrigger value="flow" className="w-full justify-start gap-2 rounded-xl px-3 py-2 text-sm font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                            <GitMerge className="h-4 w-4" />
                            Alur
                        </TabsTrigger>
                        <TabsTrigger value="faq" className="w-full justify-start gap-2 rounded-xl px-3 py-2 text-sm font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                            <HelpCircle className="h-4 w-4" />
                            FAQ
                        </TabsTrigger>
                        <TabsTrigger value="juknis" className="w-full justify-start gap-2 rounded-xl px-3 py-2 text-sm font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                            <BookOpen className="h-4 w-4" />
                            Juknis
                        </TabsTrigger>
                    </TabsList>

                    {/* TIMELINE TABS */}
                    <TabsContent value="timeline" className="mt-0">
                        <Card className="border-slate-200 shadow-sm bg-white">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle>Timeline Pendaftaran</CardTitle>
                                    <CardDescription>Atur tahapan dan jadwal SPMB Kota Batam</CardDescription>
                                </div>
                                <Button onClick={() => handleAdd("timeline")} className="gap-2 shadow-lg shadow-primary/20">
                                    <Plus className="h-4 w-4" /> Tambah Jadwal
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                                ) : timelines.length === 0 ? (
                                    <div className="text-center py-10 text-muted-foreground italic">Belum ada data jadwal.</div>
                                ) : (
                                    <div className="space-y-4">
                                        {timelines.sort((a, b) => a.urutan - b.urutan).map((t) => (
                                            <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 transition hover:border-slate-300">
                                                <div className="flex items-center gap-3">
                                                    <div className="rounded-md bg-slate-100 p-2 text-slate-600">
                                                        {getStatusIcon(t.status)}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h4 className="font-bold text-lg">{t.judul}</h4>
                                                            <Badge variant={t.status === "active" ? "default" : t.status === "done" ? "outline" : "secondary"} className="text-[10px] uppercase font-bold tracking-wider">
                                                                {t.status}
                                                            </Badge>
                                                        </div>
                                                        <p className="text-sm font-medium text-primary/80 mb-1">{t.tanggal}</p>
                                                        <p className="text-sm text-muted-foreground line-clamp-1">{t.deskripsi}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleEdit(t, "timeline")}>
                                                        <Edit className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button variant="outline" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => handleDelete(t.id, "timeline")}>
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* REQUIREMENTS TABS */}
                    <TabsContent value="requirements" className="mt-0">
                        <Card className="border-slate-200 shadow-sm bg-white">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle>Persyaratan Pendaftaran</CardTitle>
                                    <CardDescription>Persyaratan umum dan khusus untuk calon pendaftar</CardDescription>
                                </div>
                                <Button onClick={() => handleAdd("requirements")} className="gap-2 shadow-lg shadow-primary/20">
                                    <Plus className="h-4 w-4" /> Tambah Persyaratan
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                                ) : requirements.length === 0 ? (
                                    <div className="text-center py-10 text-muted-foreground italic">Belum ada data persyaratan.</div>
                                ) : (
                                    <div className="space-y-4">
                                        {requirements.sort((a, b) => a.urutan - b.urutan).map((r) => (
                                            <div key={r.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 transition hover:border-slate-300">
                                                <div className="flex items-center gap-3">
                                                    <div className={`rounded-md p-2 ${r.is_active ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"}`}>
                                                        <FileText className="h-4 w-4" />
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h4 className="font-bold text-lg">{r.judul}</h4>
                                                            <Badge variant={r.is_active ? "default" : "outline"} className="text-[10px] uppercase font-bold tracking-wider">
                                                                {r.is_active ? "Aktif" : "Nonaktif"}
                                                            </Badge>
                                                        </div>
                                                        <p className="text-sm text-muted-foreground">{r.deskripsi}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleEdit(r, "requirements")}>
                                                        <Edit className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button variant="outline" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => handleDelete(r.id, "requirements")}>
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* FLOW TABS */}
                    <TabsContent value="flow" className="mt-0">
                        <Card className="border-slate-200 shadow-sm bg-white">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle>Alur Pendaftaran</CardTitle>
                                    <CardDescription>Langkah-langkah pendaftaran online</CardDescription>
                                </div>
                                <Button onClick={() => handleAdd("flow")} className="gap-2 shadow-lg shadow-primary/20">
                                    <Plus className="h-4 w-4" /> Tambah Langkah
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                                ) : flows.length === 0 ? (
                                    <div className="text-center py-10 text-muted-foreground italic">Belum ada data alur pendaftaran.</div>
                                ) : (
                                    <div className="space-y-4">
                                        {flows.sort((a, b) => a.langkah - b.langkah || a.urutan - b.urutan).map((f) => (
                                            <div key={f.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 transition hover:border-slate-300">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white text-sm font-bold">
                                                        {f.langkah}
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-lg">{f.judul}</h4>
                                                        <p className="text-sm text-muted-foreground">{f.deskripsi}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleEdit(f, "flow")}>
                                                        <Edit className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button variant="outline" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => handleDelete(f.id, "flow")}>
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* FAQ TABS */}
                    <TabsContent value="faq" className="mt-0">
                        <Card className="border-slate-200 shadow-sm bg-white">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle>FAQ</CardTitle>
                                    <CardDescription>Pertanyaan yang sering diajukan</CardDescription>
                                </div>
                                <Button onClick={() => handleAdd("faq")} className="gap-2 shadow-lg shadow-primary/20">
                                    <Plus className="h-4 w-4" /> Tambah FAQ
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                                ) : faqs.length === 0 ? (
                                    <div className="text-center py-10 text-muted-foreground italic">Belum ada data FAQ.</div>
                                ) : (
                                    <div className="space-y-4">
                                        {faqs.sort((a, b) => a.urutan - b.urutan).map((f) => (
                                            <div key={f.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 transition hover:border-slate-300">
                                                <div className="flex items-center gap-3">
                                                    <div className="rounded-md bg-slate-100 p-2 text-slate-600">
                                                        <HelpCircle className="h-4 w-4" />
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h4 className="font-bold text-lg">{f.pertanyaan}</h4>
                                                            <Badge variant={f.is_active ? "default" : "outline"} className="text-[10px] uppercase font-bold tracking-wider">
                                                                {f.is_active ? "Aktif" : "Nonaktif"}
                                                            </Badge>
                                                        </div>
                                                        <p className="text-sm text-primary font-medium">{f.kategori}</p>
                                                        <p className="text-sm text-muted-foreground">{f.jawaban}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleEdit(f, "faq")}>
                                                        <Edit className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button variant="outline" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => handleDelete(f.id, "faq")}>
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* JUKNIS TABS */}
                    <TabsContent value="juknis" className="mt-0">
                        <Card className="border-slate-200 shadow-sm bg-white">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle>Petunjuk Teknis (Juknis)</CardTitle>
                                    <CardDescription>Dokumen panduan dan petunjuk teknis pelaksanaan SPMB</CardDescription>
                                </div>
                                <Button onClick={() => handleAdd("juknis")} className="gap-2 shadow-lg shadow-primary/20">
                                    <Plus className="h-4 w-4" /> Tambah Juknis
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                                ) : juknis.length === 0 ? (
                                    <div className="text-center py-10 text-muted-foreground italic">Belum ada data Juknis.</div>
                                ) : (
                                    <div className="space-y-4">
                                        {juknis.sort((a, b) => a.urutan - b.urutan).map((j) => (
                                            <div key={j.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 transition hover:border-slate-300">
                                                <div className="flex items-center gap-3">
                                                    <div className="rounded-md bg-slate-100 p-2 text-slate-600">
                                                        <BookOpen className="h-4 w-4" />
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h4 className="font-bold text-lg">{j.judul}</h4>
                                                            <Badge variant={j.is_active ? "default" : "outline"} className="text-[10px] uppercase font-bold tracking-wider">
                                                                {j.is_active ? "Aktif" : "Nonaktif"}
                                                            </Badge>
                                                        </div>
                                                        <p className="text-xs font-bold text-primary uppercase">{j.kategori}</p>
                                                        <p className="text-sm text-muted-foreground">{j.deskripsi}</p>
                                                        {j.file_url && (
                                                            <p className="text-xs mt-1 text-primary">File Terlampir: {j.file_url}</p>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleEdit(j, "juknis")}>
                                                        <Edit className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button variant="outline" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => handleDelete(j.id, "juknis")}>
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            {/* EDIT/ADD DIALOG */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-[500px] border-none shadow-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-bold flex items-center gap-2">
                            {editItem?.id ? <Edit className="h-5 w-5 text-primary" /> : <Plus className="h-5 w-5 text-primary" />}
                            {editItem?.id ? "Edit Content" : "Tambah Content Baru"}
                        </DialogTitle>
                        <DialogDescription>
                            Isi detail informasi untuk {editItem?.type} di bawah ini.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4 py-4">
                        {/* TYPE SPECIFIC FIELDS */}
                        {editItem?.type === "timeline" && (
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase text-muted-foreground">Range Tanggal</label>
                                <Input
                                    placeholder="Contoh: 1 - 10 Juni 2025"
                                    value={editItem.tanggal || ""}
                                    onChange={(e) => setEditItem({ ...editItem, tanggal: e.target.value })}
                                    required
                                />
                                <div className="grid grid-cols-2 gap-4 mt-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase text-muted-foreground">Status</label>
                                        <select
                                            className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                            value={editItem.status || "upcoming"}
                                            onChange={(e) => setEditItem({ ...editItem, status: e.target.value })}
                                        >
                                            <option value="upcoming">Upcoming</option>
                                            <option value="active">Active</option>
                                            <option value="done">Done</option>
                                        </select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase text-muted-foreground">Urutan</label>
                                        <Input
                                            type="number"
                                            value={editItem.urutan || 0}
                                            onChange={(e) => setEditItem({ ...editItem, urutan: parseInt(e.target.value) })}
                                            required
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {editItem?.type === "requirements" && (
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase text-muted-foreground">Status</label>
                                    <select
                                        className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                        value={editItem.is_active ? "true" : "false"}
                                        onChange={(e) => setEditItem({ ...editItem, is_active: e.target.value === "true" })}
                                    >
                                        <option value="true">Aktif</option>
                                        <option value="false">Nonaktif</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase text-muted-foreground">Urutan</label>
                                    <Input
                                        type="number"
                                        value={editItem.urutan || 0}
                                        onChange={(e) => setEditItem({ ...editItem, urutan: parseInt(e.target.value) })}
                                        required
                                    />
                                </div>
                            </div>
                        )}

                        {editItem?.type === "flow" && (
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase text-muted-foreground">Langkah Ke-</label>
                                    <Input
                                        type="number"
                                        value={editItem.langkah || 0}
                                        onChange={(e) => setEditItem({ ...editItem, langkah: parseInt(e.target.value) })}
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase text-muted-foreground">Urutan Sub</label>
                                    <Input
                                        type="number"
                                        value={editItem.urutan || 0}
                                        onChange={(e) => setEditItem({ ...editItem, urutan: parseInt(e.target.value) })}
                                        required
                                    />
                                </div>
                            </div>
                        )}

                        {editItem?.type === "faq" && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase text-muted-foreground">Kategori</label>
                                    <Input
                                        placeholder="Contoh: Pendaftaran"
                                        value={editItem.kategori || ""}
                                        onChange={(e) => setEditItem({ ...editItem, kategori: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase text-muted-foreground">Status</label>
                                        <select
                                            className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                            value={editItem.is_active !== undefined ? (editItem.is_active ? "true" : "false") : "true"}
                                            onChange={(e) => setEditItem({ ...editItem, is_active: e.target.value === "true" })}
                                        >
                                            <option value="true">Aktif</option>
                                            <option value="false">Nonaktif</option>
                                        </select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase text-muted-foreground">Urutan</label>
                                        <Input
                                            type="number"
                                            value={editItem.urutan || 0}
                                            onChange={(e) => setEditItem({ ...editItem, urutan: parseInt(e.target.value) })}
                                            required
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {editItem?.type === "juknis" && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Input
                                        placeholder="Contoh: https://link-pdf.com/dokumen.pdf"
                                        value={editItem.file_url || ""}
                                        onChange={(e) => setEditItem({ ...editItem, file_url: e.target.value })}
                                    />
                                    <p className="text-[10px] text-muted-foreground">Isi jika juknis memiliki lampiran PDF / link eksternal.</p>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase text-muted-foreground">Kategori</label>
                                    <select
                                        className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                        value={editItem.kategori || "PETUNJUK PENDAFTARAN"}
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
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase text-muted-foreground">Status</label>
                                        <select
                                            className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                            value={editItem.is_active !== undefined ? (editItem.is_active ? "true" : "false") : "true"}
                                            onChange={(e) => setEditItem({ ...editItem, is_active: e.target.value === "true" })}
                                        >
                                            <option value="true">Aktif</option>
                                            <option value="false">Nonaktif</option>
                                        </select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase text-muted-foreground">Urutan</label>
                                        <Input
                                            type="number"
                                            value={editItem.urutan || 0}
                                            onChange={(e) => setEditItem({ ...editItem, urutan: parseInt(e.target.value) })}
                                            required
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* COMMON FIELDS */}
                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase text-muted-foreground">{editItem?.type === 'faq' ? 'Pertanyaan' : 'Judul / Title'}</label>
                            <Input
                                placeholder={editItem?.type === 'faq' ? 'Masukkan pertanyaan...' : 'Masukkan judul...'}
                                value={editItem?.type === 'faq' ? (editItem?.pertanyaan || "") : (editItem?.judul || "")}
                                onChange={(e) => {
                                    if (editItem?.type === 'faq') {
                                        setEditItem({ ...editItem, pertanyaan: e.target.value })
                                    } else {
                                        setEditItem({ ...editItem, judul: e.target.value })
                                    }
                                }}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase text-muted-foreground">{editItem?.type === 'faq' ? 'Jawaban' : 'Deskripsi / Penjelasan'}</label>
                            <Textarea
                                placeholder={editItem?.type === 'faq' ? 'Masukkan jawaban...' : 'Tuliskan penjelasan detail...'}
                                value={editItem?.type === 'faq' ? (editItem?.jawaban || "") : (editItem?.deskripsi || "")}
                                onChange={(e) => {
                                    if (editItem?.type === 'faq') {
                                        setEditItem({ ...editItem, jawaban: e.target.value })
                                    } else {
                                        setEditItem({ ...editItem, deskripsi: e.target.value })
                                    }
                                }}
                                required
                                rows={4}
                            />
                        </div>

                        <DialogFooter className="pt-4">
                            <Button type="button" variant="ghost" onClick={() => setIsDialogOpen(false)} disabled={submitLoading}>
                                Batal
                            </Button>
                            <Button type="submit" className="gap-2 px-8 font-bold shadow-lg shadow-primary/20" disabled={submitLoading}>
                                {submitLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AdminLayout>
    );
}
