"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Printer,
  ArrowLeft,
  Loader2,
  AlertCircle
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";

interface Profile {
  nama_lengkap: string;
  nik: string;
  nisn: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  jenis_kelamin: string;
  alamat: string;
  idagama: number;
}

interface Status {
  no_pendaftaran: string;
  created_at: string;
  idsekolah1?: number;
  idsekolah2?: number;
  nama_sekolah1?: string;
  nama_sekolah2?: string;
  complete_datadiri: number;
  complete_perwalian: number;
  complete_berkas: number;
  idjalur?: number;
  nama_jalur?: string;
  status_berkas?: string;
  catatan_berkas?: string;
  sekolah_diterima?: string;
  jalur_diterima?: string;
}

interface Sekolah {
  id: number;
  nama_sekolah: string;
}

interface Jalur {
  id: number;
  nama_jalur: string;
}

export default function CetakPage() {
  const { token, isAuthenticated, user } = useAuth();
  const { settings } = useSystemSettings();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [sekolahList, setSekolahList] = useState<Sekolah[]>([]);
  const [jalurList, setJalurList] = useState<Jalur[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const router = useRouter();

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchAllData = async () => {
      try {
        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
        const headers = { Authorization: `Bearer ${token}` };

        const jenjang = user?.jenjang || 'SMP';
        const [profileResp, statusResp, sekolahResp, jalurResp] = await Promise.all([
          fetch(`${baseUrl}/api/v1/peserta/profile`, { headers }),
          fetch(`${baseUrl}/api/v1/peserta/status`, { headers }),
          fetch(`${baseUrl}/api/v1/sekolah?jenjang=${jenjang}`, { headers }),
          fetch(`${baseUrl}/api/v1/info/jalur?jenjang=${jenjang}`, { headers })
        ]);

        if (profileResp.ok) {
          const data = await profileResp.json();
          setProfile(data.data);
        }
        if (statusResp.ok) {
          const data = await statusResp.json();
          setStatus(data.data);
        }
        if (sekolahResp.ok) {
          const data = await sekolahResp.json();
          setSekolahList(data.data || []);
        }
        if (jalurResp.ok) {
          const data = await jalurResp.json();
          setJalurList(data.data || []);
        }

      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (isAuthenticated && token && user) {
      fetchAllData();
    }
  }, [isAuthenticated, token, user]);

  const handlePrint = () => {
    if (profile && status) {
      const now = new Date();
      // Sanitize date/time for filename usage (replace / with - and : with .)
      const datePart = now.toLocaleDateString('id-ID').replace(/\//g, '-');
      const timePart = now.toLocaleTimeString('id-ID', { hour12: false }).replace(/:/g, '.');

      document.title = `${profile.nama_lengkap} - ${status.no_pendaftaran} - Dicetak pada ${datePart}, ${timePart}`;
    }
    window.print();
  };

  const getSekolahName = (id?: number, name?: string) => {
    if (name && name !== "" && name !== "-") return name;
    if (!id || id === 0) return "-";
    // @ts-ignore
    const found = sekolahList.find(s => s.id === id || s.sekolah_id === id);
    return found ? found.nama_sekolah : `Sekolah ID: ${id}`;
  };

  const getJalurName = (id?: number, name?: string) => {
    if (name && name !== "" && name !== "-") return name;
    if (!id) return "-";
    const found = jalurList.find(j => j.id === id || (j as any).idjalur === id);
    return found ? found.nama_jalur : `Jalur ID: ${id}`;
  };

  const getAgama = (id: number) => {
    const agamas = ["", "Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu", "Lainnya"];
    return agamas[id] || "-";
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  };

  const normalizedStatusBerkas = (status?.status_berkas || "")
    .toString()
    .trim()
    .toUpperCase();

  const isPrintBlocked =
    normalizedStatusBerkas === "" ||
    normalizedStatusBerkas === "PENDING" ||
    normalizedStatusBerkas === "MENUNGGU VERIFIKASI" ||
    normalizedStatusBerkas === "DALAM VERIFIKASI" ||
    normalizedStatusBerkas === "UNDER REVIEW";

  const blockedStatusLabel =
    normalizedStatusBerkas === "" ||
    normalizedStatusBerkas === "PENDING" ||
    normalizedStatusBerkas === "MENUNGGU VERIFIKASI" ||
    normalizedStatusBerkas === "UNDER REVIEW"
      ? "Dalam Verifikasi"
      : status?.status_berkas || "Dalam Verifikasi";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="text-slate-500 animate-pulse">Menyiapkan dokumen...</p>
        </div>
      </div>
    )
  }

  if (!profile || !status) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <AlertCircle className="h-12 w-12 text-red-500" />
        <p className="text-slate-600">Data tidak lengkap atau tidak ditemukan.</p>
        <button onClick={() => router.back()} className="text-blue-600 font-bold">Kembali</button>
      </div>
    )
  }

  if (isPrintBlocked) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-800 transition-colors font-medium text-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-900/40 shadow-sm overflow-hidden">
          <div className="border-b border-amber-100 dark:border-amber-900/30 bg-amber-50 dark:bg-amber-950/30 px-6 py-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 text-amber-600" />
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Dokumen Cetak Belum Tersedia
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Bukti pendaftaran belum dapat dibuka karena data Anda masih dalam proses verifikasi.
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 py-6 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Status Saat Ini
              </div>
              <div className="mt-2 text-base font-bold text-amber-700 dark:text-amber-300">
                {blockedStatusLabel}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
                Silakan tunggu sampai verifikasi selesai. Halaman cetak akan otomatis dapat dibuka
                setelah status pendaftaran Anda tidak lagi <span className="font-semibold">dalam verifikasi</span>.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/dashboard/status"
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 transition-colors"
              >
                Lihat Status Pendaftaran
              </Link>
              <button
                onClick={() => router.back()}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Kembali
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto pb-12 px-4 sm:px-0 print:max-w-none print:mx-0 print:w-full print:p-0">
      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 0mm;
          }
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
            background: white;
            margin: 0;
            padding: 0;
          }
          html, body {
            height: 100%;
            overflow: hidden;
          }
        }
      `}</style>


      <div className="print:hidden mb-6 space-y-4">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-slate-500 hover:text-slate-800 transition-colors font-medium text-sm"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali
        </button>

        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-[24px] p-5 sm:p-6 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white">Bukti Pendaftaran</h1>
            <p className="text-sm text-slate-500">Pratinjau tanda bukti pendaftaran resmi.</p>
          </div>
          <div className="flex gap-3 w-full sm:w-auto">
            <button
              onClick={handlePrint}
              className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-700 text-white px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl font-bold shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 text-sm sm:text-base"
            >
              <Printer className="h-4 w-4 sm:h-5 sm:w-5" />
              Cetak / PDF
            </button>
          </div>
        </div>
      </div>

      {/* Printable Area - STRICT A4 DIMENSIONS */}
      <div className="bg-white text-black p-10 md:p-12 shadow-2xl mx-auto max-w-[210mm] min-h-[297mm] flex flex-col relative print:shadow-none print:m-0 print:p-[20mm] print:w-[210mm] print:h-[297mm] print:overflow-hidden print:rounded-none">

        {/* Header Surat */}
        <div className="flex items-center gap-6 border-b-4 border-double border-black pb-4 mb-6">
          <div className="h-24 w-24 flex items-center justify-center shrink-0">
            {settings?.navbar_logo ? (
              <img src={settings.navbar_logo} alt="Logo" className="h-full w-full object-contain" />
            ) : (
              <div className="h-20 w-20 bg-gray-100 flex items-center justify-center border border-gray-300">
                <span className="text-[10px] text-center font-bold">LOGO<br />PEMDA</span>
              </div>
            )}
          </div>
          <div className="flex-1 text-center">
            <h2 className="text-lg font-serif font-bold uppercase tracking-widest mb-1">Pemerintah Kota Batam</h2>
            <h1 className="text-xl font-serif font-black uppercase mb-1">Dinas Pendidikan</h1>
            <p className="text-xs font-serif italic">Sistem Penerimaan Peserta Didik Baru (SPMB) Online 2025/2026</p>
          </div>
          <div className="h-20 w-20"></div>
        </div>

        <div className="text-center mb-6">
          <h2 className="text-lg font-bold underline decoration-2 underline-offset-4 uppercase">Tanda Bukti Pendaftaran</h2>
          <p className="font-mono mt-1 text-base">Nomor: <b>{status.no_pendaftaran}</b></p>
        </div>

        {/* Content */}
        <div className="space-y-4 font-serif leading-relaxed">

          {/* Data Peserta */}
          <div>
            <h3 className="font-bold border-b border-black mb-2 pb-1 uppercase text-xs">PENTING: Status Verifikasi</h3>
            <div className={`p-4 border-2 border-black mb-6 flex flex-col gap-2 ${(status.status_berkas === 'DITERIMA' || status.status_berkas === 'VERIFIED') ? 'bg-green-50' : status.status_berkas === 'DITOLAK' ? 'bg-red-50' : 'bg-yellow-50'}`}>
              <div className="flex justify-between items-center">
                <div className="text-xs uppercase font-bold">Status Verifikasi Berkas:</div>
                <div className="text-sm font-black underline uppercase">
                  {(status.status_berkas === 'DITERIMA' && !settings?.announcement_open) ? 'TERVERIFIKASI' : (status.status_berkas || "PENDING")}
                </div>
              </div>
              {status.catatan_berkas && (
                <div className="text-[10px] italic border-t border-black/20 pt-1 mt-1">
                  <b>Catatan Admin:</b> {status.catatan_berkas}
                </div>
              )}
            </div>
          </div>

          <h3 className="font-bold border-b border-black mb-2 pb-1 uppercase text-xs">A. Data Peserta Didik</h3>
          <table className="w-full text-xs">
            <tbody>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 w-[190px] font-bold align-top">Nama Lengkap</td>
                <td className="py-1.5 align-top">: {profile.nama_lengkap}</td>
              </tr>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 font-bold align-top">NIK</td>
                <td className="py-1.5 align-top">: {profile.nik}</td>
              </tr>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 font-bold align-top">NISN</td>
                <td className="py-1.5 align-top">: {profile.nisn || "-"}</td>
              </tr>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 font-bold align-top">Tempat, Tanggal Lahir</td>
                <td className="py-1.5 align-top">: {profile.tempat_lahir}, {formatDate(profile.tanggal_lahir)}</td>
              </tr>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 font-bold align-top">Jenis Kelamin</td>
                <td className="py-1.5 align-top">: {profile.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}</td>
              </tr>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 font-bold align-top">Agama</td>
                <td className="py-1.5 align-top">: {getAgama(profile.idagama)}</td>
              </tr>
              <tr>
                <td className="py-1.5 font-bold align-top">Alamat</td>
                <td className="py-1.5 align-top">: {profile.alamat}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Pilihan Sekolah */}
        <div>
          <h3 className="font-bold border-b border-black mb-2 pb-1 uppercase text-xs">B. Pilihan Sekolah</h3>
          <table className="w-full text-xs">
            <tbody>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 w-[190px] font-bold align-top">Jalur Pendaftaran</td>
                <td className="py-1.5 align-top">: {getJalurName(status.idjalur, status.nama_jalur)}</td>
              </tr>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 font-bold align-top">Pilihan 1</td>
                <td className="py-1.5 align-top">: {getSekolahName(status.idsekolah1, status.nama_sekolah1)}</td>
              </tr>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 font-bold align-top">Pilihan 2</td>
                <td className="py-1.5 align-top">: {getSekolahName(status.idsekolah2, status.nama_sekolah2)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Status Kelengkapan */}
        <div>
          <h3 className="font-bold border-b border-black mb-2 pb-1 uppercase text-xs">C. Status Kelengkapan</h3>
          <table className="w-full text-xs">
            <tbody>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 w-[190px] font-bold align-top">Data Diri</td>
                <td className="py-1.5 align-top">: {status.complete_datadiri ? "LENGKAP" : "BELUM LENGKAP"}</td>
              </tr>
              <tr className="border-b border-dashed border-gray-300">
                <td className="py-1.5 font-bold align-top">Data Orang Tua / Wali</td>
                <td className="py-1.5 align-top">: {status.complete_perwalian ? "LENGKAP" : "BELUM LENGKAP"}</td>
              </tr>
              <tr>
                <td className="py-1.5 font-bold align-top">Unggah Berkas</td>
                <td className="py-1.5 align-top">: {status.complete_berkas ? "LENGKAP" : "BELUM LENGKAP"}</td>
              </tr>
            </tbody>
          </table>
          {/* Informasi Penerimaan (Hanya jika DITERIMA dan Pengumuman Buka) */}
          {status.status_berkas === 'DITERIMA' && settings?.announcement_open && (
            <div>
              <h3 className="font-bold border-b border-black mb-2 pb-1 uppercase text-xs">D. HASIL SELEKSI (DINYATAKAN LULUS)</h3>
              <div className="p-4 border-2 border-green-600 bg-green-50 mb-2">
                <table className="w-full text-xs">
                  <tbody>
                    <tr className="border-b border-dashed border-green-300">
                      <td className="py-1.5 w-[190px] font-bold align-top">Sekolah Penerima</td>
                      <td className="py-1.5 align-top font-black">: {status.sekolah_diterima}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 font-bold align-top">Jalur Penerimaan</td>
                      <td className="py-1.5 align-top font-black">: {status.jalur_diterima}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] italic text-slate-500">
                * Ananda dinyatakan lulus seleksi dan berhak melanjutkan ke tahap daftar ulang di sekolah tersebut.
              </p>
            </div>
          )}
        </div>

        {/* Footer: QR & Tanda Tangan - Pushed to bottom */}
        <div className="mt-auto pt-2 flex justify-between items-end">

          {/* QR Code */}
          <div className="shrink-0">
            <div className="border border-black p-1 bg-white">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(
                  `SPMB-BATAM|${status.no_pendaftaran}|${profile.nama_lengkap}|${profile.nik}`
                )}`}
                alt="QR Code Validasi"
                className="h-24 w-24"
              />
            </div>
            <p className="text-[8px] font-mono mt-1 text-center uppercase">Scan untuk Validasi</p>
          </div>

          {/* Tanda Tangan */}
          <div className="text-center w-64">
            <p className="mb-1 font-serif">Batam, {formatDate(new Date().toISOString())}</p>
            <p className="mb-12 font-serif text-sm">Orang Tua / Wali Peserta,</p>

            <p className="font-bold border-b border-black inline-block min-w-[150px]"></p>
            <p className="text-xs mt-1">Tanda Tangan & Nama Jelas</p>
          </div>
        </div>

        <div className="text-center text-[10px] text-gray-500 font-mono mt-4">
          {status.no_pendaftaran} - Dicetak pada {new Date().toLocaleString('id-ID')}
        </div>
      </div>
    </div>
  );
}
