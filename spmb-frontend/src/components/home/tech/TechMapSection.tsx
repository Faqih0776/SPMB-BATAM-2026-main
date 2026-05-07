"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"

// School type from API
interface School {
  id: number
  npsn?: string
  nama_sekolah: string
  jenjang: string
  lat?: number
  long?: number
  alamat?: string
  no_telp?: string
  quota_zonasi?: number
  quota_afirmasi?: number
  quota_perpindahan?: number
  quota_prestasi?: number
}

// Normalized school for map + detail di popup
interface MapSchool {
  id: number
  name: string
  level: string
  lat?: number
  lng?: number
  address?: string
  npsn?: string
  noTelp?: string
  quotaZonasi?: number
  quotaAfirmasi?: number
  quotaPerpindahan?: number
  quotaPrestasi?: number
}

// Dynamically import Google Map to avoid SSR issues
const TechGoogleMap = dynamic(() => import("@/components/home/tech/TechGoogleMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full min-h-[500px] max-h-[80vh] bg-emerald-50/30 flex items-center justify-center rounded-2xl border border-emerald-100">
      <div className="text-center">
        <div className="inline-block h-12 w-12 border-4 border-emerald-300 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-base font-black text-slate-500 uppercase tracking-widest">Memuat peta...</p>
      </div>
    </div>
  ),
})

interface TechMapSectionProps {
  initialQuery?: string | null
}

export function TechMapSection({ initialQuery }: TechMapSectionProps) {
  const [selectedLevel, setSelectedLevel] = useState<"ALL" | "SD" | "SMP">("ALL")
  const [schools, setSchools] = useState<MapSchool[]>([])
  const [loading, setLoading] = useState(true)

  // New States
  const [locationStatus, setLocationStatus] = useState<"idle" | "requesting" | "granted" | "denied">("idle")
  const [userLocation, setUserLocation] = useState<{ lat: number, lng: number } | null>(null)
  const [showLocationModal, setShowLocationModal] = useState(false)
  // Fetch schools and settings from API
  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true)

        const [sdRes, smpRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/sekolah?jenjang=SD`),
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/sekolah?jenjang=SMP`)
        ])

        const [sdData, smpData] = await Promise.all([
          sdRes.json(),
          smpRes.json()
        ])

        // Combine and normalize data
        const allSchools: MapSchool[] = [
          ...(sdData.data || []).map((s: School) => ({
            id: s.id,
            name: s.nama_sekolah,
            level: s.jenjang,
            lat: s.lat,
            lng: s.long,
            address: s.alamat || "",
            npsn: s.npsn,
            noTelp: s.no_telp,
            quotaZonasi: s.quota_zonasi,
            quotaAfirmasi: s.quota_afirmasi,
            quotaPerpindahan: s.quota_perpindahan,
            quotaPrestasi: s.quota_prestasi
          })),
          ...(smpData.data || []).map((s: School) => ({
            id: s.id,
            name: s.nama_sekolah,
            level: s.jenjang,
            lat: s.lat,
            lng: s.long,
            address: s.alamat || "",
            npsn: s.npsn,
            noTelp: s.no_telp,
            quotaZonasi: s.quota_zonasi,
            quotaAfirmasi: s.quota_afirmasi,
            quotaPerpindahan: s.quota_perpindahan,
            quotaPrestasi: s.quota_prestasi
          }))
        ]

        setSchools(allSchools)
      } catch (error) {
        console.error("Failed to fetch data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  // Auto-scroll to map if query exists
  useEffect(() => {
    if (initialQuery && !loading) {
      // Small delay to ensure layout is ready
      const timer = setTimeout(() => {
        const element = document.getElementById("peta")
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [initialQuery, loading])

  const requestLocation = () => {
    setLocationStatus("requesting")
    if (!navigator.geolocation) {
      setLocationStatus("denied")
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        })
        setLocationStatus("granted")
      },
      (error) => {
        console.error("Error getting location:", error)
        setLocationStatus("denied")
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    )
  }

  useEffect(() => {
    if (locationStatus === "granted") setShowLocationModal(false)
  }, [locationStatus])

  // Filter schools based on selected level
  const filteredSchools = selectedLevel === "ALL"
    ? schools
    : schools.filter(s => s.level === selectedLevel)

  const sdCount = schools.filter(s => s.level === "SD").length
  const smpCount = schools.filter(s => s.level === "SMP").length

  return (
    <section id="peta" className="w-full py-16 bg-white border-t border-slate-100 relative overflow-hidden">
      {/* Location Modal Overlay */}
      {showLocationModal && locationStatus !== "granted" && (
        <div className="absolute inset-0 z-[2000] flex items-center justify-center p-6 bg-background/80 backdrop-blur-md transition-all">
          <div className="bg-white max-w-md w-full rounded-3xl p-8 border border-emerald-100 shadow-2xl text-center flex flex-col items-center">
            <div className="w-20 h-20 bg-emerald-50 rounded-2xl flex items-center justify-center mb-6 border border-emerald-100">
              <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-600">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
            </div>
            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-3">Izinkan Akses Lokasi</h3>
            <p className="text-slate-500 font-medium mb-8 text-sm leading-relaxed">
              Lokasi dipakai untuk menampilkan peta dan rute. Aturan wilayah SPMB mengikuti cakupan kelurahan sekolah, bukan radius jarak.
            </p>

            {locationStatus === "requesting" ? (
              <button disabled className="w-full py-3.5 bg-slate-100 text-slate-400 rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2 cursor-not-allowed">
                <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
                Mendeteksi Lokasi...
              </button>
            ) : locationStatus === "denied" ? (
              <div className="w-full space-y-3">
                <div className="w-full py-3 bg-red-50 text-red-600 rounded-xl text-xs font-black uppercase tracking-widest border border-red-100">
                  Akses Ditolak. Aktifkan di pengaturan browser.
                </div>
                <button onClick={requestLocation} className="w-full py-3.5 bg-emerald-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100">
                  Coba Lagi
                </button>
                <button
                  onClick={() => setShowLocationModal(false)}
                  className="w-full py-3.5 bg-white text-slate-700 rounded-2xl font-black text-sm uppercase tracking-widest border border-slate-200 hover:bg-slate-50 transition-all"
                >
                  Tutup
                </button>
              </div>
            ) : (
              <div className="w-full space-y-3">
                <button onClick={requestLocation} className="w-full py-3.5 bg-emerald-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100">
                  Lanjutkan
                </button>
                <button
                  onClick={() => setShowLocationModal(false)}
                  className="w-full py-3.5 bg-white text-slate-700 rounded-2xl font-black text-sm uppercase tracking-widest border border-slate-200 hover:bg-slate-50 transition-all"
                >
                  Nanti Saja
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-12">
          <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-[11px] font-black uppercase tracking-[0.3em] mb-4 border border-emerald-100">
            Peta Sekolah
          </span>
          <h2 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight mb-4">Peta Cakupan Sekolah</h2>
          <p className="text-slate-500 font-medium text-lg">
            Lokasi akurat 100% semua sekolah negeri SD &amp; SMP di Kota Batam
          </p>
        </div>

        {/* Filter Buttons */}
        <div className="flex justify-center gap-3 mb-8">
          {[
            { value: "ALL", label: "Semua Sekolah" },
            { value: "SD", label: "SD" },
            { value: "SMP", label: "SMP" },
          ].map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setSelectedLevel(value as "ALL" | "SD" | "SMP")}
              className={`px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${
                selectedLevel === value
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-100"
                  : "bg-white border border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Map Container */}
        {loading ? (
          <div className="w-full min-h-[500px] max-h-[80vh] bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center rounded-2xl">
            <div className="text-center">
              <div className="inline-block h-12 w-12 border-4 border-primary/30 border-t-transparent rounded-full animate-spin mb-4"></div>
              <p className="text-lg font-semibold text-foreground">Memuat data sekolah...</p>
            </div>
          </div>
        ) : (
          <div className="relative w-full min-h-[500px] max-h-[80vh] rounded-2xl overflow-hidden shadow-2xl border-4 border-background">
            <TechGoogleMap schools={filteredSchools} selectedLevel={selectedLevel} initialQuery={initialQuery} userLocation={userLocation} />

            {/* Optional location prompt (doesn't block map) */}
            <div className="absolute top-6 left-6 z-[1000]">
              <button
                onClick={() => setShowLocationModal(true)}
                className="glass px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest border border-emerald-100 text-emerald-700 hover:bg-white/70 transition-all"
              >
                Gunakan Lokasi Saya
              </button>
            </div>

            {/* Legend - ikon pin seperti di Maps */}
            <div className="absolute top-6 right-6 glass p-4 rounded-xl space-y-3 z-[1000]">
              <h5 className="text-xs font-bold uppercase text-muted-foreground mb-2">Legenda</h5>
              <div className="flex items-center gap-2">
                <svg width="18" height="26" viewBox="0 0 28 40" className="flex-shrink-0">
                  <path d="M14 0C6.27 0 0 6.27 0 14c0 10.5 14 26 14 26s14-15.5 14-26C28 6.27 21.73 0 14 0z" fill="hsl(var(--primary))" />
                  <circle cx="14" cy="14" r="6" fill="white" />
                </svg>
                <span className="text-xs font-bold">SD Negeri ({sdCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <svg width="18" height="26" viewBox="0 0 28 40" className="flex-shrink-0">
                  <path d="M14 0C6.27 0 0 6.27 0 14c0 10.5 14 26 14 26s14-15.5 14-26C28 6.27 21.73 0 14 0z" fill="#0ea5e9" />
                  <circle cx="14" cy="14" r="6" fill="white" />
                </svg>
                <span className="text-xs font-bold">SMP Negeri ({smpCount})</span>
              </div>
            </div>
          </div>
        )}

        {/* Stats Below Map */}
        <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { value: schools.length, label: "Total Sekolah", color: "text-emerald-600" },
            { value: sdCount, label: "SD Negeri", color: "text-emerald-600" },
            { value: smpCount, label: "SMP Negeri", color: "text-sky-600" },
            { value: "100%", label: "Data Akurat", color: "text-emerald-600" },
          ].map((s) => (
            <div key={s.label} className="bg-white border border-slate-100 p-5 rounded-2xl text-center shadow-sm">
              <span className={`text-3xl font-black ${s.color}`}>{s.value}</span>
              <p className="text-[11px] uppercase font-black text-slate-400 tracking-widest mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
