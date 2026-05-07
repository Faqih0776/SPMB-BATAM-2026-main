"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import PrestasiReadonlyView from "@/components/shared/PrestasiReadonlyView";
import {
  buildPrestasiSummaryRows,
  calculatePrestasiTotal,
  isSelectionEnabled,
} from "@/lib/prestasi-summary";
import { getRegistrationStepState } from "@/lib/registration-steps";
import { socketClient } from "@/lib/socket";
import {
  ClipboardCheck,
  User,
  Users,
  FileCheck,
  School,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  Printer,
  Building2,
  GraduationCap,
  Trophy,
  Calendar,
  Info as InfoIcon,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";

interface SekolahDiterima {
  idsekolah: number;
  nama_sekolah: string;
  jalur: string;
}

interface StatusResponse {
  idps: number;
  no_pendaftaran: string;
  nama_lengkap: string;
  jenjang: string;
  status_berkas: string;
  catatan_berkas?: string;
  status_biodata?: string;
  alasan_biodata?: string | null;
  status_orang_tua?: string;
  alasan_orang_tua?: string | null;
  status_alamat?: string;
  alasan_alamat?: string | null;
  pengumuman_terbuka?: boolean;
  complete_datadiri: number;
  complete_perwalian: number;
  complete_berkas: number;
  academic_selected?: boolean;
  non_academic_selected?: boolean;
  rapor_band?: string;
  idsekolah1?: number;
  idsekolah2?: number;
  idsekolah3?: number;
  nama_sekolah1?: string;
  nama_sekolah2?: string;
  nama_sekolah3?: string;
  nama_jalur?: string;
  self_konfirmation: number;
  sekolah?: SekolahDiterima;
  tanggal_kelulusan?: string;
  tanggal_diterima?: string;
  tanggal_ditolak?: string;
  keterangan?: string;
  nilai_rapor_avg?: number;
  skor_akademik?: number;
  skor_non_akademik?: number;
  skor_tka?: number;
  skor_osis?: number;
  skor_pramuka?: number;
  total_skor_prestasi?: number;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  jenis_prestasi?: string;
  kategori_prestasi?: string;
  kategori_tka?: string;
  prestasi_items?: PrestasiDocItem[];
  prestasi_doc_statuses?: Array<{
    client_id?: string | null;
    id?: number | null;
    status?: string;
    section?: string | null;
    group_key?: string | null;
    sekolah_verified?: boolean;
    dinas_verified?: boolean;
    super_admin_verified?: boolean;
    item_name?: string | null;
    nama?: string | null;
    original_filename?: string | null;
    sekolah_notes?: string | null;
    dinas_notes?: string | null;
    super_admin_notes?: string | null;
    catatan?: string | null;
    nilai?: number | null;
    value?: number | null;
    sekolah_selected_value?: number | null;
    jenis_prestasi?: string | null;
    tingkat_prestasi?: string | null;
    jenis_juara?: string | null;
    kategori_prestasi?: string | null;
    kategori_tka?: string | null;
  }>;
}

interface RejectedBerkasItem {
  id_berkas: number;
  nama_berkas: string;
  status: string;
  catatan_admin?: string;
}

interface MyRankingResponse {
  sekolah_id?: number;
  nama_sekolah: string;
  jalur?: string;
  nama_jalur?: string;
  ranking: number;
  total_pendaftar?: number;
  total?: number;
  kuota: number;
  status_ranking: string;
  jarak_km: number;
  jarak_display: string;
  pilihan?: number;
  is_distance_based?: boolean;
}

interface SiteSettings {
  announcement_open?: boolean;
}

interface PrestasiDocItem {
  client_id?: string;
  id?: number;
  status?: string;
  section?: string;
  group_key?: string;
  sekolah_verified?: boolean;
  dinas_verified?: boolean;
  super_admin_verified?: boolean;
  item_name?: string;
  nama?: string;
  file_url?: string;
  original_filename?: string;
  uploaded_at?: string;
  created_at?: string;
  updated_at?: string;
  catatan?: string;
  sekolah_notes?: string;
  dinas_notes?: string;
  super_admin_notes?: string;
  nilai?: number;
  value?: number;
  sekolah_selected_value?: number;
  jenis_prestasi?: string;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  kategori_prestasi?: string;
  kategori_tka?: string;
}

function pickFirst(...values: any[]) {
  for (const value of values) {
    if (value !== null && value !== undefined && value !== "") return value;
  }
  return "";
}

function normalizeText(value?: any): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function isMeaningfulValue(value: any) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed !== "" && trimmed !== "0000-00-00 00:00:00";
  }
  return true;
}

function pickFirstDate(...values: any[]) {
  for (const value of values) {
    if (!isMeaningfulValue(value)) continue;
    if (String(value).trim() === "0000-00-00 00:00:00") continue;
    return value;
  }
  return "";
}

function computePrestasiDocValue(doc: any) {
  const nilai = Number(
    pickFirst(doc?.nilai, doc?.value, doc?.sekolah_selected_value, 0),
  );
  if (Number.isFinite(nilai) && nilai > 0) return nilai;

  const namaDokumen = String(
    pickFirst(doc?.item_name, doc?.nama, doc?.original_filename, ""),
  ).toLowerCase();
  if (
    namaDokumen.includes("osis") ||
    namaDokumen.includes("osim") ||
    namaDokumen.includes("mpk") ||
    namaDokumen.includes("bes") ||
    namaDokumen.includes("pramuka")
  ) {
    return 30;
  }

  const kategoriTka = String(
    pickFirst(doc?.kategori_tka, doc?.kategoriTka, ""),
  ).toLowerCase();
  if (kategoriTka.includes("istimewa")) return 70;
  if (kategoriTka.includes("baik")) return 60;

  const jenisPrestasi = String(
    pickFirst(doc?.jenis_prestasi, doc?.jenisPrestasi, ""),
  ).toLowerCase();
  const tingkatPrestasi = String(
    pickFirst(doc?.tingkat_prestasi, doc?.tingkatPrestasi, ""),
  ).toLowerCase();
  const jenisJuara = String(pickFirst(doc?.jenis_juara, doc?.jenisJuara, ""))
    .toLowerCase()
    .replace(/\s+/g, "_");
  const kategoriPrestasi = String(
    pickFirst(doc?.kategori_prestasi, doc?.kategoriPrestasi, ""),
  ).toLowerCase();

  if (!tingkatPrestasi || !jenisJuara) return 0;

  const isInternasional = tingkatPrestasi.includes("internasional");
  const isNasional = tingkatPrestasi.includes("nasional");
  const isProvinsi = tingkatPrestasi.includes("provinsi");
  const isRegional = tingkatPrestasi.includes("regional");
  const isKota =
    tingkatPrestasi.includes("kota") || tingkatPrestasi.includes("kabupaten");
  const isBeregu = kategoriPrestasi.includes("beregu");
  const isMassal =
    kategoriPrestasi.includes("masal") || kategoriPrestasi.includes("massal");

  const scoreTable = {
    international: {
      juara_1: { perorangan: 100, beregu: 95, masal: 90 },
      juara_2: { perorangan: 95, beregu: 90, masal: 85 },
      juara_3: { perorangan: 90, beregu: 85, masal: 80 },
    },
    nasional: {
      juara_1: { perorangan: 85, beregu: 80, masal: 75 },
      juara_2: { perorangan: 80, beregu: 75, masal: 70 },
      juara_3: { perorangan: 75, beregu: 70, masal: 65 },
    },
    regional: {
      juara_1: { perorangan: 70, beregu: 65, masal: 60 },
      juara_2: { perorangan: 65, beregu: 60, masal: 55 },
      juara_3: { perorangan: 60, beregu: 55, masal: 50 },
    },
    provinsi: {
      juara_1: { perorangan: 55, beregu: 50, masal: 45 },
      juara_2: { perorangan: 50, beregu: 45, masal: 40 },
      juara_3: { perorangan: 45, beregu: 40, masal: 35 },
    },
    kota: {
      juara_1: { perorangan: 40, beregu: 35, masal: 30 },
      juara_2: { perorangan: 35, beregu: 30, masal: 25 },
      juara_3: { perorangan: 30, beregu: 25, masal: 20 },
    },
  } as const;

  const levelKey = isInternasional
    ? "international"
    : isNasional
      ? "nasional"
      : isProvinsi
        ? "provinsi"
        : isRegional
          ? "regional"
          : isKota
            ? "kota"
            : "";
  if (!levelKey) return 0;

  const juaraKey = jenisJuara.includes("1")
    ? "juara_1"
    : jenisJuara.includes("2")
      ? "juara_2"
      : jenisJuara.includes("3")
        ? "juara_3"
        : "";
  if (!juaraKey) return 0;

  const sizeKey = isBeregu ? "beregu" : isMassal ? "masal" : "perorangan";
  const byLevel = (scoreTable as any)[levelKey];
  return Number(byLevel?.[juaraKey]?.[sizeKey] || 0);
}

function getRaporScore(avg: number): number {
  if (avg >= 97) return 70;
  if (avg >= 94) return 60;
  if (avg >= 91) return 50;
  if (avg >= 88) return 40;
  if (avg >= 85) return 30;
  return 0;
}

function isNonAcademicDoc(doc: any): boolean {
  const name = normalizeText(pickFirst(doc?.item_name, doc?.nama, doc?.original_filename, ""));
  const section = normalizeText(doc?.section);
  const jenis = normalizeText(doc?.jenis_prestasi);
  return (
    name.includes("osis") ||
    name.includes("osim") ||
    name.includes("mpk") ||
    name.includes("bes") ||
    name.includes("pramuka") ||
    section === "olahraga_seni" ||
    jenis.includes("non")
  );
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

function isPendingReverification(
  doc: { status?: string; catatan_admin?: string } | null | undefined,
): boolean {
  if (!doc) return false;
  const status = String(doc.status || "").toUpperCase();
  return (
    status === "PENDING" && Boolean(String(doc.catatan_admin || "").trim())
  );
}

function normalizeDocName(value?: string | null): string {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function normalizePrestasiSignatureValue(value?: string | number | boolean | null): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9\/\-\s]/g, "");
}

function normalizeStatus(value?: string | null): string {
  return String(value || "")
    .trim()
    .toUpperCase();
}

function getPrestasiDocName(doc: PrestasiDocItem): string {
  return String(
    pickFirst(
      doc.item_name,
      doc.nama,
      doc.original_filename,
      "Dokumen Prestasi",
    ),
  ).trim();
}

function getPrestasiRejectReason(doc: PrestasiDocItem): string {
  const isVerified = Boolean(
    doc.sekolah_verified || doc.dinas_verified || doc.super_admin_verified,
  );
  if (isVerified) return "";

  return String(
    pickFirst(
      doc.sekolah_notes,
      doc.dinas_notes,
      doc.super_admin_notes,
      doc.catatan,
      "",
    ),
  ).trim();
}

function isPrestasiRejected(doc: PrestasiDocItem): boolean {
  return getPrestasiRejectReason(doc).length > 0;
}

function buildPrestasiDocSignature(doc: PrestasiDocItem): string {
  return [
    doc.client_id,
    doc.section,
    doc.group_key,
    doc.item_name || doc.nama || doc.original_filename,
    doc.jenis_prestasi || (doc as any).jenisPrestasi,
    doc.tingkat_prestasi || (doc as any).tingkatPrestasi,
    doc.jenis_juara || (doc as any).jenisJuara,
    doc.kategori_prestasi || (doc as any).kategoriPrestasi,
    doc.kategori_tka || (doc as any).kategoriTka,
  ]
    .map(normalizePrestasiSignatureValue)
    .filter(Boolean)
    .join("|");
}

function dedupePrestasiDocs<T extends { client_id?: string; id?: number; item_name?: string; nama?: string; original_filename?: string }>(
  docs: T[],
): T[] {
  const seen = new Set<string>();
  return docs.filter((doc) => {
    const key =
      buildPrestasiDocSignature(doc as PrestasiDocItem) ||
      String(doc.client_id || "").trim() ||
      (doc.id ? `id:${doc.id}` : "") ||
      String(doc.item_name || doc.nama || doc.original_filename || "").trim();
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function StatusPage() {
  const { token, isAuthenticated } = useAuth();
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [prestasiDocs, setPrestasiDocs] = useState<PrestasiDocItem[]>([]);
  const [rejectedBerkas, setRejectedBerkas] = useState<RejectedBerkasItem[]>(
    [],
  );
  const [pendingReverificationBerkas, setPendingReverificationBerkas] =
    useState<RejectedBerkasItem[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activePrestasiDoc, setActivePrestasiDoc] = useState<any>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/status`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (response.ok) {
          const result = await response.json();
          setStatus(result.data);
        }
      } catch (error) {
        console.error("Error fetching status:", error);
      }
    };

    const fetchPrestasiDocs = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/prestasi/docs`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (response.ok) {
          const result = await response.json();
          setPrestasiDocs(Array.isArray(result.data) ? result.data : []);
        }
      } catch (error) {
        console.error("Error fetching prestasi docs:", error);
      }
    };

    const fetchRejectedBerkas = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/peserta/berkas/dynamic`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (response.ok) {
          const result = await response.json();
          const list = Array.isArray(result.data) ? result.data : [];
          setRejectedBerkas(
            list
              .filter((doc: any) => {
                const normalized = String(doc.status || "").toUpperCase();
                return (
                  normalized === "REJECTED" ||
                  normalized === "DITOLAK" ||
                  normalized === "REVISI"
                );
              })
              .map((doc: any) => ({
                id_berkas: doc.id_berkas,
                nama_berkas:
                  doc.master_berkas?.nama_berkas ||
                  doc.nama_berkas ||
                  `Berkas #${doc.id_berkas}`,
                status: String(doc.status || ""),
                catatan_admin: doc.catatan_admin || "",
              })),
          );
          setPendingReverificationBerkas(
            list
              .filter((doc: any) => isPendingReverification(doc))
              .map((doc: any) => ({
                id_berkas: doc.id_berkas,
                nama_berkas:
                  doc.master_berkas?.nama_berkas ||
                  doc.nama_berkas ||
                  `Berkas #${doc.id_berkas}`,
                status: String(doc.status || ""),
                catatan_admin: doc.catatan_admin || "",
              })),
          );
        }
      } catch (error) {
        console.error("Error fetching rejected berkas:", error);
      }
    };

    const fetchPublicInfo = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/info/settings`,
        );
        if (response.ok) {
          const d = await response.json();
          if (d.data)
            setSiteSettings({
              announcement_open: d.data.announcement_open === true,
            });
        }
      } catch (e) {
        console.error("Gagal fetch settings:", e);
      }
    };

    if (isAuthenticated && token) {
      Promise.all([
        fetchStatus(),
        fetchPrestasiDocs(),
        fetchRejectedBerkas(),
        fetchPublicInfo(),
      ]).finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (!isAuthenticated || !token) return;

    socketClient?.connect();
    const refresh = () => {
      window.location.reload();
    };

    const unsubVerification = socketClient?.subscribe(
      "VERIFICATION_UPDATED",
      refresh,
    );
    const unsubPrestasi = socketClient?.subscribe(
      "PRESTASI_RECALCULATED",
      refresh,
    );

    return () => {
      unsubVerification?.();
      unsubPrestasi?.();
    };
  }, [isAuthenticated, token]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
          <p className="text-slate-500 animate-pulse text-center">
            Memuat status pendaftaran...
          </p>
        </div>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4">
        <AlertTriangle className="h-12 w-12 text-yellow-500" />
        <p className="text-slate-600 text-center">
          Data pendaftaran tidak ditemukan.
        </p>
      </div>
    );
  }

  const stepState = getRegistrationStepState(status);
  const progress = Math.round(stepState.progressPercent);
  const visibleRejectedNames =
    rejectedBerkas.length > 0
      ? rejectedBerkas.map((doc) => doc.nama_berkas)
      : parseRevisionDocuments(status.catatan_berkas);
  const rejectedPrestasiDocs = dedupePrestasiDocs(
    prestasiDocs
      .map((doc) => ({
        ...doc,
        display_name: getPrestasiDocName(doc),
        reject_reason: getPrestasiRejectReason(doc),
      }))
      .filter(
        (doc) =>
          doc.display_name &&
          isPrestasiRejected(doc) &&
          !/ditolak|revisi/i.test(String(doc.status || "")),
      ),
  );
  const hasRejectedPrestasiDocs = rejectedPrestasiDocs.length > 0;
  const pendingReverificationNames =
    pendingReverificationBerkas.length > 0
      ? pendingReverificationBerkas.map((doc) => doc.nama_berkas)
      : [];
  const pendingNameSet = new Set(
    pendingReverificationNames.map((name) => normalizeDocName(name)),
  );
  const filteredRejectedNames = visibleRejectedNames.filter(
    (name) => !pendingNameSet.has(normalizeDocName(name)),
  );
  const isAllComplete =
    stepState.dataDiriDone &&
    stepState.jalurDone &&
    stepState.sekolahDone &&
    stepState.perwalianDone &&
    stepState.berkasDone;
  const isVerified =
    normalizeStatus(status.status_berkas) === "TERVERIFIKASI" ||
    normalizeStatus(status.status_berkas) === "DITERIMA";
  const pengumumanTerbuka =
    status.pengumuman_terbuka ?? siteSettings?.announcement_open ?? false;
  const isDiterimaFinal =
    normalizeStatus(status.status_berkas) === "DITERIMA" &&
    Boolean(pengumumanTerbuka);
  const isDitolak =
    normalizeStatus(status.status_berkas) === "DITOLAK" ||
    normalizeStatus(status.status_berkas) === "REVISI";
  const isPrestasiJalur = /prestasi|akademik/i.test(status.nama_jalur || "");
  const prestasiDocValues = prestasiDocs
    .map((doc) => ({
      ...doc,
      computed_value: getPrestasiRejectReason(doc)
        ? 0
        : computePrestasiDocValue(doc),
      uploaded_at: pickFirstDate(
        doc.uploaded_at,
        doc.updated_at,
        doc.created_at,
      ),
      note: pickFirst(
        doc.catatan,
        doc.sekolah_notes,
        doc.dinas_notes,
        doc.super_admin_notes,
      ),
      display_name: pickFirst(
        doc.item_name,
        doc.nama,
        doc.original_filename,
        "Dokumen Prestasi",
      ),
    }))
    .filter((doc) => Boolean(doc.display_name));
  const prestasiSummaryRows = buildPrestasiSummaryRows({
    academic_selected: status.academic_selected,
    non_academic_selected: status.non_academic_selected,
    tka_selected: (status as any)?.tka_selected,
    osis_selected: (status as any)?.osis_selected,
    pramuka_selected: (status as any)?.pramuka_selected,
    nilai_rapor_avg: status.nilai_rapor_avg,
    rapor_band: status.rapor_band,
    skor_akademik: status.skor_akademik,
    skor_non_akademik: status.skor_non_akademik,
    skor_tka: status.skor_tka,
    total_skor_prestasi: status.total_skor_prestasi,
    jenis_prestasi: status.jenis_prestasi,
    tingkat_prestasi: status.tingkat_prestasi,
    jenis_juara: status.jenis_juara,
    kategori_prestasi: status.kategori_prestasi,
    kategori_tka: status.kategori_tka,
    skor_osis: (status as any).skor_osis,
    skor_pramuka: (status as any).skor_pramuka,
    prestasi_items: prestasiDocs,
  });
  const visibleSummaryRows = prestasiSummaryRows.filter((row) => row.isSelected);
  const raporRow = visibleSummaryRows.find((row) => row.kind === "rapor");
  const tkaRow = visibleSummaryRows.find((row) => row.kind === "tka");
  const nonAcademicRows = visibleSummaryRows.filter(
    (row) => row.kind === "non_academic" || row.kind === "other",
  );
  const showAcademic = isSelectionEnabled(status.academic_selected);
  const showNonAcademic = isSelectionEnabled(status.non_academic_selected);

  const prestasiAverage = status.nilai_rapor_avg || 0;
  const effectiveSkorAkademik = showAcademic ? (
    status.skor_akademik || raporRow?.value || getRaporScore(Number(prestasiAverage || 0))
  ) : 0;
  
  const osisRow = nonAcademicRows.find(r => r.kind === "osis");
  const pramukaRow = nonAcademicRows.find(r => r.kind === "pramuka");
  const pureNonAcademicRows = nonAcademicRows.filter(r => r.kind !== "osis" && r.kind !== "pramuka");

  const effectiveSkorOSIS = showNonAcademic ? ((status as any).skor_osis || osisRow?.value || 0) : 0;
  const effectiveSkorPramuka = showNonAcademic ? ((status as any).skor_pramuka || pramukaRow?.value || 0) : 0;

  const effectiveSkorNonAkademik = showNonAcademic
    ? pureNonAcademicRows.reduce((sum, row) => sum + Number(row.value || 0), 0)
    : 0;
  const effectiveSkorTKA = showAcademic ? (Math.max(status.skor_tka || 0, tkaRow?.value || 0)) : 0;
  const totalSkorPrestasi = calculatePrestasiTotal(visibleSummaryRows);
  const jenisPrestasiText = status.jenis_prestasi || "-";
  const kategoriPrestasiText = status.kategori_prestasi || "-";
  const tingkatJuaraText =
    [status.tingkat_prestasi, status.jenis_juara].filter(Boolean).join(" / ") ||
    "-";
  const hasPrestasiData = isPrestasiJalur;

  const getStatusBadge = (statusStr: string) => {
    switch (statusStr?.toUpperCase()) {
      case "DITERIMA":
        if (pengumumanTerbuka) {
          return (
            <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold border border-green-200 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" /> Lulus Seleksi
            </span>
          );
        }
        return (
          <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold border border-emerald-200 flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Berkas Terverifikasi
          </span>
        );
      case "TERVERIFIKASI":
        return (
          <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold border border-emerald-200 flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Berkas Terverifikasi
          </span>
        );
      case "DITOLAK":
      case "REVISI":
        return (
          <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold border border-red-200 flex items-center gap-1">
            <XCircle className="h-3 w-3" /> Ditolak / Perlu Perbaikan
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-bold border border-yellow-200 flex items-center gap-1">
            <Clock className="h-3 w-3" /> Dalam Verifikasi
          </span>
        );
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 px-4 sm:px-0">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-[2rem] bg-gradient-to-br from-emerald-600 to-teal-600 p-6 sm:p-8 text-white shadow-xl shadow-emerald-900/10">
        <div className="relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md">
                  <ClipboardCheck className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                  Status Pendaftaran
                </h1>
              </div>
              <p className="text-emerald-100 text-sm sm:text-base max-w-xl">
                Pantau kelengkapan data dan status verifikasi berkas Anda.
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-3 sm:p-4 border border-white/20 shrink-0">
              <p className="text-xs text-emerald-100 font-medium mb-1">
                No. Pendaftaran
              </p>
              <p className="text-base sm:text-xl font-mono font-bold tracking-wide">
                {status.no_pendaftaran || "BELUM ADA"}
              </p>
            </div>
          </div>
        </div>
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white/10 blur-3xl"></div>
        <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 rounded-full bg-black/10 blur-3xl"></div>
      </div>

      {/* VERIFIED/DITERIMA CARD */}
      {isVerified && (
        <div
          className={`bg-gradient-to-br transition-all border-2 rounded-2xl overflow-hidden shadow-lg animate-in fade-in slide-in-from-top-4 ${isDiterimaFinal ? "from-green-50 to-emerald-50 border-green-400" : "from-emerald-50 to-teal-50 border-emerald-400"}`}
        >
          <div
            className={`h-1.5 bg-gradient-to-r ${isDiterimaFinal ? "from-green-500 to-emerald-500" : "from-emerald-500 to-teal-500"}`}
          />
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`p-2.5 rounded-xl ${isDiterimaFinal ? "bg-green-100" : "bg-emerald-100"}`}
              >
                {isDiterimaFinal ? (
                  <Trophy className="h-6 w-6 text-green-600" />
                ) : (
                  <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                )}
              </div>
              <div>
                <p
                  className={`text-xs font-black uppercase tracking-widest ${isDiterimaFinal ? "text-green-600" : "text-emerald-600"}`}
                >
                  {isDiterimaFinal
                    ? "🎉 Selamat! Anda Lulus Seleksi"
                    : "✨ Berkas Anda Telah Terverifikasi"}
                </p>
                <p className="text-sm text-slate-600 leading-tight">
                  {isDiterimaFinal
                    ? "Silakan lanjutkan proses pendaftaran ulang sesuai jadwal."
                    : "Data Anda telah dinyatakan valid oleh tim verifikasi sekolah."}
                </p>
              </div>
            </div>
            {status.sekolah && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-xl p-4 border bg-white border-slate-100">
                  <div className="flex items-center gap-2 mb-1 text-slate-400">
                    <Building2 className="h-4 w-4" />
                    <p className="text-[10px] font-black uppercase tracking-widest">
                      Sekolah
                    </p>
                  </div>
                  <p className="text-base font-bold text-slate-900">
                    {status.sekolah.nama_sekolah}
                  </p>
                </div>
                <div className="rounded-xl p-4 border bg-white border-slate-100">
                  <div className="flex items-center gap-2 mb-1 text-slate-400">
                    <GraduationCap className="h-4 w-4" />
                    <p className="text-[10px] font-black uppercase tracking-widest">
                      Jalur
                    </p>
                  </div>
                  <p className="text-base font-bold text-slate-900">
                    {status.sekolah.jalur || "-"}
                  </p>
                </div>
              </div>
            )}
            <div className="mt-4 flex gap-3 flex-wrap">
              <Link
                href="/dashboard/cetak"
                className={`inline-flex items-center gap-2 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-lg transition-all ${isDiterimaFinal ? "bg-green-600 hover:bg-green-700 shadow-green-500/20" : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20"}`}
              >
                <Printer className="h-4 w-4" />{" "}
                {isDiterimaFinal
                  ? "Cetak Bukti Lulus"
                  : "Cetak Bukti Pendaftaran"}
              </Link>
            </div>
          </div>
        </div>
      )}

      {isPrestasiJalur && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-100">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">
                  Data Jalur Prestasi
                </h3>
                <p className="text-xs text-slate-500">
                  Nilai dan skor hanya berlaku untuk peserta jalur prestasi.
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
              {hasRejectedPrestasiDocs
                ? "Perlu Diperbaiki"
                : prestasiSummaryRows.some((row) => row.value > 0 || row.hasFile)
                  ? "Terisi"
                  : "Belum Upload"}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {showAcademic && (
              <>
                <PrestasiMetric
                  label="Rata-rata Rapor"
                  value={formatScore(prestasiAverage)}
                />
                <PrestasiMetric
                  label="Skor Akademik"
                  value={formatScore(effectiveSkorAkademik)}
                />
                <PrestasiMetric
                  label="Skor TKA"
                  value={formatScore(effectiveSkorTKA)}
                />
              </>
            )}
            {showNonAcademic && (
              <>
                <PrestasiMetric
                  label="Skor OSIS"
                  value={formatScore(effectiveSkorOSIS)}
                />
                <PrestasiMetric
                  label="Skor Pramuka"
                  value={formatScore(effectiveSkorPramuka)}
                />
                <PrestasiMetric
                  label="Skor Non Akademik"
                  value={formatScore(effectiveSkorNonAkademik)}
                />
              </>
            )}
            <div className="sm:col-span-2 lg:col-span-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1">
                Total Skor Prestasi
              </p>
              <p className="text-3xl font-black text-amber-800">
                {formatScore(totalSkorPrestasi)}
              </p>
              <div className="mt-3 grid sm:grid-cols-3 gap-2 text-xs text-amber-900">
                <span>
                  Jenis: <b>{jenisPrestasiText}</b>
                </span>
                <span>
                  Kategori: <b>{kategoriPrestasiText}</b>
                </span>
                <span>
                  Tingkat/Juara: <b>{tingkatJuaraText}</b>
                </span>
              </div>
              <div className="mt-4 rounded-xl border border-amber-200 bg-white/70 p-3">
                <p className="text-sm font-medium text-amber-900">
                  Data prestasi ini mengikuti isi prestasi peserta yang
                  tersimpan di sistem.
                </p>
              </div>
              <div className="mt-4">
                <PrestasiReadonlyView
                  source={status}
                  defaultExpandAll={true}
                  onPreviewDoc={(doc) => setActivePrestasiDoc(doc)}
                />
              </div>
            </div>
          </div>
        </div>
      )}


      {/* DITOLAK warning */}
      {isDitolak && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-5 sm:p-6 flex gap-4 animate-in fade-in slide-in-from-top-4">
          <AlertTriangle className="h-6 w-6 text-red-600 shrink-0" />
          <div>
            <h4 className="font-bold text-red-800 mb-1">
              Berkas Perlu Diperbaiki
            </h4>
            <p className="text-red-700 text-sm leading-relaxed">
              {status.catatan_berkas ||
                "Mohon periksa kembali berkas yang Anda upload."}
            </p>
            {status.tanggal_ditolak && (
              <p className="mt-2 text-xs font-bold text-red-500 italic">
                Batas waktu perbaikan:{" "}
                {new Date(status.tanggal_ditolak).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            )}
            <Link
              href="/dashboard/berkas"
              className="inline-block mt-3 text-sm font-bold text-red-700 underline hover:text-red-800"
            >
              Perbaiki Berkas Sekarang →
            </Link>
          </div>
        </div>
      )}

      {(normalizeStatus(status.status_biodata) === "REJECTED" ||
        normalizeStatus(status.status_orang_tua) === "REJECTED" ||
        normalizeStatus(status.status_alamat) === "REJECTED") && (
        <div className="bg-white rounded-2xl border border-red-200 shadow-sm p-5 sm:p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-xl bg-red-50 text-red-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">
                Data Perlu Diperbaiki
              </h4>
              <p className="text-sm text-slate-500">
                Alasan penolakan tiap bagian ditampilkan di bawah ini.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              {
                key: "biodata",
                title: "Data Diri",
                status: status.status_biodata,
                note: status.alasan_biodata,
                href: "/dashboard/data-diri",
              },
              {
                key: "orang_tua",
                title: "Orang Tua",
                status: status.status_orang_tua,
                note: status.alasan_orang_tua,
                href: "/dashboard/perwalian",
              },
              {
                key: "alamat",
                title: "Alamat",
                status: status.status_alamat,
                note: status.alasan_alamat,
                href: "/dashboard/data-diri",
              },
            ]
              .filter((item) => normalizeStatus(item.status) === "REJECTED")
              .map((item) => (
                <div
                  key={item.key}
                  className="rounded-xl border border-red-200 bg-red-50/60 p-4"
                >
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <p className="font-bold text-slate-900">{item.title}</p>
                    <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-red-700">
                      Ditolak
                    </span>
                  </div>
                  <p className="text-sm text-red-700 font-medium">
                    {item.note?.trim() || "Alasan penolakan belum diisi."}
                  </p>
                  <Link
                    href={item.href}
                    className="mt-3 inline-flex text-sm font-bold text-red-700 underline hover:text-red-800"
                  >
                    Perbaiki {item.title}
                  </Link>
                </div>
              ))}
          </div>
        </div>
      )}

      {filteredRejectedNames.length > 0 && (
        <div className="bg-white rounded-2xl border border-red-200 shadow-sm p-5 sm:p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-xl bg-red-50 text-red-600">
              <FileCheck className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">
                Dokumen Perlu Perbaikan
              </h4>
              <p className="text-sm text-slate-500">
                File berikut masih menunggu verifikasi ulang.
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {filteredRejectedNames.map((name: string, index: number) => (
              <div
                key={`${name}-${index}`}
                className="rounded-xl border border-red-100 bg-red-50/50 p-4"
              >
                <p className="font-semibold text-slate-900">{name}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {rejectedBerkas
                    .find((doc) => doc.nama_berkas === name)
                    ?.catatan_admin?.trim() ||
                    "Dokumen perlu diperbaiki dan diunggah ulang."}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {rejectedPrestasiDocs.length > 0 && (
        <div className="bg-white rounded-2xl border border-red-200 shadow-sm p-5 sm:p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-xl bg-red-50 text-red-600">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">
                Dokumen Prestasi Perlu Perbaikan
              </h4>
              <p className="text-sm text-slate-500">
                Berikut sertifikat prestasi yang perlu diperbaiki.
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {rejectedPrestasiDocs.map((doc: any, index: number) => (
              <div
                key={`${doc.client_id || doc.id || doc.display_name}-${index}`}
                className="rounded-xl border border-red-100 bg-red-50/50 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-slate-900">
                    {doc.display_name}
                  </p>
                  <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-red-700">
                    Perlu Perbaikan
                  </span>
                </div>
                <p className="mt-1 text-sm text-red-700">
                  {doc.reject_reason || "Dokumen perlu diperbaiki dan diunggah ulang."}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {pendingReverificationNames.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 sm:p-6 flex gap-4 animate-in fade-in slide-in-from-top-4">
          <Clock className="h-6 w-6 text-amber-600 shrink-0" />
          <div className="w-full">
            <h4 className="font-bold text-amber-800 mb-1">
              Menunggu Verifikasi Ulang
            </h4>
            <p className="text-amber-700 text-sm leading-relaxed">
              File baru sudah terkirim dan sedang menunggu operator sekolah
              memeriksa ulang berkas ini.
            </p>
            <div className="mt-4 space-y-2">
              {pendingReverificationNames.map((name: string, index: number) => (
                <div
                  key={`${name}-${index}`}
                  className="rounded-xl border border-amber-200 bg-white p-4"
                >
                  <p className="font-semibold text-slate-900">{name}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {pendingReverificationBerkas
                      .find((doc) => doc.nama_berkas === name)
                      ?.catatan_admin?.trim() ||
                      "File baru sudah terkirim dan sedang menunggu operator sekolah memeriksa ulang berkas ini."}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ANNOUNCEMENT SCHEDULE INFO */}
      {!isVerified &&
        !isDitolak &&
        (status.tanggal_kelulusan || status.keterangan) && (
          <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-blue-100 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform">
              <Clock size={80} className="text-blue-600" />
            </div>
            <div className="relative z-10">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
                <Clock className="h-5 w-5 text-blue-500" />
                Informasi Pengumuman
              </h3>
              <div className="space-y-4">
                {status.tanggal_kelulusan && (
                  <div className="flex items-center gap-4">
                    <div className="bg-blue-50 p-2.5 rounded-xl">
                      <Calendar className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Estimasi Pengumuman
                      </p>
                      <p className="font-bold text-slate-900">
                        {new Date(status.tanggal_kelulusan).toLocaleDateString(
                          "id-ID",
                          { day: "numeric", month: "long", year: "numeric" },
                        )}
                      </p>
                    </div>
                  </div>
                )}
                {status.keterangan && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-sm text-slate-600 leading-relaxed italic">
                    &ldquo;{status.keterangan}&rdquo;
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      {/* RE-REGISTRATION INFO (Daftar Ulang) */}
      {isDiterimaFinal && (status.tanggal_diterima || status.keterangan) && (
        <div className="bg-green-50 rounded-2xl p-5 sm:p-6 shadow-sm border border-green-200 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <CheckCircle2 size={80} className="text-green-600" />
          </div>
          <div className="relative z-10">
            <h3 className="font-bold text-green-800 flex items-center gap-2 mb-4">
              <FileCheck className="h-5 w-5" />
              Informasi Daftar Ulang
            </h3>
            <div className="space-y-4">
              {status.tanggal_diterima && (
                <div className="flex items-center gap-4">
                  <div className="bg-white p-2.5 rounded-xl border border-green-200 shadow-sm">
                    <Calendar className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-green-600/60 uppercase tracking-widest">
                      Jadwal Lapor Diri
                    </p>
                    <p className="font-black text-green-900 text-lg">
                      {new Date(status.tanggal_diterima).toLocaleDateString(
                        "id-ID",
                        { day: "numeric", month: "long", year: "numeric" },
                      )}
                    </p>
                  </div>
                </div>
              )}
              {status.keterangan && (
                <div className="p-4 bg-white/60 rounded-xl border border-green-100 text-sm text-green-800 leading-relaxed">
                  <b>Catatan Sekolah:</b>
                  <br />
                  {status.keterangan}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Status Overview */}
      <div className="bg-white rounded-2xl sm:rounded-[24px] p-5 sm:p-6 shadow-sm border border-slate-100">
        <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
          {/* Progress Circle */}
          <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0">
            <svg
              className="h-full w-full transform -rotate-90"
              viewBox="0 0 36 36"
            >
              <path
                className="text-slate-100"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                className={`${isAllComplete ? "text-emerald-500" : "text-blue-500"} transition-all duration-1000 ease-out`}
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeDasharray={`${progress}, 100`}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center flex-col">
              <span className="text-lg sm:text-xl font-bold text-slate-800">
                {progress}%
              </span>
            </div>
          </div>

          <div className="flex-1 w-full text-center sm:text-left">
            <h3 className="text-base sm:text-lg font-bold text-slate-800 mb-1">
              {isAllComplete
                ? "Semua Data Lengkap!"
                : "Lengkapi Data Pendaftaran"}
            </h3>
            <p className="text-sm text-slate-500 mb-3">
              {isAllComplete
                ? "Data Anda siap untuk diverifikasi oleh panitia SPMB."
                : "Mohon lengkapi semua tahapan di bawah ini."}
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-3">
              <div className="px-3 py-1.5 bg-slate-100 rounded-xl border border-slate-200 flex items-center gap-2">
                <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest">
                  Status Berkas
                </span>
                {getStatusBadge(status.status_berkas)}
              </div>
            </div>
          </div>

          {isAllComplete && !isVerified && (
            <div
              className="shrink-0 bg-slate-50 text-slate-400 px-5 py-3 rounded-xl font-bold border border-slate-200 flex items-center gap-2 text-sm cursor-not-allowed"
              title="Bukti dapat dicetak setelah berkas diverifikasi"
            >
              <Printer className="h-4 w-4" />
              Dalam Verifikasi
            </div>
          )}
        </div>
      </div>

      {/* Pilihan Sekolah & Jalur info */}
      {(status.idsekolah1 || status.idsekolah2 || status.nama_jalur) && (
        <div className="bg-white rounded-2xl sm:rounded-[24px] p-5 sm:p-6 shadow-sm border border-slate-100">
          <div className="grid md:grid-cols-2 gap-8 divide-y md:divide-y-0 md:divide-x divide-slate-100">
            {/* Schools */}
            <div className="space-y-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <School className="h-5 w-5 text-blue-500" />
                Daftar Sekolah Pilihan
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {[1, 2].map((num) => {
                  const idKey = `idsekolah${num}` as keyof StatusResponse;
                  const nameKey = `nama_sekolah${num}` as keyof StatusResponse;
                  if (!status[idKey]) return null;

                  const isAcceptedHere =
                    isVerified &&
                    status.sekolah &&
                    status.sekolah.idsekolah === status[idKey];

                  return (
                    <div
                      key={num}
                      className={`p-4 rounded-xl border-2 transition-all ${isAcceptedHere ? "border-emerald-400 bg-emerald-50 shadow-md shadow-emerald-500/5" : "border-slate-50 bg-slate-50/50"}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          Pilihan {num}
                        </p>
                        {isAcceptedHere && (
                          <span className="bg-emerald-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-tighter animate-bounce">
                            DIAMANKAN
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-slate-800 text-sm leading-snug">
                        {(status[nameKey] as string) ||
                          `Sekolah #${status[idKey]}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Jalur */}
            <div className="md:pl-8 pt-6 md:pt-0 space-y-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-emerald-500" />
                Jalur Pendaftaran
              </h3>
              <div className="p-5 rounded-2xl border-2 border-emerald-100 bg-emerald-50/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:rotate-12 transition-transform">
                  <GraduationCap size={80} />
                </div>
                <div className="relative z-10">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                    Metode Seleksi
                  </p>
                  <p
                    className={`font-black text-xl tracking-tight ${isPrestasiJalur ? "text-amber-700" : "text-emerald-700"}`}
                  >
                    {status.nama_jalur || "Belum Memilih Jalur"}
                  </p>
                  {status.nama_jalur && (
                    <div
                      className={`mt-2 flex items-center gap-1.5 text-xs font-bold ${isPrestasiJalur ? "text-amber-600" : "text-emerald-600"}`}
                    >
                      <div
                        className={`h-1.5 w-1.5 rounded-full animate-pulse ${isPrestasiJalur ? "bg-amber-500" : "bg-emerald-500"}`}
                      ></div>
                      PILIHAN TERKUNCI
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Steps Grid */}
      <div>
        <div className="flex items-center justify-between px-1 mb-4">
          <h3 className="text-base sm:text-lg font-bold text-slate-800">
            Tahapan Pendaftaran
          </h3>
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            Mandatory Steps
          </span>
        </div>
        <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
          {[
            {
              title: "1. Data Diri",
              desc: "Lengkapi identitas peserta",
              complete: status.complete_datadiri === 1,
              icon: User,
            },
            {
              title: "2. Pilih Jalur",
              desc: "Tentukan jalur pendaftaran",
              complete: !!status.nama_jalur,
              icon: GraduationCap,
            },
            {
              title: "3. Pilih Sekolah",
              desc: "Tentukan sekolah tujuan",
              complete: !!status.idsekolah1,
              icon: School,
            },
            {
              title: "4. Orang Tua",
              desc: "Lengkapi data ayah dan ibu",
              complete: status.complete_perwalian === 1,
              icon: Users,
            },
            {
              title: "5. Berkas",
              desc: "Upload dokumen persyaratan",
              complete: status.complete_berkas === 1,
              icon: FileCheck,
            },
          ].map(({ title, desc, complete, icon: Icon }) => (
            <div
              key={title}
              className={`group relative overflow-hidden rounded-2xl p-4 sm:p-5 border transition-all duration-300 ${complete ? "bg-white border-slate-100 opacity-90 hover:opacity-100" : "bg-white border-blue-100 shadow-xl shadow-blue-500/5 ring-1 ring-blue-500/20"}`}
            >
              <div className="flex items-start gap-3 sm:gap-4">
                <div
                  className={`h-11 w-11 sm:h-12 sm:w-12 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${complete ? "bg-green-50 text-green-500" : "bg-blue-50 text-blue-500"}`}
                >
                  {complete ? (
                    <CheckCircle2 className="h-6 w-6" />
                  ) : (
                    <Icon className="h-6 w-6" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-slate-800 text-sm sm:text-base mb-0.5">
                    {title}
                  </h4>
                  <p className="text-xs text-slate-400 leading-tight font-medium">
                    {desc}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Info */}
      <div className="text-center pt-4">
        <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">
          Sistem Penerimaan Peserta Didik Baru • 2025/2026
        </p>
      </div>

      {/* PREVIEW MODAL PRESTASI */}
      {activePrestasiDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 truncate">
                {activePrestasiDoc.original_filename || activePrestasiDoc.nama || 'Dokumen'}
              </h3>
              <button
                onClick={() => setActivePrestasiDoc(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto bg-slate-900 flex items-center justify-center">
              {(activePrestasiDoc.file_url || activePrestasiDoc.url)?.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={activePrestasiDoc.file_url || activePrestasiDoc.url}
                  className="w-full h-full"
                  title="PDF Preview"
                />
              ) : (
                <img
                  src={activePrestasiDoc.file_url || activePrestasiDoc.url}
                  alt={activePrestasiDoc.original_filename || activePrestasiDoc.nama}
                  className="max-w-full max-h-full object-contain"
                />
              )}
            </div>

            {/* Footer */}
            <div className="flex gap-2 p-4 border-t border-slate-100">
              <a
                href={activePrestasiDoc.file_url || activePrestasiDoc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium text-center"
              >
                Buka di Tab Baru
              </a>
              <button
                onClick={() => setActivePrestasiDoc(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 font-medium"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface InfoProps {
  size?: number;
  className?: string;
}

function PrestasiMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
        {label}
      </p>
      <p className="text-xl font-black text-slate-900">{value}</p>
    </div>
  );
}

function formatScore(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return "0";
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

const Info = ({ size = 16, className = "" }: InfoProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </svg>
);
