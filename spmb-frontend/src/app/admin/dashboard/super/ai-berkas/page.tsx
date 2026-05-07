"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { DocumentViewer } from "@/components/ui/document-viewer";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
    Cpu,
    Save,
    RefreshCw,
    CheckCircle2,
    AlertTriangle,
    Search,
    FileText,
    Clock,
    CheckCircle,
    XCircle,
    Eye,
    Sparkles,
    Upload,
    Plus,
    Zap,
    Bot,
    User,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Activity,
    Database,
    Shield,
    Gauge,
    ExternalLink,
    Play,
    RotateCcw,
    Timer,
    Hash,
    TrendingUp,
    AlertCircle,
    Loader2,
    Trash2,
    MoreHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AiHistoryItem {
    id: number;
    idps: number;
    id_peserta_berkas: number;
    file_type: string;
    ocr_result: string;
    extracted_name: string;
    extracted_nik: string;
    extracted_nisn: string;
    confidence: number;
    processing_time: number;
    prompt_tokens: number;
    ai_provider: string;
    status: string;
    verified_by: string;
    verified_mode: string;
    error_message: string;
    prompt?: string;
    created_at: string;
    updated_at: string;
    file_path?: string;
    nama_berkas?: string;
    participant_name?: string;
    participant_nik?: string;
    participant_nisn?: string;
    no_pendaftaran?: string;
    berkas_status?: string;
}

interface AiSettings {
    ai_enabled: boolean;
    ai_provider: string;
    ai_model: string;
    ai_url: string;
    ai_api_key: string;
    verification_mode_kk: "ai_only" | "manual_only" | "hybrid";
    ollama_url: string;
    ollama_model: string;
    gemini_api_key: string;
    gemini_model: string;
    openai_api_key: string;
    openai_model: string;
    grok_api_key: string;
    grok_model: string;
    anthropic_api_key: string;
    anthropic_model: string;
    registration_open: boolean;
    current_year: string;
    max_schools: number;
    maintenance_mode: boolean;
}

// Trigger dialog state
interface TriggerDialogState {
    open: boolean;
    idps: string;
    idBerkas: string;
    filePath: string;
    loading: boolean;
}

export default function AiBerkasPage() {
    const { token } = useAdminAuth();
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);
    const [history, setHistory] = useState<AiHistoryItem[]>([]);
    const [historyTotal, setHistoryTotal] = useState(0);
    const [settings, setSettings] = useState<AiSettings>({
        ai_enabled: false,
        ai_provider: "ollama",
        ai_model: "glm-ocr:latest",
        ai_url: "http://192.168.100.254:11434",
        ai_api_key: "",
        verification_mode_kk: "hybrid",
        ollama_url: "http://192.168.100.254:11434",
        ollama_model: "glm-ocr:latest",
        gemini_api_key: "",
        gemini_model: "gemini-1.5-flash",
        openai_api_key: "",
        openai_model: "gpt-4-vision",
        grok_api_key: "",
        grok_model: "grok-vision-beta",
        anthropic_api_key: "",
        anthropic_model: "claude-3-5-sonnet-20241022",
        registration_open: true,
        current_year: "2025/2026",
        max_schools: 2,
        maintenance_mode: false,
    });
    const [hasChanges, setHasChanges] = useState(false);
    const [testLoading, setTestLoading] = useState(false);
    const [analysisLoading, setAnalysisLoading] = useState(false);
    const [testResult, setTestResult] = useState<string | null>(null);
    const [analysisStats, setAnalysisStats] = useState<{ duration: number; tokens: number; provider?: string; matched_participant?: any } | null>(null);
    const [uploadingFile, setUploadingFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(100);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [detailItem, setDetailItem] = useState<AiHistoryItem | null>(null);
    const [triggerDialog, setTriggerDialog] = useState<TriggerDialogState>({
        open: false, idps: "", idBerkas: "", filePath: "", loading: false,
    });
    const [ollamaModels, setOllamaModels] = useState<string[]>([]);
    const [geminiModels, setGeminiModels] = useState<string[]>([]);
    const [openaiModels, setOpenaiModels] = useState<string[]>([]);
    const [grokModels, setGrokModels] = useState<string[]>([]);
    const [anthropicModels, setAnthropicModels] = useState<string[]>([]);
    const [loadingModels, setLoadingModels] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const offset = (page - 1) * limit;
    const totalPages = Math.ceil(historyTotal / limit);

    useEffect(() => {
        if (token) {
            loadSettings();
            loadHistory();
        }
    }, [token]);

    useEffect(() => {
        if (settings.ollama_url) fetchOllamaModels();
        if (settings.gemini_api_key) fetchGeminiModels();
        if (settings.openai_api_key) fetchOpenaiModels();
        if (settings.grok_api_key) fetchGrokModels();
        if (settings.anthropic_api_key) fetchAnthropicModels();
    }, [settings.ollama_url, settings.gemini_api_key, settings.openai_api_key, settings.grok_api_key, settings.anthropic_api_key]);

    useEffect(() => {
        if (token) loadHistory();
    }, [page, search]);

    const loadSettings = async () => {
        setInitialLoading(true);
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/settings"), {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                if (data.data) setSettings((prev) => ({ ...prev, ...data.data }));
            }
        } catch {
            toast.error("Gagal memuat pengaturan AI");
        } finally {
            setInitialLoading(false);
        }
    };

    const fetchOllamaModels = async () => {
        setLoadingModels(true);
        try {
            const ollamaUrl = settings.ollama_url;
            if (!ollamaUrl) {
                setOllamaModels([]);
                return;
            }
            const res = await fetch(
                `${getApiUrl('api/v1/admin/ai/models/ollama')}?ollama_base_url=${encodeURIComponent(ollamaUrl)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.ok) {
                const data = await res.json();
                const models = data.data?.map((m: any) => m.id || m.name).sort() || [];
                setOllamaModels(models.length > 0 ? models : []);
            } else {
                setOllamaModels([]);
            }
        } catch (error) {
            console.error('Gagal fetch Ollama models:', error);
            setOllamaModels([]);
        } finally {
            setLoadingModels(false);
        }
    };

    const fetchGeminiModels = async () => {
        setLoadingModels(true);
        try {
            const apiKey = settings.gemini_api_key;
            if (!apiKey) {
                setGeminiModels([]);
                return;
            }
            const res = await fetch(
                `${getApiUrl('api/v1/admin/ai/models/gemini')}?api_key=${encodeURIComponent(apiKey)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.ok) {
                const data = await res.json();
                const models = data.data?.map((m: any) => m.id || m.name).sort() || [];
                setGeminiModels(models.length > 0 ? models : []);
            } else {
                setGeminiModels([]);
            }
        } catch (error) {
            console.error('Gagal fetch Gemini models:', error);
            setGeminiModels([]);
        } finally {
            setLoadingModels(false);
        }
    };

    const fetchOpenaiModels = async () => {
        setLoadingModels(true);
        try {
            const apiKey = settings.openai_api_key;
            if (!apiKey) {
                setOpenaiModels([]);
                return;
            }
            const res = await fetch(
                `${getApiUrl('api/v1/admin/ai/models/openai')}?api_key=${encodeURIComponent(apiKey)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.ok) {
                const data = await res.json();
                const models = data.data?.map((m: any) => m.id || m.name).sort() || [];
                setOpenaiModels(models.length > 0 ? models : []);
            } else {
                setOpenaiModels([]);
            }
        } catch (error) {
            console.error('Gagal fetch OpenAI models:', error);
            setOpenaiModels([]);
        } finally {
            setLoadingModels(false);
        }
    };

    const fetchGrokModels = async () => {
        setLoadingModels(true);
        try {
            const apiKey = settings.grok_api_key;
            if (!apiKey) {
                setGrokModels([]);
                return;
            }
            const res = await fetch(
                `${getApiUrl('api/v1/admin/ai/models/grok')}?api_key=${encodeURIComponent(apiKey)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.ok) {
                const data = await res.json();
                const models = data.data?.map((m: any) => m.id || m.name).sort() || [];
                setGrokModels(models.length > 0 ? models : []);
            } else {
                setGrokModels([]);
            }
        } catch (error) {
            console.error('Gagal fetch Grok models:', error);
            setGrokModels([]);
        } finally {
            setLoadingModels(false);
        }
    };

    const fetchAnthropicModels = async () => {
        setLoadingModels(true);
        try {
            const apiKey = settings.anthropic_api_key;
            if (!apiKey) {
                setAnthropicModels([]);
                return;
            }
            const res = await fetch(
                `${getApiUrl('api/v1/admin/ai/models/anthropic')}?api_key=${encodeURIComponent(apiKey)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.ok) {
                const data = await res.json();
                const models = data.data?.map((m: any) => m.id || m.name).sort() || [];
                setAnthropicModels(models.length > 0 ? models : []);
            } else {
                setAnthropicModels([]);
            }
        } catch (error) {
            console.error('Gagal fetch Anthropic models:', error);
            setAnthropicModels([]);
        } finally {
            setLoadingModels(false);
        }
    };

    const loadHistory = useCallback(async () => {
        setHistoryLoading(true);
        try {
            const url = getApiUrl(`api/v1/admin/ai/history?limit=${limit}&offset=${offset}${search ? `&search=${encodeURIComponent(search)}` : ""}`);
            const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
            if (res.ok) {
                const data = await res.json();
                if (data.status) {
                    setHistory(data.data || []);
                    setHistoryTotal(data.total || 0);
                }
            }
        } catch {
            toast.error("Gagal memuat riwayat AI");
        } finally {
            setHistoryLoading(false);
        }
    }, [token, limit, offset, search]);

    const saveSettings = async () => {
        setLoading(true);
        try {
            const aiData = {
                ai_provider: settings.ai_provider,
                ai_model: settings.ai_model,
                ai_url: settings.ai_url,
                ai_api_key: settings.ai_api_key,
                ai_enabled: settings.ai_enabled,
                ollama_url: settings.ollama_url,
                ollama_model: settings.ollama_model,
                gemini_api_key: settings.gemini_api_key,
                gemini_model: settings.gemini_model,
                openai_api_key: settings.openai_api_key,
                openai_model: settings.openai_model,
                grok_api_key: settings.grok_api_key,
                grok_model: settings.grok_model,
                anthropic_api_key: settings.anthropic_api_key,
                anthropic_model: settings.anthropic_model,
            };

            const res = await fetch(getApiUrl("api/v1/admin/super/settings"), {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify(aiData),
            });
            if (res.ok) {
                toast.success("Pengaturan AI berhasil disimpan");
                setHasChanges(false);
            } else {
                const result = await res.json();
                toast.error("Gagal menyimpan: " + result.message);
            }
        } catch {
            toast.error("Gagal menyimpan pengaturan");
        } finally {
            setLoading(false);
        }
    };

    const toggleAiEnabled = async (enabled: boolean) => {
        // Optimistic update
        setSettings(prev => ({ ...prev, ai_enabled: enabled }));

        try {
            const res = await fetch(getApiUrl("api/v1/admin/ai/toggle"), {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ enabled }),
            });

            if (res.ok) {
                toast.success(`AI ${enabled ? 'diaktifkan' : 'dinonaktifkan'}`);
            } else {
                // Rollback on error
                setSettings(prev => ({ ...prev, ai_enabled: !enabled }));
                toast.error("Gagal mengubah status AI");
            }
        } catch {
            setSettings(prev => ({ ...prev, ai_enabled: !enabled }));
            toast.error("Terjadi kesalahan koneksi");
        }
    };

    const updateSetting = (key: string, value: any) => {
        setSettings((prev) => {
            const next = { ...prev, [key]: value };

            if (key === "ai_provider") {
                switch (value) {
                    case "gemini":
                        next.ai_model = next.gemini_model || "gemini-1.5-flash";
                        next.ai_api_key = next.gemini_api_key || "";
                        break;
                    case "openai":
                        next.ai_model = next.openai_model || "gpt-4-vision";
                        next.ai_api_key = next.openai_api_key || "";
                        break;
                    case "grok":
                        next.ai_model = next.grok_model || "grok-vision-beta";
                        next.ai_api_key = next.grok_api_key || "";
                        break;
                    case "anthropic":
                        next.ai_model = next.anthropic_model || "claude-3-5-sonnet-20241022";
                        next.ai_api_key = next.anthropic_api_key || "";
                        break;
                    case "ollama":
                    default:
                        next.ai_model = next.ollama_model || "glm-ocr:latest";
                        next.ai_url = next.ollama_url || "http://192.168.100.254:11434";
                }
            }
            return next;
        });
        setHasChanges(true);
    };

    const testConnection = async () => {
        setTestLoading(true);
        try {
            const res = await fetch(getApiUrl("api/v1/admin/ai/test"), {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    ai_provider: settings.ai_provider,
                    ai_model: settings.ai_model,
                    ollama_base_url: settings.ollama_url,
                    api_key: settings.ai_api_key,
                }),
            });
            const data = await res.json();
            if (res.ok && data.status) {
                toast.success(data.message || "Koneksi berhasil!");
            } else {
                toast.error(data.message || "Koneksi gagal");
            }
        } catch {
            toast.error("Gagal menghubungi server AI");
        } finally {
            setTestLoading(false);
        }
    };

    const handleTestUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        // Create preview URL
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        setUploadingFile(file);
        setAnalysisLoading(true);
        setTestResult(null);

        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch(getApiUrl("api/v1/admin/ai/playground"), {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });
            const data = await res.json();
            if (res.ok && data.status) {
                setTestResult(data.data);
                if (data.stats) {
                    setAnalysisStats({
                        duration: data.stats.duration || 0,
                        tokens: data.stats.tokens || 0,
                        provider: data.stats.provider,
                        matched_participant: data.stats.matched_participant,
                    });
                }
                toast.success("Analisis selesai!");
                loadHistory();
            } else {
                toast.error("Analisis gagal: " + (data.message || "Unknown error"));
            }
        } catch {
            toast.error("Gagal menghubungi server");
        } finally {
            setAnalysisLoading(false);
        }
    };

    const triggerAnalysis = async () => {
        if (!triggerDialog.idps || !triggerDialog.idBerkas || !triggerDialog.filePath) {
            toast.error("Isi semua field yang dibutuhkan");
            return;
        }
        setTriggerDialog((prev) => ({ ...prev, loading: true }));
        try {
            const res = await fetch(getApiUrl("api/v1/admin/ai/analyze"), {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    idps: parseInt(triggerDialog.idps),
                    id_peserta_berkas: parseInt(triggerDialog.idBerkas),
                    file_path: triggerDialog.filePath,
                }),
            });
            const data = await res.json();
            if (res.ok && data.status) {
                toast.success("Analisis AI dimulai di background!");
                setTriggerDialog({ open: false, idps: "", idBerkas: "", filePath: "", loading: false });
                setTimeout(loadHistory, 3000);
            } else {
                toast.error(data.message || "Gagal memulai analisis");
            }
        } catch {
            toast.error("Gagal menghubungi server");
        } finally {
            setTriggerDialog((prev) => ({ ...prev, loading: false }));
        }
    };

    const handleSearch = () => {
        setSearch(searchInput);
        setPage(1);
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Hapus riwayat analisis ini?")) return;
        try {
            const res = await fetch(getApiUrl(`api/v1/admin/ai/history/${id}`), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                toast.success("Riwayat dihapus");
                loadHistory();
            } else {
                toast.error("Gagal menghapus");
            }
        } catch {
            toast.error("Terjadi kesalahan");
        }
    };

    const handleBulkDelete = async () => {
        if (!confirm(`Hapus ${selectedIds.length} riwayat analisis?`)) return;
        try {
            const res = await fetch(getApiUrl("api/v1/admin/ai/history/bulk-delete"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ ids: selectedIds.map(id => parseInt(id)) }),
            });
            if (res.ok) {
                toast.success(`${selectedIds.length} riwayat dihapus`);
                setSelectedIds([]);
                loadHistory();
            } else {
                toast.error("Gagal menghapus");
            }
        } catch {
            toast.error("Terjadi kesalahan");
        }
    };

    const columns: ColumnDef<AiHistoryItem>[] = [
        {
            id: "select",
            header: ({ table }) => (
                <Checkbox
                    checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
                    onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                    aria-label="Pilih semua"
                />
            ),
            cell: ({ row }) => (
                <Checkbox
                    checked={row.getIsSelected()}
                    onCheckedChange={(value) => row.toggleSelected(!!value)}
                    aria-label="Pilih baris"
                />
            ),
            enableSorting: false,
            enableHiding: false,
        },
        {
            accessorKey: "idps",
            header: ({ column }) => <DataTableColumnHeader column={column} title="IDPS" />,
            cell: ({ row }) => <div className="font-mono text-xs font-bold text-slate-500">{row.getValue("idps")}</div>,
        },
        {
            id: "participant",
            header: ({ column }) => <DataTableColumnHeader column={column} title="Nama / NIK" />,
            cell: ({ row }) => {
                const item = row.original;
                return (
                    <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                            <span className="text-[12px] font-bold text-slate-900 leading-none">
                                {item.participant_name || <span className="text-slate-400 italic font-normal">No Data</span>}
                            </span>
                            <Badge variant="outline" className="text-[9px] py-0 px-1 font-mono text-slate-400 border-slate-100">
                                {item.participant_nik || "-"}
                            </Badge>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5 text-indigo-600">
                            <Bot className="h-3 w-3" />
                            <span className="text-[11px] font-black tracking-tight leading-none uppercase">
                                {item.extracted_name || "Nama Tak Terbaca"}
                            </span>
                        </div>
                    </div>
                );
            }
        },
        {
            accessorKey: "status",
            header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
            cell: ({ row }) => {
                const item = row.original;
                return (
                    <div className="flex flex-col gap-1.5">
                        {getStatusBadge(item.status)}
                        {item.berkas_status && (
                            <div className="flex items-center gap-1 opacity-80 decoration-slate-300">
                                <div className="h-2 w-px bg-slate-200" />
                                <span className={`text-[9px] font-black uppercase tracking-tighter ${item.berkas_status === 'VERIFIED' ? 'text-blue-600' : item.berkas_status === 'REJECTED' ? 'text-red-500' : 'text-slate-400'}`}>
                                    {item.berkas_status === 'VERIFIED' ? 'Diterima' : item.berkas_status === 'REJECTED' ? 'Ditolak' : 'Dalam Verifikasi'}
                                </span>
                            </div>
                        )}
                    </div>
                );
            }
        },
        {
            id: "provider",
            header: ({ column }) => <DataTableColumnHeader column={column} title="Provider" />,
            cell: ({ row }) => getProviderBadge(row.original.ai_provider, row.original.file_type),
        },
        {
            accessorKey: "confidence",
            header: ({ column }) => <DataTableColumnHeader column={column} title="Confidence" />,
            cell: ({ row }) => <div className="w-32">{getConfidenceBar(row.original.confidence)}</div>,
        },
        {
            accessorKey: "processing_time",
            header: ({ column }) => <DataTableColumnHeader column={column} title="Waktu" />,
            cell: ({ row }) => (
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                    <Timer className="h-3 w-3 text-slate-300" />
                    {row.original.processing_time?.toFixed(1)}s
                </div>
            ),
        },
        {
            accessorKey: "verified_mode",
            header: ({ column }) => <DataTableColumnHeader column={column} title="Mode" />,
            cell: ({ row }) => {
                const item = row.original;
                return (
                    <Badge className={`text-[10px] gap-1 font-bold px-1.5 py-0.5 whitespace-nowrap ${item.verified_mode === "ai" ? "bg-blue-50 text-blue-700 border-blue-200" : item.verified_mode === "manual" ? "bg-teal-50 text-teal-700 border-teal-200" : "bg-emerald-50 text-amber-700 border-amber-200"}`}>
                        {item.verified_mode === "ai" ? <Bot className="h-2.5 w-2.5" /> : item.verified_mode === "manual" ? <User className="h-2.5 w-2.5" /> : <Clock className="h-2.5 w-2.5" />}
                        {item.verified_mode === "ai" ? "AI" : item.verified_mode === "manual" ? "Manual" : "Dalam Verifikasi"}
                    </Badge>
                );
            }
        },
        {
            id: "actions",
            cell: ({ row }) => {
                const item = row.original;
                return (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Buka menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => setDetailItem(detailItem?.id === item.id ? null : item)}>
                                <Eye className="mr-2 h-4 w-4" />
                                Lihat Detail
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => handleDelete(item.id)}
                                className="text-red-600"
                            >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Hapus
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                );
            },
        },
    ];

    const getStatusBadge = (status: string) => {
        switch (status?.toUpperCase()) {
            case "SUCCESS":
            case "VERIFIED":
                return <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1 font-semibold"><CheckCircle className="h-3 w-3" />{status === "SUCCESS" ? "Berhasil" : "Verified"}</Badge>;
            case "FAILED":
            case "REJECTED":
                return <Badge className="bg-red-50 text-red-700 border-red-200 gap-1 font-semibold"><XCircle className="h-3 w-3" />{status === "FAILED" ? "Gagal" : "Ditolak"}</Badge>;
            case "PENDING":
                return <Badge className="bg-emerald-50 text-amber-700 border-amber-200 gap-1 font-semibold"><Clock className="h-3 w-3" />Dalam Verifikasi</Badge>;
            default:
                return <Badge variant="outline">{status}</Badge>;
        }
    };

    const getProviderBadge = (provider: string, fileType: string) => {
        const isGemini = provider === "gemini";
        return (
            <div className="flex items-center gap-1">
                <Badge className={`text-[10px] gap-1 font-bold ${isGemini ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-purple-50 text-purple-700 border-purple-200"}`}>
                    {isGemini ? <Sparkles className="h-2.5 w-2.5" /> : <Bot className="h-2.5 w-2.5" />}
                    {isGemini ? "Gemini" : "Ollama"}
                </Badge>
                {fileType && (
                    <Badge className={`text-[10px] font-bold ${fileType === "pdf" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-600 border-slate-300"}`}>
                        {fileType?.toUpperCase()}
                    </Badge>
                )}
            </div>
        );
    };

    const getConfidenceBar = (conf: number) => {
        const pct = Math.round(conf * 100);
        const color = pct >= 80 ? "bg-emerald-500" : pct >= 60 ? "bg-emerald-500" : "bg-red-500";
        return (
            <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs font-bold text-slate-600 w-8 text-right">{pct}%</span>
            </div>
        );
    };

    if (initialLoading) {
        return (
            <AdminLayout>
                <div className="flex items-center justify-center h-[60vh]">
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        <p className="text-slate-500 font-medium">Memuat pengaturan AI...</p>
                    </div>
                </div>
            </AdminLayout>
        );
    }

    return (
        <AdminLayout>
            <div className="py-6 px-4 max-w-7xl mx-auto">

                {/* ── Header ── */}
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between mb-6">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">AI Verifikasi Berkas</h1>
                        <p className="mt-1 text-sm text-muted-foreground">Manajemen analisis AI dokumen peserta SPMB</p>
                        <div className="flex flex-wrap items-center gap-2 mt-3">
                            <Badge className={`text-xs font-bold ${settings.ai_enabled ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500"}`}>
                                <Activity className="h-3 w-3 mr-1" />
                                AI {settings.ai_enabled ? "Aktif" : "Nonaktif"}
                            </Badge>
                            <Badge className="text-xs font-bold bg-blue-50 text-blue-700 border-blue-200">
                                <Database className="h-3 w-3 mr-1" />
                                {historyTotal} Riwayat
                            </Badge>
                            <Badge className="text-xs font-bold bg-purple-50 text-purple-700 border-purple-200">
                                <Gauge className="h-3 w-3 mr-1" />
                                {settings.ai_provider === "both" ? "Dual Provider" : settings.ai_provider === "gemini" ? "Gemini" : "Ollama"}
                            </Badge>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={loadHistory} className="gap-2 rounded-xl border-slate-300">
                            <RefreshCw className="h-4 w-4" />
                            Refresh
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(getApiUrl("swagger/index.html"), "_blank")}
                            className="gap-2 rounded-xl border-slate-300"
                        >
                            <ExternalLink className="h-4 w-4" />
                            API Docs
                        </Button>
                        {hasChanges && (
                            <Button onClick={saveSettings} disabled={loading} size="sm" className="gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl">
                                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                Simpan
                            </Button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

                    {/* ── LEFT: Settings + Playground ── */}
                    <div className="xl:col-span-1 space-y-5">

                        {/* Settings Card */}
                        <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden bg-white">
                            <CardHeader className="p-5 border-b border-slate-200">
                                <div className="flex items-center gap-3">
                                    <Shield className="h-5 w-5 text-slate-600" />
                                    <CardTitle className="text-slate-900 font-bold text-base">Pengaturan AI</CardTitle>
                                </div>
                            </CardHeader>
                            <CardContent className="p-5 space-y-5">
                                {/* Toggle */}
                                <div className="flex items-center justify-between p-4 bg-slate-100 rounded-xl">
                                    <div>
                                        <p className="font-bold text-sm text-slate-800">Status AI</p>
                                        <p className="text-xs text-slate-500">Aktifkan verifikasi otomatis</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-xs font-bold ${settings.ai_enabled ? "text-emerald-600" : "text-slate-400"}`}>
                                            {settings.ai_enabled ? "ON" : "OFF"}
                                        </span>
                                        <Switch
                                            checked={settings.ai_enabled}
                                            onCheckedChange={toggleAiEnabled}
                                            className="data-[state=checked]:bg-emerald-500"
                                        />
                                    </div>
                                </div>

                                {/* Provider */}
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-black uppercase text-slate-400 tracking-wider">AI Provider</Label>
                                    <select
                                        value={settings.ai_provider}
                                        onChange={(e) => updateSetting("ai_provider", e.target.value)}
                                        className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        <option value="ollama">🖥️ Ollama (Self-Hosted)</option>
                                        <option value="gemini">✨ Google Gemini</option>
                                        <option value="openai">🔴 OpenAI</option>
                                        <option value="grok">🚀 Grok (X.AI)</option>
                                        <option value="anthropic">🧠 Anthropic Claude</option>
                                    </select>
                                </div>

                                {/* Ollama Settings */}
                                {(settings.ai_provider === "ollama" || settings.ai_provider === "both") && (
                                    <div className={`space-y-4 p-4 rounded-xl border ${settings.ai_provider === 'both' ? 'bg-slate-100 border-slate-300' : 'border-transparent p-0'}`}>
                                        {settings.ai_provider === 'both' && <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Ollama Config</p>}
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <Label className="text-xs font-bold text-slate-600">Ollama Model</Label>
                                                {loadingModels && <span className="text-[10px] text-slate-400">🔄 Memuat...</span>}
                                                {!loadingModels && ollamaModels.length === 0 && <span className="text-[10px] text-red-500">⚠️ Tidak dapat terhubung</span>}
                                            </div>
                                            {ollamaModels.length === 0 ? (
                                                <Input
                                                    value={settings.ollama_model || settings.ai_model}
                                                    onChange={(e) => updateSetting("ollama_model", e.target.value)}
                                                    placeholder="Model Ollama (cth: glm-ocr:latest)"
                                                    className="rounded-lg h-9 border-slate-300 text-sm"
                                                    disabled={loadingModels}
                                                />
                                            ) : (
                                                <select
                                                    value={settings.ollama_model || settings.ai_model}
                                                    onChange={(e) => updateSetting("ollama_model", e.target.value)}
                                                    className="flex h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                                >
                                                    {ollamaModels.map((model) => (
                                                        <option key={model} value={model}>
                                                            🤖 {model}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-bold text-slate-600">Ollama URL</Label>
                                            <Input
                                                value={settings.ollama_url || settings.ai_url}
                                                onChange={(e) => {
                                                    updateSetting("ollama_url", e.target.value);
                                                    fetchOllamaModels();
                                                }}
                                                placeholder="http://192.168.100.254:11434"
                                                className="rounded-lg h-9 border-slate-300 text-sm"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Gemini Settings */}
                                {(settings.ai_provider === "gemini" || settings.ai_provider === "both") && (
                                    <div className={`space-y-4 p-4 rounded-xl border ${settings.ai_provider === 'both' ? 'bg-blue-50/50 border-blue-100' : 'border-transparent p-0'}`}>
                                        {settings.ai_provider === 'both' && <p className="text-[10px] font-bold text-blue-400 uppercase tracking-tight">Gemini Config</p>}
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <Label className="text-xs font-bold text-slate-600">Gemini Model</Label>
                                                {loadingModels && <span className="text-[10px] text-slate-400">🔄 Memuat...</span>}
                                                {!loadingModels && geminiModels.length === 0 && <span className="text-[10px] text-red-500">⚠️ API Key invalid</span>}
                                            </div>
                                            {geminiModels.length === 0 ? (
                                                <Input
                                                    value={settings.gemini_model || settings.ai_model}
                                                    onChange={(e) => updateSetting("gemini_model", e.target.value)}
                                                    placeholder="Model Gemini (cth: gemini-1.5-flash)"
                                                    className="rounded-lg h-9 border-slate-300 text-sm"
                                                    disabled={loadingModels}
                                                />
                                            ) : (
                                                <select
                                                    value={settings.gemini_model || settings.ai_model}
                                                    onChange={(e) => updateSetting("gemini_model", e.target.value)}
                                                    className="flex h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                                >
                                                    {geminiModels.map((model) => (
                                                        <option key={model} value={model}>
                                                            ✨ {model}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-bold text-slate-600">Gemini API Key</Label>
                                            <Input
                                                type="password"
                                                value={settings.gemini_api_key || settings.ai_api_key}
                                                onChange={(e) => updateSetting("gemini_api_key", e.target.value)}
                                                placeholder={settings.gemini_api_key ? "••••••••••••••••" : "AIza..."}
                                                className="rounded-lg h-9 border-slate-300 text-sm font-mono"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* OpenAI Settings */}
                                {settings.ai_provider === "openai" && (
                                    <div className="space-y-4 p-4 rounded-xl border border-transparent p-0">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <Label className="text-xs font-bold text-slate-600">OpenAI Model</Label>
                                                {loadingModels && <span className="text-[10px] text-slate-400">🔄 Memuat...</span>}
                                                {!loadingModels && openaiModels.length === 0 && <span className="text-[10px] text-red-500">⚠️ API Key invalid</span>}
                                            </div>
                                            {openaiModels.length === 0 ? (
                                                <Input
                                                    value={settings.openai_model}
                                                    onChange={(e) => updateSetting("openai_model", e.target.value)}
                                                    placeholder="gpt-4-vision"
                                                    className="rounded-lg h-9 border-slate-300 text-sm"
                                                    disabled={loadingModels}
                                                />
                                            ) : (
                                                <select
                                                    value={settings.openai_model}
                                                    onChange={(e) => updateSetting("openai_model", e.target.value)}
                                                    className="flex h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                                >
                                                    {openaiModels.map((model) => (
                                                        <option key={model} value={model}>
                                                            {model}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-bold text-slate-600">OpenAI API Key</Label>
                                            <Input
                                                type="password"
                                                value={settings.openai_api_key}
                                                onChange={(e) => updateSetting("openai_api_key", e.target.value)}
                                                placeholder={settings.openai_api_key ? "••••••••••••••••" : "sk-..."}
                                                className="rounded-lg h-9 border-slate-300 text-sm font-mono"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Grok Settings */}
                                {settings.ai_provider === "grok" && (
                                    <div className="space-y-4 p-4 rounded-xl border border-transparent p-0">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <Label className="text-xs font-bold text-slate-600">Grok Model</Label>
                                                {loadingModels && <span className="text-[10px] text-slate-400">🔄 Memuat...</span>}
                                                {!loadingModels && grokModels.length === 0 && <span className="text-[10px] text-red-500">⚠️ API Key invalid</span>}
                                            </div>
                                            {grokModels.length === 0 ? (
                                                <Input
                                                    value={settings.grok_model}
                                                    onChange={(e) => updateSetting("grok_model", e.target.value)}
                                                    placeholder="grok-vision-beta"
                                                    className="rounded-lg h-9 border-slate-300 text-sm"
                                                    disabled={loadingModels}
                                                />
                                            ) : (
                                                <select
                                                    value={settings.grok_model}
                                                    onChange={(e) => updateSetting("grok_model", e.target.value)}
                                                    className="flex h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                                >
                                                    {grokModels.map((model) => (
                                                        <option key={model} value={model}>
                                                            {model}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-bold text-slate-600">Grok API Key</Label>
                                            <Input
                                                type="password"
                                                value={settings.grok_api_key}
                                                onChange={(e) => updateSetting("grok_api_key", e.target.value)}
                                                placeholder={settings.grok_api_key ? "••••••••••••••••" : "xai-..."}
                                                className="rounded-lg h-9 border-slate-300 text-sm font-mono"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Anthropic Settings */}
                                {settings.ai_provider === "anthropic" && (
                                    <div className="space-y-4 p-4 rounded-xl border border-transparent p-0">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <Label className="text-xs font-bold text-slate-600">Anthropic Model</Label>
                                                {loadingModels && <span className="text-[10px] text-slate-400">🔄 Memuat...</span>}
                                                {!loadingModels && anthropicModels.length === 0 && <span className="text-[10px] text-red-500">⚠️ API Key invalid</span>}
                                            </div>
                                            {anthropicModels.length === 0 ? (
                                                <Input
                                                    value={settings.anthropic_model}
                                                    onChange={(e) => updateSetting("anthropic_model", e.target.value)}
                                                    placeholder="claude-3-5-sonnet-20241022"
                                                    className="rounded-lg h-9 border-slate-300 text-sm"
                                                    disabled={loadingModels}
                                                />
                                            ) : (
                                                <select
                                                    value={settings.anthropic_model}
                                                    onChange={(e) => updateSetting("anthropic_model", e.target.value)}
                                                    className="flex h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                                >
                                                    {anthropicModels.map((model) => (
                                                        <option key={model} value={model}>
                                                            {model}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-bold text-slate-600">Anthropic API Key</Label>
                                            <Input
                                                type="password"
                                                value={settings.anthropic_api_key}
                                                onChange={(e) => updateSetting("anthropic_api_key", e.target.value)}
                                                placeholder={settings.anthropic_api_key ? "••••••••••••••••" : "sk-ant-..."}
                                                className="rounded-lg h-9 border-slate-300 text-sm font-mono"
                                            />
                                        </div>
                                    </div>
                                )}

                                <Button
                                    variant="outline"
                                    className="w-full h-10 rounded-xl border-2 border-blue-200 text-blue-700 font-bold hover:bg-blue-50 gap-2"
                                    onClick={testConnection}
                                    disabled={testLoading}
                                >
                                    {testLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                                    Test Koneksi / API Key
                                </Button>

                                <div className="p-3.5 bg-emerald-50 rounded-xl border border-amber-200 flex gap-3">
                                    <AlertTriangle className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-xs font-bold text-amber-900">Smart Routing Aktif</p>
                                        <p className="text-[10px] text-amber-700 mt-0.5">PDF → Gemini (butuh API Key). Gambar → Ollama. Rate limit Gemini: 10 req/menit.</p>
                                    </div>
                                </div>

                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex gap-3">
                                    <Shield className="h-4 w-4 text-slate-600 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-xs font-bold text-slate-900">Mode Verifikasi KK: {settings.verification_mode_kk}</p>
                                        <p className="text-[10px] text-slate-600 mt-0.5">
                                            {settings.verification_mode_kk === "ai_only" && "Hasil AI dipakai sebagai keputusan awal/final sesuai threshold."}
                                            {settings.verification_mode_kk === "manual_only" && "AI dilewati. Operator memverifikasi dokumen KK secara manual."}
                                            {settings.verification_mode_kk === "hybrid" && "AI tetap berjalan, tetapi hasilnya dipakai sebagai rekomendasi operator."}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Playground Card */}
                        <Card className="border-slate-300 shadow-lg rounded-2xl overflow-hidden">
                            <CardHeader className="bg-gradient-to-r from-purple-600 to-pink-600 p-5">
                                <div className="flex items-center gap-3">
                                    <Sparkles className="h-5 w-5 text-white/80" />
                                    <CardTitle className="text-white font-bold text-base">Playground Uji AI</CardTitle>
                                </div>
                            </CardHeader>
                            <CardContent className="p-5 space-y-4">
                                <div
                                    className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center cursor-pointer hover:border-purple-400 hover:bg-purple-50/30 transition-all group"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    {analysisLoading ? (
                                        <div className="flex flex-col items-center gap-2">
                                            <Loader2 className="h-8 w-8 text-purple-500 animate-spin" />
                                            <p className="text-sm font-semibold text-slate-600">Menganalisis...</p>
                                        </div>
                                    ) : uploadingFile ? (
                                        <div className="flex flex-col items-center gap-2">
                                            <FileText className="h-8 w-8 text-purple-500" />
                                            <p className="text-sm font-semibold text-purple-700">{uploadingFile.name}</p>
                                            <p className="text-xs text-slate-400">{(uploadingFile.size / 1024).toFixed(1)} KB</p>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-2">
                                            <Upload className="h-8 w-8 text-slate-400 group-hover:text-purple-500 transition-colors" />
                                            <p className="text-sm font-semibold text-slate-600">Klik untuk upload dokumen</p>
                                            <p className="text-xs text-slate-400">PDF, JPG, PNG</p>
                                        </div>
                                    )}
                                </div>
                                <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleTestUpload} />

                                {analysisStats && (
                                    <div className="flex gap-2 flex-wrap">
                                        <Badge className="bg-blue-50 text-blue-700 border-blue-200 gap-1 font-bold">
                                            <Timer className="h-3 w-3" />
                                            {analysisStats.duration.toFixed(2)}s
                                        </Badge>
                                        <Badge className="bg-purple-50 text-purple-700 border-purple-200 gap-1 font-bold">
                                            <Hash className="h-3 w-3" />
                                            {analysisStats.tokens} tokens
                                        </Badge>
                                        {analysisStats.provider && (
                                            <Badge className={`gap-1 font-bold ${analysisStats.provider === "gemini" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
                                                {analysisStats.provider === "gemini" ? <Sparkles className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                                                {analysisStats.provider}
                                            </Badge>
                                        )}
                                    </div>
                                )}

                                {testResult && (
                                    <div className="space-y-4">
                                        {/* Preview of uploaded original file */}
                                        {previewUrl && (
                                            <div className="space-y-1.5">
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Pratinjau Dokumen Asli</p>
                                                <div className="bg-slate-900 rounded-xl border-2 border-slate-100 h-40 overflow-hidden">
                                                    <DocumentViewer
                                                        url={previewUrl}
                                                        type={uploadingFile?.type.includes('pdf') ? "PDF" : "Image"}
                                                        className="h-full w-full"
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {/* Comparison panel if matched participant found */}
                                        {analysisStats?.matched_participant && (
                                            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                                                <p className="text-[10px] font-black uppercase text-emerald-600 tracking-wider mb-2 flex items-center gap-2">
                                                    <User className="h-3 w-3" /> Data Ditemukan di DB (Pembanding)
                                                </p>
                                                <div className="space-y-2">
                                                    <div>
                                                        <p className="text-[9px] font-black uppercase text-slate-400 leading-none">Nama Lengkap</p>
                                                        <p className="font-bold text-slate-800 text-sm leading-tight">{analysisStats.matched_participant.nama_lengkap}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] font-black uppercase text-slate-400 leading-none">NIK Terdaftar</p>
                                                        <p className="font-mono font-bold text-slate-800 text-xs">{analysisStats.matched_participant.nik}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div className="space-y-1.5">
                                            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Hasil Analisis / OCR Teks</p>
                                            <div className="bg-slate-900 rounded-xl p-4 max-h-56 overflow-y-auto">
                                                <pre className="text-xs text-slate-200 whitespace-pre-wrap font-mono leading-relaxed">{testResult}</pre>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* ── RIGHT: History Table ── */}
                    <div className="xl:col-span-2 space-y-5">

                        {/* Detail Modal (inline panel) */}
                        {detailItem && (
                            <Card className="border-blue-200 shadow-lg rounded-2xl overflow-hidden bg-blue-50/30">
                                <CardHeader className="p-5 border-b border-blue-200 bg-white flex flex-row items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Eye className="h-5 w-5 text-blue-600" />
                                        <span className="font-bold text-slate-800">Detail Verifikasi #{detailItem.id}</span>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => setDetailItem(null)} className="text-slate-500 h-8 w-8 p-0">✕</Button>
                                </CardHeader>
                                <CardContent className="p-5">
                                    {/* Detection report header */}
                                    <div className="flex items-center gap-4 mb-6 p-4 rounded-2xl bg-white border border-blue-100 shadow-sm">
                                        <div className={`p-3 rounded-xl ${detailItem.status === 'SUCCESS' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                            {detailItem.status === 'SUCCESS' ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center justify-between font-black text-[10px] uppercase text-slate-400 tracking-widest mb-1">
                                                <span>Laporan Deteksi AI</span>
                                                <span className="text-slate-300">ID #{detailItem.id}</span>
                                            </div>
                                            <h3 className="text-lg font-black text-slate-800 leading-none">
                                                {detailItem.status === 'SUCCESS' ? 'Data Berhasil Diekstraksi' : 'Analisis Terkendala'}
                                            </h3>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Confidence</p>
                                            <p className={`text-xl font-black ${(detailItem.confidence || 0) > 0.8 ? 'text-green-600' : (detailItem.confidence || 0) > 0.5 ? 'text-emerald-500' : 'text-slate-400'}`}>
                                                {Math.round((detailItem.confidence || 0) * 100)}%
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {/* Comparison Section */}
                                        <div className="space-y-3 bg-slate-100 p-4 rounded-xl border border-slate-100">
                                            <p className="text-[10px] font-black uppercase text-slate-500 tracking-wider mb-2 flex items-center gap-2">
                                                <User className="h-3 w-3" /> Data Terdaftar (DB)
                                            </p>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-tight leading-none mb-1">Nama Lengkap</p>
                                                <p className="font-bold text-slate-800 text-sm">{detailItem.participant_name || "-"}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-tight leading-none mb-1">No Pendaftaran (SPMB)</p>
                                                <p className="font-mono font-bold text-slate-800 text-sm">{detailItem.no_pendaftaran || "-"}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-tight leading-none mb-1">NIK Terdaftar</p>
                                                <p className="font-mono font-bold text-slate-800 text-sm">{detailItem.participant_nik || "-"}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-tight leading-none mb-1">NISN Terdaftar</p>
                                                <p className="font-mono font-bold text-slate-800 text-sm">{(detailItem as any).participant_nisn || "-"}</p>
                                            </div>
                                        </div>

                                        <div className="space-y-3 bg-blue-50/50 p-4 rounded-xl border border-blue-100">
                                            <p className="text-[10px] font-black uppercase text-blue-600 tracking-wider mb-2 flex items-center gap-2">
                                                <Bot className="h-3 w-3" /> Hasil Ekstraksi AI
                                            </p>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-blue-400 tracking-tight leading-none mb-1">Nama Terdeteksi</p>
                                                <p className="font-bold text-blue-800 text-sm">{detailItem.extracted_name || "-"}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-blue-400 tracking-tight leading-none mb-1">NIK Terdeteksi</p>
                                                <p className="font-mono font-bold text-blue-800 text-sm">{detailItem.extracted_nik || "-"}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-blue-400 tracking-tight leading-none mb-1">Confidence</p>
                                                {getConfidenceBar(detailItem.confidence)}
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Provider</p>
                                                {getProviderBadge(detailItem.ai_provider, detailItem.file_type)}
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Waktu Proses</p>
                                                <p className="font-bold text-slate-800">{detailItem.processing_time?.toFixed(2)}s • {detailItem.prompt_tokens} token</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Mode Verifikasi</p>
                                                <Badge className={`gap-1 font-bold ${detailItem.verified_mode === "ai" ? "bg-blue-50 text-blue-700 border-blue-200" : detailItem.verified_mode === "manual" ? "bg-teal-50 text-teal-700 border-teal-200" : "bg-emerald-50 text-amber-700 border-amber-200"}`}>
                                                    {detailItem.verified_mode === "ai" ? <Bot className="h-3 w-3" /> : detailItem.verified_mode === "manual" ? <User className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                                                    {detailItem.verified_mode === "ai" ? "Otomatis AI" : detailItem.verified_mode === "manual" ? "Manual Admin" : "Menunggu"}
                                                </Badge>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Diproses</p>
                                                <p className="text-xs text-slate-600">{format(new Date(detailItem.updated_at), "dd MMM yyyy HH:mm", { locale: id })}</p>
                                            </div>
                                        </div>
                                        {detailItem.prompt && (
                                            <div className="sm:col-span-2">
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-2">Prompt (Instruksi AI)</p>
                                                <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100">
                                                    <pre className="text-[10px] text-blue-700 whitespace-pre-wrap font-mono">{detailItem.prompt}</pre>
                                                </div>
                                            </div>
                                        )}
                                        {detailItem.ocr_result && (
                                            <div className="sm:col-span-2">
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-2">Hasil OCR ({detailItem.nama_berkas || "Dokumen"})</p>
                                                <div className="bg-slate-900 rounded-xl p-4 max-h-40 overflow-y-auto">
                                                    <pre className="text-xs text-slate-200 whitespace-pre-wrap font-mono">{detailItem.ocr_result}</pre>
                                                </div>
                                            </div>
                                        )}
                                        {detailItem.error_message && (
                                            <div className="sm:col-span-2 p-3 bg-red-50 rounded-xl border border-red-200">
                                                <p className="text-xs text-red-700 font-semibold">{detailItem.error_message}</p>
                                            </div>
                                        )}

                                        {/* Document Preview */}
                                        {detailItem.file_path && (
                                            <div className="sm:col-span-2 mt-4">
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-2">Pratinjau Dokumen ({detailItem.nama_berkas || "Berkas"})</p>
                                                <div className="bg-slate-900 rounded-2xl border-4 border-white shadow-inner h-[400px] flex flex-col overflow-hidden relative group">
                                                    <DocumentViewer
                                                        url={detailItem.file_path}
                                                        type={detailItem.file_path.toLowerCase().endsWith('.pdf') ? "PDF" : "Image"}
                                                        className="flex-1"
                                                    />
                                                    <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                                                        <Button asChild size="sm" className="bg-white/10 backdrop-blur-md hover:bg-white/20 text-white border-white/20 rounded-lg h-8">
                                                            <a href={detailItem.file_path} target="_blank" rel="noopener noreferrer">
                                                                <ExternalLink className="w-3 h-3 mr-1" /> Tab Baru
                                                            </a>
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Trigger Dialog */}
                        {triggerDialog.open && (
                            <Card className="border-emerald-200 shadow-lg rounded-2xl overflow-hidden bg-emerald-50/30">
                                <CardHeader className="p-5 border-b border-emerald-200 bg-white flex flex-row items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Play className="h-5 w-5 text-emerald-600" />
                                        <span className="font-bold text-slate-800">Trigger Analisis AI Manual</span>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => setTriggerDialog({ open: false, idps: "", idBerkas: "", filePath: "", loading: false })} className="text-slate-500 h-8 w-8 p-0">✕</Button>
                                </CardHeader>
                                <CardContent className="p-5 space-y-4">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <Label className="text-xs font-bold text-slate-600">ID Peserta (IDPS)</Label>
                                            <Input value={triggerDialog.idps} onChange={(e) => setTriggerDialog((p) => ({ ...p, idps: e.target.value }))} placeholder="123" className="mt-1 h-9 rounded-lg" />
                                        </div>
                                        <div>
                                            <Label className="text-xs font-bold text-slate-600">ID Berkas</Label>
                                            <Input value={triggerDialog.idBerkas} onChange={(e) => setTriggerDialog((p) => ({ ...p, idBerkas: e.target.value }))} placeholder="456" className="mt-1 h-9 rounded-lg" />
                                        </div>
                                    </div>
                                    <div>
                                        <Label className="text-xs font-bold text-slate-600">Path File (MinIO)</Label>
                                        <Input value={triggerDialog.filePath} onChange={(e) => setTriggerDialog((p) => ({ ...p, filePath: e.target.value }))} placeholder="berkas/peserta/ktp.pdf" className="mt-1 h-9 rounded-lg font-mono text-sm" />
                                    </div>
                                    <Button onClick={triggerAnalysis} disabled={triggerDialog.loading} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-10 gap-2 font-bold">
                                        {triggerDialog.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                                        Jalankan Analisis AI
                                    </Button>
                                </CardContent>
                            </Card>
                        )}

                        {/* History Card */}
                        <Card className="border-slate-300 shadow-lg rounded-2xl overflow-hidden">
                            <CardHeader className="border-b bg-white p-5">
                                <div className="flex items-center justify-between flex-wrap gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-slate-100 rounded-lg">
                                            <FileText className="h-4 w-4 text-slate-600" />
                                        </div>
                                        <div>
                                            <CardTitle className="text-base font-black text-slate-800">Riwayat Analisis AI</CardTitle>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                Total <strong>{historyTotal}</strong> record &bull; Hal. <strong>{page}</strong> dari <strong>{totalPages || 1}</strong>
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            onClick={() => setTriggerDialog((p) => ({ ...p, open: !p.open }))}
                                            size="sm"
                                            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold h-9"
                                        >
                                            <Plus className="h-4 w-4" />
                                            Tambah Analisis
                                        </Button>
                                        <Button variant="outline" size="sm" onClick={loadHistory} disabled={historyLoading} className="gap-2 rounded-xl border-slate-300 h-9">
                                            <RefreshCw className={`h-4 w-4 ${historyLoading ? "animate-spin" : ""}`} />
                                        </Button>
                                    </div>
                                </div>

                                {/* Search Bar */}
                                <div className="flex gap-2 mt-4">
                                    <div className="flex-1 relative">
                                        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <Input
                                            value={searchInput}
                                            onChange={(e) => setSearchInput(e.target.value)}
                                            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                                            placeholder="Cari nama, NIK, NISN, atau nomor pendaftaran..."
                                            className="pl-9 rounded-xl border-slate-300 h-9 text-sm"
                                        />
                                    </div>
                                    <Button onClick={handleSearch} size="sm" className="rounded-xl h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white gap-2">
                                        <Search className="h-4 w-4" />
                                        Cari
                                    </Button>
                                    {search && (
                                        <Button variant="outline" size="sm" onClick={() => { setSearch(""); setSearchInput(""); setPage(1); }} className="rounded-xl h-9 border-slate-300">
                                            <RotateCcw className="h-4 w-4" />
                                        </Button>
                                    )}
                                </div>
                            </CardHeader>

                            <CardContent className="p-0">
                                {historyLoading ? (
                                    <div className="flex items-center justify-center py-16">
                                        <div className="flex flex-col items-center gap-3">
                                            <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
                                            <p className="text-sm text-slate-500">Memuat riwayat...</p>
                                        </div>
                                    </div>
                                ) : history.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                                        <AlertCircle className="h-10 w-10 mb-3 text-slate-300" />
                                        <p className="font-semibold text-slate-500">{search ? "Tidak ada hasil pencarian" : "Belum ada riwayat analisis"}</p>
                                        <p className="text-sm mt-1">{search ? `Coba kata kunci lain` : "Upload dokumen lewat Playground untuk memulai"}</p>
                                    </div>
                                ) : (
                                    <div className="p-4">
                                        {/* Bulk Actions */}
                                        {selectedIds.length > 0 && (
                                            <div className="mb-4 flex items-center justify-between rounded-lg border bg-blue-50 p-4 dark:bg-blue-950">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-medium">
                                                        {selectedIds.length} riwayat dipilih
                                                    </span>
                                                </div>
                                                <div className="flex gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="destructive"
                                                        onClick={handleBulkDelete}
                                                        className="rounded-xl gap-2 font-bold"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                        Hapus Terpilih
                                                    </Button>
                                                </div>
                                            </div>
                                        )}

                                        <DataTable
                                            columns={columns}
                                            data={history}
                                            onRowSelectionChange={setSelectedIds}
                                            getRowId={(row) => String(row.id)}
                                        />
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
