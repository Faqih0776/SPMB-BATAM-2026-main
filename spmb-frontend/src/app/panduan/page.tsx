"use client";

import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { TechNavbar } from "@/components/home/tech/TechNavbar";
import { TechFooter } from "@/components/home/tech/TechFooter";
import { TechCTA } from "@/components/home/tech/TechCTA";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { FileText, ClipboardList, ShieldCheck, GraduationCap, MapPin, Calendar, ArrowRight } from "lucide-react";
import * as Icons from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function PanduanPage() {
  const { settings, loading } = useSystemSettings();

  const registrationFlows = settings?.flows || [];
  const requirements = settings?.requirements || [];

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20 transition-colors duration-300">
      {/* Background Decor */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px] opacity-50" />
        <div className="absolute bottom-[-5%] left-[-5%] w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-[120px] opacity-40" />
      </div>

      <TechNavbar />

      <main className="relative z-0 pb-20">
        {/* Hero section */}
        <section className="pt-20 pb-16 md:pt-32 md:pb-24 overflow-hidden">
          <div className="max-w-7xl mx-auto px-6 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold mb-6 border border-primary/20"
            >
              <GraduationCap className="h-4 w-4" />
              PUSAT INFORMASI
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl md:text-6xl lg:text-7xl font-bold mb-8 tracking-tight"
            >
              Panduan <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-blue-500 to-primary/80 animate-gradient">Pendaftaran</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed"
            >
              Segala informasi yang Anda butuhkan untuk mendaftarkan Calon Peserta Didik Baru tingkat SD & SMP di Kota Batam.
            </motion.p>
          </div>
        </section>

        {/* Alur Pendaftaran Section */}
        <section className="py-20 relative">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row items-end justify-between gap-6 mb-16">
              <div className="max-w-2xl">
                <h2 className="text-3xl md:text-4xl font-bold mb-4">Langkah Pendaftaran</h2>
                <p className="text-muted-foreground">Ikuti alur pendaftaran resmi berikut ini untuk memastikan proses registrasi Anda berjalan lancar.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="glass p-8 rounded-3xl border-transparent">
                    <Skeleton className="h-12 w-12 rounded-2xl mb-6" />
                    <Skeleton className="h-6 w-1/2 mb-4" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                ))
              ) : registrationFlows && registrationFlows.length > 0 ? (
                registrationFlows.map((flow: any, index: number) => (
                  <motion.div
                    key={flow.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: index * 0.1 }}
                    className="glass group p-8 rounded-[2rem] border-primary/5 hover:border-primary/20 transition-all relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-500" />
                    <div className="relative z-10">
                      <div className="w-14 h-14 bg-primary text-white rounded-2xl flex items-center justify-center text-xl font-black mb-6 shadow-lg shadow-primary/30">
                        {flow.langkah}
                      </div>
                      <h3 className="text-xl font-bold mb-3">{flow.judul}</h3>
                      <p className="text-muted-foreground leading-relaxed text-sm">
                        {flow.deskripsi}
                      </p>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="col-span-full py-20 text-center glass rounded-3xl border-dashed border-primary/20">
                  <ClipboardList className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground font-medium">Data Alur Pendaftaran belum tersedia.</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Requirements Grid */}
        <section className="py-24 bg-slate-100/50 dark:bg-slate-900/40 relative">
          <div className="max-w-7xl mx-auto px-6 text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-6">Persyaratan Dokumen</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Siapkan dokumen-dokumen berikut dalam format digital (scan/foto) sebelum memulai pendaftaran di website.
            </p>
          </div>

          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-48 rounded-3xl" />
              ))
            ) : requirements && requirements.length > 0 ? (
              requirements.map((req: any, index: number) => {
                const Icon = (Icons as any)[req.icon] || Icons.FileCheck;
                return (
                  <motion.div
                    key={req.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: index * 0.1 }}
                    className="bg-white dark:bg-slate-800 p-8 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700/50 hover:shadow-xl hover:-translate-y-2 transition-all group"
                  >
                    <div className="w-12 h-12 bg-blue-500/10 text-blue-500 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3 className="font-bold text-lg mb-3">{req.judul}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {req.deskripsi}
                    </p>
                  </motion.div>
                );
              })
            ) : (
              <div className="col-span-full py-20 text-center">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                <p className="text-muted-foreground">Data persyaratan belum tersedia.</p>
              </div>
            )}
          </div>
        </section>

        {/* Info Cards - Added for "Richness" */}
        <section className="py-24">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="relative overflow-hidden group bg-slate-900 rounded-[3rem] p-12 text-white shadow-2xl">
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-[100px] pointer-events-none group-hover:scale-150 transition-transform duration-700" />
              <div className="relative z-10">
                <div className="h-14 w-14 bg-white/10 rounded-2xl flex items-center justify-center mb-10 border border-white/10 shadow-inner">
                  <ShieldCheck className="h-7 w-7 text-primary" />
                </div>
                <h3 className="text-3xl font-bold mb-6 italic tracking-tight uppercase">Zonasi Sekolah</h3>
                <p className="text-slate-400 font-medium mb-10 text-lg leading-relaxed">
                  Cek cakupan kelurahan sekolah berdasarkan alamat tempat tinggal untuk memahami sekolah mana yang tersedia pada jalur zonasi atau domisili.
                </p>
                <Link
                  href="/cari"
                  className="inline-flex items-center gap-2 bg-primary px-8 py-4 rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-primary/90 transition-all hover:gap-4 group"
                >
                  Cek Lokasi
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="relative overflow-hidden group bg-primary rounded-[3rem] p-12 text-white shadow-2xl">
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-white/10 rounded-full blur-[80px] pointer-events-none" />
              <div className="relative z-10">
                <div className="h-14 w-14 bg-white/20 rounded-2xl flex items-center justify-center mb-10 border border-white/20 shadow-inner">
                  <Calendar className="h-7 w-7 text-white" />
                </div>
                <h3 className="text-3xl font-bold mb-6 italic tracking-tight uppercase">Jadwal Penting</h3>
                <p className="text-blue-50/70 font-medium mb-10 text-lg leading-relaxed">
                  Jangan lewatkan tenggat waktu pendaftaran, verifikasi berkas, dan pengumuman hasil seleksi.
                </p>
                <Link
                  href="/jadwal"
                  className="inline-flex items-center gap-2 bg-white text-primary px-8 py-4 rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-blue-50 transition-all hover:gap-4 group"
                >
                  Lihat Jadwal
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <TechCTA />
      </main>

      <TechFooter />
    </div>
  );
}
