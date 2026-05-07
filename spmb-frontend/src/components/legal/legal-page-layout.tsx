"use client";

import React, { ReactNode } from "react";
import { motion } from "framer-motion";
import { TechNavbar } from "@/components/home/tech/TechNavbar";
import { TechFooter } from "@/components/home/tech/TechFooter";
import { LucideIcon } from "lucide-react";

interface LegalPageLayoutProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  children: ReactNode;
  lastUpdated?: string;
}

export function LegalPageLayout({
  title,
  subtitle,
  icon: Icon,
  children,
  lastUpdated,
}: LegalPageLayoutProps) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-primary/[0.02] to-background text-foreground selection:bg-primary/20">
      <TechNavbar />

      <main className="relative pt-32 pb-24 overflow-hidden">
        {/* Decorative Background Elements */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none -z-10 overflow-hidden">
          <div className="absolute top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px] animate-pulse" />
          <div className="absolute bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-accent/5 rounded-full blur-[120px] animate-pulse delay-700" />
        </div>

        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto">
            {/* Header Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-center mb-16"
            >
              <div className="inline-flex items-center justify-center p-4 bg-primary/10 rounded-2xl mb-6 shadow-sm ring-1 ring-primary/20 translate-y-0 hover:-translate-y-1 transition-transform duration-300">
                <Icon className="w-10 h-10 text-primary" />
              </div>
              <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 bg-clip-text text-transparent bg-gradient-to-r from-slate-900 via-blue-800 to-slate-900 dark:from-white dark:via-blue-200 dark:to-white">
                {title}
              </h1>
              <p className="text-xl text-muted-foreground font-medium max-w-2xl mx-auto">
                {subtitle}
              </p>
            </motion.div>

            {/* Content Section */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="relative"
            >
              <div className="glass-card overflow-hidden rounded-[2rem] border border-slate-200/50 dark:border-white/10 shadow-2xl shadow-blue-500/5 dark:shadow-none transition-all duration-500 hover:shadow-primary/5">
                {/* Content Banner/Header in Card */}
                <div className="h-1 bg-gradient-to-r from-primary/10 via-primary to-primary/10 w-full" />
                
                <div className="p-8 md:p-12 lg:p-16">
                  {lastUpdated && (
                    <div className="flex items-center gap-2 mb-10 pb-6 border-b border-slate-100 dark:border-white/5">
                      <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                      <span className="text-sm font-semibold tracking-wider uppercase text-muted-foreground/80">
                        Terakhir Diperbarui: {lastUpdated}
                      </span>
                    </div>
                  )}

                  <div className="prose prose-blue prose-lg dark:prose-invert max-w-none text-slate-700 dark:text-slate-300">
                    {children}
                  </div>
                </div>
              </div>

              {/* Action/Helper Footnote */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1, duration: 1 }}
                className="mt-12 text-center"
              >
                <div className="inline-block p-1 rounded-full bg-slate-100/50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                  <p className="px-4 py-1 text-sm text-muted-foreground">
                    Halaman ini dibuat dan dikelola secara resmi oleh <span className="text-primary font-bold">Dinas Pendidikan Kota Batam</span>.
                  </p>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </main>

      <TechFooter />
      
      {/* Global CSS for glass effect if not already defined */}
      <style jsx global>{`
        .glass-card {
          background: rgba(255, 255, 255, 0.7);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }
        .dark .glass-card {
          background: rgba(15, 23, 42, 0.7);
        }
      `}</style>
    </div>
  );
}
