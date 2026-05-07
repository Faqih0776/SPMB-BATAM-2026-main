"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Trash2,
  AlertOctagon,
  Info,
  CheckCircle2,
  Loader2,
  ArrowLeft
} from "lucide-react";
import Link from "next/link";

export default function HapusAkunPage() {
  const { token, isAuthenticated, logout } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [showWarning, setShowWarning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleDelete = async () => {
    if (confirmation !== "HAPUS") {
      setErrorMsg('Ketik "HAPUS" untuk melanjutkan');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/api/v1/me`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (response.ok) {
        setSuccessMsg("Akun berhasil dihapus. Mengalihkan...");
        setTimeout(() => {
          logout(); // Use context logout
          router.push('/auth/login');
        }, 2000);
      } else {
        setErrorMsg(result.message || "Gagal menghapus akun");
      }
    } catch (error) {
      setErrorMsg("Gagal menghubungi server");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="mb-8 bg-gradient-to-br from-red-600 to-rose-700 rounded-[2rem] p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex items-center gap-4">
          <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
            <Trash2 className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Hapus Akun Permanen</h1>
            <p className="text-red-100">Zona Bahaya - Tindakan ini tidak dapat dibatalkan.</p>
          </div>
        </div>
        {/* Decoration */}
        <div className="absolute -right-10 -top-10 h-64 w-64 bg-black/10 rounded-full blur-3xl"></div>
      </div>

      <div className="space-y-6">
        {/* Warning Card */}
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-[24px] p-6 lg:p-8">
          <div className="flex gap-4 items-start">
            <div className="p-3 bg-red-100 dark:bg-red-900 rounded-xl text-red-600 dark:text-red-400 shrink-0">
              <AlertOctagon className="h-8 w-8" />
            </div>
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-red-900 dark:text-red-100 mb-2">PERINGATAN KRITIS!</h2>
                <p className="text-red-800 dark:text-red-200 leading-relaxed">
                  Anda akan menghapus akun beserta seluruh data pendaftaran Anda. Data yang sudah dihapus <strong>TIDAK DAPAT DIKEMBALIKAN</strong> dengan cara apapun.
                </p>
              </div>

              <div className="bg-white dark:bg-black/20 rounded-xl p-5 border border-red-100 dark:border-red-800/50">
                <h3 className="font-bold text-red-900 dark:text-red-100 mb-3 text-sm uppercase tracking-wide">Data yang akan hilang:</h3>
                <ul className="space-y-2">
                  {[
                    "Profile & Data Diri Peserta",
                    "Data Orang Tua / Wali",
                    "Seluruh Berkas Upload (KK, Akte, Sertifikat)",
                    "Pilihan Sekolah & Jalur",
                    "Status Kelulusan & Arsip Pendaftaran"
                  ].map((item, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-red-700 dark:text-red-300">
                      <div className="h-1.5 w-1.5 rounded-full bg-red-500"></div>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Alternatives */}
        <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-[24px] p-6">
          <div className="flex gap-4">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/50 rounded-lg text-blue-600 dark:text-blue-400 shrink-0 h-fit">
              <Info className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-bold text-blue-900 dark:text-blue-100 mb-2">Pertimbangkan Opsi Lain</h3>
              <p className="text-sm text-blue-800 dark:text-blue-300 mb-4">
                Jika Anda hanya ingin mengubah data atau memperbaiki kesalahan, Anda tidak perlu menghapus akun. Gunakan menu edit di dashboard.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/dashboard/data-diri" className="px-4 py-2 bg-white dark:bg-slate-800 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 shadow-sm hover:shadow hover:text-blue-600 transition-all">
                  Edit Data Diri
                </Link>
                <Link href="/dashboard/berkas" className="px-4 py-2 bg-white dark:bg-slate-800 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 shadow-sm hover:shadow hover:text-blue-600 transition-all">
                  Re-upload Berkas
                </Link>
                <Link href="/dashboard/pengaduan" className="px-4 py-2 bg-white dark:bg-slate-800 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 shadow-sm hover:shadow hover:text-blue-600 transition-all">
                  Kontak Admin
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Confirmation Form */}
        <div className="bg-white dark:bg-slate-900 rounded-[24px] p-8 shadow-sm border border-slate-100 dark:border-slate-800">
          {successMsg ? (
            <div className="text-center py-8">
              <div className="mx-auto h-16 w-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-xl font-bold text-green-700 mb-2">Berhasil Dihapus</h3>
              <p className="text-slate-500">{successMsg}</p>
              <Loader2 className="h-6 w-6 animate-spin mx-auto mt-4 text-green-600" />
            </div>
          ) : (
            <>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-6">Konfirmasi Akhir</h3>

              {errorMsg && (
                <div className="mb-6 bg-red-50 text-red-600 p-3 rounded-xl text-sm font-medium flex gap-2 items-center border border-red-100">
                  <AlertTriangle className="h-4 w-4" /> {errorMsg}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Ketik <span className="font-bold text-red-600 select-none">HAPUS</span> untuk konfirmasi
                  </label>
                  <input
                    type="text"
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-100 border border-slate-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all font-mono"
                    placeholder="Ketik disini..."
                  />
                </div>

                <label className="flex items-start gap-3 p-4 bg-slate-100 dark:bg-slate-800/50 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={showWarning}
                    onChange={(e) => setShowWarning(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                  />
                  <span className="text-sm text-slate-600 dark:text-slate-400 select-none">
                    Saya sadar bahwa tindakan ini akan menghapus semua data saya secara permanen dan tidak dapat dibatalkan. Saya bertanggung jawab atas konsekuensinya.
                  </span>
                </label>

                <div className="pt-4 flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={handleDelete}
                    disabled={!showWarning || confirmation !== "HAPUS" || isLoading}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-xl shadow-lg shadow-red-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
                    Hapus Akun Saya
                  </button>
                  <Link
                    href="/dashboard"
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 px-6 rounded-xl transition-all flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="h-5 w-5" /> Batal
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
