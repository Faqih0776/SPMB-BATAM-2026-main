"use client"

import React from "react"
import { MessageSquare, Phone, MapPin, ExternalLink, ShieldCheck } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const channels = [
  {
    icon: Phone,
    title: "WhatsApp Helpdesk",
    desc: "Layanan chat cepat untuk kendala teknis pendaftaran.",
    action: "Chat Sekarang",
    link: "#",
    featured: true
  },
  {
    icon: MessageSquare,
    title: "Tiket Pengaduan",
    desc: "Kirim laporan resmi melalui sistem tiket internal kami.",
    action: "Buat Tiket",
    link: "/pengaduan",
    featured: false
  },
  {
    icon: MapPin,
    title: "Posko Offline",
    desc: "Kunjungi kantor Dinas Pendidikan atau sekolah terdekat.",
    action: "Cek Lokasi",
    link: "#",
    featured: false
  }
]

export function TechSupport() {
  return (
    <section className="py-20 bg-white border-b border-slate-100">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          
          <div className="lg:col-span-4 space-y-4 lg:space-y-6">
            <div className="inline-flex">
              <Badge variant="outline" className="bg-primary/5 border-primary/20 text-primary font-black uppercase tracking-widest px-3 py-1 rounded-full text-[9px]">
                <ShieldCheck className="h-3 w-3 mr-2" />
                Bantuan & Transparansi
              </Badge>
            </div>
            
            <h2 className="text-3xl lg:text-4xl font-black text-slate-900 tracking-tighter leading-tight">
              Ada Kendala? <br className="hidden lg:block" />Kami Siap Membantu.
            </h2>
            
            <p className="text-slate-500 font-medium text-sm lg:text-base leading-relaxed max-w-sm">
              Tim SPMB Kota Batam berkomitmen memberikan pelayanan yang transparan. Jika Anda mengalami kesulitan saat mendaftar, gunakan saluran bantuan resmi berikut.
            </p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {channels.map((item, i) => (
              <Card key={i} className={`rounded-3xl transition-all duration-300 shadow-none border-slate-100 ${item.featured ? 'bg-primary border-primary md:row-span-2' : 'bg-slate-50/50 hover:bg-white hover:border-primary/30'}`}>
                <CardContent className={`p-6 h-full flex flex-col justify-between`}>
                  <div className="space-y-4">
                    <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${item.featured ? 'bg-white/20' : 'bg-white border border-slate-100'}`}>
                      <item.icon className={`h-5 w-5 ${item.featured ? 'text-white' : 'text-primary'}`} />
                    </div>
                    
                    <div className="space-y-1">
                      <h3 className={`text-lg font-black tracking-tight ${item.featured ? 'text-white' : 'text-slate-900'}`}>{item.title}</h3>
                      <p className={`text-xs font-medium ${item.featured ? 'text-white/80' : 'text-slate-500'}`}>{item.desc}</p>
                    </div>
                  </div>

                  <Button 
                    variant={item.featured ? "secondary" : "outline"} 
                    className={`mt-6 w-full justify-between font-black text-[9px] uppercase tracking-[0.2em] h-10 rounded-xl ${item.featured ? 'bg-white text-primary hover:bg-slate-100 shadow-sm' : 'border-slate-200 text-slate-500 hover:text-primary hover:border-primary'}`}
                  >
                    <span>{item.action}</span>
                    <ExternalLink className="h-3 w-3" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

        </div>
      </div>
    </section>
  )
}
