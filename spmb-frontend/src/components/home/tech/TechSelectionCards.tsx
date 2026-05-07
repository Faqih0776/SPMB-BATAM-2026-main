"use client"

import { useState, useEffect } from "react"
import { Building2, Users, GraduationCap, FileText } from "lucide-react"
import { getStatistics, formatNumber } from "@/lib/api/statistics"

export function TechSelectionCards() {
  const [stats, setStats] = useState({ schools: 0, smpQuotas: 0, sdQuotas: 0, registered: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getStatistics().then(setStats).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const cards = [
    {
      label: "Sekolah Negeri",
      value: stats.schools,
      icon: Building2,
      accent: "#059669",
      bg: "from-emerald-500 to-emerald-600",
      light: "bg-emerald-50",
      text: "text-emerald-600",
    },
    {
      label: "Kuota SMP Tersedia",
      value: stats.smpQuotas,
      icon: Users,
      accent: "#2563eb",
      bg: "from-blue-500 to-blue-600",
      light: "bg-blue-50",
      text: "text-blue-600",
    },
    {
      label: "Kuota SD Tersedia",
      value: stats.sdQuotas,
      icon: GraduationCap,
      accent: "#0d9488",
      bg: "from-teal-500 to-teal-600",
      light: "bg-teal-50",
      text: "text-teal-600",
    },
    {
      label: "Pendaftar Terdaftar",
      value: stats.registered,
      icon: FileText,
      accent: "#16a34a",
      bg: "from-green-500 to-green-600",
      light: "bg-green-50",
      text: "text-green-600",
    },
  ]

  return (
    <section className="relative w-full bg-white pb-14 overflow-hidden">
      {/* top connector from hero */}
      <div className="w-full h-14" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[1,2,3,4].map(i => (
              <div key={i} className="h-36 bg-white border border-slate-100 rounded-2xl shadow-sm" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {cards.map((card, idx) => (
              <div
                key={idx}
                className="relative bg-white border border-slate-100 rounded-2xl p-5 sm:p-6 shadow-sm overflow-hidden border-l-4"
                style={{ borderLeftColor: card.accent }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tighter leading-none mb-2">
                      {formatNumber(card.value)}
                    </p>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest leading-tight">
                      {card.label}
                    </p>
                  </div>
                  <div className={`w-11 h-11 rounded-xl ${card.light} ${card.text} flex items-center justify-center shrink-0`}>
                    <card.icon className="h-5 w-5" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
