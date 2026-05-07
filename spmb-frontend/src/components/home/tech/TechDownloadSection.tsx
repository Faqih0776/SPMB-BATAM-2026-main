"use client"

import Image from "next/image"
import { Monitor } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const platforms = [
  {
    name: "Android",
    iconPath: "/assets/images/ic-download-android.svg",
    description: "Akses pendaftaran langsung dari smartphone Android Anda kapan saja dan di mana saja.",
    buttonText: "Google Play Store",
    url: "#",
    status: "Segera Hadir",
    isAvailable: false,
  },
  {
    name: "iOS",
    iconPath: "/assets/images/ic-download-ios.svg",
    description: "Tersedia untuk pengguna iPhone dan iPad dengan pengalaman yang optimal.",
    buttonText: "App Store",
    url: "#",
    status: "Segera Hadir",
    isAvailable: false,
  },
  {
    name: "Web Portal",
    icon: <Monitor className="w-6 h-6" />,
    description: "Akses penuh melalui browser di komputer atau laptop tanpa perlu install apapun.",
    buttonText: "Buka Portal",
    url: "/auth/register",
    status: "Tersedia",
    isAvailable: true,
  },
]

export function TechDownloadSection() {
  return (
    <section className="w-full py-24 bg-white border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-6">
        {/* Header - Samakan dengan style Hero yang disukai user */}
        <div className="text-center mb-16 lg:mb-20 space-y-4 lg:space-y-6">
          <div className="inline-flex">
            <Badge variant="outline" className="bg-primary/5 border-primary/20 text-primary font-black uppercase tracking-[0.3em] px-4 py-1.5 lg:px-5 lg:py-2 rounded-full text-[9px] lg:text-[10px]">
              Platform Akses
            </Badge>
          </div>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tighter leading-none">
            Akses di Mana Saja, <br className="hidden lg:block" />
            <span className="text-primary italic">Kapan Saja.</span>
          </h2>
          <p className="text-slate-500 font-medium text-lg lg:text-xl max-w-2xl mx-auto leading-relaxed">
            Pantau status pendaftaran anak Anda langsung dari perangkat pilihan Anda dengan sistem yang terintegrasi dan aman.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {platforms.map((platform) => (
            <Card
              key={platform.name}
              className="group border-slate-100 shadow-none hover:border-primary/30 transition-all duration-300 rounded-[2.5rem] overflow-hidden bg-slate-50/30"
            >
              <CardContent className="p-10 flex flex-col h-full">
                <div className="flex items-start justify-between mb-10">
                  <div className="relative">
                    {platform.iconPath ? (
                      <Image src={platform.iconPath} alt={platform.name} width={96} height={96} className="relative object-contain" />
                    ) : (
                      <div className="relative w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">{platform.icon}</div>
                    )}
                  </div>
                  <Badge variant={platform.isAvailable ? "default" : "secondary"} className="text-[9px] font-black uppercase tracking-widest px-3 py-1">
                    {platform.status}
                  </Badge>
                </div>
                
                <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-4">{platform.name}</h3>
                <p className="text-slate-500 text-sm font-medium leading-relaxed mb-10 flex-1">
                  {platform.description}
                </p>
                
                <Button 
                  asChild={platform.isAvailable}
                  disabled={!platform.isAvailable}
                  className={`w-full h-14 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-none ${
                    platform.isAvailable 
                      ? "bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20" 
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {platform.isAvailable ? (
                    <a href={platform.url}>{platform.buttonText}</a>
                  ) : (
                    <span>{platform.buttonText}</span>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
