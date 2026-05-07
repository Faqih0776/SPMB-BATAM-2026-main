"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Trophy,
  Frown,
  Loader2,
  MapPin,
  Calendar,
  Printer,
  ArrowLeft,
  Info,
  Building2,
  GraduationCap,
  CheckCircle2
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface SekolahDiterima {
  idsekolah: number;
  nama_sekolah: string;
  jalur: string;
}

interface StatusResponse {
  idps: number;
  nama_lengkap: string;
  no_pendaftaran: string;
  status_berkas: string;
  catatan_berkas?: string | null;
  idsekolah1?: number;
  idsekolah2?: number;
  idsekolah3?: number;
  nama_sekolah1?: string;
  nama_sekolah2?: string;
  nama_sekolah3?: string;
  nama_jalur?: string;
  // Flat accepted school fields (always present if DITERIMA)
  sekolah_diterima?: string;
  jalur_diterima?: string;
  // Nested object (may be null in some cases)
  sekolah?: SekolahDiterima;
}

interface RejectedBerkasItem {
  id_berkas: number;
  nama_berkas: string;
  status: string;
  catatan_admin?: string;
}

function parseRevisionDocuments(note?: string | null): string[] {
  const text = (note || "").trim();
  if (!text) return [];

  const match = text.match(/Dokumen\s+perlu\s+diperbaiki:\s*([\s\S]+)$/i);
  const rawList = match ? match[1] : text;
  return rawList
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function KelulusanPage() {
  const { token, isAuthenticated } = useAuth();
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [rejectedBerkas, setRejectedBerkas] = useState<RejectedBerkasItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
        const [statusResponse, berkasResponse] = await Promise.all([
          fetch(`${apiUrl}/api/v1/peserta/status`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${apiUrl}/api/v1/peserta/berkas/dynamic`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (berkasResponse.ok) {
          const berkasResult = await berkasResponse.json();
          const berkasList = Array.isArray(berkasResult.data) ? berkasResult.data : [];
          const rejected = berkasList
            .filter((doc: any) => {
              const normalized = String(doc.status || "").toUpperCase();
              return normalized === "REJECTED" || normalized === "DITOLAK";
            })
            .map((doc: any) => ({
              id_berkas: doc.id_berkas,
              nama_berkas: doc.master_berkas?.nama_berkas || doc.nama_berkas || `Berkas #${doc.id_berkas}`,
              status: String(doc.status || ""),
              catatan_admin: doc.catatan_admin || "",
            }));
          setRejectedBerkas(rejected);
        } else {
          setRejectedBerkas([]);
        }

        if (statusResponse.ok) {
          const result = await statusResponse.json();
          setStatus(result.data);
        } else {
          console.error("API returned non-ok status:", statusResponse.status, statusResponse.statusText);
        }
      } catch (error) {
        console.error("Critical error in fetchStatus:", error);
      } finally {
        setIsLoading(false);
      }
    };
    if (isAuthenticated && token) fetchStatus();
  }, [isAuthenticated, token]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-orange-500" />
          <p className="text-slate-500 animate-pulse">Memeriksa hasil seleksi...</p>
        </div>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4">
        <p className="text-slate-600 text-center">Data tidak ditemukan.</p>
        <button onClick={() => router.back()} className="text-blue-600 font-bold">Kembali</button>
      </div>
    );
  }

  const isLulus = status.status_berkas === 'DITERIMA';
  const isDitolak = status.status_berkas === 'DITOLAK' || status.status_berkas === 'REVISI';
  const isPending = !isLulus && !isDitolak;
  const visibleRejectedNames =
    rejectedBerkas.length > 0
      ? rejectedBerkas.map((doc) => doc.nama_berkas)
      : parseRevisionDocuments(status.catatan_berkas);

  // Resolve accepted school — from nested object OR flat fields
  const namaSekolahDiterima = status.sekolah?.nama_sekolah || status.sekolah_diterima || "";
  const jalurDiterima = status.sekolah?.jalur || status.jalur_diterima || "";
  const idsekolahDiterima = status.sekolah?.idsekolah;

  // Figure out which choice was accepted
  const acceptedIsChoice2 = isLulus && idsekolahDiterima != null && status.idsekolah2 != null && idsekolahDiterima === status.idsekolah2;
  const hasSekolahInfo = namaSekolahDiterima !== "";

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12 px-4 sm:px-0">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-slate-500 hover:text-slate-800 transition-colors font-medium text-sm"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Dashboard
      </button>

      {/* Status Banner */}
      <div className="text-center space-y-3 py-4">
        {isLulus ? (
          <div className="animate-in zoom-in duration-500">
            <div className="h-20 w-20 sm:h-24 sm:w-24 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center mx-auto shadow-xl shadow-orange-500/30 mb-4 sm:mb-6">
              <Trophy className="h-10 w-10 sm:h-12 sm:w-12 text-white" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight mb-2">SELAMAT!</h1>
            <p className="text-base sm:text-xl text-slate-600 dark:text-slate-300 font-medium max-w-lg mx-auto">
              Ananda <span className="font-bold text-slate-900 dark:text-white">{status.nama_lengkap}</span> dinyatakan{" "}
              <span className="text-green-600 font-bold">DITERIMA</span>.
            </p>
          </div>
        ) : isDitolak ? (
          <div className="animate-in zoom-in duration-500">
            <div className="h-20 w-20 sm:h-24 sm:w-24 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
              <Frown className="h-10 w-10 sm:h-12 sm:w-12 text-slate-400" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight mb-2">MOHON MAAF</h1>
            <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
              Ananda <span className="font-bold text-slate-900 dark:text-white">{status.nama_lengkap}</span> belum berhasil lolos seleksi pada tahap ini.
            </p>
          </div>
        ) : (
          <div className="animate-in zoom-in duration-500 py-8">
            <div className="h-16 w-16 sm:h-20 sm:w-20 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6 animate-pulse">
              <Info className="h-8 w-8 sm:h-10 sm:w-10 text-blue-500" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mb-2">PENGUMUMAN BELUM DIBUKA</h1>
            <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Hasil seleksi SPMB belum diumumkan. Silakan cek kembali secara berkala sesuai jadwal.
            </p>
          </div>
        )}
      </div>

      {/* Detail Penerimaan - only if accepted */}
      {isLulus && hasSekolahInfo && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-[24px] overflow-hidden shadow-xl border border-slate-100 dark:border-slate-800">
          <div className="h-2 bg-gradient-to-r from-green-500 to-emerald-500"></div>
          <div className="p-5 sm:p-8">
            <h3 className="text-xs sm:text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Detail Penerimaan</h3>

            {acceptedIsChoice2 && (
              <div className="mb-4 flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl text-xs text-amber-700 dark:text-amber-400">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <span>Anda diterima di sekolah <b>pilihan kedua</b> karena kuota sekolah pilihan pertama sudah penuh.</span>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 sm:gap-8">
              <div>
                <div className="flex items-center gap-2 sm:gap-3 mb-1">
                  <div className="p-1.5 sm:p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400">
                    <Building2 className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">Sekolah Tujuan</p>
                </div>
                <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-white pl-8 sm:pl-[3.25rem]">{namaSekolahDiterima}</p>
              </div>
              <div>
                <div className="flex items-center gap-2 sm:gap-3 mb-1">
                  <div className="p-1.5 sm:p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg text-purple-600 dark:text-purple-400">
                    <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">Jalur Penerimaan</p>
                </div>
                <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-white pl-8 sm:pl-[3.25rem]">{jalurDiterima || "-"}</p>
              </div>
            </div>

            {/* Which choice badge */}
            <div className="mt-4 flex items-center gap-2 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${acceptedIsChoice2 ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/20 dark:border-indigo-700 dark:text-indigo-400' : 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-700 dark:text-blue-400'}`}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {acceptedIsChoice2 ? "Pilihan Kedua" : "Pilihan Pertama"}
              </span>
            </div>

            <div className="mt-5 sm:mt-8 pt-4 sm:pt-8 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 sm:gap-4">
              <Link
                href="/dashboard/cetak"
                className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-6 py-3 sm:py-4 rounded-xl font-bold shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                <Printer className="h-4 w-4 sm:h-5 sm:w-5" />
                Cetak Bukti Lulus
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Riwayat Sekolah Terdaftar (pilihan 1/2) */}
      {(status.idsekolah1 || status.idsekolah2) && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-[24px] overflow-hidden shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="p-5 sm:p-6">
            <h3 className="text-xs sm:text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">
              Sekolah Yang Didaftarkan
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {status.idsekolah1 && (
                <div className={`p-4 rounded-xl border-2 ${isLulus && idsekolahDiterima != null && idsekolahDiterima === status.idsekolah1 ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-900/10 dark:border-emerald-700" : "border-slate-100 bg-slate-50 dark:bg-slate-950/30 dark:border-slate-800"}`}>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                    Pilihan 1
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {status.nama_sekolah1 || `Sekolah #${status.idsekolah1}`}
                  </p>
                </div>
              )}
              {status.idsekolah2 && (
                <div className={`p-4 rounded-xl border-2 ${isLulus && idsekolahDiterima != null && idsekolahDiterima === status.idsekolah2 ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-900/10 dark:border-emerald-700" : "border-slate-100 bg-slate-50 dark:bg-slate-950/30 dark:border-slate-800"}`}>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                    Pilihan 2
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {status.nama_sekolah2 || `Sekolah #${status.idsekolah2}`}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* If accepted but no sekolah data from API yet */}
      {isLulus && !hasSekolahInfo && (
        <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-2xl p-5 text-center">
          <p className="text-green-700 dark:text-green-400 font-semibold text-sm">Status Anda: DITERIMA</p>
          <p className="text-green-600 dark:text-green-500 text-xs mt-1">Informasi detail sekolah akan segera tersedia.</p>
          <Link href="/dashboard/cetak" className="inline-flex items-center gap-2 mt-4 bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-lg shadow-green-500/20 transition-all">
            <Printer className="h-4 w-4" /> Cetak Bukti
          </Link>
        </div>
      )}

      {/* Info Daftar Ulang */}
      {isLulus && (
        <div className="bg-orange-50 dark:bg-orange-900/20 rounded-2xl p-5 sm:p-6 border border-orange-100 dark:border-orange-800/30 flex gap-3 sm:gap-4">
          <Info className="h-5 w-5 sm:h-6 sm:w-6 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
          <div className="space-y-1 sm:space-y-2">
            <h4 className="font-bold text-orange-900 dark:text-orange-100 text-sm sm:text-base">Informasi Daftar Ulang</h4>
            <p className="text-xs sm:text-sm text-orange-800 dark:text-orange-200 leading-relaxed">
              Silakan melapor ke sekolah tujuan dengan membawa <b>Bukti Tanda Lulus</b> (dicetak dari tombol di atas) dan dokumen persyaratan asli lainnya. Jadwal daftar ulang dapat dilihat pada menu Jadwal.
            </p>
          </div>
        </div>
      )}

      {(isDitolak || visibleRejectedNames.length > 0) && (
        <div className="bg-red-50 dark:bg-red-900/20 rounded-2xl p-5 sm:p-6 border border-red-100 dark:border-red-800/30">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 sm:h-6 sm:w-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="font-bold text-red-900 dark:text-red-100 text-sm sm:text-base">Dokumen Perlu Perbaikan</h4>
              <p className="mt-1 text-xs sm:text-sm text-red-800 dark:text-red-200 leading-relaxed">
                {status.catatan_berkas || "Ada dokumen yang ditolak dan harus diunggah ulang."}
              </p>

              {visibleRejectedNames.length > 0 && (
                <div className="mt-4 space-y-2">
                  {visibleRejectedNames.map((name, index) => (
                    <div key={`${name}-${index}`} className="rounded-xl border border-red-200 bg-white/80 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">{name}</p>
                          <p className="mt-1 text-xs text-slate-600">
                            {rejectedBerkas.find((doc) => doc.nama_berkas === name)?.catatan_admin?.trim() ||
                              "Dokumen perlu diperbaiki."}
                          </p>
                        </div>
                        <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-red-700">
                          Ditolak
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <Link
                href="/dashboard/berkas"
                className="inline-flex items-center gap-2 mt-4 bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-lg shadow-red-500/20 transition-all"
              >
                Perbaiki di Berkas
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
