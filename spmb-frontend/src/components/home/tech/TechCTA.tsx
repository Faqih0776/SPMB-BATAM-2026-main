"use client"

import Link from "next/link"
import { ArrowRight, UserPlus, BookOpen } from "lucide-react"

export function TechCTA() {
  return (
    <section className="w-full py-16 bg-slate-50/60 border-t border-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="relative rounded-[3rem] overflow-hidden bg-gradient-to-br from-emerald-600 via-emerald-700 to-emerald-900 p-12 md:p-16 text-center shadow-[0_40px_80px_rgba(5,150,105,0.3)]">
          {/* Decorative */}
          <div className="absolute -top-20 -right-20 w-72 h-72 bg-white/5 rounded-full" />
          <div className="absolute -bottom-16 -left-16 w-56 h-56 bg-white/5 rounded-full" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <div className="relative z-10">
            <span className="inline-block px-5 py-2 rounded-full bg-white/10 text-emerald-200 text-[11px] font-black uppercase tracking-[0.3em] mb-6 border border-white/15">
              Daftar Sekarang
            </span>

            <h2 className="text-3xl md:text-5xl font-black text-white leading-tight mb-6 tracking-tight">
              Jangan lewatkan kesempatan<br className="hidden md:block" />
              pendidikan terbaik untuk anak Anda
            </h2>

            <p className="text-emerald-100/80 text-lg max-w-2xl mx-auto mb-10 leading-relaxed font-medium">
              Kuota terbatas untuk setiap jalur pendaftaran. Segera daftarkan calon peserta didik sebelum batas waktu berakhir.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/auth/register"
                className="bg-white text-emerald-700 px-10 py-4 rounded-2xl font-black text-sm uppercase tracking-[0.15em] hover:bg-emerald-50 transition-all flex items-center justify-center gap-2.5 shadow-lg"
              >
                <UserPlus className="h-5 w-5" />
                Mulai Pendaftaran
              </Link>
              <Link
                href="/panduan"
                className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-10 py-4 rounded-2xl font-black text-sm uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2.5"
              >
                <BookOpen className="h-5 w-5" />
                Panduan Lengkap
              </Link>
            </div>

            <p className="text-xs text-emerald-200/60 mt-8 font-semibold uppercase tracking-widest">
              Batas akhir pendaftaran: <span className="text-white font-black">10 Juni 2025</span> &middot; Gratis tanpa biaya apapun
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
