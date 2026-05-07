"use client"

import React from "react"
import { Play, Video } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

const tutorials = [
  {
    title: "Alur Pendaftaran SD Negeri",
    duration: "2:45",
    category: "Tutorial SD",
    link: "#"
  },
  {
    title: "Panduan Jalur Zonasi SMP",
    duration: "3:12",
    category: "Tutorial SMP",
    link: "#"
  },
  {
    title: "Cara Upload Berkas & Verifikasi",
    duration: "1:58",
    category: "Umum",
    link: "#"
  }
]

export function TechVideoTutorials() {
  return (
    <section className="py-24 bg-white border-b border-slate-100">
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16">
          <div className="max-w-xl">
            <p className="text-primary font-black text-[10px] uppercase tracking-[0.3em] mb-4">Panduan Visual</p>
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter">Video Tutorial.</h2>
          </div>
          <p className="text-slate-500 font-medium max-w-xs text-sm">
            Pelajari langkah-langkah pendaftaran melalui panduan video singkat kami.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {tutorials.map((item, i) => (
            <Card key={i} className="group relative border-slate-100 shadow-none hover:border-primary/30 transition-all duration-300 rounded-[2rem] overflow-hidden">
              <CardContent className="p-6">
                <div className="relative aspect-video bg-slate-100 rounded-2xl mb-6 overflow-hidden flex items-center justify-center">
                  <div className="absolute inset-0 bg-slate-900/5 group-hover:bg-slate-900/0 transition-colors" />
                  <div className="relative h-12 w-12 bg-white rounded-full flex items-center justify-center shadow-lg transition-transform cursor-pointer">
                    <Play className="h-5 w-5 text-primary fill-primary" />
                  </div>
                  <div className="absolute bottom-4 right-4 px-2 py-1 bg-slate-900/80 backdrop-blur text-[9px] font-bold text-white rounded">
                    {item.duration}
                  </div>
                </div>
                
                <div className="space-y-2">
                  <span className="text-[10px] font-black text-primary uppercase tracking-widest">{item.category}</span>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight group-hover:text-primary transition-colors">{item.title}</h3>
                  <div className="flex items-center gap-2 pt-2 text-slate-400">
                     <Video className="h-3.5 w-3.5" />
                     <span className="text-[10px] font-bold uppercase tracking-widest">YouTube Official</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
