"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { TechNavbar } from "@/components/home/tech/TechNavbar"
import { TechFooter } from "@/components/home/tech/TechFooter"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getApiUrl } from "@/lib/api"
import { format } from "date-fns"
import { id } from "date-fns/locale"
import { Search, User, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react"

interface Peserta {
    no_pendaftaran: string
    nama_lengkap: string
    status_berkas: string
    created_at: string
    // School choices
    idsekolah1?: number
    idsekolah2?: number
    idsekolah3?: number
    nama_sekolah1?: string
    nama_sekolah2?: string
    nama_sekolah3?: string
    nama_jalur?: string
    // Accepted school (when DITERIMA)
    sekolah_diterima?: string
    jalur_diterima?: string
    foto?: string
    asal_sekolah?: string
}

function PendaftarContent() {
    const searchParams = useSearchParams()

    const [peserta, setPeserta] = useState<Peserta[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const [jenjang, setJenjang] = useState<"SD" | "SMP">("SMP")
    const [search, setSearch] = useState("")
    const [searchInput, setSearchInput] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [limit, setLimit] = useState(15)

    useEffect(() => {
        fetchData()
    }, [jenjang, page, search, limit])

    const fetchData = async () => {
        setLoading(true)
        setError(null)
        try {
            const res = await fetch(getApiUrl(`/api/v1/info/pendaftar?jenjang=${jenjang}&page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`))
            const data = await res.json()

            if (data.status) {
                setPeserta(data.data || [])
                setTotal(data.meta.total)
            } else {
                setError(data.message || "Gagal mengambil data")
                setPeserta([])
                setTotal(0)
            }
        } catch (err) {
            setError("Koneksi bermasalah: " + String(err))
            setTotal(0)
        } finally {
            setLoading(false)
        }
    }

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault()
        setSearch(searchInput)
        setPage(1)
    }

    const formatStatus = (status: string) => {
        switch (status) {
            case "DITERIMA":
                return <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300">✅ Diterima</Badge>
            case "DITOLAK":
                return <Badge variant="destructive">❌ Ditolak</Badge>
            case "PENDING":
                return <Badge className="bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-300">⏳ Menunggu Verifikasi</Badge>
            default:
                return <Badge variant="outline">{status}</Badge>
        }
    }

    const totalPages = Math.ceil(total / limit)

    // Generate page numbers for pagination
    const getPageNumbers = () => {
        const pages = []
        const show = 5
        let start = Math.max(1, page - Math.floor(show / 2))
        let end = Math.min(totalPages, start + show - 1)

        if (end - start + 1 < show) {
            start = Math.max(1, end - show + 1)
        }

        for (let i = start; i <= end; i++) {
            pages.push(i)
        }
        return pages
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-background via-primary/[0.03] to-background">
            <TechNavbar />

            <main className="relative z-0 isolate pt-28 pb-16">
                <div className="max-w-7xl mx-auto px-6">
                    {/* Header */}
                    <div className="text-center mb-10">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-4 uppercase tracking-wider">
                            Real-time Data
                        </div>
                        <h1 className="text-3xl md:text-5xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/60">
                            Data Calon Pendaftar
                        </h1>
                        <p className="text-muted-foreground text-lg italic">
                            "Transparansi pendaftaran demi kemajuan pendidikan Kota Batam"
                        </p>
                    </div>

                    <Card className="border shadow-xl bg-card/60 backdrop-blur-md mb-8">
                        <CardContent className="p-6">
                            <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                <div className="md:col-span-3">
                                    <Select value={jenjang} onValueChange={(val: "SD" | "SMP") => { setJenjang(val); setPage(1) }}>
                                        <SelectTrigger className="h-12 border-slate-300 dark:border-slate-800">
                                            <SelectValue placeholder="Pilih Jenjang" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="SD">Sekolah Dasar (SD)</SelectItem>
                                            <SelectItem value="SMP">Menengah Pertama (SMP)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="md:col-span-7">
                                    <div className="relative">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                                        <Input
                                            type="text"
                                            placeholder="Cari No. Pendaftaran atau Nama..."
                                            value={searchInput}
                                            onChange={(e) => setSearchInput(e.target.value)}
                                            className="h-12 border-slate-300 dark:border-slate-800 pl-12 bg-background/50"
                                        />
                                    </div>
                                </div>
                                <div className="md:col-span-2">
                                    <Button type="submit" className="w-full h-12 text-base font-bold shadow-lg shadow-primary/20">
                                        Cari Data
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>

                    {error && (
                        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-xl mb-6 flex items-center gap-3 border border-red-100 dark:border-red-900/30">
                            <Search className="w-5 h-5" />
                            {error}
                        </div>
                    )}

                    <Card className="border shadow-lg overflow-hidden bg-card/50 backdrop-blur-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm whitespace-nowrap">
                                <thead className="bg-slate-100 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 text-xs uppercase font-bold tracking-wider">
                                    <tr>
                                        <th className="px-6 py-5">No</th>
                                        <th className="px-6 py-5">Nomor Pendaftaran</th>
                                        <th className="px-6 py-5">Jalur</th>
                                        <th className="px-6 py-5">Nama Lengkap</th>
                                        <th className="px-6 py-5">Tanggal Daftar</th>
                                        <th className="px-6 py-5">Status</th>
                                        <th className="px-6 py-5">Sekolah Terdaftar</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {loading ? (
                                        Array.from({ length: 5 }).map((_, i) => (
                                            <tr key={i} className="animate-pulse">
                                                <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-4" /></td>
                                                <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-24" /></td>
                                                <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-20" /></td>
                                                <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-48" /></td>
                                                <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-24" /></td>
                                                <td className="px-6 py-4"><div className="h-6 bg-muted rounded-full w-28" /></td>
                                                <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-40" /></td>
                                            </tr>
                                        ))
                                    ) : peserta.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-6 py-20 text-center text-muted-foreground">
                                                <div className="flex flex-col items-center gap-2">
                                                    <Search className="w-16 h-16 opacity-10" />
                                                    <p className="text-lg font-medium">Data tidak ditemukan</p>
                                                    <p className="text-sm">Silakan coba kata kunci lain atau periksa filter jenjang.</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        peserta.map((p, i) => (
                                            <tr key={p.no_pendaftaran} className="hover:bg-primary/5 transition-colors group">
                                                <td className="px-6 py-4 text-muted-foreground font-medium">
                                                    {(page - 1) * limit + i + 1}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="font-mono text-xs font-bold text-primary bg-primary/5 px-2 py-1 rounded w-fit">
                                                        {p.no_pendaftaran}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {p.nama_jalur ? (
                                                        <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-tight border-blue-200 text-blue-700 bg-blue-50/50">
                                                            {p.nama_jalur}
                                                        </Badge>
                                                    ) : (
                                                        <span className="text-slate-300 text-xs">-</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
                                                            {p.foto ? (
                                                                <img src={getApiUrl(p.foto)} alt="" className="h-full w-full object-cover" />
                                                            ) : (
                                                                <User className="h-4 w-4 text-slate-400" />
                                                            )}
                                                        </div>
                                                        <span className="font-semibold block uppercase text-sm">{p.nama_lengkap || "-"}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-muted-foreground text-xs">
                                                    {format(new Date(p.created_at), "dd MMM yyyy", { locale: id })}
                                                    <span className="block opacity-60 italic">{format(new Date(p.created_at), "HH:mm", { locale: id })} WIB</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {formatStatus(p.status_berkas)}
                                                </td>
                                                <td className="px-6 py-4 text-xs">
                                                    {p.sekolah_diterima ? (
                                                        <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg">
                                                            <div className="text-[9px] font-black text-emerald-600 uppercase tracking-tight mb-1">DITERIMA DI:</div>
                                                            <p className="font-bold text-emerald-800 leading-tight">{p.sekolah_diterima}</p>
                                                            {p.jalur_diterima && (
                                                                <p className="text-[10px] text-emerald-600 mt-0.5 italic">Jalur {p.jalur_diterima}</p>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-1.5">
                                                            <div className="flex items-start gap-2">
                                                                <div className="mt-0.5 flex items-center justify-center h-4 w-4 rounded bg-blue-100 text-blue-600 text-[9px] font-black shrink-0">1</div>
                                                                <p className="font-bold text-slate-700 leading-tight">{p.nama_sekolah1 || (p.idsekolah1 ? `Sekolah #${p.idsekolah1}` : "-")}</p>
                                                            </div>
                                                            {p.nama_sekolah2 && (
                                                                <div className="flex items-start gap-2 opacity-60">
                                                                    <div className="mt-0.5 flex items-center justify-center h-4 w-4 rounded bg-slate-100 text-slate-500 text-[9px] font-black shrink-0">2</div>
                                                                    <p className="font-medium text-slate-600 leading-tight">{p.nama_sekolah2}</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Enhanced Pagination */}
                        {!loading && totalPages > 0 && (
                            <div className="px-6 py-6 border-t bg-slate-100/50 dark:bg-slate-900/50">
                                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                                    <div className="flex items-center gap-6">
                                        <p className="text-sm text-muted-foreground whitespace-nowrap">
                                            Menampilkan <span className="font-bold text-foreground">{(page - 1) * limit + 1}</span> - <span className="font-bold text-foreground">{Math.min(page * limit, total)}</span> dari <span className="font-bold text-foreground">{total}</span> data
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold uppercase text-muted-foreground">Baris:</span>
                                            <Select value={limit.toString()} onValueChange={(val) => { setLimit(Number(val)); setPage(1) }}>
                                                <SelectTrigger className="h-8 w-[70px] bg-background">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="10">10</SelectItem>
                                                    <SelectItem value="15">15</SelectItem>
                                                    <SelectItem value="25">25</SelectItem>
                                                    <SelectItem value="50">50</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => setPage(1)}
                                            disabled={page === 1}
                                        >
                                            <ChevronsLeft className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => setPage(p => Math.max(1, p - 1))}
                                            disabled={page === 1}
                                        >
                                            <ChevronLeft className="h-4 w-4" />
                                        </Button>

                                        <div className="flex items-center gap-1 px-2">
                                            {getPageNumbers().map((p) => (
                                                <Button
                                                    key={p}
                                                    variant={page === p ? "default" : "outline"}
                                                    size="icon"
                                                    className={`h-8 w-8 text-xs font-bold ${page === p ? "shadow-md shadow-primary/20" : ""}`}
                                                    onClick={() => setPage(p)}
                                                >
                                                    {p}
                                                </Button>
                                            ))}
                                        </div>

                                        <Button
                                            variant="outline"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                            disabled={page === totalPages}
                                        >
                                            <ChevronRight className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => setPage(totalPages)}
                                            disabled={page === totalPages}
                                        >
                                            <ChevronsRight className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </Card>
                </div>
            </main>

            <TechFooter />
        </div>
    )
}

export default function PendaftarPage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-background">
            <div className="flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-bold text-primary animate-pulse uppercase tracking-widest">Memuat Data...</p>
            </div>
        </div>}>
            <PendaftarContent />
        </Suspense>
    )
}
