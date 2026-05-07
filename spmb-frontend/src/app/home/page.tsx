"use client"

import React, { Suspense, useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"

import { TechNavbar } from "@/components/home/tech/TechNavbar"
import { TechHero } from "@/components/home/tech/TechHero"
import { TechRequirements } from "@/components/home/tech/TechRequirements"
import { TechMapSection } from "@/components/home/tech/TechMapSection"
import { TechTimeline } from "@/components/home/tech/TechTimeline"
import { TechFAQ } from "@/components/home/tech/TechFAQ"
import { TechCTA } from "@/components/home/tech/TechCTA"
import { TechFooter } from "@/components/home/tech/TechFooter"
import { TechDownloadSection } from "@/components/home/tech/TechDownloadSection"
import { TechVideoTutorials } from "@/components/home/tech/TechVideoTutorials"
import { TechNews } from "@/components/home/tech/TechNews"
import { TechPopularSchools } from "@/components/home/tech/TechPopularSchools"
import { TechSupport } from "@/components/home/tech/TechSupport"
import { GreetingVideoModal } from "@/components/home/GreetingVideoModal"

import { getStatistics, formatNumber, JalurStat } from "@/lib/api/statistics"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Progress } from "@/components/ui/progress"

const JalurRow = ({ label, count, color }: { label: string, count: number, color: string }) => (
  <div className="flex items-center justify-between py-4 border-b border-slate-50 last:border-0">
    <div className="flex items-center gap-4">
      <div className={`h-2 w-2 rounded-full ${color} shadow-sm`} />
      <span className="text-[11px] font-black text-slate-500 uppercase tracking-[0.2em]">{label}</span>
    </div>
    <span className="text-base font-black text-slate-900 tabular-nums">
      {formatNumber(count)} <span className="text-[10px] text-slate-400 font-bold ml-1 uppercase tracking-widest">Siswa</span>
    </span>
  </div>
)

function HomeContent() {
  const searchParams = useSearchParams()
  const query = searchParams.get("q")
  
  const [stats, setStats] = useState({ 
    schools: 0, 
    smpQuotas: 0, 
    sdQuotas: 0, 
    registered: 0,
    sdRegistered: 0,
    smpRegistered: 0,
    jalurStats: [] as JalurStat[]
  })

  useEffect(() => {
    getStatistics().then(setStats).catch(console.error)
  }, [])

  const smpJalurs = stats.jalurStats.filter(j => j.jenjang === "SMP")
  const sdJalurs = stats.jalurStats.filter(j => j.jenjang === "SD")

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-primary selection:text-white">
      <GreetingVideoModal />
      <TechNavbar />

      <main className="isolate">
        <TechHero />
        
        {/* Mega Scale Statistics Section */}
        <section className="py-32 bg-white border-b border-slate-100">
          <div className="mx-auto max-w-7xl px-6">
            
            {/* Header - Samakan Skala dengan Hero */}
            <div className="text-center mb-16 lg:mb-24 space-y-4 lg:space-y-6">
              <div className="inline-flex">
                <Badge variant="outline" className="bg-primary/5 border-primary/20 text-primary font-black uppercase tracking-[0.3em] px-4 py-1.5 lg:px-5 lg:py-2 rounded-full text-[9px] lg:text-[10px]">
                  Statistik Real-Time
                </Badge>
              </div>
              <h2 className="text-4xl sm:text-6xl lg:text-7xl font-black text-slate-900 tracking-tighter leading-none">
                Penerimaan <br className="hidden lg:block" />
                <span className="text-primary italic">Murid Baru.</span>
              </h2>
              <p className="text-slate-500 font-medium text-lg lg:text-xl max-w-2xl mx-auto leading-relaxed">
                Mudah, Cepat, dan Transparan. Pantau kuota dan jumlah pendaftar di seluruh sekolah negeri secara langsung.
              </p>
            </div>

            {/* Main Stats Cards - Super Large */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-24">
              
              {/* SD */}
              <Card className="border-slate-100 shadow-none bg-slate-50/50 rounded-[2.5rem] p-10 space-y-6">
                <p className="text-[11px] font-black text-primary uppercase tracking-[0.3em]">Pendaftar SD</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black tabular-nums tracking-tighter">{formatNumber(stats.sdRegistered)}</span>
                  <span className="text-slate-400 font-bold text-lg">/ {formatNumber(stats.sdQuotas)}</span>
                </div>
                <Progress value={stats.sdQuotas > 0 ? (stats.sdRegistered / stats.sdQuotas) * 100 : 0} className="h-2 bg-slate-200" />
              </Card>

              {/* SMP */}
              <Card className="border-slate-100 shadow-none bg-slate-50/50 rounded-[2.5rem] p-10 space-y-6">
                <p className="text-[11px] font-black text-primary/70 uppercase tracking-[0.3em]">Pendaftar SMP</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black tabular-nums tracking-tighter">{formatNumber(stats.smpRegistered)}</span>
                  <span className="text-slate-400 font-bold text-lg">/ {formatNumber(stats.smpQuotas)}</span>
                </div>
                <Progress value={stats.smpQuotas > 0 ? (stats.smpRegistered / stats.smpQuotas) * 100 : 0} className="h-2 bg-slate-200" />
              </Card>

              {/* TOTAL */}
              <Card className="border-slate-100 shadow-none bg-white rounded-[2.5rem] p-10 space-y-6 border-dashed">
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em]">Total Pendaftar</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black tabular-nums tracking-tighter">{formatNumber(stats.registered)}</span>
                  <span className="text-slate-400 font-bold text-lg">Jiwa</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold text-emerald-500 uppercase tracking-widest">
                   <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                   Terverifikasi
                </div>
              </Card>

              {/* SCHOOLS */}
              <Card className="border-slate-100 shadow-none bg-white rounded-[2.5rem] p-10 space-y-6 border-dashed">
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em]">Sekolah Negeri</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black tabular-nums tracking-tighter">{stats.schools}</span>
                  <span className="text-slate-400 font-bold text-lg">Unit</span>
                </div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">SD & SMP Negeri</p>
              </Card>
            </div>

            {/* Path Details - Mega Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              <Card className="border-slate-100 shadow-none bg-white rounded-[3rem] p-4">
                <CardContent className="p-10 space-y-10">
                  <div className="flex items-center gap-6">
                    <h3 className="text-lg font-black text-slate-900 uppercase tracking-[0.3em]">Rincian Jalur SMP</h3>
                    <Separator className="flex-1 bg-slate-100" />
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {smpJalurs.length > 0 ? (
                      smpJalurs.map(j => (
                        <JalurRow key={j.id_jalur} label={j.nama_jalur} count={j.count} color="bg-primary" />
                      ))
                    ) : (
                      <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest text-center py-12">Menunggu Data Jalur SMP...</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-100 shadow-none bg-white rounded-[3rem] p-4">
                <CardContent className="p-10 space-y-10">
                  <div className="flex items-center gap-6">
                    <h3 className="text-lg font-black text-slate-900 uppercase tracking-[0.3em]">Rincian Jalur SD</h3>
                    <Separator className="flex-1 bg-slate-100" />
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {sdJalurs.length > 0 ? (
                      sdJalurs.map(j => (
                        <JalurRow key={j.id_jalur} label={j.nama_jalur} count={j.count} color="bg-primary/50" />
                      ))
                    ) : (
                      <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest text-center py-12">Menunggu Data Jalur SD...</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

          </div>
        </section>

        <TechPopularSchools />
        <TechNews />
        <TechTimeline />
        <TechRequirements />
        <TechVideoTutorials />
        <TechSupport />
        <TechMapSection initialQuery={query} />
        <TechDownloadSection />
        <TechFAQ />
        <TechCTA />
      </main>

      <TechFooter />
    </div>
  )
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <HomeContent />
    </Suspense>
  )
}
