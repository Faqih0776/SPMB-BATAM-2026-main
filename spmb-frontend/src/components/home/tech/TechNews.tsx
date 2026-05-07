"use client"

import React from "react"
import { Bell, Calendar, ChevronRight } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const news = [
  {
    date: "19 April 2025",
    title: "Pembukaan Pendaftaran Jalur Afirmasi Kota Batam",
    tag: "Penting",
    variant: "default" as const
  },
  {
    date: "15 April 2025",
    title: "Sosialisasi Penggunaan Sistem Zonasi Digital untuk Wali Murid",
    tag: "Info",
    variant: "secondary" as const
  },
  {
    date: "10 April 2025",
    title: "Daftar Alamat Helpdesk SPMB di Setiap Kecamatan",
    tag: "Bantuan",
    variant: "outline" as const
  }
]

export function TechNews() {
  return (
    <section className="py-24 bg-white">
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16">
          <div className="max-w-xl">
            <p className="text-primary font-black text-sm uppercase tracking-[0.3em] mb-4">Pembaruan Sistem</p>
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter">Pengumuman & Berita.</h2>
          </div>
          <Button variant="ghost" className="font-black uppercase tracking-widest text-slate-400 hover:text-primary transition-colors group">
            Lihat Semua Berita
            <ChevronRight className="h-4 w-4 ml-2 group-hover:translate-x-1 transition-transform" />
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {news.map((item, i) => (
            <Card key={i} className="group cursor-pointer hover:border-primary/50 hover:bg-slate-50/20 transition-all border-slate-100 shadow-none rounded-2xl overflow-hidden">
              <CardContent className="p-0">
                <div className="flex flex-col md:flex-row md:items-center justify-between p-8">
                  <div className="flex items-start md:items-center gap-6">
                    <div className="hidden md:flex h-12 w-12 bg-slate-50 rounded-xl items-center justify-center transition-colors border border-slate-100">
                      <Bell className="h-5 w-5 text-primary" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <Badge variant={item.variant} className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5">
                          {item.tag}
                        </Badge>
                        <div className="h-1 w-1 rounded-full bg-slate-200" />
                        <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                          <Calendar className="h-3 w-3" />
                          {item.date}
                        </div>
                      </div>
                      <h3 className="text-xl font-black text-slate-900 tracking-tight group-hover:text-primary transition-colors">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                  <div className="mt-6 md:mt-0 flex items-center justify-end">
                    <Button size="icon" variant="outline" className="rounded-full group-hover:bg-primary group-hover:text-white group-hover:border-primary transition-all">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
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
