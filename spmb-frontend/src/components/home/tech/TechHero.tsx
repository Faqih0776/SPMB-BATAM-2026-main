"use client"

import Link from "next/link"
import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { api } from "@/lib/api/client"
import { Search, ArrowRight } from "lucide-react"

interface Sekolah {
  id: number
  nama_sekolah: string
  npsn: string
  jenjang: "SD" | "SMP"
}

export function TechHero() {
  const router = useRouter()
  const searchRef = useRef<HTMLDivElement>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [schools, setSchools] = useState<Sekolah[]>([])
  const [filteredSchools, setFilteredSchools] = useState<Sekolah[]>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)

  useEffect(() => {
    async function loadSchools() {
      try {
        const [sd, smp] = await Promise.all([api.getAllSekolah("SD"), api.getAllSekolah("SMP")])
        setSchools([...(sd.data?.data || []), ...(smp.data?.data || [])])
      } catch {}
    }
    loadSchools()
  }, [])

  useEffect(() => {
    if (!searchQuery.trim()) { setFilteredSchools([]); setShowDropdown(false); return }
    const q = searchQuery.toLowerCase()
    const f = schools.filter(s => s.nama_sekolah.toLowerCase().includes(q) || s.npsn.includes(q)).slice(0, 5)
    setFilteredSchools(f); setShowDropdown(f.length > 0); setSelectedIndex(-1)
  }, [searchQuery, schools])

  const handleSchoolClick = (school: Sekolah) => {
    setSearchQuery(school.nama_sekolah); setShowDropdown(false)
    router.push(`/cari?q=${encodeURIComponent(school.nama_sekolah)}`)
  }

  return (
    <section className="relative bg-white">
      {/* Full-bleed background image (tanpa overlay/filter) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <img
          src="/assets/images/hero.png"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover object-center"
        />
      </div>
      {/* ── TWO-COLUMN LAYOUT ─────────────────────────── */}
      <div className="max-w-7xl ml-0 mr-auto px-4 sm:px-6 lg:pl-[13rem] lg:pr-0">
        <div className="relative flex min-h-[680px] lg:min-h-[740px] overflow-hidden">
        {/* Background handled by full-bleed image above */}

        {/* LEFT — pure white, text content */}
        <div className="relative z-20 flex flex-col justify-center w-full lg:w-[42%] pt-10 pb-36">

          <div className="max-w-lg rounded-3xl bg-white/45 backdrop-blur-md border border-white/50 shadow-[0_18px_60px_rgba(0,0,0,0.10)] p-6 sm:p-8">
          {/* Badge */}
          <div className="inline-flex w-fit items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50/90 text-emerald-800 text-[11px] font-black uppercase tracking-[0.22em] border border-emerald-100 mb-7">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            Pendaftaran Live 2025/2026
          </div>

          {/* Headline */}
          <h1
            className="font-black text-slate-950 leading-[1.0] tracking-tighter mb-5 drop-shadow-[0_3px_18px_rgba(255,255,255,0.95)]"
            style={{ fontSize: "clamp(38px, 5.5vw, 68px)" }}
          >
            Masa depan<br />
            pendidikan<br />
            <span className="text-emerald-600">dimulai di sini.</span>
          </h1>

          {/* Subtitle */}
          <p className="text-slate-800 font-semibold leading-relaxed mb-9 text-[15px] sm:text-base max-w-sm drop-shadow-[0_2px_14px_rgba(255,255,255,0.95)]">
            Amankan kursi di institusi SD &amp; SMP terbaik Kota Batam.
            Pemrosesan data real-time, peringkat transparan, dan
            pendaftaran digital yang seamless.
          </p>

          {/* Buttons */}
          <div className="flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-7 py-3.5 rounded-2xl font-black text-sm uppercase tracking-[0.1em] transition-all shadow-lg shadow-emerald-200 hover:-translate-y-px active:scale-95"
            >
              Daftar Sekarang <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/panduan"
              className="inline-flex items-center bg-white/90 hover:bg-white text-slate-700 border border-slate-200 px-7 py-3.5 rounded-2xl font-black text-sm uppercase tracking-[0.1em] transition-all shadow-sm"
            >
              Pelajari Lebih Lanjut
            </Link>
          </div>

          </div>

          {/* Wave decoration — bottom-left of the white panel */}
          <div className="hidden" style={{ height: 130 }}>
            <svg viewBox="0 0 700 130" preserveAspectRatio="none" className="w-full h-full">
              <path d="M0,130 L0,75 Q100,20 220,55 Q340,90 460,40 Q560,5 700,30 L700,130 Z" fill="#10b981" fillOpacity="0.11"/>
              <path d="M0,130 L0,95 Q90,60 200,75 Q320,92 440,60 Q560,28 700,55 L700,130 Z" fill="#059669" fillOpacity="0.15"/>
              <path d="M0,130 L0,110 Q80,90 200,100 Q330,112 460,90 Q580,70 700,88 L700,130 Z" fill="#047857" fillOpacity="0.17"/>
            </svg>
          </div>
        </div>

        {/* RIGHT — image panel */}
        <div className="hidden lg:block lg:w-[52%]" />
        </div>
      </div>

      {/* ── FLOATING SEARCH BAR ───────────────────────── */}
      <div
        className="absolute inset-x-0 z-50"
        style={{ bottom: -26 }}
        ref={searchRef}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="relative max-w-3xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center bg-white rounded-full px-3 py-2 gap-2 shadow-[0_8px_40px_rgba(0,0,0,0.14)] border border-slate-100">
            <div className="relative flex items-center flex-1 w-full px-4">
              <Search className="absolute left-4 h-5 w-5 text-slate-300 pointer-events-none" />
              <input
                type="text"
                placeholder="Cari nama sekolah, ID pendaftaran, atau NISN..."
                className="w-full bg-transparent border-none focus:ring-0 outline-none text-slate-700 font-medium text-sm sm:text-base placeholder:text-slate-300 text-center pl-11 pr-4"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => { if (searchQuery.trim() && filteredSchools.length > 0) setShowDropdown(true) }}
                autoComplete="off"
              />
            </div>
            <button
              onClick={() => router.push(`/cari?q=${encodeURIComponent(searchQuery.trim())}`)}
              className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-600 text-white px-8 py-3 rounded-full font-black text-sm uppercase tracking-widest transition-all flex items-center justify-center gap-2 active:scale-95"
            >
              Cari <ArrowRight className="h-4 w-4 hidden sm:block" />
            </button>
          </div>

          {showDropdown && filteredSchools.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-100 rounded-2xl shadow-xl overflow-hidden z-50">
              {filteredSchools.map((school, index) => (
                <button
                  key={school.id}
                  className={cn(
                    "w-full px-5 py-3.5 text-left hover:bg-emerald-50 flex items-center justify-between border-b border-slate-50 last:border-0 transition-colors",
                    selectedIndex === index && "bg-emerald-50"
                  )}
                  onClick={() => handleSchoolClick(school)}
                  onMouseEnter={() => setSelectedIndex(index)}
                >
                  <div className="flex items-center gap-3">
                    <span className={cn(
                      "h-9 w-9 rounded-lg flex items-center justify-center font-black text-xs shrink-0",
                      school.jenjang === "SD" ? "bg-blue-100 text-blue-600" : "bg-emerald-100 text-emerald-600"
                    )}>
                      {school.jenjang}
                    </span>
                    <div>
                      <p className="font-black text-slate-900 text-sm uppercase tracking-tight">{school.nama_sekolah}</p>
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">NPSN: {school.npsn}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </button>
              ))}
            </div>
          )}
          </div>
        </div>
      </div>
    </section>
  )
}
