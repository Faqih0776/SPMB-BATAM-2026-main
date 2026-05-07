"use client";

import { GraduationCap, Target, Award, Users, MapPin, Building2 } from "lucide-react";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";
import { motion } from "framer-motion";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

export default function TentangPage() {
  const { settings, loading } = useSystemSettings();

  return (
    <LegalPageLayout
      title="Tentang Kami"
      subtitle={`Sistem Penerimaan Murid Baru (SPMB) ${settings?.site_name || "Kota Batam"} merupakan platform resmi untuk pendaftaran siswa baru secara transparan.`}
      icon={GraduationCap}
      lastUpdated={settings?.current_year || "2025/2026"}
    >
      {loading ? (
        <div className="py-20 text-center flex flex-col items-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4"></div>
          <p className="text-muted-foreground animate-pulse">Memuat data...</p>
        </div>
      ) : (
        <div className="space-y-16">
          {/* Main Info */}
          <section className="group">
            <h2 className="text-3xl font-bold mb-6 flex items-center gap-3 transition-colors group-hover:text-primary">
              <Building2 className="h-7 w-7 text-primary" />
              Apa itu SPMB?
            </h2>
            <div className="space-y-4 text-slate-700 dark:text-slate-300 leading-relaxed text-lg">
              <p>
                Sistem Penerimaan Murid Baru (SPMB) adalah sistem resmi yang dikelola oleh Dinas Pendidikan {settings?.site_name || "Kota Batam"}
                untuk proses penerimaan peserta didik baru pada jenjang Sekolah Dasar (SD) dan Sekolah Menengah Pertama (SMP)
                Negeri di lingkungan Pemerintah {settings?.site_name || "Kota Batam"}.
              </p>
              <p>
                SPMB bertujuan untuk memfasilitasi pendaftaran, seleksi, dan penempatan peserta didik baru secara
                transparan, akuntabel, dan efisien. Sistem ini memastikan hak setiap anak untuk mendapatkan layanan pendidikan
                yang berkualitas sesuai dengan jalur yang tersedia.
              </p>
            </div>
          </section>

          {/* Vision & Mission Card Grid */}
          <div className="grid md:grid-cols-2 gap-8">
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none"
            >
              <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center text-primary mb-6 ring-4 ring-primary/5">
                <Target className="h-7 w-7" />
              </div>
              <h3 className="text-2xl font-bold mb-4 tracking-tight">Visi</h3>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Mewujudkan penerimaan peserta didik baru yang transparan, adil, dan berkualitas untuk {settings?.site_name || "Kota Batam"} 
                yang lebih cerdas dan maju melalui sistem digital terintegrasi.
              </p>
            </motion.div>

            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-slate-950 p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
              <div className="relative z-10">
                <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center text-white mb-6 border border-white/10 shadow-inner">
                  <Award className="h-7 w-7" />
                </div>
                <h3 className="text-2xl font-bold mb-4 tracking-tight">Misi</h3>
                <ul className="space-y-4">
                  {[
                    "Menyelenggarakan penerimaan yang transparan dan akuntabel",
                    "Memastikan pemerataan akses pendidikan bagi semua anak",
                    "Meningkatkan kualitas layanan pendaftaran dengan sistem digital"
                  ].map((misi, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center mt-1 shrink-0">
                        <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                      </div>
                      <span className="text-sm text-slate-300 font-medium leading-relaxed">{misi}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </div>

          {/* Stats Bar */}
          <section className="bg-slate-100 dark:bg-slate-900/50 p-10 rounded-[3rem] border border-slate-200 dark:border-slate-800">
            <h2 className="text-xl font-black uppercase tracking-[0.2em] text-center mb-10 text-slate-400">Jangkauan SPMB Digital</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-12">
              {[
                { label: "Sekolah Negeri", value: "150+", color: "text-primary" },
                { label: "Pendaftar/Thn", value: "10K+", color: "text-blue-600" },
                { label: "Kecamatan", value: "12", color: "text-primary" },
                { label: "Jalur Seleksi", value: "4", color: "text-blue-600" },
              ].map((stat, i) => (
                <div key={i} className="text-center group">
                  <div className={`text-4xl md:text-5xl font-black mb-2 tracking-tighter transition-transform group-hover:scale-110 ${stat.color}`}>
                    {stat.value}
                  </div>
                  <p className="text-xs font-black uppercase tracking-widest text-slate-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Footer CTA */}
          <div className="pt-10 flex flex-col sm:flex-row items-center justify-center gap-6">
            <Link
              href="/auth/register"
              className="w-full sm:w-auto bg-primary text-white px-10 py-5 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-primary/90 transition-all shadow-xl shadow-primary/20 hover:scale-105 active:scale-95 text-center"
            >
              Daftar Sekarang
            </Link>
            <Link
              href="/juknis"
              className="w-full sm:w-auto border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-white px-10 py-5 rounded-2xl font-black text-sm uppercase tracking-widest hover:border-primary/30 transition-all hover:scale-105 active:scale-95 text-center"
            >
              Lihat Juknis
            </Link>
          </div>
        </div>
      )}
    </LegalPageLayout>
  );
}
