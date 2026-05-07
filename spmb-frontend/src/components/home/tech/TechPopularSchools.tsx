"use client"

import React, { useState, useEffect } from "react"
import { School, TrendingUp, Users } from "lucide-react"
import { formatNumber } from "@/lib/api/statistics"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"

interface PopularSchool {
  id: number
  nama_sekolah: string
  count: number
  total_quota: number
}

export function TechPopularSchools() {
  const [schools, setSchools] = useState<PopularSchool[]>([])
  const [jenjang, setJenjang] = useState("SMP")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/api/v1/info/schools/popular?jenjang=${jenjang}`)
      .then(res => res.json())
      .then(res => {
        if (res.status) {
          setSchools(res.data || [])
        } else {
          setSchools([])
        }
      })
      .catch(() => setSchools([]))
      .finally(() => setLoading(false))
  }, [jenjang])

  return (
    <section className="py-32 bg-white border-b border-slate-100">
      <div className="mx-auto max-w-7xl px-6">
        {/* Header - Skala Besar sesuai Hero */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-12 lg:mb-24">
          <div className="max-w-3xl space-y-4 lg:space-y-6">
            <div className="inline-flex">
              <Badge variant="outline" className="bg-primary/5 border-primary/20 text-primary font-black uppercase tracking-[0.3em] px-4 py-1.5 lg:px-5 lg:py-2 rounded-full text-[9px] lg:text-[10px]">
                Minat Pendaftar
              </Badge>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-7xl font-black text-slate-900 tracking-tighter leading-none">
              Sekolah <br className="hidden lg:block" />
              <span className="text-primary italic">Terpopuler.</span>
            </h2>
            <p className="text-slate-500 font-medium text-lg lg:text-xl max-w-2xl leading-relaxed">
              Daftar sekolah negeri dengan jumlah pendaftar terbanyak secara real-time.
            </p>
          </div>
          
          <Tabs value={jenjang} onValueChange={setJenjang} className="w-full lg:w-auto">
            <TabsList className="h-12 lg:h-14 p-1 lg:p-1.5 bg-slate-100 border border-slate-200 rounded-xl lg:rounded-2xl w-full lg:w-auto">
              <TabsTrigger value="SMP" className="flex-1 lg:flex-none text-[10px] lg:text-[11px] font-black uppercase px-6 lg:px-10 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-xl rounded-lg lg:rounded-xl transition-all">SMP NEGERI</TabsTrigger>
              <TabsTrigger value="SD" className="flex-1 lg:flex-none text-[10px] lg:text-[11px] font-black uppercase px-6 lg:px-10 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-xl rounded-lg lg:rounded-xl transition-all">SD NEGERI</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Grid 3 Kolom agar Kartu Lebih Besar & Lega */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {!loading && schools.length > 0 ? (
            schools.slice(0, 5).map((school, i) => (
              <Card key={school.id} className="group relative border-slate-100 shadow-none hover:border-primary/30 transition-all duration-300 rounded-[3rem] overflow-hidden bg-slate-50/50">
                <div className="absolute top-8 right-8 z-10">
                   <div className="h-14 w-14 bg-white border border-slate-100 rounded-2xl flex items-center justify-center shadow-sm">
                     <span className="text-lg font-black text-primary">#{i + 1}</span>
                   </div>
                </div>
                
                <CardHeader className="pt-12 px-10 pb-6">
                  <div className="h-12 w-12 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-center mb-8 transition-colors">
                    <School className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle className="text-2xl font-black text-slate-900 leading-tight uppercase tracking-tighter group-hover:text-primary transition-colors">
                    {school.nama_sekolah}
                  </CardTitle>
                </CardHeader>

                <CardContent className="px-10 pb-12">
                  <div className="pt-8 border-t border-slate-200">
                    <div className="flex justify-between items-end mb-8">
                      <div>
                        <p className="text-4xl font-black text-slate-900 tabular-nums leading-none mb-2">{formatNumber(school.count)}</p>
                        <div className="flex items-center gap-2">
                           <Users className="h-3 w-3 text-slate-400" />
                           <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pendaftar Terverifikasi</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-black text-primary tabular-nums leading-none mb-2">{((school.count / (school.total_quota || 1)) * 100).toFixed(0)}%</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Kapasitas</p>
                      </div>
                    </div>
                    
                    {/* Visual Progress Bar */}
                    <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                       <div 
                         className="h-full bg-primary transition-all duration-500" 
                         style={{ width: `${Math.min(((school.count / (school.total_quota || 1)) * 100), 100)}%` }} 
                       />
                    </div>
                  </div>
                  
                  <div className="mt-10 flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em]">Live Tracking Active</span>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            [1, 2, 3, 4, 5].map(i => (
              <Card key={i} className="border-slate-100 shadow-none rounded-[3rem] animate-pulse bg-slate-50/50">
                <CardHeader className="pt-12 px-10">
                  <div className="h-14 w-14 bg-slate-200 rounded-2xl mb-8" />
                  <div className="h-8 w-3/4 bg-slate-200 rounded" />
                </CardHeader>
                <CardContent className="px-10 pb-12">
                   <div className="h-20 bg-slate-200 rounded-2xl mt-8" />
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </section>
  )
}
