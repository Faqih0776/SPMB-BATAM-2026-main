"use client"

import { Search, MapPin, Phone, Globe, Filter, Info, X, Map as MapIcon, School, Users, FileText } from "lucide-react"
import { useState, useEffect, Suspense, useCallback } from "react"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import { api } from "@/lib/api/client"
import { TechNavbar } from "@/components/home/tech/TechNavbar"
import { TechMapSection } from "@/components/home/tech/TechMapSection"
import { TechFooter } from "@/components/home/tech/TechFooter"
import { socketClient } from "@/lib/socket"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface Sekolah {
  id: number
  nama_sekolah: string
  npsn: string
  alamat: string
  quota_zonasi: number
  quota_afirmasi: number
  quota_perpindahan: number
  quota_prestasi: number
  jenjang: "SD" | "SMP"
  kecamatan?: string
  total_quota?: number
  jalur_quotas?: {
    idjalur: number
    nama_jalur: string
    kuota: number
    terisi: number
  }[]
  status?: number
}

function CariSekolahContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const queryParam = searchParams.get("q")

  const [searchQuery, setSearchQuery] = useState(queryParam || "")
  const [schools, setSchools] = useState<Sekolah[]>([])
  const [filteredSchools, setFilteredSchools] = useState<Sekolah[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedJenjang, setSelectedJenjang] = useState<"SD" | "SMP" | "all">("all")
  const [selectedKecamatan, setSelectedKecamatan] = useState<string>("all")
  const [sortBy, setSortBy] = useState<"id" | "nama" | "quota">("nama")
  const [selectedSchool, setSelectedSchool] = useState<Sekolah | null>(null)
  const [isWsConnected, setIsWsConnected] = useState(false)

  // Update searchQuery when URL parameter changes
  useEffect(() => {
    if (queryParam) {
      setSearchQuery(queryParam)
    }
  }, [queryParam])

  // Load all schools
  const loadSchools = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // Load both SD and SMP schools
      const [sdResponse, smpResponse] = await Promise.all([
        api.getAllSekolah("SD"),
        api.getAllSekolah("SMP")
      ])

      const allSchools = [
        ...(sdResponse.data?.data || []),
        ...(smpResponse.data?.data || [])
      ]

      // Deduplicate by ID to prevent "doble" issue
      const uniqueSchools = Array.from(new Map(allSchools.map(s => [s.id, s])).values())

      setSchools(uniqueSchools)
      setFilteredSchools(uniqueSchools)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data sekolah")
      console.error("Failed to load schools:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSchools()

    // Connect to WebSocket and subscribe to updates
    if (socketClient) {
      socketClient.connect()

      const checkStatus = setInterval(() => {
        if (socketClient) {
          setIsWsConnected(socketClient.isConnected())
        }
      }, 2000)

      const unsubCreated = socketClient.subscribe("SCHOOL_CREATED", () => {
        console.log("🚀 Realtime: New school created, refreshing...")
        // Add small delay to ensure DB sync is complete
        setTimeout(loadSchools, 500)
      })

      const unsubUpdated = socketClient.subscribe("SCHOOL_UPDATED", () => {
        console.log("🚀 Realtime: School updated, refreshing...")
        // Add small delay to ensure DB sync is complete
        setTimeout(loadSchools, 500)
      })

      return () => {
        clearInterval(checkStatus)
        unsubCreated()
        unsubUpdated()
      }
    }
  }, [loadSchools])

  // Helper functions for Jalur
  const getJalurType = (name: string) => {
    const n = name.toLowerCase()
    if (n.includes("zonasi") || n.includes("domisili")) return { label: "Zonasi", color: "text-blue-400", bg: "bg-blue-400/10", icon: <MapPin className="w-3 h-3" /> }
    if (n.includes("afirmasi")) return { label: "Afirmasi", color: "text-amber-400", bg: "bg-amber-400/10", icon: <Users className="w-3 h-3" /> }
    if (n.includes("perpindahan") || n.includes("mutasi")) return { label: "Perpindahan", color: "text-purple-400", bg: "bg-purple-400/10", icon: <FileText className="w-3 h-3" /> }
    if (n.includes("prestasi")) return { label: "Prestasi", color: "text-emerald-400", bg: "bg-emerald-400/10", icon: <School className="w-3 h-3" /> }
    return { label: "Lainnya", color: "text-slate-400", bg: "bg-slate-400/10", icon: <Info className="w-3 h-3" /> }
  }

  // Filter and sort schools based on criteria
  useEffect(() => {
    let filtered = [...schools]

    // Jenjang Filter
    if (selectedJenjang !== "all") {
      filtered = filtered.filter((school) => school.jenjang === selectedJenjang)
    }

    // Kecamatan Filter
    if (selectedKecamatan !== "all") {
      filtered = filtered.filter((school) => (school.kecamatan || "").trim() === selectedKecamatan)
    }

    // Status Filter (Only Active Schools status === 1)
    filtered = filtered.filter((school) => school.status === 1)

    // Text Search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter((school) => {
        return (
          (school.nama_sekolah || "").toLowerCase().includes(query) ||
          (school.npsn || "").toLowerCase().includes(query) ||
          (school.id || "").toString().includes(query) ||
          (school.alamat || "").toLowerCase().includes(query) ||
          (school.kecamatan || "").toLowerCase().includes(query)
        )
      })
    }

    // Unified Sorting – Always Jenjang first (SD then SMP), then Natural Name
    filtered.sort((a, b) => {
      // 1. Sort by Jenjang (SD before SMP)
      if (a.jenjang !== b.jenjang) {
        return a.jenjang === "SD" ? -1 : 1
      }

      // 2. Natural sort for Name (handles SMPN 1, SMPN 2, SMPN 10 correctly)
      return a.nama_sekolah.localeCompare(b.nama_sekolah, undefined, {
        numeric: true,
        sensitivity: 'base'
      })
    })

    // Auto-open if query matches exactly one school name (common user behavior)
    if (searchQuery && filtered.length === 1 && searchQuery.toLowerCase() === filtered[0].nama_sekolah.toLowerCase()) {
      setSelectedSchool(filtered[0])
    }

    setFilteredSchools(filtered)
  }, [searchQuery, selectedJenjang, selectedKecamatan, sortBy, schools])

  // Get unique kecamatan from schools list for filter
  const uniqueKecamatan = Array.from(new Set(schools.map(s => s.kecamatan?.trim()).filter(Boolean))).sort() as string[]

  // Buka detail otomatis kalau dari URL ?q=... dan hasil cuma 1 sekolah
  useEffect(() => {
    if (loading || !queryParam) return
    if (filteredSchools.length === 1) {
      setSelectedSchool(filteredSchools[0])
    }
  }, [loading, queryParam, filteredSchools])

  // Scroll to results if queryParam exists
  useEffect(() => {
    if (queryParam && !loading) {
      const timer = setTimeout(() => {
        const element = document.getElementById("search-results")
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      }, 500)
      return () => clearTimeout(timer)
    }
  }, [queryParam, loading])

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 flex flex-col font-sans transition-colors duration-300">
      <TechNavbar />

      <main className="flex-grow pt-12 pb-20 relative isolate">
        {/* Background Decor */}
        <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
          <div className="absolute top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px]" />
          <div className="absolute bottom-[20%] -right-[10%] w-[30%] h-[30%] bg-sky-500/5 rounded-full blur-[100px]" />
        </div>

        <div className="max-w-7xl mx-auto px-6">
          {/* Header */}
          <div className="text-center mb-12 animate-in fade-in slide-in-from-top-4 duration-700">
            <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight text-slate-800 dark:text-slate-100">
              Cari Sekolah
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-lg max-w-2xl mx-auto">
              Temukan profil lengkap dan sisa kuota pendaftaran sekolah negeri terbaik di Kota Batam
            </p>
          </div>

          {/* Search Bar - Glassmorphism */}
          <Card className="mb-8 glass border-primary/10 shadow-xl shadow-primary/5 overflow-hidden">
            <CardContent className="p-8 pb-4">
              <div className="flex flex-col gap-6">
                <div className="grid md:grid-cols-[1fr,auto] gap-4">
                  {/* Search Input */}
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-primary transition-colors">
                      <svg
                        className="w-5 h-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.3-4.3" />
                      </svg>
                    </div>
                    <Input
                      type="text"
                      placeholder="Cari nama sekolah, NPSN, ID, atau alamat..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-12 h-14 text-base bg-white/50 dark:bg-slate-800/50 border-slate-300 dark:border-slate-700 rounded-xl focus:ring-primary focus:border-primary transition-all font-medium"
                    />
                  </div>

                  {/* Jenjang Filter */}
                  <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-300 dark:border-slate-700">
                    <button
                      onClick={() => setSelectedJenjang("all")}
                      className={cn(
                        "px-6 py-2 text-sm font-bold rounded-lg transition-all",
                        selectedJenjang === "all"
                          ? "bg-white dark:bg-slate-700 text-primary shadow-sm"
                          : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      Semua
                    </button>
                    <button
                      onClick={() => setSelectedJenjang("SD")}
                      className={cn(
                        "px-6 py-2 text-sm font-bold rounded-lg transition-all",
                        selectedJenjang === "SD"
                          ? "bg-rose-500 text-white shadow-md shadow-rose-500/25"
                          : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      SD
                    </button>
                    <button
                      onClick={() => setSelectedJenjang("SMP")}
                      className={cn(
                        "px-6 py-2 text-sm font-bold rounded-lg transition-all",
                        selectedJenjang === "SMP"
                          ? "bg-sky-500 text-white shadow-md shadow-sky-500/25"
                          : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      SMP
                    </button>
                  </div>
                </div>



                <div id="search-results" className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-400">
                    {loading && (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        Memuat data sekolah...
                      </div>
                    )}
                  </div>

                  {/* Real-time Indicator */}
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "w-2 h-2 rounded-full animate-pulse",
                      isWsConnected ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" : "bg-slate-400"
                    )} />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      {isWsConnected ? "Live Connection Active" : "Connecting Real-time..."}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Error State */}
          {
            error && (
              <Card className="mb-6 border-red-500 bg-red-50 dark:bg-red-900/20">
                <CardContent className="p-6">
                  <p className="text-red-600 dark:text-red-400">{error}</p>
                </CardContent>
              </Card>
            )
          }

          {/* Loading State */}
          {
            loading && (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardContent className="p-6">
                      <div className="h-6 bg-muted rounded mb-4 w-3/4"></div>
                      <div className="h-4 bg-muted rounded mb-2 w-1/2"></div>
                      <div className="h-4 bg-muted rounded w-full"></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
          }

          {/* No Results */}
          {
            !loading && filteredSchools.length === 0 && (
              <Card className="text-center py-16">
                <CardContent>
                  <svg
                    className="mx-auto h-16 w-16 text-muted-foreground mb-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <h3 className="text-xl font-semibold mb-2">Tidak ada hasil</h3>
                  <p className="text-muted-foreground">
                    {searchQuery
                      ? `Tidak ditemukan sekolah dengan kata kunci "${searchQuery}"`
                      : "Belum ada data sekolah"}
                  </p>
                </CardContent>
              </Card>
            )
          }

          {/* School Cards */}
          {/* School Categories by Kecamatan */}
          {
            !loading && filteredSchools.length > 0 && (
              <div className="space-y-16">
                {Array.from(new Set(filteredSchools.map(s => s.kecamatan?.trim() || "Lainnya"))).sort().map(kec => {
                  const schoolsInKec = filteredSchools.filter(s => (s.kecamatan?.trim() || "Lainnya") === kec);
                  if (schoolsInKec.length === 0) return null;

                  return (
                    <div key={kec} className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                      <div className="flex items-center gap-4 mb-6">
                        <div className="h-px flex-grow bg-slate-200 dark:bg-slate-800" />
                        <h2 className="text-xl font-black uppercase tracking-widest text-slate-400 bg-slate-100 dark:bg-slate-950 px-4">
                          Kecamatan {kec}
                        </h2>
                        <div className="h-px flex-grow bg-slate-200 dark:bg-slate-800" />
                      </div>

                      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {schoolsInKec.map((school) => (
                          <Card
                            key={school.id}
                            className="hover:shadow-lg transition-shadow border-2 hover:border-primary/50 group"
                          >
                            <CardContent className="p-6">
                              {/* Jenjang Badge */}
                              <div className="flex items-start justify-between mb-4">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={cn(
                                      "px-3 py-1 rounded-full text-[10px] font-bold",
                                      school.jenjang === "SD"
                                        ? "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                                        : "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400"
                                    )}
                                  >
                                    {school.jenjang}
                                  </span>
                                  {isWsConnected && (
                                    <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1.5 rounded-full border border-emerald-100 dark:border-emerald-800/50">
                                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                                      <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-tighter">Live Connection Active</span>
                                    </div>
                                  )}
                                </div>
                                <span className="text-[10px] font-mono text-muted-foreground bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded">
                                  ID: {school.id}
                                </span>
                              </div>

                              {/* School Name */}
                              <h3 className="text-lg font-bold mb-3 line-clamp-2">
                                {school.nama_sekolah}
                              </h3>

                              {/* Details */}
                              <div className="space-y-2 text-sm text-muted-foreground mb-4">
                                <div className="flex items-start gap-2">
                                  <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                                  <span className="line-clamp-2">
                                    {school.alamat}
                                  </span>
                                </div>
                                <div className="flex items-start gap-2">
                                  <FileText className="w-4 h-4 mt-0.5 shrink-0" />
                                  <span>NPSN: {school.npsn}</span>
                                </div>
                                <div className="flex items-start gap-2">
                                  <Users className="w-4 h-4 mt-0.5 shrink-0" />
                                  <span>Kuota: {school.total_quota || school.quota_zonasi} siswa</span>
                                </div>
                              </div>

                              {/* Dynamic Quota Grid */}
                              <div className="grid grid-cols-2 gap-2 mb-6">
                                {school.jalur_quotas && school.jalur_quotas.length > 0 ? (
                                  school.jalur_quotas.map((jq) => {
                                    const type = getJalurType(jq.nama_jalur);
                                    return (
                                      <div key={jq.idjalur} className={cn(
                                        "rounded-lg p-2.5 border transition-colors group-hover:bg-opacity-100",
                                        type.bg.replace('/10', '/5'),
                                        "border-current/10"
                                      )}>
                                        <p className={cn("text-[8px] mb-0.5 uppercase tracking-tighter font-black", type.color)}>{type.label}</p>
                                        <div className="flex items-baseline gap-1">
                                          <p className="text-sm font-black text-slate-900 dark:text-white leading-none">{jq.kuota}</p>
                                          <span className="text-[8px] text-slate-400 font-bold uppercase">Siswa</span>
                                        </div>
                                        <div className="mt-1.5 w-full bg-slate-200/50 dark:bg-white/5 h-1 rounded-full overflow-hidden">
                                          <div
                                            className={cn("h-full", type.color.replace('text-', 'bg-'))}
                                            style={{ width: `${Math.min(100, (jq.terisi / (jq.kuota || 1)) * 100)}%` }}
                                          />
                                        </div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <>
                                    <div className="bg-blue-50/50 dark:bg-white/5 rounded-lg p-2.5 border border-blue-100/50 dark:border-white/5 group-hover:bg-blue-50 dark:group-hover:bg-white/10 transition-colors">
                                      <p className="text-[9px] text-blue-600 dark:text-blue-400 mb-0.5 uppercase tracking-tighter font-black">Zonasi</p>
                                      <p className="text-sm font-black text-slate-900 dark:text-white">{school.quota_zonasi}</p>
                                    </div>
                                    <div className="bg-amber-50/50 dark:bg-white/5 rounded-lg p-2.5 border border-amber-100/50 dark:border-white/5 group-hover:bg-amber-50 dark:group-hover:bg-white/10 transition-colors">
                                      <p className="text-[9px] text-amber-600 dark:text-amber-400 mb-0.5 uppercase tracking-tighter font-black">Afirmasi</p>
                                      <p className="text-sm font-black text-slate-900 dark:text-white">{school.quota_afirmasi}</p>
                                    </div>
                                    <div className="bg-purple-50/50 dark:bg-white/5 rounded-lg p-2.5 border border-purple-100/50 dark:border-white/5 group-hover:bg-purple-50 dark:group-hover:bg-white/10 transition-colors">
                                      <p className="text-[9px] text-purple-600 dark:text-purple-400 mb-0.5 uppercase tracking-tighter font-black">Mutasi</p>
                                      <p className="text-sm font-black text-slate-900 dark:text-white">{school.quota_perpindahan}</p>
                                    </div>
                                    <div className="bg-emerald-50/50 dark:bg-white/5 rounded-lg p-2.5 border border-emerald-100/50 dark:border-white/5 group-hover:bg-emerald-50 dark:group-hover:bg-white/10 transition-colors">
                                      <p className="text-[9px] text-emerald-600 dark:text-emerald-400 mb-0.5 uppercase tracking-tighter font-black">Prestasi</p>
                                      <p className="text-sm font-black text-slate-900 dark:text-white">{school.quota_prestasi}</p>
                                    </div>
                                  </>
                                )}
                              </div>

                              {/* Action Buttons */}
                              <div className="flex gap-2">
                                <Button
                                  onClick={async () => {
                                    setSelectedSchool(school);
                                    try {
                                      const res = await api.getSekolahById(school.id);
                                      if (res.data.status) {
                                        setSelectedSchool(res.data.data);
                                      }
                                    } catch (err) {
                                      console.error("Failed to fetch school details:", err);
                                    }
                                  }}
                                  className="flex-1 bg-primary text-white px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-primary/90 transition-all"
                                >
                                  Lihat Detail
                                </Button>
                                <Button
                                  variant="outline"
                                  disabled={school.status !== 1}
                                  onClick={() => {
                                    if (school.status !== 1) {
                                       toast.error("Sekolah ini sedang nonaktif dan tidak menerima pendaftaran.");
                                       return;
                                    }
                                    localStorage.setItem("selected_school_id", school.id.toString());
                                    localStorage.setItem("selected_school_jenjang", school.jenjang);
                                    localStorage.setItem("selected_school_name", school.nama_sekolah);
                                    router.push(`/auth/register?jenjang=${school.jenjang}`);
                                  }}
                                  className={cn(
                                    "flex-1 bg-white dark:bg-slate-900 text-primary border-primary hover:bg-primary/5 transition-all text-sm font-bold",
                                    school.status !== 1 && "opacity-50 cursor-not-allowed grayscale"
                                  )}
                                >
                                  {school.status !== 1 ? "Nonaktif" : "Daftar"}
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          }

          {/* Map Section */}
          <div className="mt-20">
            <TechMapSection initialQuery={queryParam} />
          </div>
        </div>
      </main>

      <TechFooter />

      {/* School Detail Modal */}
      {
        selectedSchool && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setSelectedSchool(null)}
          >
            <div
              className="bg-background rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="sticky top-0 bg-background border-b border-border p-6 flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold",
                        selectedSchool.jenjang === "SD"
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                          : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                      )}
                    >
                      {selectedSchool.jenjang}
                    </span>
                    <span className="text-xs text-muted-foreground">ID: {selectedSchool.id}</span>
                  </div>
                  <h2 className="text-2xl font-bold">{selectedSchool.nama_sekolah}</h2>
                </div>
                <button
                  onClick={() => setSelectedSchool(null)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6L6 18M6 6l12 12" />
                    <path d="M6 6h12" />
                  </svg>
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-6 space-y-6">
                {/* Location */}
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                    Lokasi & Kontak
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <svg className="w-5 h-5 shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{selectedSchool.alamat}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <svg className="w-5 h-5 shrink-0 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <div className="flex-1">
                        <p className="text-sm">
                          <span className="text-muted-foreground">NPSN:</span>{" "}
                          <span className="font-medium">{selectedSchool.npsn}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Informasi Kuota */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                      <Users className="w-5 h-5 text-primary" />
                      Informasi Kuota
                    </h3>
                    <div className="bg-primary/20 text-primary px-3 py-1 rounded-full text-sm font-bold border border-primary/30">
                      Total: {selectedSchool.total_quota} Siswa
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {selectedSchool.jalur_quotas && selectedSchool.jalur_quotas.length > 0 ? (
                      selectedSchool.jalur_quotas.map((jq) => {
                        const type = getJalurType(jq.nama_jalur);
                        return (
                          <div key={jq.idjalur} className="bg-slate-100 dark:bg-muted/30 rounded-xl p-4 border border-slate-300 dark:border-white/5 shadow-inner hover:bg-slate-100 dark:hover:bg-muted/40 transition-colors">
                            <div className="flex justify-between items-start mb-3">
                              <div className="space-y-1">
                                <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${type.bg} ${type.color} border border-current/20`}>
                                  {type.icon}
                                  {type.label}
                                </div>
                                <p className="text-sm font-black text-slate-800 dark:text-white/90 pl-0.5">{jq.nama_jalur}</p>
                              </div>
                              <div className="text-right text-primary">
                                <p className="text-2xl font-black leading-none">{jq.kuota}</p>
                                <p className="text-[9px] text-muted-foreground uppercase font-bold">Kapasitas</p>
                              </div>
                            </div>
                            <div className="w-full bg-slate-200 dark:bg-white/5 h-1.5 rounded-full overflow-hidden mb-2">
                              <div
                                className="h-full bg-primary/60"
                                style={{ width: `${Math.min(100, (jq.terisi / (jq.kuota || 1)) * 100)}%` }}
                              />
                            </div>
                            <div className="flex justify-between">
                              <div className="flex gap-3">
                                <p className="text-[10px] text-muted-foreground font-medium">Terisi: <span className="text-slate-900 dark:text-white">{jq.terisi}</span></p>
                                <p className="text-[10px] text-muted-foreground font-medium">Tersedia: <span className="text-primary">{Math.max(0, jq.kuota - jq.terisi)}</span></p>
                              </div>
                              <p className="text-[10px] font-bold text-primary/80">{Math.round((jq.terisi / (jq.kuota || 1)) * 100)}%</p>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full col-span-2">
                        <div className="bg-slate-100 dark:bg-muted/50 rounded-lg p-4 border border-slate-300 dark:border-white/5">
                          <div className="flex items-center gap-2 mb-2">
                            <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">Zonasi</p>
                          </div>
                          <p className="text-2xl font-black text-slate-900 dark:text-white">{selectedSchool.quota_zonasi}</p>
                        </div>
                        <div className="bg-slate-100 dark:bg-muted/50 rounded-lg p-4 border border-slate-300 dark:border-white/5">
                          <div className="flex items-center gap-2 mb-2">
                            <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">Afirmasi</p>
                          </div>
                          <p className="text-2xl font-black text-slate-900 dark:text-white">{selectedSchool.quota_afirmasi || 0}</p>
                        </div>
                        <div className="bg-slate-100 dark:bg-muted/50 rounded-lg p-4 border border-slate-300 dark:border-white/5">
                          <div className="flex items-center gap-2 mb-2">
                            <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">Mutasi</p>
                          </div>
                          <p className="text-2xl font-black text-slate-900 dark:text-white">{selectedSchool.quota_perpindahan || 0}</p>
                        </div>
                        <div className="bg-slate-100 dark:bg-muted/50 rounded-lg p-4 border border-slate-300 dark:border-white/5">
                          <div className="flex items-center gap-2 mb-2">
                            <School className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">Prestasi</p>
                          </div>
                          <p className="text-2xl font-black text-slate-900 dark:text-white">{selectedSchool.quota_prestasi || 0}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* CTA Button */}
                <div className="flex gap-3 pt-4 border-t border-border">
                  <Button
                    onClick={() => {
                      localStorage.setItem("selected_school_id", selectedSchool.id.toString());
                      localStorage.setItem("selected_school_jenjang", selectedSchool.jenjang);
                      localStorage.setItem("selected_school_name", selectedSchool.nama_sekolah);
                      router.push(`/auth/register?jenjang=${selectedSchool.jenjang}`);
                    }}
                    className="flex-1 bg-primary text-white px-6 py-6 rounded-xl text-base font-bold hover:shadow-lg hover:shadow-primary/20 transition-all active:scale-95"
                  >
                    Daftar di Sekolah Ini
                  </Button>
                  <Link
                    href={`/?q=${encodeURIComponent(selectedSchool.nama_sekolah)}`}
                    className="flex-1 bg-sky-600 text-white px-6 py-3 rounded-lg text-sm font-semibold hover:bg-sky-500 transition-all text-center"
                  >
                    Validasi Lokasi Peta
                  </Link>
                  <Button
                    variant="outline"
                    onClick={() => setSelectedSchool(null)}
                    className="flex-1"
                  >
                    Tutup
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )
      }
    </div>
  )
}

export default function CariSekolah() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Memuat...</div>}>
      <CariSekolahContent />
    </Suspense>
  )
}
