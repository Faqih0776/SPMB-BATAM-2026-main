"use client";

import { Shield, Eye, Lock, ShieldCheck } from "lucide-react";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";
import { motion } from "framer-motion";

export default function PrivasiPage() {
  const { settings, loading } = useSystemSettings();

  return (
    <LegalPageLayout
      title="Kebijakan Privasi"
      subtitle="Bagaimana kami melindungi dan mengelola data pribadi Anda di platform SPMB Kota Batam."
      icon={Shield}
      lastUpdated={settings?.current_year || "2025/2026"}
    >
      {loading ? (
        <div className="py-20 text-center flex flex-col items-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4"></div>
          <p className="text-muted-foreground animate-pulse">Menghubungkan ke server...</p>
        </div>
      ) : settings?.privacy_content ? (
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          transition={{ duration: 0.8 }}
          className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap selection:bg-blue-100"
        >
          {settings.privacy_content}
        </motion.div>
      ) : (
        <div className="space-y-12">
          {/* Default Content if not set in admin */}
          <section className="group">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 transition-colors group-hover:text-primary">
              <Eye className="h-6 w-6 text-primary" />
              Informasi yang Kami Kumpulkan
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Kami mengumpulkan data pribadi yang Anda berikan langsung kepada kami saat melakukan pendaftaran akun, 
              pengisian formulir pendaftaran murid baru, dan penggunaan layanan kami lainnya. 
              Data ini meliputi Nama Lengkap, NIK, NISN, Alamat, Nomor Telepon, dan dokumen pendukung lainnya.
            </p>
          </section>

          <section className="group">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 transition-colors group-hover:text-primary">
              <Lock className="h-6 w-6 text-primary" />
              Keamanan Data
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Keamanan data Anda adalah prioritas utama kami. Kami menerapkan langkah-langkah keamanan teknis 
              dan organisasi yang dirancang untuk melindungi informasi pribadi Anda dari akses yang tidak sah, 
              penggunaan yang tidak benar, pengungkapan, perubahan, atau penghancuran.
            </p>
          </section>

          <section className="group">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 transition-colors group-hover:text-primary">
              <ShieldCheck className="h-6 w-6 text-primary" />
              Berbagi Informasi
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Kami tidak akan menjual atau menyewakan informasi pribadi Anda kepada pihak ketiga. 
              Data Anda hanya akan dibagikan dengan sekolah tujuan dan otoritas pendidikan terkait 
              dalam rangka proses seleksi penerimaan murid baru yang transparan dan akuntabel.
            </p>
          </section>
        </div>
      )}
    </LegalPageLayout>
  );
}
