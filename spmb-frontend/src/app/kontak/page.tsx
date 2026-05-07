"use client"

import { useState, useEffect } from "react"
import { useSystemSettings } from "@/contexts/SystemSettingsContext"
import { TechNavbar } from "@/components/home/tech/TechNavbar"
import { TechFooter } from "@/components/home/tech/TechFooter"
import { TechCTA } from "@/components/home/tech/TechCTA"
import { motion } from "framer-motion"
import { Mail, Phone, MapPin, Facebook, Instagram, Youtube, Send, MessageCircle, ExternalLink, Globe, ArrowRight, ShieldCheck, Clock } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"

export default function KontakPage() {
  const { settings } = useSystemSettings();

  const siteName = settings?.site_name || "SPMB BATAM";
  const officeAddress = settings?.contact_info || "Jl. Engku Putri No. 1, Batam Centre, Kota Batam, Kepulauan Riau";
  const emailAddr = settings?.email_url || "spmb@batamkota.go.id";
  const phoneNum = "(0778) 462217";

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
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold mb-6 border border-primary/20"
            >
              <Globe className="h-4 w-4" />
              HUBUNGI KAMI
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-4xl md:text-6xl lg:text-7xl font-bold mb-8 tracking-tight"
            >
              Hubungi <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-blue-500 to-primary/80 animate-gradient">Layanan Bantuan</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed"
            >
              Kami siap membantu Anda menjawab segala pertanyaan seputar pendaftaran peserta didik baru di Kota Batam.
            </motion.p>
          </div>
        </section>

        <section className="py-12 md:py-20">
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

              {/* Contact Details Column */}
              <div className="lg:col-span-2 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    className="glass-card group p-8 rounded-[2rem] border-border/40 hover:border-primary/20 transition-all"
                  >
                    <div className="h-12 w-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center mb-6 ring-4 ring-primary/5">
                      <Mail className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-bold mb-2">Email Resmi</h3>
                    <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
                      Gunakan email untuk korespondensi formal atau kendala teknis mendalam.
                    </p>
                    <a href={`mailto:${emailAddr}`} className="text-primary font-bold hover:underline break-all">
                      {emailAddr}
                    </a>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1 }}
                    className="glass-card group p-8 rounded-[2rem] border-border/40 hover:border-primary/20 transition-all"
                  >
                    <div className="h-12 w-12 bg-blue-500/10 text-blue-500 rounded-xl flex items-center justify-center mb-6 ring-4 ring-blue-500/5">
                      <Phone className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-bold mb-2">Telepon Kantor</h3>
                    <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
                      Tersedia selama jam kerja untuk konsultasi langsung lewat suara.
                    </p>
                    <a href={`tel:${phoneNum}`} className="text-blue-500 font-bold hover:underline">
                      {phoneNum}
                    </a>
                  </motion.div>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="glass-card p-10 rounded-[2.5rem] border-border/40 relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32" />
                  <div className="relative z-10 flex flex-col md:flex-row gap-8 items-start">
                    <div className="h-16 w-16 bg-primary text-white rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-primary/20">
                      <MapPin className="h-8 w-8" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold mb-4 uppercase tracking-tight">Kunjungi Kantor Kami</h3>
                      <p className="text-muted-foreground text-lg mb-8 leading-relaxed italic">
                        {officeAddress}
                      </p>
                      <a
                        href="https://maps.google.com/?q=Dinas+Pendidikan+Kota+Batam"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-primary text-white px-8 py-4 rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-primary/90 transition-all"
                      >
                        PETUNJUK ARAH (MAPS)
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Sidebar Info Column */}
              <div className="space-y-6">
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  className="bg-slate-900 rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden"
                >
                  <div className="absolute bottom-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-[50px]" />
                  <div className="relative z-10">
                    <h3 className="text-2xl font-black mb-8 italic uppercase tracking-tighter">Media Sosial</h3>
                    <div className="space-y-4">
                      {settings?.instagram_url && (
                        <a href={settings.instagram_url} target="_blank" className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all group">
                          <div className="flex items-center gap-3">
                            <Instagram className="h-5 w-5 text-pink-500" />
                            <span className="font-bold text-sm">INSTAGRAM</span>
                          </div>
                          <ArrowRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-all" />
                        </a>
                      )}
                      {settings?.facebook_url && (
                        <a href={settings.facebook_url} target="_blank" className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all group">
                          <div className="flex items-center gap-3">
                            <Facebook className="h-5 w-5 text-blue-500" />
                            <span className="font-bold text-sm">FACEBOOK</span>
                          </div>
                          <ArrowRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-all" />
                        </a>
                      )}
                      {settings?.youtube_url && (
                        <a href={settings.youtube_url} target="_blank" className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all group">
                          <div className="flex items-center gap-3">
                            <Youtube className="h-5 w-5 text-red-500" />
                            <span className="font-bold text-sm">YOUTUBE</span>
                          </div>
                          <ArrowRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-all" />
                        </a>
                      )}
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.1 }}
                  className="glass-card p-10 rounded-[2.5rem] border-primary/10 shadow-xl"
                >
                  <div className="flex items-center gap-2 mb-8">
                    <Clock className="h-5 w-5 text-primary" />
                    <h3 className="text-lg font-black uppercase tracking-widest">Jam Kerja</h3>
                  </div>
                  <div className="space-y-6">
                    <div className="flex justify-between items-end border-b border-border pb-4">
                      <span className="text-muted-foreground font-medium">Senin - Kamis</span>
                      <span className="font-black text-slate-800 dark:text-white">08:00 - 16:00</span>
                    </div>
                    <div className="flex justify-between items-end border-b border-border pb-4">
                      <span className="text-muted-foreground font-medium">Jum'at</span>
                      <span className="font-black text-slate-800 dark:text-white">08:00 - 15:00</span>
                    </div>
                    <div className="flex justify-between items-end">
                      <span className="text-muted-foreground font-medium">Sabtu - Minggu</span>
                      <span className="font-black text-red-500 uppercase">Tutup</span>
                    </div>
                  </div>
                  <div className="mt-8 p-4 bg-primary/5 rounded-2xl border border-primary/10 text-[10px] uppercase font-bold text-primary tracking-widest text-center">
                    Layanan offline di kantor dinas
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-6 mb-20">
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="bg-primary rounded-[3.5rem] p-12 text-white relative overflow-hidden text-center shadow-2xl"
          >
            <div className="absolute top-0 left-0 w-64 h-64 bg-white/10 rounded-full blur-[80px]" />
            <div className="relative z-10">
              <h2 className="text-3xl md:text-5xl font-black mb-6 tracking-tight">Butuh Jawaban Cepat?</h2>
              <p className="text-blue-50/70 text-lg mb-10 max-w-2xl mx-auto font-medium leading-relaxed">
                Kami menyarankan Anda untuk mengecek Pusat Bantuan (FAQ) terlebih dahulu sebelum menghubungi pihak Helpdesk.
              </p>
              <Link
                href="/faq"
                className="inline-flex items-center gap-3 bg-white text-primary px-12 py-5 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-50 transition-all shadow-xl active:scale-95"
              >
                BUKA PUSAT BANTUAN
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </motion.div>
        </div>

        <TechCTA />
      </main>

      <TechFooter />
    </div>
  );
}
