"use client";

import { FileText, AlertCircle, CheckCircle2, Gavel } from "lucide-react";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";
import { motion } from "framer-motion";

export default function SyaratPage() {
  const { settings, loading } = useSystemSettings();

  return (
    <LegalPageLayout
      title="Syarat & Ketentuan"
      subtitle="Peraturan dan ketentuan pendaftaran yang harus dipatuhi oleh seluruh calon peserta didik."
      icon={FileText}
      lastUpdated={settings?.current_year || "2025/2026"}
    >
      {loading ? (
        <div className="py-20 text-center flex flex-col items-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4"></div>
          <p className="text-muted-foreground animate-pulse">Memuat data dari server...</p>
        </div>
      ) : settings?.terms_content ? (
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          transition={{ duration: 0.8 }}
          className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap selection:bg-blue-100"
        >
          {settings.terms_content}
        </motion.div>
      ) : (
        <div className="space-y-12">
          {/* Default Content if not set in admin */}
          <section className="group">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 transition-colors group-hover:text-primary">
              <AlertCircle className="h-6 w-6 text-primary" />
              Ketentuan Umum
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                Calon peserta didik harus memenuhi persyaratan usia sesuai dengan jenjang pendidikan yang dipilih. 
                Seluruh data yang dimasukkan ke dalam sistem harus akurat dan sesuai dengan dokumen asli yang sah.
              </p>
            </div>
          </section>

          <section className="group">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 transition-colors group-hover:text-primary">
              <CheckCircle2 className="h-6 w-6 text-primary" />
              Kelengkapan Dokumen
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Pendaftar wajib mengunggah pindaian (scan) dokumen asli seperti Akta Kelahiran, Kartu Keluarga, 
              dan Ijazah atau Surat Keterangan Lulus (SKL) sesuai dengan jalur pendaftaran yang dipilih.
            </p>
          </section>

          <section className="group">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 transition-colors group-hover:text-primary">
              <Gavel className="h-6 w-6 text-primary" />
              Sanksi Pelanggaran
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Pemalsuan dokumen atau pemberian informasi yang tidak benar dapat mengakibatkan 
              pembatalan status pendaftaran dan diskualifikasi dari proses seleksi penerimaan murid baru.
            </p>
          </section>
        </div>
      )}
    </LegalPageLayout>
  );
}
