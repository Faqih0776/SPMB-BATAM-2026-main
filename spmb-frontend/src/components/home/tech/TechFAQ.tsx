"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"

const faqs = [
  {
    question: "Apa saja jalur pendaftaran yang tersedia?",
    answer: "Tersedia 4 jalur pendaftaran: Domisili (50%), Afirmasi (15%), Mutasi (5%), dan Prestasi (30% - khusus SMP). Setiap jalur memiliki kuota dan persyaratan yang berbeda."
  },
  {
    question: "Bagaimana cara mendaftar secara online?",
    answer: "Buat akun di portal SPMB dengan NIK dan data diri, lengkapi formulir pendaftaran, upload dokumen yang diperlukan, lalu tunggu proses verifikasi dari pihak sekolah."
  },
  {
    question: "Dokumen apa saja yang perlu disiapkan?",
    answer: "Dokumen utama: Akta Kelahiran, Kartu Keluarga (KK), dan bukti domisili. Untuk jalur Afirmasi: KIP/KKS/KPS. Untuk jalur Prestasi: Raport dan sertifikat prestasi."
  },
  {
    question: "Kapan pengumuman hasil seleksi?",
    answer: "Hasil seleksi diumumkan secara bertahap sesuai jalur. Jalur Domisili dan Mutasi paling cepat diumumkan pada Rabu, 2 Juli 2025 pukul 13:00 WIB melalui portal resmi."
  },
  {
    question: "Apakah bisa mendaftar di lebih dari satu sekolah?",
    answer: "Peserta dapat mengikuti aturan pilihan sekolah yang sedang aktif di sistem. Untuk jalur zonasi atau domisili, pilihan sekolah dibatasi oleh cakupan kelurahan yang sudah diatur admin."
  },
  {
    question: "Bagaimana jika tidak diterima di sekolah pilihan?",
    answer: "Jika tidak diterima, peserta didik dapat mendaftar ulang pada jalur lain yang masih tersedia kuotanya, atau mendaftar ke sekolah swasta yang bekerja sama dengan Dinas Pendidikan."
  },
]

export function TechFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section id="faq" className="w-full py-16 bg-white border-t border-slate-100">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="text-center mb-12">
          <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-[11px] font-black uppercase tracking-[0.3em] mb-4 border border-emerald-100">
            FAQ
          </span>
          <h2 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight mb-4">
            Pertanyaan Umum
          </h2>
          <p className="text-slate-500 font-medium text-lg">
            Temukan jawaban untuk pertanyaan seputar SPMB Kota Batam
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => (
            <div
              key={index}
              className={`rounded-2xl border overflow-hidden transition-all duration-200 ${
                openIndex === index
                  ? "border-emerald-200 bg-emerald-50/50 shadow-sm"
                  : "border-slate-100 bg-white hover:border-emerald-100"
              }`}
            >
              <button
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
                className="w-full flex items-center justify-between p-6 text-left gap-4"
              >
                <span className="font-black text-slate-900 text-sm sm:text-base uppercase tracking-tight pr-2">
                  {faq.question}
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-emerald-500 transition-transform duration-200 ${
                    openIndex === index ? "rotate-180" : ""
                  }`}
                />
              </button>
              <div
                className={`overflow-hidden transition-all duration-300 ${
                  openIndex === index ? "max-h-48 pb-6" : "max-h-0"
                }`}
              >
                <p className="px-6 text-slate-500 font-medium text-sm leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
