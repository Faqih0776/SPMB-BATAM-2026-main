"use client"

import { ShieldCheck, Clock, Smartphone, CheckCircle2 } from "lucide-react"

export function TechRequirements() {
  const features = [
    {
      title: "Aman & Terpercaya",
      description: "Sistem terintegrasi dengan data resmi dan dilindungi keamanan berlapis.",
      icon: ShieldCheck,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      title: "Real-Time",
      description: "Informasi kuota, pendaftaran, dan pengumuman diperbarui secara langsung.",
      icon: Clock,
      color: "text-emerald-700",
      bg: "bg-emerald-50/80",
    },
    {
      title: "Akses Mudah",
      description: "Dapat diakses kapan saja dan di mana saja melalui perangkat apa pun.",
      icon: Smartphone,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
  ]

  return (
    <section className="w-full py-16 bg-white border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
          
          {/* Left Side: Content */}
          <div className="col-span-1 lg:col-span-6 space-y-10">
            <div className="space-y-6">
              <p className="text-[10px] sm:text-[11px] font-black text-emerald-600 uppercase tracking-[0.4em]">SPMB BATAM 2025/2026</p>
              <h2 className="text-5xl sm:text-6xl font-black text-slate-900 leading-[0.95] tracking-tighter">
                Penerimaan Murid Baru <br />
                <span className="text-emerald-500 italic">Mudah, Cepat, dan Transparan</span>
              </h2>
              <p className="text-base sm:text-lg text-slate-500 font-bold leading-relaxed max-w-lg opacity-80">
                SPMB Batam hadir untuk memberikan kemudahan bagi orang tua dan calon peserta didik dalam proses pendaftaran sekolah. Semua informasi terintegrasi dalam satu sistem yang akurat dan dapat diakses kapan saja.
              </p>
            </div>
            
            <div className="pt-2">
               <div className="flex items-center gap-4 p-5 bg-slate-50/50 rounded-2xl border border-slate-200/50 w-fit shadow-sm">
                  <div className="h-7 w-7 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-200">
                     <CheckCircle2 className="h-4 w-4 text-white" />
                  </div>
                  <span className="text-[11px] font-black text-slate-800 uppercase tracking-widest">Sistem Terverifikasi Dinas Pendidikan</span>
               </div>
            </div>
          </div>

          {/* Right Side: Features List */}
          <div className="col-span-1 lg:col-span-6">
            <div className="grid grid-cols-1 gap-10">
              {features.map((feature, idx) => (
                <div key={idx} className="flex items-center gap-8 group">
                  <div className={cn(
                    "w-16 h-16 sm:w-20 sm:h-20 rounded-[2rem] flex items-center justify-center shrink-0 shadow-sm transition-all group-hover:scale-110 group-hover:shadow-xl",
                    feature.bg,
                    feature.color
                  )}>
                    <feature.icon className="h-8 w-8 sm:h-10 sm:w-10" />
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-xl font-black text-slate-900 uppercase tracking-tight">{feature.title}</h4>
                    <p className="text-[11px] sm:text-xs text-slate-400 font-black leading-relaxed uppercase tracking-widest opacity-80">
                      {feature.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </section>
  )
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ")
}
