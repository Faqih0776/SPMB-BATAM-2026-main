"use client"

import Link from "next/link"
import { useSystemSettings } from "@/contexts/SystemSettingsContext"
import { Facebook, Instagram, Youtube, Mail, Globe, MapPin, Phone } from "lucide-react"
import { publicSiteLinks } from "@/lib/site"

export function TechFooter() {
  const { settings } = useSystemSettings()

  const siteName = settings?.site_name || "SPMB BATAM"
  const aboutUs = settings?.about_us || "Sistem Penerimaan Peserta Didik Baru resmi Kota Batam. Dikelola oleh Dinas Pendidikan Kota Batam."
  const contactInfo = settings?.contact_info || "Jl. Engku Putri No.1, Batam Centre"
  const email = settings?.email_url || "spmb@batamkota.go.id"
  const copyright = settings?.copyright || `© ${new Date().getFullYear()} sanakcyber.com`

  return (
    <footer className="pt-14 pb-8 bg-slate-900 border-t border-slate-800 mt-0">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row justify-between items-start gap-12 mb-12">
          {/* Brand */}
          <div className="max-w-xs">
            <div className="flex items-center gap-3 mb-6">
              {settings?.footer_logo ? (
                <div className="w-8 h-8 rounded flex items-center justify-center overflow-hidden">
                  <img src={settings.footer_logo} alt="Logo" className="h-full w-full object-contain" />
                </div>
              ) : (
                <div className="w-8 h-8 bg-primary rounded flex items-center justify-center text-white">
                  <Globe className="h-4 w-4" />
                </div>
              )}
              <h2 className="font-black text-lg tracking-tight uppercase text-white">
                {siteName}
              </h2>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed mb-6 whitespace-pre-line">
              {aboutUs}
            </p>
            <div className="flex gap-4">
              {settings?.facebook_url && (
                <a className="text-blue-600 hover:text-blue-700 transition-all hover:scale-110 bg-blue-500/5 p-2 rounded-xl border border-blue-500/10" href={settings.facebook_url} target="_blank" rel="noopener noreferrer">
                  <Facebook className="h-5 w-5" />
                </a>
              )}
              {settings?.instagram_url && (
                <a className="text-pink-600 hover:text-pink-700 transition-all hover:scale-110 bg-pink-500/5 p-2 rounded-xl border border-pink-500/10" href={settings.instagram_url} target="_blank" rel="noopener noreferrer">
                  <Instagram className="h-5 w-5" />
                </a>
              )}
              {settings?.youtube_url && (
                <a className="text-red-600 hover:text-red-700 transition-all hover:scale-110 bg-red-500/5 p-2 rounded-xl border border-red-500/10" href={settings.youtube_url} target="_blank" rel="noopener noreferrer">
                  <Youtube className="h-5 w-5" />
                </a>
              )}
              {settings?.email_url && (
                <a className="text-primary hover:text-primary/80 transition-all hover:scale-110 bg-primary/5 p-2 rounded-xl border border-primary/10" href={`mailto:${settings.email_url}`}>
                  <Mail className="h-5 w-5" />
                </a>
              )}
            </div>
          </div>

          {/* Links */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-12">
            <div>
              <h4 className="font-bold text-sm mb-6 uppercase tracking-wider">Pendidikan</h4>
              <ul className="space-y-4 text-sm text-slate-400">
                <li>
                  <Link href="/cari?jenjang=SD" className="hover:text-emerald-400 transition-colors">Jenjang SD</Link>
                </li>
                <li>
                  <Link href="/cari?jenjang=SMP" className="hover:text-emerald-400 transition-colors">Jenjang SMP</Link>
                </li>
                <li>
                  <Link href="/home#info" className="hover:text-emerald-400 transition-colors">Informasi Jalur</Link>
                </li>
                <li>
                  <Link href="/cari" className="hover:text-emerald-400 transition-colors">Daftar Sekolah</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-sm mb-6 uppercase tracking-wider">Tautan</h4>
              <ul className="space-y-4 text-sm text-slate-400">
                <li>
                  <Link href="/juknis" className="hover:text-emerald-400 transition-colors">Petunjuk Teknis</Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-emerald-400 transition-colors">Pusat Bantuan</Link>
                </li>
                <li>
                  <Link href="/privasi" className="hover:text-emerald-400 transition-colors">Kebijakan Privasi</Link>
                </li>
                <li>
                  <Link href="/syarat" className="hover:text-emerald-400 transition-colors">Syarat & Ketentuan</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-sm mb-6 uppercase tracking-wider">Halaman Utama</h4>
              <ul className="space-y-4 text-sm text-slate-400">
                {publicSiteLinks.slice(0, 6).map((item) => (
                  <li key={item.path}>
                    <Link href={item.path} className="hover:text-emerald-400 transition-colors">
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 md:col-span-1">
              <h4 className="font-bold text-sm mb-6 uppercase tracking-wider">Kontak</h4>
              <div className="space-y-3 text-sm text-slate-400">
                <p className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-primary shrink-0 mt-1" />
                  <span className="whitespace-pre-line">{contactInfo}</span>
                </p>
                {settings?.email_url && (
                  <p className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-primary shrink-0" />
                    <span>{settings.email_url}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="pt-8 border-t border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-slate-400 font-medium">
            {copyright}
          </p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">System Online</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
