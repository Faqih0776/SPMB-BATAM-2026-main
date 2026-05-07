"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import {
  BookOpen,
  Download,
  FileText,
  ChevronRight,
  Info,
  AlertCircle,
  Mail,
  Phone,
  Globe,
  ExternalLink,
  HelpCircle,
  Scale,
  Users,
  Settings,
  Star,
  CheckCircle2
} from "lucide-react";
import { TechNavbar } from "@/components/home/tech/TechNavbar";
import { TechFooter } from "@/components/home/tech/TechFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export const dynamic = 'force-dynamic';

const CATEGORIES = [
  { id: "PETUNJUK PENDAFTARAN", label: "PETUNJUK PENDAFTARAN", icon: <Info className="h-4 w-4" /> },
  { id: "JUMLAH PILIHAN SEKOLAH", label: "JUMLAH PILIHAN SEKOLAH", icon: <Star className="h-4 w-4" /> },
  { id: "PERSYARATAN SPMB", label: "PERSYARATAN SPMB", icon: <BookOpen className="h-4 w-4" /> },
  { id: "DASAR HUKUM", label: "DASAR HUKUM", icon: <Scale className="h-4 w-4" /> },
  { id: "PERSYARATAN SD", label: "PERSYARATAN SD", icon: <CheckCircle2 className="h-4 w-4" /> },
  { id: "PERSYARATAN SMP", label: "PERSYARATAN SMP", icon: <Users className="h-4 w-4" /> },
  { id: "FAQ", label: "FAQ", icon: <HelpCircle className="h-4 w-4" /> },
  { id: "DOKUMEN PENDUKUNG", label: "DOKUMEN PENDUKUNG", icon: <FileText className="h-4 w-4" /> },
];

export default function JuknisPage() {
  const { settings, loading } = useSystemSettings();
  const [activeCategory, setActiveCategory] = useState("PERSYARATAN SMP"); // Default as in screenshot

  const filteredJuknis = useMemo(() => {
    return settings?.juknis?.filter(j => j.is_active && j.kategori === activeCategory) || [];
  }, [settings?.juknis, activeCategory]);

  const activeFlows = useMemo(() => {
    return [...(settings?.flows || [])].sort((a, b) => a.langkah - b.langkah);
  }, [settings?.flows]);

  const faqs = useMemo(() => {
    return settings?.faqs?.filter(f => f.is_active) || [];
  }, [settings?.faqs]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 border-4 border-red-700 border-t-transparent rounded-full animate-spin"></div>
          <p className="font-medium text-muted-foreground animate-pulse">Menghubungkan ke pusat data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 flex flex-col font-sans">
      <TechNavbar />

      <main className="flex-grow pb-20">
        {/* Space for fixed navbar + running text */}
        <div className="h-[120px] sm:h-[140px]" />

        {/* Header Banner - Simpler as per screenshot */}
        <div className="bg-white dark:bg-slate-900 border-b border-slate-300 dark:border-slate-800 mb-8">
          <div className="max-w-7xl mx-auto px-6 py-6 text-center sm:text-left">
            <motion.h1
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight"
            >
              Petunjuk Seleksi {settings?.site_name} Tahun Ajaran {settings?.current_year}
            </motion.h1>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">

            {/* Sidebar Navigation - Classic style */}
            <aside className="lg:col-span-1 border rounded-lg overflow-hidden bg-white shadow-sm lg:sticky lg:top-[150px] sm:top-[170px] z-20 mb-6 lg:mb-0">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 text-[11px] font-bold transition-all duration-200 text-left border-b last:border-b-0",
                    activeCategory === cat.id
                      ? "bg-[#b91c1c] text-white"
                      : "bg-[#f1f5f9] text-[#64748b] hover:bg-slate-200"
                  )}
                >
                  <div className={cn(
                    "p-1",
                    activeCategory === cat.id ? "text-white" : "text-slate-400"
                  )}>
                    {cat.icon}
                  </div>
                  <span className="uppercase tracking-tight leading-none">{cat.label}</span>
                </button>
              ))}
            </aside>

            {/* Content Area */}
            <div className="lg:col-span-3 space-y-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeCategory}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="bg-white rounded-lg border shadow-sm p-8 min-h-[600px]"
                >
                  {/* Title Content */}
                  <div className="mb-6 opacity-60 text-xs font-semibold uppercase tracking-widest text-[#64748b]">
                    Membaca Kategori: {activeCategory}
                  </div>

                  {/* Dynamic Content Rendering */}
                  {activeCategory === "PETUNJUK PENDAFTARAN" && filteredJuknis.length === 0 && activeFlows.length > 0 && (
                    <div className="relative space-y-8">
                      <div className="absolute left-[1.35rem] top-2 bottom-2 w-0.5 bg-slate-100"></div>
                      {activeFlows.map((flow) => (
                        <div key={flow.id} className="relative pl-12 group">
                          <div className="absolute left-0 top-0 h-11 w-11 rounded-full bg-red-700 text-white flex items-center justify-center font-black text-lg shadow-md z-10 transition-transform group-hover:scale-105">
                            {flow.langkah}
                          </div>
                          <div className="bg-slate-100 p-6 rounded-lg border border-slate-100">
                            <h3 className="text-lg font-bold mb-2 text-slate-800">{flow.judul}</h3>
                            <p className="text-slate-600 leading-relaxed text-sm">
                              {flow.deskripsi}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeCategory === "FAQ" && filteredJuknis.length === 0 && (
                    <div className="space-y-4">
                      {loading ? (
                        <div className="space-y-4">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
                          ))}
                        </div>
                      ) : faqs.length > 0 ? (
                        faqs.map((faq) => (
                          <div key={faq.id} className="border-b pb-4 last:border-b-0">
                            <h4 className="font-bold text-slate-800 mb-2 flex gap-2">
                              <span className="text-red-700">Q:</span> {faq.pertanyaan}
                            </h4>
                            <div className="flex gap-2">
                              <span className="font-bold text-emerald-600">A:</span>
                              <p className="text-slate-600 text-sm leading-relaxed">{faq.jawaban}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <EmptyState message="FAQ belum tersedia." />
                      )}
                    </div>
                  )}

                  {/* Render Juknis items if available for ANY category */}
                  {filteredJuknis.length > 0 ? (
                    <div className="space-y-10">
                      {filteredJuknis.map((item) => (
                        <div key={item.id} className="juknis-content-block animate-in fade-in duration-500">
                          <h2 className="text-2xl font-bold text-slate-800 mb-6 border-b-2 border-red-700 w-fit pb-2">{item.judul}</h2>

                          {/* Pro-render for tables and list in descriptions */}
                          <div
                            className="prose prose-slate max-w-none prose-sm prose-headings:text-slate-800 prose-a:text-red-700 prose-strong:text-slate-800 prose-table:border prose-table:border-slate-300 prose-th:bg-slate-100 prose-th:p-2 prose-td:p-2 prose-td:border prose-td:border-slate-100"
                            dangerouslySetInnerHTML={{ __html: item.deskripsi }}
                          />

                          {item.file_url && (
                            <div className="mt-8 flex items-center gap-4 p-4 bg-slate-100 border rounded-lg">
                              <div className="h-12 w-12 rounded bg-red-100 flex items-center justify-center text-red-700">
                                <FileText className="h-6 w-6" />
                              </div>
                              <div className="flex-grow">
                                <p className="font-bold text-sm text-slate-800">Lampiran tersedia</p>
                                <p className="text-xs text-slate-500">Klik tombol di samping untuk mengunduh dokumen resmi.</p>
                              </div>
                              <Button asChild size="sm" className="bg-red-700 hover:bg-red-800 text-white rounded">
                                <a href={item.file_url} target="_blank" rel="noopener noreferrer">
                                  <Download className="h-4 w-4 mr-2" /> Download Dokumen
                                </a>
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    // Show empty state only if there are no flows/faqs for those specific categories
                    ((activeCategory !== "PETUNJUK PENDAFTARAN" || activeFlows.length === 0) &&
                      (activeCategory !== "FAQ" || faqs.length === 0)) && (
                      <EmptyState message={`Informasi untuk ${activeCategory} belum tersedia.`} />
                    )
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Catatan Box - matches screenshot's footnote style */}
              <div className="p-6 text-xs text-slate-500 leading-relaxed border-t border-dashed mt-8">
                <p className="font-bold uppercase mb-2">Sumber Informasi:</p>
                <p>Seluruh konten ini disesuaikan dengan Keputusan Kepala Dinas Pendidikan {settings?.site_name} tentang Petunjuk Teknis Penerimaan Peserta Didik Baru (SPMB) Tahun Pelajaran {settings?.current_year}. Informasi dapat berubah sewaktu-waktu mengikuti regulasi terbaru.</p>
              </div>
            </div>
          </div>
        </div>

      </main>

      <TechFooter />
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="py-20 text-center flex flex-col items-center gap-4 border-2 border-dashed rounded-xl border-slate-300">
      <div className="h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center text-slate-300">
        <BookOpen className="h-8 w-8" />
      </div>
      <p className="text-slate-400 italic font-medium">{message}</p>
    </div>
  );
}
