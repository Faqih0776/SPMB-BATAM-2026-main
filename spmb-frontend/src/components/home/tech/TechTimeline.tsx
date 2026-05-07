"use client"

import { useSystemSettings } from "@/contexts/SystemSettingsContext"
import { CheckCircle2, Clock, Circle } from "lucide-react"

const defaultTimeline = [
  { date: "1 - 10 Juni 2025", title: "Pendaftaran Online", description: "Buat akun dan lengkapi formulir pendaftaran secara daring melalui portal SPMB.", status: "done" },
  { date: "11 - 20 Juni 2025", title: "Verifikasi Berkas", description: "Pihak sekolah memverifikasi kelengkapan dan keabsahan dokumen yang diunggah.", status: "done" },
  { date: "21 - 24 Juni 2025", title: "Seleksi & Pemeringkatan", description: "Proses seleksi berdasarkan kriteria masing-masing jalur pendaftaran.", status: "active" },
  { date: "25 Juni 2025", title: "Pengumuman Hasil", description: "Hasil seleksi diumumkan melalui portal resmi SPMB Kota Batam.", status: "upcoming" },
  { date: "26 - 30 Juni 2025", title: "Daftar Ulang", description: "Peserta yang diterima melakukan daftar ulang di sekolah tujuan.", status: "upcoming" },
  { date: "2 Juli 2025", title: "Pengumuman Final", description: "Pengumuman akhir untuk seluruh jalur termasuk Mutasi dan Domisili.", status: "upcoming" },
]

export function TechTimeline() {
  const { settings } = useSystemSettings()

  const displayTimeline = settings?.timeline && settings.timeline.length > 0
    ? settings.timeline.map(item => ({
        date: item.tanggal,
        title: item.judul,
        description: item.deskripsi,
        status: item.status
      }))
    : defaultTimeline

  return (
    <section id="jadwal" className="w-full py-16 bg-white border-t border-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="text-center mb-12">
          <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-[11px] font-black uppercase tracking-[0.3em] mb-3 border border-emerald-100">
            Jadwal
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mb-3">
            Timeline Pendaftaran
          </h2>
          <p className="text-slate-500 font-medium">
            Ikuti setiap tahapan penting dalam proses SPMB {settings?.current_year || "2025/2026"}
          </p>
        </div>

        {/* Timeline grid — 2 kolom di desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayTimeline.map((item, index) => {
            const isDone = item.status === "done"
            const isActive = item.status === "active"

            return (
              <div
                key={index}
                className={`relative p-5 rounded-2xl border transition-all ${
                  isDone
                    ? "bg-emerald-50 border-emerald-100"
                    : isActive
                    ? "bg-amber-50 border-amber-200 ring-2 ring-amber-200/40 shadow-sm"
                    : "bg-white border-slate-100"
                }`}
              >
                {/* Step number */}
                <div className="flex items-start justify-between mb-3">
                  <span className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest ${
                    isDone ? "bg-emerald-100 text-emerald-600" :
                    isActive ? "bg-amber-100 text-amber-700" :
                    "bg-slate-100 text-slate-400"
                  }`}>
                    {item.date}
                  </span>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ml-2 ${
                    isDone ? "bg-emerald-500 shadow-sm shadow-emerald-200" :
                    isActive ? "bg-amber-400 shadow-sm shadow-amber-100" :
                    "bg-slate-100 border border-slate-200"
                  }`}>
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-white" />
                    ) : isActive ? (
                      <Clock className="h-4 w-4 text-white" />
                    ) : (
                      <span className="text-[11px] font-black text-slate-400">{index + 1}</span>
                    )}
                  </div>
                </div>
                <h4 className="font-black text-slate-900 text-sm uppercase tracking-tight mb-1.5">{item.title}</h4>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">{item.description}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
