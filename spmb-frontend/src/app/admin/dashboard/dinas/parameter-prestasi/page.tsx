"use client";

import { AdminLayout } from "@/components/admin/admin-layout";
import { 
  Trophy, 
  Settings2, 
  Zap, 
  ShieldCheck, 
  Info,
  ExternalLink,
  Award,
  BookOpen
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function ParameterPrestasiPage() {
  const tableData = [
    { tingkat: "Internasional", skor: 100, icon: "🌍", color: "text-purple-600 bg-purple-50" },
    { tingkat: "Nasional", skor: 75, icon: "🇮🇩", color: "text-red-600 bg-red-50" },
    { tingkat: "Provinsi", skor: 50, icon: "🏙️", color: "text-blue-600 bg-blue-50" },
    { tingkat: "Kota / Kabupaten", skor: 25, icon: "🏘️", color: "text-emerald-600 bg-emerald-50" },
  ];

  const juaraBonus = [
    { juara: "Juara 1", bonus: "+5.00", icon: "🥇" },
    { juara: "Juara 2", bonus: "+3.00", icon: "🥈" },
    { juara: "Juara 3", bonus: "+1.00", icon: "🥉" },
  ];

  return (
    <AdminLayout
      title="Parameter Skor Prestasi"
      description="Konfigurasi bobot penilaian otomatis untuk Jalur Prestasi TA 2026/2027"
    >
      <div className="space-y-8">
        {/* Info Header */}
        <div className="bg-gradient-to-br from-slate-900 to-indigo-900 rounded-[2.5rem] p-8 sm:p-10 text-white shadow-2xl relative overflow-hidden">
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl"></div>
          <div className="relative z-10 grid md:grid-cols-2 gap-12 items-center">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="h-12 w-12 rounded-2xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                  <Zap className="h-6 w-6 text-white" />
                </div>
                <h2 className="text-2xl font-black tracking-tight">Algoritma Penilaian</h2>
              </div>
              <p className="text-indigo-100/70 leading-relaxed font-medium mb-8">
                Sistem menghitung skor akhir berdasarkan kombinasi nilai akademik (Rapor) dan capaian non-akademik (Sertifikat) dengan formula yang telah disesuaikan dengan Juknis Wali Kota.
              </p>
              <div className="flex flex-wrap gap-4">
                <div className="px-4 py-2 bg-white/10 rounded-xl border border-white/10 flex items-center gap-2">
                  <span className="text-xs font-black text-indigo-300 uppercase">Akademik</span>
                  <span className="text-lg font-black">70%</span>
                </div>
                <div className="px-4 py-2 bg-white/10 rounded-xl border border-white/10 flex items-center gap-2">
                  <span className="text-xs font-black text-amber-300 uppercase">Prestasi</span>
                  <span className="text-lg font-black">30%</span>
                </div>
              </div>
            </div>
            
            <div className="bg-white/5 backdrop-blur-xl rounded-[2rem] border border-white/10 p-8 shadow-2xl">
              <h3 className="text-sm font-black uppercase tracking-widest text-indigo-300 mb-4">Formula Kalkulasi</h3>
              <div className="font-mono text-xl sm:text-2xl font-black text-indigo-100 leading-tight">
                Total = (RataRapor × 0.7) + (SkorSertifikat × 0.3)
              </div>
              <div className="mt-6 pt-6 border-t border-white/10 flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <p className="text-[10px] font-bold text-emerald-300 uppercase tracking-widest">Verified by System Engine v2.4</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Bobot Tingkat */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <Trophy className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-black text-slate-800">Bobot Tingkat Prestasi</h3>
                </div>
                <Badge className="bg-indigo-600">Global Parameter</Badge>
              </div>
              <div className="divide-y divide-slate-100">
                {tableData.map((item, idx) => (
                  <div key={idx} className="p-6 flex items-center justify-between hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`h-12 w-12 rounded-2xl flex items-center justify-center text-xl ${item.color}`}>
                        {item.icon}
                      </div>
                      <div>
                        <p className="font-black text-slate-800">{item.tingkat}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Capaian Tertinggi</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-black text-slate-900">{item.skor}</p>
                      <p className="text-[10px] font-black text-indigo-500 uppercase">Base Poin</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bonus Juara */}
          <div className="space-y-6">
            <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm p-8">
              <div className="flex items-center gap-3 mb-8">
                <Award className="h-5 w-5 text-amber-500" />
                <h3 className="font-black text-slate-800">Bonus Juara</h3>
              </div>
              <div className="space-y-4">
                {juaraBonus.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{item.icon}</span>
                      <span className="font-bold text-slate-700">{item.juara}</span>
                    </div>
                    <span className="font-black text-amber-600">{item.bonus}</span>
                  </div>
                ))}
              </div>
              <div className="mt-8 p-4 bg-amber-50 rounded-xl border border-amber-100 flex gap-3">
                <Info className="h-5 w-5 text-amber-600 shrink-0" />
                <p className="text-[10px] font-medium text-amber-800 leading-relaxed">
                  Bonus ditambahkan ke Base Poin tingkat prestasi yang diraih.
                </p>
              </div>
            </div>

            <div className="bg-slate-900 rounded-[2rem] p-8 text-white relative overflow-hidden">
              <BookOpen className="absolute -bottom-4 -right-4 h-20 w-20 text-white/5" />
              <h3 className="text-sm font-black uppercase tracking-widest text-indigo-400 mb-4">Catatan Juknis</h3>
              <p className="text-xs text-slate-400 leading-relaxed italic">
                "Apabila terdapat sertifikat yang lebih dari satu, maka yang diambil adalah skor tertinggi dari salah satu sertifikat."
              </p>
              <button className="mt-6 w-full py-3 bg-white/10 hover:bg-white/20 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2">
                Lihat Juknis Lengkap <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
