"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Menu, X, Megaphone } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"
import { useSystemSettings } from "@/contexts/SystemSettingsContext"

export function TechNavbar() {
  const { settings } = useSystemSettings()
  const [scrolled, setScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const runningText = settings?.running_text?.trim()

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const navLinks = [
    { href: "/", label: "Beranda" },
    { href: "/pendaftar", label: "Calon Pendaftar" },
    { href: "/informasi", label: "Informasi" },
    { href: "/bantuan", label: "Bantuan" },
    { href: "/juknis", label: "Juknis" },
    { href: "/kontak", label: "Kontak" },
  ]

  return (
    <>
      <div className="fixed top-0 w-full z-[100] bg-white">
        {/* Main Navbar */}
        <header className={cn(
          "w-full border-b border-slate-100 transition-all duration-300",
          scrolled ? "py-2 sm:py-3 shadow-sm" : "py-3 sm:py-5"
        )}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
            {/* Logo Section */}
            <Link href="/" className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center">
                 <img src={settings?.navbar_logo || "/assets/images/logo.png"} alt="SPMB BATAM" className="h-full w-auto object-contain" />
              </div>
              <div className="hidden xs:block">
                <h1 className="font-black text-emerald-950 text-base sm:text-xl tracking-tighter leading-none">
                  SPMB BATAM
                </h1>
                <p className="text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-black text-emerald-600 mt-1">
                  Sistem Penerimaan Murid Baru
                </p>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden xl:flex items-center gap-8">
              {navLinks.map((link) => (
                <Link 
                  key={link.href} 
                  href={link.href} 
                  className={cn(
                    "text-[14px] font-black transition-colors uppercase tracking-tight relative pb-1",
                    link.label === "Beranda" ? "text-emerald-600" : "text-slate-600 hover:text-emerald-600"
                  )}
                >
                  {link.label}
                  {link.label === "Beranda" && (
                    <div className="absolute -bottom-1 left-0 right-0 h-1 bg-emerald-500 rounded-full" />
                  )}
                </Link>
              ))}
            </nav>

            {/* Right Action Buttons */}
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                href="/pengaduan"
                className="hidden lg:flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-2.5 rounded-full text-[13px] font-black hover:bg-emerald-100 transition-all border border-emerald-100"
              >
                <Megaphone className="h-4 w-4" />
                Pengaduan
              </Link>
              
              <Link
                href="/auth/register"
                className="hidden md:flex border-2 border-emerald-500 text-emerald-600 px-6 py-2 rounded-full text-[13px] font-black hover:bg-emerald-50 transition-all"
              >
                Daftar
              </Link>
              
              <Link
                href="/auth/login"
                className="hidden md:flex bg-emerald-600 text-white px-7 py-2.5 rounded-full text-[13px] font-black hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200"
              >
                Login
              </Link>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="xl:hidden p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100"
              >
                {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </header>

        {/* Announcement Bar */}
        {runningText && (
          <div className="w-full bg-[#064e3b] text-white py-2 px-4 overflow-hidden border-t border-emerald-900/20">
            <div className="max-w-7xl mx-auto flex items-center text-[9px] sm:text-[11px] font-bold uppercase tracking-wider">
               <div className="flex items-center gap-3 animate-marquee whitespace-nowrap">
                  <span className="flex items-center gap-2">
                    <Megaphone className="h-3 w-3 sm:h-4 sm:w-4 text-emerald-400" />
                    {runningText}
                  </span>
               </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            className="fixed inset-0 z-[110] bg-white xl:hidden pt-24 px-6 overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-8 pb-4 border-b border-slate-100">
                <span className="font-black text-emerald-600 uppercase tracking-widest text-sm">Navigasi Utama</span>
                <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 bg-slate-100 rounded-full">
                    <X className="h-5 w-5" />
                </button>
            </div>
            <nav className="flex flex-col gap-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-4 text-lg font-black text-slate-800 border-b border-slate-50 flex items-center justify-between group"
                >
                  {link.label}
                  <div className="h-2 w-2 rounded-full bg-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              ))}
            </nav>
            <div className="mt-10 space-y-4">
              <Link
                href="/pengaduan"
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-3 bg-emerald-50 text-emerald-700 py-4 rounded-2xl font-black text-sm uppercase tracking-widest"
              >
                <Megaphone className="h-5 w-5" />
                Layanan Pengaduan
              </Link>
              <div className="grid grid-cols-2 gap-4 pt-4">
                <Link
                  href="/auth/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-center border-2 border-emerald-500 text-emerald-600 py-4 rounded-2xl font-black text-xs uppercase tracking-widest"
                >
                  Daftar
                </Link>
                <Link
                  href="/auth/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-center bg-emerald-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-200"
                >
                  Login
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spacer to push content below fixed navbar */}
      <div className="h-[96px] sm:h-[120px]" />
    </>
  )
}
