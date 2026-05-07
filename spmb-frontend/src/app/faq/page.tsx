"use client";

import { useState, useMemo } from "react";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { TechNavbar } from "@/components/home/tech/TechNavbar";
import { TechFooter } from "@/components/home/tech/TechFooter";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Search, HelpCircle, ChevronDown, MessageCircle, ExternalLink, Send, ArrowRight, X, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function FAQPage() {
  const { settings, loading } = useSystemSettings();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqs = settings?.faqs || [];

  const categories = useMemo(() => {
    const cats = new Set(faqs.map((f: any) => f.kategori));
    return ["All", ...Array.from(cats)] as string[];
  }, [faqs]);

  const filteredFAQs = useMemo(() => {
    return faqs.filter((item: any) => {
      const matchesSearch = item.pertanyaan.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.jawaban.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = activeCategory === "All" || item.kategori === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [searchTerm, activeCategory, faqs]);

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20 transition-colors duration-300">
      {/* Organic Background Decor */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-[-5%] right-[-10%] w-[600px] h-[600px] bg-primary/20 rounded-full blur-[120px] opacity-40 animate-pulse" />
        <div className="absolute bottom-[-10%] left-[-5%] w-[700px] h-[700px] bg-blue-500/10 rounded-full blur-[150px] opacity-30" />
      </div>

      <TechNavbar />

      <main className="relative z-0 isolate">
        {/* Hero section */}
        <section className="pt-20 pb-12 md:pt-32 md:pb-20">
          <div className="max-w-7xl mx-auto px-6 text-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold mb-6 border border-primary/20"
            >
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              PUSAT BANTUAN
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-4xl md:text-6xl font-bold mb-6 tracking-tight"
            >
              Ada Pertanyaan? <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-600 animate-gradient">Kami Punya Jawaban.</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-lg text-muted-foreground max-w-2xl mx-auto font-medium"
            >
              Temukan informasi lengkap seputar pendaftaran, berkas, zonasi, dan pengumuman hasil SPMB Kota Batam di bawah ini.
            </motion.p>
          </div>
        </section>

        {/* Search & Categories Bar */}
        <section className="sticky top-[100px] sm:top-[116px] z-40 bg-background/80 backdrop-blur-xl border-y border-border py-6 mb-12 shadow-sm">
          <div className="max-w-4xl mx-auto px-6 space-y-6">
            {/* Search Input */}
            <div className="relative group">
              <div className="absolute inset-0 bg-primary/10 rounded-2xl blur group-focus-within:opacity-100 opacity-0 transition duration-500" />
              <div className="relative bg-white dark:bg-slate-900 border border-border shadow-xl rounded-2xl flex items-center p-1 sm:p-2 transition-all group-focus-within:border-primary/30">
                <div className="pl-4 pr-3">
                  <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                    <Search className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Cari masalah Anda..."
                  className="w-full bg-transparent border-none focus:ring-0 px-2 py-3 sm:py-4 font-semibold text-lg"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="p-3 mr-2 text-muted-foreground hover:text-red-500 transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>
            </div>

            {/* Categories Horizontal Scroll */}
            <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "px-5 py-2.5 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all border-2",
                    activeCategory === cat
                      ? "bg-primary border-primary text-white shadow-lg shadow-primary/20"
                      : "bg-background border-border text-muted-foreground hover:border-primary/20 hover:text-primary"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Entries */}
        <section className="pb-32 px-6">
          <div className="max-w-4xl mx-auto min-h-[400px]">
            {loading ? (
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-2xl" />
                ))}
              </div>
            ) : filteredFAQs.length > 0 ? (
              <div className="space-y-4">
                {filteredFAQs.map((item: any, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: idx * 0.05 }}
                    className={cn(
                      "glass-card border border-border/40 hover:border-primary/20 rounded-[1.5rem] sm:rounded-[2rem] overflow-hidden transition-all shadow-sm hover:shadow-xl",
                      openIndex === idx && "ring-2 ring-primary/10 border-primary/20 shadow-2xl shadow-primary/5"
                    )}
                  >
                    <button
                      onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
                      className="w-full p-6 sm:p-8 flex items-center justify-between text-left group"
                    >
                      <div className="flex items-center gap-5">
                        <div className={cn(
                          "h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-2xl flex items-center justify-center transition-all",
                          openIndex === idx ? "bg-primary text-white shadow-lg shadow-primary/30" : "bg-primary/5 text-primary group-hover:bg-primary/10"
                        )}>
                          <HelpCircle className="h-6 w-6 sm:h-7 sm:w-7" />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[9px] font-black uppercase tracking-[0.2em] text-primary/60">{item.kategori}</span>
                          <h3 className="font-bold text-lg sm:text-xl md:text-2xl leading-tight tracking-tight">{item.pertanyaan}</h3>
                        </div>
                      </div>
                      <div className={cn(
                        "h-10 w-10 rounded-full border border-border flex items-center justify-center transition-transform duration-300",
                        openIndex === idx && "rotate-180 bg-primary/5 border-primary/20 text-primary"
                      )}>
                        <ChevronDown className="h-5 w-5" />
                      </div>
                    </button>

                    <AnimatePresence>
                      {openIndex === idx && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <div className="px-8 pb-8 pt-0 text-muted-foreground leading-relaxed text-lg border-t border-border/30 mt-2">
                            <div className="sm:pl-[76px] space-y-4 pt-6">
                              <p>{item.jawaban}</p>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="text-center py-20 bg-slate-100/50 dark:bg-slate-900/50 rounded-[3rem] border-2 border-dashed border-border/50">
                <div className="h-20 w-20 bg-background rounded-3xl flex items-center justify-center mx-auto mb-6 text-muted-foreground/30 shadow-inner">
                  <Search className="h-10 w-10" />
                </div>
                <h3 className="text-xl font-bold mb-2">Pencarian Tidak Ditemukan</h3>
                <p className="text-muted-foreground">Coba gunakan kata kunci lain untuk hasil yang lebih baik.</p>
              </div>
            )}
          </div>
        </section>

        {/* Support Grid */}
        <section className="py-24 border-t border-border bg-slate-100/30 dark:bg-black/20">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-8">
            <motion.div
              whileHover={{ y: -5 }}
              className="relative overflow-hidden group bg-slate-900 rounded-[3rem] p-10 sm:p-12 text-white shadow-2xl"
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-[100px] pointer-events-none group-hover:scale-150 transition-transform duration-700" />
              <div className="relative z-10 flex flex-col h-full">
                <div className="h-14 w-14 bg-white/10 rounded-2xl flex items-center justify-center mb-8 border border-white/10 shadow-inner">
                  <Send className="h-7 w-7 text-primary" />
                </div>
                <h3 className="text-3xl font-bold mb-4 tracking-tight leading-tight">Butuh Bantuan <br /><span className="text-primary italic">Tim Teknis?</span></h3>
                <p className="text-slate-400 font-medium mb-10 text-lg">
                  Jika Anda mengalami kendala pendaftaran atau sistem, kirim pengaduan resmi Anda.
                </p>
                <Link
                  href="/kontak"
                  className="mt-auto inline-flex items-center justify-center gap-3 bg-primary text-white px-10 py-5 rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-primary/90 transition-all hover:gap-5"
                >
                  HUBUNGI TIM
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>

            <motion.div
              whileHover={{ y: -5 }}
              className="relative overflow-hidden group bg-emerald-950 rounded-[3rem] p-10 sm:p-12 text-white shadow-2xl"
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none group-hover:scale-150 transition-transform duration-700" />
              <div className="relative z-10 flex flex-col h-full">
                <div className="h-14 w-14 bg-white/10 rounded-2xl flex items-center justify-center mb-8 border border-white/10 shadow-inner">
                  <MessageCircle className="h-7 w-7 text-emerald-400" />
                </div>
                <h3 className="text-3xl font-bold mb-4 tracking-tight leading-tight">Konsultasi <br /><span className="text-emerald-400 italic font-medium uppercase tracking-tighter">WhatsApp</span></h3>
                <p className="text-emerald-50/60 font-medium mb-10 text-lg">
                  Respon cepat untuk pertanyaan singkat melalui layanan helpdesk WhatsApp kami.
                </p>
                <a
                  href="https://wa.me/628123456789"
                  target="_blank"
                  className="mt-auto inline-flex items-center justify-center gap-3 bg-emerald-500 text-white px-10 py-5 rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
                >
                  CHAT WHATSAPP
                  <ExternalLink className="w-4 h-4 opacity-70" />
                </a>
              </div>
            </motion.div>
          </div>
        </section>

        <div className="py-20 text-center opacity-40">
          <p className="text-[10px] font-black uppercase tracking-[1em]">SPMB Kota Batam Help Center v2.5</p>
        </div>
      </main>

      <TechFooter />
    </div>
  );
}
