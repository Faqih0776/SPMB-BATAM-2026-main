"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Trophy,
  GraduationCap,
  Save,
  Loader2,
  AlertCircle,
  X,
  FileUp,
  ExternalLink,
  BadgeCheck,
  CheckCircle,
  Plus,
  ShieldAlert,
  Eye,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getApiUrl } from "@/lib/api";
import { getNextRegistrationPage, isActivePrestasiJalur } from "@/lib/registration-steps";
import { Badge } from "@/components/ui/badge";
import { socketClient } from "@/lib/socket";
import { isSelectionEnabled, buildPrestasiSummaryRows, calculatePrestasiTotal } from "@/lib/prestasi-summary";

type PrestasiParameter = {
  academic_bands: Array<{ min_avg: number; score: number }>;
  competition: Array<{
    tingkat: string;
    juara: string;
    perorangan: number;
    beregu: number;
    masal: number;
  }>;
  non_competition: Array<{
    tingkat: string;
    juara: string;
    perorangan: number;
    beregu: number;
    masal: number;
  }>;
  notes?: string[];
};

type JuknisItem = {
  id: number;
  judul: string;
  konten?: string;
  file_url?: string;
  kategori?: string;
  is_active?: boolean;
};

type DocumentStatus = {
  id?: number;
  peserta_uploaded: boolean;
  sekolah_verified: boolean;
  dinas_verified: boolean;
  super_admin_verified: boolean;
  uploaded_at?: string;
  updated_at?: string;
  file_url?: string;
  original_filename?: string;
  client_id?: string;
  item_name?: string;
  section?: string;
  group_key?: string;
  jenis_prestasi?: string;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  kategori_prestasi?: string;
  kategori_tka?: string;
  nilai?: number;
  catatan?: string;
  sekolah_notes?: string;
};

type DocumentUpload = {
  id: string;
  file?: File | null;
  fileName?: string;
  status: DocumentStatus;
  clientId: string;
  section: "raport" | "tka" | "olimpiade" | "osis" | "pramuka" | "olahraga_seni";
  nama: string;
  groupKey: string;
  jenisPrestasi: string;
  tingkatPrestasi: string;
  jenisJuara: string;
  kategoriPrestasi: string;
  kategoriTka: string;
  fileUrl?: string;
  originalFilename?: string;
  dbId?: number;
  nilai?: number;
  catatan?: string;
  verificationStatus?: string; // PENDING, VERIFIED, REJECTED
  pesertaUploaded?: boolean;
  sekolahVerified?: boolean;
  sekolahNotes?: string;
  dinasVerified?: boolean;
  superAdminVerified?: boolean;
  uploadedAt?: string;
  updatedAt?: string;
  uploading: boolean;
};

type DocumentPreset = {
  section: DocumentSection;
  label: string;
  jenisPrestasi: string;
  kategoriPrestasi: string;
  nama?: string;
};

type PrestasiItem = {
  client_id?: string;
  doc_id?: number;
  nama?: string;
  section?: string;
  group_key?: string;
  academic_selected?: boolean;
  non_academic_selected?: boolean;
  rapor_band?: string;
  jenis_prestasi?: string;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  kategori_prestasi?: string;
  kategori_tka?: string;
  file_url?: string;
  original_filename?: string;
  catatan?: string;
  nilai?: number;
  status?: string;
};

const raporBandOptions = [
  { value: "85-87", min: 85 },
  { value: "88-90", min: 88 },
  { value: "91-93", min: 91 },
  { value: "94-96", min: 94 },
  { value: "97-100", min: 97 },
];

// Scoring matrix sesuai Juknis SPMB 2026/2027
// Index: [Perorangan, Beregu(2-11), Masal(12+)]
const TABEL_A: Record<string, Record<number, number[]>> = {
  internasional: { 1: [100, 95, 90], 2: [95, 90, 85], 3: [90, 85, 80] },
  nasional: { 1: [85, 80, 75], 2: [80, 75, 70], 3: [75, 70, 65] },
  regional: { 1: [70, 65, 60], 2: [65, 60, 55], 3: [60, 55, 50] },
  provinsi: { 1: [55, 50, 45], 2: [50, 45, 40], 3: [45, 40, 35] },
  kota: { 1: [40, 35, 30], 2: [35, 30, 25], 3: [30, 25, 20] },
};
const TABEL_B: Record<string, Record<number, number[]>> = {
  internasional: { 1: [85, 80, 75], 2: [80, 75, 70], 3: [75, 70, 65] },
  nasional: { 1: [70, 65, 60], 2: [65, 60, 55], 3: [60, 55, 50] },
  provinsi: { 1: [55, 50, 45], 2: [50, 45, 40], 3: [45, 40, 35] },
  kota: { 1: [40, 35, 30], 2: [35, 30, 25], 3: [30, 25, 20] },
};

function normalizeTingkat(v: string) {
  const s = v.toLowerCase().replace(/[^a-z]/g, "");
  if (s.includes("internasional")) return "internasional";
  if (s.includes("nasional")) return "nasional";
  if (s.includes("regional") || s.includes("wilayah")) return "regional";
  if (s.includes("provinsi")) return "provinsi";
  if (s.includes("kota") || s.includes("kabupaten") || s.includes("kab")) return "kota";
  return "";
}

function normalizeCompact(value: unknown) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function getJuknisScore(tingkat: string, juara: string, kategori: string, isKompetitif: boolean): number {
  const tbl = isKompetitif ? TABEL_A : TABEL_B;
  const tk = normalizeTingkat(tingkat);
  const row = tbl[tk];
  if (!row) return 0;
  const j = parseInt(juara.replace(/\D/g, "")) || 0;
  if (j < 1 || j > 3) return 0;
  const scores = row[j];
  if (!scores) return 0;
  const kat = kategori.toLowerCase();
  if (kat.includes("beregu")) return scores[1];
  if (kat.includes("masal")) return scores[2];
  return scores[0]; // Perorangan
}

const sectionMeta = {
  raport: {
    title: "Raport",
    description: "Hanya sekali. Tidak ada menu tambah.",
    buttonLabel: "",
    accent: "border-blue-200 bg-blue-50/50",
    isSingle: true,
  },
  tka: {
    title: "TKA",
    description: "Hanya sekali. Tidak ada menu tambah.",
    buttonLabel: "",
    accent: "border-purple-200 bg-purple-50/50",
    isSingle: true,
  },
  olimpiade: {
    title: "Akademik Lain",
    description: "Untuk sertifikat akademik tambahan.",
    buttonLabel: "+ Tambah Prestasi Akademik",
    accent: "border-amber-200 bg-amber-50/50",
    isSingle: false,
  },
  osis: {
    title: "Ketua OSIS/OSIM/MPK/BES",
    description: "Untuk organisasi siswa.",
    buttonLabel: "",
    accent: "border-sky-200 bg-sky-50/50",
    isSingle: false,
  },
  pramuka: {
    title: "Kepanduan (Pramuka) Garuda",
    description: "Untuk prestasi kepramukaan.",
    buttonLabel: "",
    accent: "border-lime-200 bg-lime-50/50",
    isSingle: false,
  },
  olahraga_seni: {
    title: "Non Akademik",
    description: "Untuk organisasi, olahraga, seni, dan kegiatan lain.",
    buttonLabel: "+ Tambah Sertifikat Non Akademik",
    accent: "border-emerald-200 bg-emerald-50/50",
    isSingle: false,
  },
} as const;

type DocumentSection = keyof typeof sectionMeta;

function bandToAverage(value: string): number {
  return raporBandOptions.find((opt) => opt.value === value)?.min ?? 0;
}

function formatScore(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return Number(value).toFixed(2).replace(/\.00$/, "");
}

function normalizeSection(value?: string, jenis?: string, itemName?: string): DocumentSection {
  const v = String(value || "").toLowerCase();
  const j = String(jenis || "").toLowerCase();
  const n = String(itemName || "").toLowerCase();
  if (v === "raport") return "raport";
  if (v === "olimpiade") return "olimpiade";
  if (v === "olahraga_seni") return "olahraga_seni";
  if (v === "tka" || j.includes("tka")) return "tka";
  if (v === "osis" || n.includes("osis") || n.includes("osim") || n.includes("mpk") || n.includes("bes")) return "osis";
  if (v === "pramuka" || n.includes("pramuka")) return "pramuka";
  if (
    j.includes("sains") ||
    j.includes("olimpiade") ||
    j.includes("matematika") ||
    j.includes("ipa") ||
    j.includes("bahasa") ||
    j.includes("akademik")
  ) {
    return "olimpiade";
  }
  if (j.includes("olahraga") || j.includes("seni")) return "olahraga_seni";
  return "olahraga_seni";
}

function defaultDocument(
  section: DocumentSection = "olahraga_seni",
): DocumentUpload {
  const id = `doc-${Date.now()}`;
  return {
    id,
    clientId: id,
    section,
    nama: "",
    groupKey: "",
    jenisPrestasi: section === "olimpiade" ? "Olimpiade Sains" : "Kompetisi",
    tingkatPrestasi: "",
    jenisJuara: "",
    kategoriPrestasi: "Perorangan",
    kategoriTka: "",
    nilai: 0,
    file: null,
    fileName: "",
    uploading: false,
    status: {
      peserta_uploaded: false,
      sekolah_verified: false,
      dinas_verified: false,
      super_admin_verified: false,
    },
  };
}

function createSectionDocument(
  section: DocumentSection,
  index: number,
  preset?: Partial<DocumentUpload>,
) {
  const base = defaultDocument(section);
  const meta = sectionMeta[section];
  const label = `${meta.title} ${index + 1}`;
  return {
    ...base,
    nama: label,
    ...preset,
  };
}

function ensureSectionDocuments(
  items: DocumentUpload[],
  section: DocumentSection,
) {
  const filtered = items.filter((item) => item.section === section);
  if (filtered.length > 0) return items;
  return [...items, createSectionDocument(section, 0)];
}

function buildGroupKey(doc: Partial<DocumentUpload>) {
  const parts = [
    doc.section || "non_academic",
    doc.jenisPrestasi || "",
    doc.tingkatPrestasi || "",
    doc.jenisJuara || "",
    doc.kategoriPrestasi || "",
    doc.kategoriTka || "",
  ]
    .map((value) =>
      String(value || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-"),
    )
    .filter(Boolean);
  return parts.join("|");
}

function getFileLabel(doc: DocumentUpload) {
  return (
    doc.file?.name ||
    doc.originalFilename ||
    (doc.fileUrl ? doc.fileUrl.split("/").pop() : "") ||
    ""
  );
}

function getFileNameFromPath(path?: string | null): string {
  const raw = String(path || "").trim();
  if (!raw) return "";
  try {
    const clean = raw.split("?")[0].split("#")[0];
    const parts = clean.split("/");
    return decodeURIComponent(parts[parts.length - 1] || clean);
  } catch {
    const clean = raw.split("?")[0].split("#")[0];
    const parts = clean.split("/");
    return parts[parts.length - 1] || clean;
  }
}

function getDocBadge(item: DocumentUpload) {
  const verified =
    item.sekolahVerified || item.dinasVerified || item.superAdminVerified;
  if (verified) {
    return {
      label: "Terverifikasi",
      tone: "bg-emerald-100 text-emerald-700 border-emerald-200",
      description: "Dokumen ini sudah divalidasi.",
    };
  }
  if ((item.catatan || "").trim()) {
    return {
      label: "Dokumen Perlu Perbaikan",
      tone: "bg-rose-100 text-rose-700 border-rose-200",
      description:
        item.catatan || "Dokumen perlu diperbaiki dan diunggah ulang.",
    };
  }
  if (item.fileUrl || item.file) {
    return {
      label: "Menunggu Verifikasi Ulang",
      tone: "bg-amber-100 text-amber-700 border-amber-200",
      description:
        "File baru sudah terkirim dan sedang menunggu operator sekolah memeriksa ulang berkas ini.",
    };
  }
  return {
    label: "Belum Diunggah",
    tone: "bg-slate-100 text-slate-600 border-slate-200",
    description: "Belum ada file yang dikirim.",
  };
}

function mergeDoc(item: DocumentUpload, doc?: DocumentStatus): DocumentUpload {
  if (!doc) return item;
  const fileName =
    doc.original_filename ||
    doc.file_url?.split("/").pop() ||
    item.fileName ||
    "";
  return {
    ...item,
    dbId: doc.id,
    clientId: doc.client_id || item.clientId,
    section: normalizeSection(doc.section || item.section, doc.jenis_prestasi || item.jenisPrestasi, doc.item_name || item.nama),
    nama: doc.item_name || item.nama,
    groupKey: doc.group_key || item.groupKey,
    jenisPrestasi: doc.jenis_prestasi || item.jenisPrestasi,
    tingkatPrestasi: doc.tingkat_prestasi || item.tingkatPrestasi,
    jenisJuara: doc.jenis_juara || item.jenisJuara,
    kategoriPrestasi: doc.kategori_prestasi || item.kategoriPrestasi,
    kategoriTka: doc.kategori_tka || item.kategoriTka,
    fileUrl: doc.file_url || item.fileUrl,
    originalFilename: fileName,
    fileName,
    catatan: doc.catatan || item.catatan,
    nilai: doc.nilai ?? item.nilai,
    pesertaUploaded: doc.peserta_uploaded,
    sekolahVerified: doc.sekolah_verified,
    sekolahNotes: doc.sekolah_notes,
    dinasVerified: doc.dinas_verified,
    superAdminVerified: doc.super_admin_verified,
    uploadedAt: doc.uploaded_at,
    updatedAt: doc.updated_at,
    status: {
      peserta_uploaded: doc.peserta_uploaded,
      sekolah_verified: doc.sekolah_verified,
      dinas_verified: doc.dinas_verified,
      super_admin_verified: doc.super_admin_verified,
      uploaded_at: doc.uploaded_at,
      updated_at: doc.updated_at,
      file_url: doc.file_url,
      original_filename: fileName,
      client_id: doc.client_id || item.clientId,
      item_name: doc.item_name || item.nama,
      section: doc.section || item.section,
      group_key: doc.group_key || item.groupKey,
      jenis_prestasi: doc.jenis_prestasi || item.jenisPrestasi,
      tingkat_prestasi: doc.tingkat_prestasi || item.tingkatPrestasi,
      jenis_juara: doc.jenis_juara || item.jenisJuara,
      kategori_prestasi: doc.kategori_prestasi || item.kategoriPrestasi,
      kategori_tka: doc.kategori_tka || item.kategoriTka,
      nilai: doc.nilai,
      catatan: doc.catatan,
      sekolah_notes: doc.sekolah_notes,
    } as DocumentStatus,
  };
}

function normalizePrestasiSignatureValue(value?: string | null): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9\/\-\s]/g, "");
}

type PrestasiSignatureSource = {
  section?: string | null;
  client_id?: string | null;
  group_key?: string | null;
  groupKey?: string | null;
  nama?: string | null;
  item_name?: string | null;
  jenisPrestasi?: string | null;
  jenis_prestasi?: string | null;
  tingkatPrestasi?: string | null;
  tingkat_prestasi?: string | null;
  jenisJuara?: string | null;
  jenis_juara?: string | null;
  kategoriPrestasi?: string | null;
  kategori_prestasi?: string | null;
  kategoriTka?: string | null;
  kategori_tka?: string | null;
};

function buildPrestasiSignature(
  source: PrestasiSignatureSource,
): string {
  const parts = [
    source.section,
    (source as any).group_key || source.groupKey,
    source.nama || source.item_name,
    source.jenisPrestasi || (source as any).jenis_prestasi,
    source.tingkatPrestasi || (source as any).tingkat_prestasi,
    source.jenisJuara || (source as any).jenis_juara,
    source.kategoriPrestasi || (source as any).kategori_prestasi,
    source.kategoriTka || (source as any).kategori_tka,
  ];

  return parts
    .map((value) => normalizePrestasiSignatureValue(String(value || "")))
    .filter(Boolean)
    .join("|");
}

function buildDocumentsFromStatus(data: any): DocumentUpload[] {
  const docs: DocumentStatus[] = Array.isArray(data?.prestasi_doc_statuses)
    ? data.prestasi_doc_statuses
    : [];
  const allItems: PrestasiItem[] = Array.isArray(data?.prestasi_items)
    ? data.prestasi_items
    : [];

  // Filter items berdasarkan selection flags dari API
  const academicSelected = isSelectionEnabled(
    data?.academic_selected ?? data?.student_academic_selected
  );
  const nonAcademicSelected = isSelectionEnabled(
    data?.non_academic_selected ?? data?.student_non_academic_selected
  );

  // Filter items yang sesuai dengan selection
  const items = allItems.filter((item: any) => {
    const section = normalizeSection(
      item.section || "",
      item.jenis_prestasi || "",
      item.nama || item.item_name || ""
    );
    const isTka = section === "tka";
    const isAcademic = section === "olimpiade";
    const isNonAcademic =
      section === "olahraga_seni" ||
      section === "osis" ||
      section === "pramuka";

    // Jika academic_selected = false, skip academic items
    if (isAcademic && !academicSelected) return false;
    // Jika non_academic_selected = false, skip non-academic items
    if (isNonAcademic && !nonAcademicSelected) return false;
    // TKA tetap ditampilkan (dipilih via tka_selected flag, bukan di sini)

    return true;
  });

  const docsByClient = new Map<string, DocumentStatus>();
  const docsBySignature = new Map<string, DocumentStatus>();
  docs.forEach((doc) => {
    if (doc.client_id) docsByClient.set(doc.client_id, doc);
    const signature = buildPrestasiSignature(doc);
    if (signature) docsBySignature.set(signature, doc);
  });

  const sourceMap = new Map<string, any>();
  const signatureIndex = new Map<string, string>();

  const upsertSource = (entry: any, isDoc: boolean = false) => {
    const rawClientId = String(entry?.client_id || "").trim();
    const signature = buildPrestasiSignature(entry);
    const clientKey = rawClientId ? `client:${rawClientId}` : "";
    const signatureKey = signature ? `sig:${signature}` : "";
    // Signature matching hanya untuk docs (punya file_url)
    // Items dari form tidak boleh merge signature-based agar multiple items tetap ada
    const existingKey =
      (clientKey && sourceMap.has(clientKey) && clientKey) ||
      (isDoc && signatureKey && signatureIndex.get(signature)) ||
      null;
    const key = existingKey || clientKey || signatureKey || `entry:${sourceMap.size}`;
    const prev = sourceMap.get(key) || {};
    sourceMap.set(key, {
      ...prev,
      ...entry,
      client_id: prev.client_id || rawClientId || key,
    });
    if (signature) {
      signatureIndex.set(signature, key);
    }
  };

  items.forEach((item, index) => {
    const clientId = item.client_id || `item-${index}`;
    upsertSource({
      ...item,
      client_id: clientId,
    }, false);
  });

  docs.forEach((doc, index) => {
    const clientId = doc.client_id || `doc-${doc.id || index}`;
    upsertSource({
      client_id: clientId,
      nama: doc.item_name || doc.original_filename || "Dokumen Prestasi",
      section: doc.section || "",
      group_key: doc.group_key || "",
      jenis_prestasi: doc.jenis_prestasi || "Kompetisi",
      tingkat_prestasi: doc.tingkat_prestasi || "",
      jenis_juara: doc.jenis_juara || "",
      kategori_prestasi: doc.kategori_prestasi || "Perorangan",
      kategori_tka: doc.kategori_tka || "",
      file_url: doc.file_url || "",
      original_filename: doc.original_filename || "",
      catatan: doc.catatan || "",
      nilai: doc.nilai ?? 0,
      doc_id: doc.id,
    }, true);
  });

  const hasTkaEntry = Array.from(sourceMap.values()).some(
    (entry: any) => normalizeSection(entry.section, entry.jenis_prestasi, entry.nama) === "tka",
  );
  const hasDetailedPrestasiEntry = Array.from(sourceMap.values()).some((entry: any) => {
    const section = normalizeSection(entry.section, entry.jenis_prestasi, entry.nama);
    return section === "olimpiade" || section === "olahraga_seni";
  });

  const topLevelKategoriTka = String(data?.kategori_tka || "").trim();
  if (topLevelKategoriTka && !hasTkaEntry) {
    upsertSource({
      client_id: "top-level-tka",
      nama: "TKA",
      section: "tka",
      group_key: "tka",
      jenis_prestasi: "TKA",
      kategori_tka: topLevelKategoriTka,
      nilai: Number(data?.skor_tka ?? 0),
    });
  }

  const topLevelJenisPrestasi = String(data?.jenis_prestasi || "").trim();
  const topLevelTingkatPrestasi = String(data?.tingkat_prestasi || "").trim();
  const topLevelJenisJuara = String(data?.jenis_juara || "").trim();
  const topLevelKategoriPrestasi = String(data?.kategori_prestasi || "").trim();
  if (
    (topLevelJenisPrestasi ||
      topLevelTingkatPrestasi ||
      topLevelJenisJuara ||
      topLevelKategoriPrestasi) &&
    !hasDetailedPrestasiEntry
  ) {
    upsertSource({
      client_id: "top-level-prestasi",
      nama: topLevelJenisPrestasi || "Prestasi",
      section: normalizeSection("", topLevelJenisPrestasi, topLevelJenisPrestasi),
      group_key: "top-level-prestasi",
      jenis_prestasi: topLevelJenisPrestasi || "Kompetisi",
      tingkat_prestasi: topLevelTingkatPrestasi,
      jenis_juara: topLevelJenisJuara,
      kategori_prestasi: topLevelKategoriPrestasi || "Perorangan",
      nilai: Number(data?.skor_non_akademik ?? 0),
    });
  }

  const source = Array.from(sourceMap.values());

  const mapped = source.map((entry: any) => {
    const clientId = entry.client_id || `prestasi-${Date.now()}`;
    const signature = buildPrestasiSignature(entry);
    const doc = docsByClient.get(clientId) || (signature ? docsBySignature.get(signature) : undefined);
    const section = normalizeSection(
      entry.section || doc?.section,
      entry.jenis_prestasi || doc?.jenis_prestasi,
      entry.nama || doc?.item_name,
    );
    const item: DocumentUpload = {
      ...defaultDocument(section),
      id: `doc-${doc?.id || clientId}`,
      clientId,
      section,
      nama:
        entry.nama || entry.item_name || doc?.item_name || "Dokumen Prestasi",
      groupKey: entry.group_key || doc?.group_key || "",
      jenisPrestasi: entry.jenis_prestasi || doc?.jenis_prestasi || "Kompetisi",
      tingkatPrestasi: entry.tingkat_prestasi || doc?.tingkat_prestasi || "",
      jenisJuara: entry.jenis_juara || doc?.jenis_juara || "",
      kategoriPrestasi:
        entry.kategori_prestasi || doc?.kategori_prestasi || "Perorangan",
      kategoriTka: entry.kategori_tka || doc?.kategori_tka || "",
      fileUrl: entry.file_url || doc?.file_url || "",
      originalFilename: entry.original_filename || doc?.original_filename || "",
      fileName:
        entry.original_filename ||
        doc?.original_filename ||
        entry.file_url?.split("/").pop() ||
        "",
      dbId: doc?.id || entry.doc_id,
      catatan: entry.catatan || doc?.catatan || "",
      nilai: entry.nilai ?? doc?.nilai ?? 0,
      pesertaUploaded: doc?.peserta_uploaded ?? true,
      sekolahVerified: doc?.sekolah_verified ?? false,
      sekolahNotes: doc?.sekolah_notes || "",
      dinasVerified: doc?.dinas_verified ?? false,
      superAdminVerified: doc?.super_admin_verified ?? false,
      uploadedAt: doc?.uploaded_at,
      updatedAt: doc?.updated_at,
      get verificationStatus() {
        if (doc?.sekolah_verified) return "VERIFIED";
        if (doc?.sekolah_notes?.trim()) return "REJECTED";
        return "PENDING";
      },
    };
    return mergeDoc(item, doc);
  });

  return mapped;
}

function calculateItemScore(item: DocumentUpload): number {
  const normalizedName = normalizeCompact(item.nama);
  const section = item.section;

  if (section === "tka" || normalizedName.includes("tka")) {
    return item.kategoriTka === "Istimewa" ? 70 : item.kategoriTka === "Baik" ? 60 : 0;
  }

  if (
    normalizedName.includes("osis") ||
    normalizedName.includes("osim") ||
    normalizedName.includes("mpk") ||
    normalizedName.includes("bes") ||
    normalizedName.includes("pramuka")
  ) {
    return 30;
  }

  if (section === "olimpiade" || section === "olahraga_seni") {
    const isNonKompetisi = normalizeCompact(item.jenisPrestasi).includes("non");
    return getJuknisScore(
      item.tingkatPrestasi,
      item.jenisJuara,
      item.kategoriPrestasi,
      !isNonKompetisi,
    );
  }

  return 0;
}

function toRequestItems(
  items: DocumentUpload[],
  academicSelected: boolean,
  nonAcademicSelected: boolean,
  raporBand: string,
) {
  return items
    .filter((item) => {
      const section = normalizeCompact(item.section);
      const name = normalizeCompact(item.nama);
      const jenis = normalizeCompact(item.jenisPrestasi);
      const isTka = section === "tka" || name.includes("tka") || jenis.includes("tka");
      const isAcademic = section === "olimpiade" || jenis.includes("olimpiade");
      const isOsis = name.includes("osis") || name.includes("osim") || name.includes("mpk") || name.includes("bes");
      const isPramuka = name.includes("pramuka");
      const isNonAcademic =
        section === "olahragaseni" &&
        !isOsis &&
        !isPramuka;

      if (isAcademic && !academicSelected) return false;
      if (isNonAcademic && !nonAcademicSelected) return false;
      return true;
    })
    .map((item) => ({
    client_id: item.clientId,
    nama: item.nama,
    section: item.section,
    group_key: item.groupKey || item.section,
    rapor_band: raporBand,
    jenis_prestasi:
      item.jenisPrestasi ||
      (item.section === "olimpiade"
        ? "Olimpiade Sains"
        : item.section === "olahraga_seni"
          ? "Olah Raga / Seni"
          : item.section === "tka"
            ? "TKA"
            : "Kompetisi"),
    tingkat_prestasi: item.tingkatPrestasi,
    jenis_juara: item.jenisJuara,
    kategori_prestasi: item.kategoriPrestasi,
    kategori_tka: item.kategoriTka,
    file_url: item.fileUrl,
    original_filename: item.originalFilename || item.fileName || "",
    catatan: item.catatan || "",
    nilai: calculateItemScore(item),
    status: item.verificationStatus || "PENDING",
  }));
}

function pickPrimaryPrestasiItem(items: DocumentUpload[]) {
  const nonTkaItems = items.filter((item) => item.section !== "tka");
  const ranked = nonTkaItems.find(
    (item) =>
      item.section === "olimpiade" &&
      (item.tingkatPrestasi || item.jenisJuara || item.jenisPrestasi),
  );
  return ranked || nonTkaItems.find((item) => item.jenisPrestasi) || null;
}

export default function PrestasiPage() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [jalurName, setJalurName] = useState<string>("");
  const [isPrestasiJalur, setIsPrestasiJalur] = useState<boolean>(false);
  const [parameter, setParameter] = useState<PrestasiParameter | null>(null);
  const [juknisPrestasi, setJuknisPrestasi] = useState<JuknisItem[]>([]);

  const [academicSelected, setAcademicSelected] = useState(true);
  const [nonAcademicSelected, setNonAcademicSelected] = useState(true);
  const [nilaiRaporBand, setNilaiRaporBand] = useState<string>("");
  const [nilaiRaporAvg, setNilaiRaporAvg] = useState<number>(0);
  const [nilaiRapor, setNilaiRapor] = useState<string>("");
  const [jenisPrestasi, setJenisPrestasi] = useState<string>("Kompetisi");
  const [tingkatPrestasi, setTingkatPrestasi] = useState<string>("");
  const [jenisJuara, setJenisJuara] = useState<string>("");
  const [kategoriPrestasi, setKategoriPrestasi] =
    useState<string>("Perorangan");
  const [kategoriTka, setKategoriTka] = useState<string>("");

  const [stats, setStats] = useState({
    skorAkademik: 0,
    skorNonAkademik: 0,
    skorTka: 0,
    skorOsis: 0,
    skorPramuka: 0,
    totalSkor: 0,
    statusVerifikasi: "PENDING",
    statusBerkas: "PENDING",
    catatanBerkas: "",
    berkasRaport: "",
  });
  const [raportStoredName, setRaportStoredName] = useState("");
  const [raportFile, setRaportFile] = useState<File | null>(null);
  const [uploadingRaport, setUploadingRaport] = useState(false);

  const [documents, setDocuments] = useState<DocumentUpload[]>([]);
  const [docStatusList, setDocStatusList] = useState<DocumentStatus[]>([]);
  const [showAcademicOptions, setShowAcademicOptions] = useState(false);
  const [showNonAcademicOptions, setShowNonAcademicOptions] = useState(false);
  const [showScoreGuide, setShowScoreGuide] = useState(true);
  const [selectionInitialized, setSelectionInitialized] = useState(false);
  const [panelOpenInitialized, setPanelOpenInitialized] = useState(false);
  const [panelOpen, setPanelOpen] = useState({ rapor: false, tka: false, osis: false, pramuka: false });
  const [activePrestasiDoc, setActivePrestasiDoc] = useState<any>(null);

  const togglePanel = (key: keyof typeof panelOpen) => {
    setPanelOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const academicPresets: DocumentPreset[] = [
    {
      section: "olimpiade",
      label: "Olimpiade Sains",
      jenisPrestasi: "Olimpiade Sains",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olimpiade",
      label: "Matematika",
      jenisPrestasi: "Matematika",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olimpiade",
      label: "IPA",
      jenisPrestasi: "IPA",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olimpiade",
      label: "Bahasa",
      jenisPrestasi: "Bahasa",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olimpiade",
      label: "Akademik Lain",
      jenisPrestasi: "Akademik Lain",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olahraga_seni",
      label: "Ketua OSIS/Organisasi",
      jenisPrestasi: "Non-Kompetisi",
      kategoriPrestasi: "Perorangan",
      nama: "Ketua OSIS/OSIM/MPK/BES",
    },
    {
      section: "olahraga_seni",
      label: "Pramuka Garuda",
      jenisPrestasi: "Non-Kompetisi",
      kategoriPrestasi: "Perorangan",
      nama: "Kepanduan (Pramuka) Garuda",
    },
  ];

  const nonAcademicPresets: DocumentPreset[] = [
    {
      section: "olahraga_seni",
      label: "Kompetisi Olahraga",
      jenisPrestasi: "Kompetisi",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olahraga_seni",
      label: "Festival Seni",
      jenisPrestasi: "Kompetisi",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olahraga_seni",
      label: "Olahraga",
      jenisPrestasi: "Olahraga",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olahraga_seni",
      label: "Seni",
      jenisPrestasi: "Seni",
      kategoriPrestasi: "Perorangan",
    },
    {
      section: "olahraga_seni",
      label: "Lainnya",
      jenisPrestasi: "Lainnya",
      kategoriPrestasi: "Perorangan",
    },
  ];

  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;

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
  }, [token]);

  const syncSelection = async (acad: boolean, nonAcad: boolean) => {
    try {
      await fetch(getApiUrl("/api/v1/peserta/prestasi/selection"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          academic_selected: acad,
          non_academic_selected: nonAcad,
        }),
      });
      // Silent sync, no toast needed for simple toggle
    } catch (e) {
      console.error("Failed to sync selection:", e);
    }
  };

  const applySelectionLocally = (acad: boolean, nonAcad: boolean) => {
    setAcademicSelected(acad);
    setNonAcademicSelected(nonAcad);

    if (!acad) {
      setNilaiRaporBand("");
      setNilaiRaporAvg(0);
      setNilaiRapor("");
      setRaportFile(null);
      setRaportStoredName("");
      setStats((prev) => ({
        ...prev,
        skorAkademik: 0,
      }));
    }

    if (!nonAcad) {
      setStats((prev) => ({
        ...prev,
        skorNonAkademik: 0,
      }));
    }

    setDocuments((prev) =>
      prev.filter((doc) => {
        const section = normalizeCompact(doc.section);
        const name = normalizeCompact(doc.nama);
        const jenis = normalizeCompact(doc.jenisPrestasi);
        const isTka = section === "tka" || name.includes("tka") || jenis.includes("tka");
        const isAcademic = (section === "olimpiade" || jenis.includes("olimpiade")) && !isTka;
        const isOsis = name.includes("osis") || name.includes("osim") || name.includes("mpk") || name.includes("bes");
        const isPramuka = name.includes("pramuka");
        const isNonAcademic =
          section === "olahragaseni" &&
          !isOsis &&
          !isPramuka;

        if (isAcademic && !acad) return false;
        if (isNonAcademic && !nonAcad) return false;
        return true;
      }),
    );
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [statusRes, paramRes, juknisRes] = await Promise.all([
        fetch(getApiUrl("/api/v1/peserta/status"), {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(getApiUrl("/api/v1/info/prestasi/parameter")),
        fetch(getApiUrl("/api/v1/info/juknis")),
      ]);

      const result = await statusRes.json();

      if (statusRes.ok && result.data) {
        const d = result.data;
        const namaJalur = String(d.nama_jalur || "");
        setJalurName(namaJalur);
        setIsPrestasiJalur(isActivePrestasiJalur(d));

        if (!isActivePrestasiJalur(d)) {
          toast.error("Menu ini hanya untuk peserta jalur Prestasi.");
          router.replace("/dashboard/jalur");
          return;
        }

        // Sync selection from DB once on initial load, then keep user changes intact.
        if (!selectionInitialized) {
          const isAkademikJalur = /akademik/i.test(namaJalur);
          setAcademicSelected(
            isAkademikJalur ||
              (d.academic_selected !== undefined
                ? isSelectionEnabled(d.academic_selected)
                : true),
          );
          setNonAcademicSelected(
            d.non_academic_selected !== undefined
              ? isSelectionEnabled(d.non_academic_selected)
              : true,
          );
          setNilaiRaporBand(d.rapor_band || "");
          setNilaiRaporAvg(d.nilai_rapor_avg ?? 0);
          setNilaiRapor(d.rapor_band || "");
          setSelectionInitialized(true);
        }
        setJenisPrestasi(d.jenis_prestasi || "Kompetisi");
        setTingkatPrestasi(d.tingkat_prestasi || "");
        setJenisJuara(d.jenis_juara || "");
        setKategoriPrestasi(d.kategori_prestasi || "Perorangan");
        setKategoriTka(d.kategori_tka || "");
        setStats({
          skorAkademik: d.skor_akademik ?? 0,
          skorNonAkademik: d.skor_non_akademik ?? 0,
          skorTka: d.skor_tka ?? 0,
          skorOsis: d.skor_osis ?? 0,
          skorPramuka: d.skor_pramuka ?? 0,
          totalSkor: d.total_skor_prestasi || 0,
          statusVerifikasi: d.status_berkas || "PENDING",
          statusBerkas: d.status_berkas || "PENDING",
          catatanBerkas: d.catatan_berkas || "",
          berkasRaport: d.raport_url ? getApiUrl(d.raport_url) : "",
        });
        setRaportStoredName(getFileNameFromPath(d.raport_url));

        let docs = buildDocumentsFromStatus(d);
        // Ensure sections exist jika diperlukan
        // TKA muncul jika kategori_tka atau skor_tka ada
        if (d.kategori_tka || d.skor_tka) {
          docs = ensureSectionDocuments(docs, "tka");
        }
        // Akademik muncul jika academic_selected = true
        if (isSelectionEnabled(d.academic_selected ?? d.student_academic_selected)) {
          docs = ensureSectionDocuments(docs, "olimpiade");
        }
        // ALWAYS ensure TKA section untuk tampilkan checkbox di sidebar (bahkan jika belum ada kategori)
        // User bisa klik checkbox untuk buka TKA panel
        docs = ensureSectionDocuments(docs, "tka");

        // Merge dengan form items yang belum disave (belum punya dbId)
        setDocuments((prevDocs) => {
          const unsavedItems = prevDocs.filter(d => !d.dbId);

          // Deduplikasi untuk akademik/non-akademik items
          // TKA doc selalu keep karena mungkin user baru saja pilih kategori
          const docsSignatures = new Set(
            docs
              .filter(d => d.section !== "tka") // exclude TKA dari deduplikasi
              .map(d => `${d.section}|${normalizeCompact(d.nama || '')}`)
          );

          const filteredUnsaved = unsavedItems.filter(d => {
            // Always keep TKA items (section === "tka")
            if (d.section === "tka") return true;

            // Always keep items with calculated value (fully filled by user)
            if (d.nilai && d.nilai > 0) return true;

            const sig = `${d.section}|${normalizeCompact(d.nama || '')}`;
            return !docsSignatures.has(sig);
          });

          const mergedDocs = [...docs, ...filteredUnsaved];
          return mergedDocs;
        });
        setDocStatusList(d.prestasi_doc_statuses || []);

        // Auto-open rejected panels: only those with REJECTED status will be expanded
        const statuses = d.prestasi_doc_statuses || [];
        const isRejected = (section: string) => statuses.some((s: any) =>
          normalizeSection(s.section || "", s.jenis_prestasi || "", s.item_name || "") === section &&
          s.status === "REJECTED"
        );
        const isRaporRejected = d.status_berkas === "REJECTED" || (d as any).rapor_status === "REJECTED";

        // Only set panelOpen on initial load, not on subsequent fetchData calls
        if (!panelOpenInitialized) {
          setPanelOpen({
            rapor: isRaporRejected || isRejected("rapor") || (d.nilai_rapor_avg > 0 || !!d.rapor_band),
            tka: isRejected("tka") || (d.skor_tka ?? 0) > 0 || !!d.kategori_tka,
            osis: isRejected("osis") || (d.skor_osis ?? 0) > 0,
            pramuka: isRejected("pramuka") || (d.skor_pramuka ?? 0) > 0
          });
          setPanelOpenInitialized(true);
        }
      }

      if (paramRes.ok) {
        const p = await paramRes.json();
        if (p?.status && p?.data) setParameter(p.data as PrestasiParameter);
      }

      if (juknisRes.ok) {
        const j = await juknisRes.json();
        const list: JuknisItem[] = j?.data || [];
        const filtered = list.filter((it) => {
          if (it?.is_active === false) return false;
          // Accept any item that is categorized as 'prestasi' or 'sertifikat' by the backend
          const cat = String(it?.kategori || "").toLowerCase();
          const title = String(it?.judul || "").toLowerCase();
          return (
            cat.includes("prestasi") ||
            cat.includes("sertifikat") ||
            title.includes("prestasi") ||
            title.includes("sains") ||
            title.includes("olimpiade")
          );
        });
        setJuknisPrestasi(filtered);
      }
    } catch (error) {
      console.error("Error fetching prestasi data:", error);
      toast.error("Gagal mengambil data prestasi");
    } finally {
      setLoading(false);
    }
  };

  const handleUploadRaport = async () => {
    if (!raportFile) {
      toast.error("Pilih file rapor terlebih dahulu");
      return;
    }

    setUploadingRaport(true);
    const formData = new FormData();
    formData.append("raport", raportFile);
    formData.append("academic_selected", academicSelected ? "1" : "0");
    formData.append("non_academic_selected", nonAcademicSelected ? "1" : "0");

    try {
      const res = await fetch(getApiUrl("/api/v1/peserta/berkas"), {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const result = await res.json();
      if (res.ok) {
        toast.success("File rapor berhasil diunggah!");
        setRaportFile(null);
        fetchData();
      } else {
        toast.error(result.message || "Gagal mengunggah file rapor");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan saat mengunggah file rapor");
    } finally {
      setUploadingRaport(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validasi: minimal 1 dokumen sudah diunggah ke server (prestasi_doc atau rapor)
    const hasUploadedDoc = documents.some((d) => d.fileUrl) || !!stats.berkasRaport;
    if (!hasUploadedDoc) {
      toast.error("Unggah minimal 1 dokumen prestasi terlebih dahulu sebelum melanjutkan.");
      return;
    }

    setSaving(true);

    try {
      const selectedDocs = documents.filter((item) => {
        const section = normalizeCompact(item.section);
        const name = normalizeCompact(item.nama);
        const jenis = normalizeCompact(item.jenisPrestasi);
        const isTka = section === "tka" || name.includes("tka") || jenis.includes("tka");
        const isOsis = name.includes("osis") || name.includes("osim") || name.includes("mpk") || name.includes("bes");
        const isPramuka = name.includes("pramuka");
        const isAcademic = (section === "olimpiade" || jenis.includes("olimpiade")) && !isTka;
        const isNonAcademic = section === "olahragaseni" && !isOsis && !isPramuka;

        if (isTka && !panelOpen.tka) return false;
        if (isOsis && !panelOpen.osis) return false;
        if (isPramuka && !panelOpen.pramuka) return false;
        if (isAcademic && !academicSelected) return false;
        if (isNonAcademic && !nonAcademicSelected) return false;
        return true;
      });

      const tkaDoc = selectedDocs.find(
        (item) => item.section === "tka" && item.kategoriTka,
      );
      const primaryPrestasi = pickPrimaryPrestasiItem(selectedDocs);

      const requestBody = {
        academic_selected: academicSelected,
        non_academic_selected: nonAcademicSelected,
        tka_selected: panelOpen.tka,
        osis_selected: panelOpen.osis,
        pramuka_selected: panelOpen.pramuka,
        nilai_rapor_avg: academicSelected ? nilaiRaporAvg : 0,
        rapor_band: academicSelected ? nilaiRaporBand : "",
        jenis_prestasi: primaryPrestasi?.jenisPrestasi || jenisPrestasi,
        tingkat_prestasi: primaryPrestasi?.tingkatPrestasi || tingkatPrestasi,
        jenis_juara: primaryPrestasi?.jenisJuara || jenisJuara,
        kategori_prestasi:
          primaryPrestasi?.kategoriPrestasi || kategoriPrestasi,
        kategori_tka: tkaDoc?.kategoriTka || kategoriTka,
        total_skor_prestasi: totalSkorLocal,
        prestasi_items: toRequestItems(
          selectedDocs,
          academicSelected,
          nonAcademicSelected,
          nilaiRaporBand,
        ),
      };
      console.log("📤 Sending prestasi_items to API:", JSON.stringify(requestBody.prestasi_items, null, 2));

      const res = await fetch(getApiUrl("/api/v1/peserta/prestasi"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });

      const result = await res.json();
      if (res.ok) {
        toast.success("Data prestasi berhasil disimpan!");
        const statusRes = await fetch(getApiUrl("/api/v1/peserta/status"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const statusResult = await statusRes.json().catch(() => null);
        const nextPage = getNextRegistrationPage(statusResult?.data || null);
        setTimeout(() => {
          router.push(nextPage);
        }, 900);
      } else {
        toast.error(result.message || "Gagal menyimpan data");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan sistem");
    } finally {
      setSaving(false);
    }
  };

  const addDocument = (
    section: DocumentSection,
    preset?: Partial<DocumentUpload>,
  ) => {
    setDocuments((prev) => {
      const sameSectionCount = prev.filter(
        (item) => item.section === section,
      ).length;
      const presetName = String(preset?.jenisPrestasi || "").trim();
      const nextName =
        preset?.nama ||
        (presetName && presetName !== "Kompetisi"
          ? `${presetName} ${
              prev.filter(
                (item) =>
                  item.section === section &&
                  String(item.jenisPrestasi || "").trim() === presetName,
              ).length + 1
            }`
          : `${sectionMeta[section].title} ${sameSectionCount + 1}`);

      return [
        ...prev,
        createSectionDocument(section, sameSectionCount, {
          ...preset,
          nama: nextName,
        }),
      ];
    });
  };

  const removeDocument = async (docId: string) => {
    const doc = documents.find((d) => d.id === docId);
    const dbId = doc?.dbId;

    if (!doc?.status?.peserta_uploaded || !dbId) {
      setDocuments(documents.filter((d) => d.id !== docId));
      return;
    }

    try {
      const res = await fetch(
        getApiUrl(`/api/v1/peserta/prestasi/doc/${dbId}`),
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (res.ok) {
        toast.success("Dokumen berhasil dihapus!");
        setDocuments(documents.filter((d) => d.id !== docId));
        fetchData();
      } else {
        toast.error("Gagal menghapus dokumen");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan saat menghapus dokumen");
    }
  };

  const handleUploadDoc = async (docId: string) => {
    const doc = documents.find((d) => d.id === docId);
    if (!doc?.file) {
      toast.error("Pilih file terlebih dahulu");
      return;
    }

    setDocuments(
      documents.map((d) => (d.id === docId ? { ...d, uploading: true } : d)),
    );

    const formData = new FormData();
    formData.append("file", doc.file);
    formData.append("client_id", doc.clientId);
    formData.append("section", doc.section);
    formData.append(
      "item_name",
      doc.nama || doc.fileName || "Dokumen Prestasi",
    );
    formData.append("jenis_prestasi", doc.jenisPrestasi || "");
    formData.append("tingkat_prestasi", doc.tingkatPrestasi || "");
    formData.append("jenis_juara", doc.jenisJuara || "");
    formData.append("kategori_prestasi", doc.kategoriPrestasi || "");
    formData.append("kategori_tka", doc.kategoriTka || "");
    formData.append("group_key", doc.groupKey || "");
    formData.append("nilai", String(doc.nilai ?? 0));
    formData.append("catatan", doc.catatan || "");
    formData.append("academic_selected", academicSelected ? "1" : "0");
    formData.append("non_academic_selected", nonAcademicSelected ? "1" : "0");

    try {
      const res = await fetch(
        getApiUrl("/api/v1/peserta/prestasi/upload-doc"),
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        },
      );

      let result: { message?: string } = {};
      try {
        result = await res.json();
      } catch {
        result = {};
      }

      if (res.ok) {
        toast.success("Dokumen berhasil diunggah!");
        fetchData();
      } else {
        toast.error(result.message || "Gagal mengunggah dokumen");
        setDocuments(
          documents.map((d) =>
            d.id === docId ? { ...d, uploading: false } : d,
          ),
        );
      }
    } catch (error) {
      toast.error("Terjadi kesalahan saat mengunggah");
      setDocuments(
        documents.map((d) => (d.id === docId ? { ...d, uploading: false } : d)),
      );
    }
  };

  const handleFileSelect = (docId: string, file: File | null) => {
    setDocuments(
      documents.map((d) =>
        d.id === docId ? { ...d, file, fileName: file?.name } : d,
      ),
    );
  };

  const updateDocument = (docId: string, patch: Partial<DocumentUpload>) => {
    setDocuments((prev) =>
      prev.map((doc) => {
        if (doc.id !== docId) return doc;
        const next = { ...doc, ...patch };
        next.groupKey = buildGroupKey(next);
        if (next.section === "tka") {
          next.nilai =
            next.kategoriTka === "Istimewa"
              ? 70
              : next.kategoriTka === "Baik"
                ? 60
                : Number(next.nilai ?? 0);
        } else if (next.section === "olimpiade" || next.section === "olahraga_seni") {
          // OSIS dan Pramuka punya nilai fixed = 30, jangan override
          const nm = normalizeCompact(next.nama);
          const isOsisPramuka = nm.includes("osis") || nm.includes("osim") || nm.includes("mpk") || nm.includes("bes") || nm.includes("pramuka");
          if (isOsisPramuka) {
            next.nilai = 30;
          } else {
            // Hitung ulang nilai otomatis setiap kali tingkat/juara/jenis/kategori berubah (untuk kompetisi akademik/non-akademik)
            const isNonKomp = next.jenisPrestasi.toLowerCase().includes("non");
            next.nilai = getJuknisScore(next.tingkatPrestasi, next.jenisJuara, next.kategoriPrestasi, !isNonKomp);
          }
        }
        if (patch.nama !== undefined && !patch.nama.trim()) {
          next.nama = sectionMeta[doc.section].title;
        }
        return next;
      }),
    );
  };

  const sectionDocuments = (section: DocumentSection) =>
    documents.filter((doc) => doc.section === section);

  const getDocumentScore = (doc: DocumentUpload) => {
    const normalizedName = normalizeCompact(doc.nama);
    const normalizedSection = normalizeCompact(doc.section);

    if (normalizedSection === "tka" || normalizedName.includes("tka")) {
      return doc.kategoriTka === "Istimewa" ? 70 : doc.kategoriTka === "Baik" ? 60 : 0;
    }

    if (
      normalizedName.includes("osis") ||
      normalizedName.includes("osim") ||
      normalizedName.includes("mpk") ||
      normalizedName.includes("bes") ||
      normalizedName.includes("pramuka")
    ) {
      return 30;
    }

    if (normalizedSection === "olimpiade" || normalizedSection === "olahraga_seni") {
      if (normalizedSection === "olimpiade" && !academicSelected) return 0;
      if (normalizedSection === "olahraga_seni" && !nonAcademicSelected) return 0;
      const isNonKompetisi = normalizeCompact(doc.jenisPrestasi).includes("non");
      return getJuknisScore(
        doc.tingkatPrestasi,
        doc.jenisJuara,
        doc.kategoriPrestasi,
        !isNonKompetisi,
      );
    }

    return Number(doc.nilai ?? 0);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-slate-600">Memuat data prestasi...</p>
      </div>
    );
  }

  if (!isPrestasiJalur) {
    return (
      <div className="max-w-2xl mx-auto p-4">
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            Pilih Jalur Prestasi Terlebih Dahulu
          </h2>
          <p className="text-sm text-slate-600 mb-4">
            Menu prestasi hanya aktif untuk peserta yang memilih jalur pendaftaran Prestasi.
          </p>
          <button
            onClick={() => router.push("/dashboard/jalur")}
            className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700"
          >
            Ke Halaman Jalur
          </button>
        </div>
      </div>
    );
  }


  // TKA doc & score
  const tkaDoc = sectionDocuments("tka")[0];
  const tkaScore =
    tkaDoc?.kategoriTka === "Istimewa"
      ? 70
      : tkaDoc?.kategoriTka === "Baik"
        ? 60
        : tkaDoc?.nilai ?? 0;

  const isOsisDoc = (doc: DocumentUpload) => normalizeCompact(doc.nama).includes("osis") || normalizeCompact(doc.nama).includes("osim") || normalizeCompact(doc.nama).includes("mpk") || normalizeCompact(doc.nama).includes("bes");
  const isPramukaDoc = (doc: DocumentUpload) => normalizeCompact(doc.nama).includes("pramuka");

  // OSIS & Pramuka doc
  const osisDoc = documents.find((doc) => isOsisDoc(doc));
  const pramukaDoc = documents.find((doc) => isPramukaDoc(doc));

  const prestasi_items_for_summary = documents
    // Include: saved items dari API, dan unsaved items dengan nilai > 0
    .filter(d => d.dbId || (d.nilai && d.nilai > 0))
    .map(d => {
      // Pastikan nilai di-calculate untuk item yang belum punya nilai dari API
      let nilai = d.nilai ?? 0;

      if (nilai === 0 && d.section !== "raport" && d.section !== "tka") {
        // Recalculate score jika belum ter-set
        const nm = normalizeCompact(d.nama);
        const isOsisPramuka = nm.includes("osis") || nm.includes("osim") || nm.includes("mpk") || nm.includes("bes") || nm.includes("pramuka");

        if (isOsisPramuka) {
          // OSIS/Pramuka selalu 30
          nilai = 30;
        } else if (d.section === "olimpiade" || d.section === "olahraga_seni") {
          // Recalculate untuk akademik/non-akademik kompetisi
          const isNonKomp = (d.jenisPrestasi || "").toLowerCase().includes("non");
          nilai = getJuknisScore(d.tingkatPrestasi || "", d.jenisJuara || "", d.kategoriPrestasi || "Perorangan", !isNonKomp);
        }
      }

      return {
        ...d,
        nilai,
        id: d.dbId,
        item_name: d.nama,
        status: d.verificationStatus
      };
    });

  const summaryRows = buildPrestasiSummaryRows({
    academic_selected: academicSelected,
    non_academic_selected: nonAcademicSelected,
    tka_selected: panelOpen.tka,
    osis_selected: panelOpen.osis,
    pramuka_selected: panelOpen.pramuka,
    nilai_rapor_avg: nilaiRaporAvg,
    rapor_band: nilaiRaporBand,
    skor_akademik: stats.skorAkademik,
    skor_non_akademik: stats.skorNonAkademik,
    skor_osis: stats.skorOsis,
    skor_pramuka: stats.skorPramuka,
    skor_tka: stats.skorTka,
    total_skor_prestasi: stats.totalSkor,
    jenis_prestasi: jenisPrestasi,
    tingkat_prestasi: tingkatPrestasi,
    jenis_juara: jenisJuara,
    kategori_prestasi: kategoriPrestasi,
    kategori_tka: kategoriTka,
    prestasi_items: prestasi_items_for_summary as any,
  });

  const visibleSummaryRows = summaryRows.filter(r => r.isSelected);
  const totalSkorLocal = calculatePrestasiTotal(visibleSummaryRows);

  const visibleNonAcademicRows = visibleSummaryRows.filter(r => r.kind === "non_academic" || r.kind === "other");

  const SelectInput = ({ value, onChange, disabled, children }: { value: string; onChange: (v: string) => void; disabled?: boolean; children: React.ReactNode }) => (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      style={{ appearance: "none", backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23888' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E")`, backgroundRepeat: "no-repeat", backgroundPosition: "right 0.5rem center", paddingRight: "1.5rem" }}
      className="w-full text-[11px] px-2 py-1.5 border border-slate-200 rounded-md bg-slate-50 text-slate-800 cursor-pointer focus:outline-none focus:border-indigo-400 disabled:opacity-50"
    >
      {children}
    </select>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 pt-4">
      {/* Title + Academic/Non-Academic toggle */}
      <div className="flex flex-col gap-3 mb-4 pb-2 border-b border-slate-100 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] font-medium tracking-widest uppercase text-slate-400">
          Prestasi — juknis SPMB 2026/2027
        </p>
        <div className="flex items-center gap-3">
          <label className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer transition-all select-none text-[10px] font-medium",
            academicSelected ? "bg-[#EEEDFE] border-[#AFA9EC] text-[#534AB7]" : "bg-slate-50 border-slate-200 text-slate-400"
          )}>
            <div className={cn("w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 transition-all", academicSelected ? "bg-[#7F77DD] border-[#7F77DD]" : "border-slate-300")}>
              {academicSelected && <CheckCircle className="h-2 w-2 text-white" />}
            </div>
            <input type="checkbox" checked={academicSelected} onChange={(e) => { applySelectionLocally(e.target.checked, nonAcademicSelected); syncSelection(e.target.checked, nonAcademicSelected); }} className="hidden" />
            Prestasi Akademik
          </label>
          <label className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer transition-all select-none text-[10px] font-medium",
            nonAcademicSelected ? "bg-[#E1F5EE] border-[#5DCAA5] text-[#0F6E56]" : "bg-slate-50 border-slate-200 text-slate-400"
          )}>
            <div className={cn("w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 transition-all", nonAcademicSelected ? "bg-[#1D9E75] border-[#1D9E75]" : "border-slate-300")}>
              {nonAcademicSelected && <CheckCircle className="h-2 w-2 text-white" />}
            </div>
            <input type="checkbox" checked={nonAcademicSelected} onChange={(e) => { applySelectionLocally(academicSelected, e.target.checked); syncSelection(academicSelected, e.target.checked); }} className="hidden" />
            Prestasi Non Akademik
          </label>
        </div>
      </div>

      <div className="grid gap-4 items-start lg:grid-cols-[218px_1fr]">
        {/* LEFT PANEL: Toggle cards */}
        <div className="flex flex-col gap-2">

          {/* Rapor */}
          {academicSelected && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => togglePanel("rapor")}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left",
                  panelOpen.rapor ? "bg-[#EEEDFE]" : "hover:bg-slate-50"
                )}
              >
                <div className={cn(
                  "w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all",
                  panelOpen.rapor ? "bg-[#7F77DD] border-[#7F77DD]" : "border-slate-300"
                )}>
                  {panelOpen.rapor && <CheckCircle className="h-2.5 w-2.5 text-white" />}
                </div>
                <span className={cn("text-[11px] font-medium leading-snug", panelOpen.rapor ? "text-[#3C3489]" : "text-slate-600")}>
                  Prestasi Akademik - Upload Rapor
                </span>
              </button>
              {panelOpen.rapor && (
                <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">
                  {/* Upload rapor */}
                  <div>
                    <input type="file" id="raport-upload" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setRaportFile(e.target.files?.[0] || null)} className="hidden" />
                    <label htmlFor="raport-upload" className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-lg p-2 text-center cursor-pointer hover:bg-slate-50 transition-colors">
                      <FileUp className="h-4 w-4 text-slate-400 mb-0.5" />
                      <span className="text-[10px] text-slate-400">Upload <b className="text-indigo-500">Rapor</b></span>
                      {(raportFile || raportStoredName) && (
                        <span className="text-[9px] text-indigo-600 mt-0.5 break-all">{raportFile?.name || raportStoredName}</span>
                      )}
                    </label>
                    {raportFile && (
                      <button onClick={handleUploadRaport} disabled={uploadingRaport} className="mt-1 w-full text-[10px] font-bold bg-indigo-600 text-white rounded py-1 hover:bg-indigo-700 disabled:opacity-50">
                        {uploadingRaport ? "Mengunggah..." : "UNGGAH"}
                      </button>
                    )}
                  </div>
                  {/* Band nilai */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400">Rentang Nilai Rata-rata</label>
                    <SelectInput value={nilaiRaporBand} onChange={(v) => { setNilaiRaporBand(v); setNilaiRaporAvg(bandToAverage(v)); }}>
                      <option value="">— Pilih rentang —</option>
                      <option value="85-87">85 – 87</option>
                      <option value="88-90">88 – 90</option>
                      <option value="91-93">91 – 93</option>
                      <option value="94-96">94 – 96</option>
                      <option value="97-100">97 – 100</option>
                    </SelectInput>
                  </div>
                  {/* Skor rapor hanya ditampilkan di total bar bawah */}
                </div>
              )}
            </div>
          )}

          {/* TKA */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => togglePanel("tka")}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left",
                panelOpen.tka ? "bg-[#EEEDFE]" : "hover:bg-slate-50"
              )}
            >
              <div className={cn(
                "w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all",
                panelOpen.tka ? "bg-[#7F77DD] border-[#7F77DD]" : "border-slate-300"
              )}>
                {panelOpen.tka && <CheckCircle className="h-2.5 w-2.5 text-white" />}
              </div>
              <span className={cn("text-[11px] font-medium leading-snug", panelOpen.tka ? "text-[#3C3489]" : "text-slate-600")}>
                TKA Prestasi
              </span>
            </button>
            {panelOpen.tka && tkaDoc && (
              <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">
                {/* Upload TKA */}
                <div>
                  <input type="file" id={`file-${tkaDoc.id}`} accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => handleFileSelect(tkaDoc.id, e.target.files?.[0] || null)} className="hidden" />
                  <label htmlFor={`file-${tkaDoc.id}`} className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-lg p-2 text-center cursor-pointer hover:bg-slate-50 transition-colors">
                    <FileUp className="h-4 w-4 text-slate-400 mb-0.5" />
                    <span className="text-[10px] text-slate-400">Upload <b className="text-indigo-500">berkas TKA</b></span>
                    {(tkaDoc.file || tkaDoc.fileName) && (
                      <span className="text-[9px] text-indigo-600 mt-0.5 break-all">{tkaDoc.file?.name || tkaDoc.fileName}</span>
                    )}
                  </label>
                  {tkaDoc.file && (
                    <button onClick={() => handleUploadDoc(tkaDoc.id)} disabled={tkaDoc.uploading} className="mt-1 w-full text-[10px] font-bold bg-indigo-600 text-white rounded py-1 hover:bg-indigo-700 disabled:opacity-50">
                      {tkaDoc.uploading ? "..." : "UNGGAH"}
                    </button>
                  )}
                </div>
                {/* Pilih kategori TKA */}
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400">Kategori Nilai TKA</label>
                  <SelectInput value={tkaDoc.kategoriTka} onChange={(v) => updateDocument(tkaDoc.id, { kategoriTka: v, nilai: v === "Istimewa" ? 70 : v === "Baik" ? 60 : 0 })}>
                    <option value="">— Pilih kategori —</option>
                    <option value="Baik">Baik</option>
                    <option value="Istimewa">Istimewa</option>
                  </SelectInput>
                </div>
                {/* Skor TKA */}
                <div className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">Skor TKA</span>
                  <span className="text-base font-medium text-slate-800">{tkaScore ? String(tkaScore) : "—"}</span>
                </div>
              </div>
            )}
          </div>

          {/* OSIS */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => {
                if (!osisDoc) {
                  addDocument("olahraga_seni", {
                    jenisPrestasi: "Non-Kompetisi",
                    nama: "Ketua OSIS/OSIM/MPK/BES",
                    nilai: 30,
                  });
                }
                togglePanel("osis");
              }}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left",
                panelOpen.osis ? "bg-[#EEEDFE]" : "hover:bg-slate-50",
              )}
            >
              <div
                className={cn(
                  "w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all",
                  panelOpen.osis ? "bg-[#7F77DD] border-[#7F77DD]" : "border-slate-300",
                )}
              >
                {panelOpen.osis && <CheckCircle className="h-2.5 w-2.5 text-white" />}
              </div>
              <span className={cn("text-[11px] font-medium leading-snug", panelOpen.osis ? "text-[#3C3489]" : "text-slate-600")}>
                Prestasi Non Akademik / OSIS / OSIM / MPK / BES
              </span>
            </button>
            {panelOpen.osis && osisDoc && (
              <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">
                <div>
                  <input type="file" id={`file-${osisDoc.id}`} accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => handleFileSelect(osisDoc.id, e.target.files?.[0] || null)} className="hidden" />
                  <label htmlFor={`file-${osisDoc.id}`} className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-lg p-2 text-center cursor-pointer hover:bg-slate-50 transition-colors">
                    <FileUp className="h-4 w-4 text-slate-400 mb-0.5" />
                    <span className="text-[10px] text-slate-400">Upload <b className="text-indigo-500">SK / sertifikat</b></span>
                    {(osisDoc.file || osisDoc.fileName) && (
                      <span className="text-[9px] text-indigo-600 mt-0.5 break-all">{osisDoc.file?.name || osisDoc.fileName}</span>
                    )}
                  </label>
                  {osisDoc.file && (
                    <button onClick={() => handleUploadDoc(osisDoc.id)} disabled={osisDoc.uploading} className="mt-1 w-full text-[10px] font-bold bg-indigo-600 text-white rounded py-1 hover:bg-indigo-700 disabled:opacity-50">
                      {osisDoc.uploading ? "..." : "UNGGAH"}
                    </button>
                  )}
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">Skor otomatis</span>
                  <span className="text-base font-medium text-slate-800">30</span>
                </div>
                <button type="button" onClick={() => { removeDocument(osisDoc.id); togglePanel("osis"); }} className="text-[9px] text-red-400 hover:text-red-600 text-right">Hapus</button>
              </div>
            )}
          </div>

          {/* Pramuka */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => {
                if (!pramukaDoc) {
                  addDocument("olahraga_seni", {
                    jenisPrestasi: "Non-Kompetisi",
                    nama: "Kepanduan (Pramuka) Garuda",
                    nilai: 30,
                  });
                }
                togglePanel("pramuka");
              }}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left",
                panelOpen.pramuka ? "bg-[#EEEDFE]" : "hover:bg-slate-50",
              )}
            >
              <div
                className={cn(
                  "w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all",
                  panelOpen.pramuka ? "bg-[#7F77DD] border-[#7F77DD]" : "border-slate-300",
                )}
              >
                {panelOpen.pramuka && <CheckCircle className="h-2.5 w-2.5 text-white" />}
              </div>
              <span className={cn("text-[11px] font-medium leading-snug", panelOpen.pramuka ? "text-[#3C3489]" : "text-slate-600")}>
                Prestasi Non Akademik / Kepanduan (Pramuka) Garuda
              </span>
            </button>
            {panelOpen.pramuka && pramukaDoc && (
              <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">
                <div>
                  <input type="file" id={`file-${pramukaDoc.id}`} accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => handleFileSelect(pramukaDoc.id, e.target.files?.[0] || null)} className="hidden" />
                  <label htmlFor={`file-${pramukaDoc.id}`} className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-lg p-2 text-center cursor-pointer hover:bg-slate-50 transition-colors">
                    <FileUp className="h-4 w-4 text-slate-400 mb-0.5" />
                    <span className="text-[10px] text-slate-400">Upload <b className="text-indigo-500">sertifikat Pramuka</b></span>
                    {(pramukaDoc.file || pramukaDoc.fileName) && (
                      <span className="text-[9px] text-indigo-600 mt-0.5 break-all">{pramukaDoc.file?.name || pramukaDoc.fileName}</span>
                    )}
                  </label>
                  {pramukaDoc.file && (
                    <button onClick={() => handleUploadDoc(pramukaDoc.id)} disabled={pramukaDoc.uploading} className="mt-1 w-full text-[10px] font-bold bg-indigo-600 text-white rounded py-1 hover:bg-indigo-700 disabled:opacity-50">
                      {pramukaDoc.uploading ? "..." : "UNGGAH"}
                    </button>
                  )}
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">Skor otomatis</span>
                  <span className="text-base font-medium text-slate-800">30</span>
                </div>
                <button type="button" onClick={() => { removeDocument(pramukaDoc.id); togglePanel("pramuka"); }} className="text-[9px] text-red-400 hover:text-red-600 text-right">Hapus</button>
              </div>
            )}
          </div>
        </div>

          {/* RIGHT PANEL: Horizontal scroll cards + total */}
          <div className="flex flex-col gap-4">
          {/* Horizontal scroll area */}
          <div className="overflow-x-auto pb-2" style={{ scrollbarWidth: "thin" }}>
            <div className="flex gap-3 items-start" style={{ minWidth: "max-content" }}>
              {/* Academic cards (olimpiade) */}
              {academicSelected && sectionDocuments("olimpiade").map((doc) => (
                <CompetitionCard
                  key={doc.id}
                  doc={doc}
                  type="ac"
                  onUpdate={updateDocument}
                  onFileSelect={handleFileSelect}
                  onUpload={handleUploadDoc}
                  onRemove={removeDocument}
                  onPreviewDoc={setActivePrestasiDoc}
                />
              ))}

              {/* Non-Academic cards (olahraga_seni — excluding OSIS/Pramuka) */}
              {nonAcademicSelected && sectionDocuments("olahraga_seni")
                .filter(d => d.nama !== "Ketua OSIS/OSIM/MPK/BES" && d.nama !== "Kepanduan (Pramuka) Garuda")
                .map((doc) => (
                  <CompetitionCard
                    key={doc.id}
                    doc={doc}
                    type="na"
                    onUpdate={updateDocument}
                    onFileSelect={handleFileSelect}
                    onUpload={handleUploadDoc}
                    onRemove={removeDocument}
                    onPreviewDoc={setActivePrestasiDoc}
                  />
                ))}

              {/* Add buttons */}
              <div className="flex flex-col gap-2 flex-shrink-0 w-full sm:w-auto">
                {academicSelected && (
                  <button
                    type="button"
                    onClick={() => addDocument("olimpiade", { jenisPrestasi: "Kompetisi" })}
                    className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 cursor-pointer bg-transparent text-center transition-colors hover:bg-slate-50"
                    style={{ minWidth: "140px", maxWidth: "140px", borderColor: "#AFA9EC" }}
                  >
                    <span className="text-[9px] font-medium uppercase px-2 py-0.5 rounded-full bg-[#EEEDFE] text-[#534AB7]">Prestasi Akademik</span>
                    <Plus className="h-4 w-4 text-slate-400" />
                    <span className="text-[10px] text-slate-400 leading-snug">Tambah prestasi<br/>Akademik</span>
                  </button>
                )}
                {nonAcademicSelected && (
                  <button
                    type="button"
                    onClick={() => addDocument("olahraga_seni", { jenisPrestasi: "Kompetisi" })}
                    className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 cursor-pointer bg-transparent text-center transition-colors hover:bg-slate-50"
                    style={{ minWidth: "140px", maxWidth: "140px", borderColor: "#5DCAA5" }}
                  >
                    <span className="text-[9px] font-medium uppercase px-2 py-0.5 rounded-full bg-[#E1F5EE] text-[#0F6E56]">Prestasi Non Akademik</span>
                    <Plus className="h-4 w-4 text-slate-400" />
                    <span className="text-[10px] text-slate-400 leading-snug">Tambah prestasi<br/>Non Akademik</span>
                  </button>
                )}
              </div>
            </div>
          </div>
{/* Total bar + Simpan */}
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col gap-3">
            {/* Breakdown skor */}
            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-3 lg:grid-cols-6">
              <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                <p className="text-[8px] uppercase tracking-wider text-slate-400">Rapor</p>
                <p className="text-sm font-medium text-slate-700">
                  {summaryRows.find(r => r.kind === "rapor")?.value || "—"}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                <p className="text-[8px] uppercase tracking-wider text-slate-400">TKA</p>
                <p className="text-sm font-medium text-slate-700">
                  {summaryRows.find(r => r.kind === "tka")?.value || "—"}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                <p className="text-[8px] uppercase tracking-wider text-slate-400">Skor Akademik</p>
                <p className="text-sm font-medium text-slate-700">
                  {visibleSummaryRows.filter(r => r.kind === "academic").reduce((sum, r) => sum + Number(r.value || 0), 0).toFixed(1)}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                <p className="text-[8px] uppercase tracking-wider text-slate-400">OSIS</p>
                <p className="text-sm font-medium text-slate-700">
                  {summaryRows.find(r => r.kind === "osis")?.value || "—"}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                <p className="text-[8px] uppercase tracking-wider text-slate-400">Pramuka</p>
                <p className="text-sm font-medium text-slate-700">
                  {summaryRows.find(r => r.kind === "pramuka")?.value || "—"}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                <p className="text-[8px] uppercase tracking-wider text-slate-400">Skor Non Akademik</p>
                <p className="text-sm font-medium text-slate-700">
                  {visibleNonAcademicRows.reduce((sum, r) => sum + Number(r.value || 0), 0).toFixed(1)}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Total skor</p>
                <p className="text-2xl font-medium text-slate-900">{formatScore(totalSkorLocal)}</p>
              </div>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50 transition-all"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                SIMPAN SEMUA
              </button>
            </div>
          </div>
          <p className="text-[10px] text-slate-400 text-center font-medium">** Penilai sesuaikan dengan juknis</p>
        </div>

      </div>

      {/* PREVIEW MODAL PRESTASI */}
      {activePrestasiDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 truncate">
                {activePrestasiDoc.fileName || activePrestasiDoc.nama || 'Dokumen'}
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
              {activePrestasiDoc.fileUrl?.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={getApiUrl(activePrestasiDoc.fileUrl)}
                  className="w-full h-full"
                  title="PDF Preview"
                />
              ) : (
                <img
                  src={getApiUrl(activePrestasiDoc.fileUrl)}
                  alt={activePrestasiDoc.fileName || activePrestasiDoc.nama}
                  className="max-w-full max-h-full object-contain"
                />
              )}
            </div>

            {/* Footer */}
            <div className="flex gap-2 p-4 border-t border-slate-100">
              <a
                href={getApiUrl(activePrestasiDoc.fileUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium text-center text-[9px]"
              >
                Buka di Tab Baru
              </a>
              <button
                onClick={() => setActivePrestasiDoc(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 font-medium text-[9px]"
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


type CompetitionCardProps = {
  doc: DocumentUpload;
  type: "ac" | "na";
  onUpdate: (docId: string, patch: Partial<DocumentUpload>) => void;
  onFileSelect: (docId: string, file: File | null) => void;
  onUpload: (docId: string) => void;
  onRemove: (docId: string) => void;
  onPreviewDoc?: (doc: DocumentUpload) => void;
};

function CompetitionCard({ doc, type, onUpdate, onFileSelect, onUpload, onRemove, onPreviewDoc }: CompetitionCardProps) {
  const locked = doc.sekolahVerified || doc.dinasVerified || doc.superAdminVerified;
  const isRejected = doc.verificationStatus === "REJECTED";
  const isAcademic = type === "ac";
  const isKompetitif = !doc.jenisPrestasi.toLowerCase().includes("non");

  // Score calculation sesuai juknis
  const autoScore = (() => {
    const isNonKomp = doc.jenisPrestasi.toLowerCase().includes("non");
    return getJuknisScore(doc.tingkatPrestasi, doc.jenisJuara, doc.kategoriPrestasi, !isNonKomp);
  })();

  const ddClass = "w-full text-[10px] px-1.5 py-1 border rounded bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-400 disabled:opacity-50";

  const tingkatOptions = isKompetitif
    ? ["Internasional", "Nasional", "Regional/Wilayah", "Provinsi", "Tingkat Kota"]
    : ["Internasional", "Nasional", "Provinsi", "Tingkat Kota"];

  return (
    <div
      className={cn("bg-white border border-slate-200 rounded-xl overflow-hidden flex-shrink-0", isAcademic ? "border-t-[#7F77DD]" : "border-t-[#1D9E75]")}
      style={{ minWidth: "196px", maxWidth: "196px", borderTopWidth: "2px", borderTopColor: isAcademic ? "#7F77DD" : "#1D9E75" }}
    >
      {/* Header */}
      <div className="px-2.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
        <span className={cn("text-[9px] font-medium uppercase px-2 py-0.5 rounded-full", isAcademic ? "bg-[#EEEDFE] text-[#534AB7]" : "bg-[#E1F5EE] text-[#0F6E56]")}>
          {isAcademic ? "Prestasi Akademik" : "Prestasi Non Akademik"}
        </span>
        {!locked && (
          <button onClick={() => onRemove(doc.id)} className="text-slate-400 hover:text-red-500 transition-colors text-xs leading-none">✕</button>
        )}
      </div>

      {/* Body */}
      <div className="p-2.5 flex flex-col gap-2">
        {/* Rejection notice */}
        {isRejected && (
          <div className="rounded-lg bg-red-500 text-white p-2 text-[9px]">
            <p className="font-bold">Ditolak:</p>
            <p>{doc.sekolahNotes || doc.catatan || "Tidak memenuhi syarat"}</p>
          </div>
        )}

        {/* Upload berkas */}
        <div>
          <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400 block mb-1">Berkas</label>
          <input type="file" id={`file-${doc.id}`} accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => onFileSelect(doc.id, e.target.files?.[0] || null)} disabled={locked} className="hidden" />
          <label
            htmlFor={`file-${doc.id}`}
            className="flex flex-col items-center border border-dashed border-slate-300 rounded-lg p-1.5 text-center cursor-pointer hover:bg-slate-50 transition-colors"
          >
            <FileUp className="h-3 w-3 text-slate-400" />
            <span className="text-[9px] text-slate-400 mt-0.5">Upload <b className="text-indigo-500">berkas</b></span>
            <span className="text-[8px] text-indigo-600 break-all leading-tight">{doc.file?.name || doc.fileName || ""}</span>
          </label>
          {doc.file && (
            <button onClick={() => onUpload(doc.id)} disabled={doc.uploading || locked} className="mt-1 w-full text-[9px] font-bold bg-slate-800 text-white rounded py-0.5 hover:bg-slate-900 disabled:opacity-40">
              {doc.uploading ? "..." : "UNGGAH"}
            </button>
          )}
          {doc.fileUrl && !doc.file && (
            <button type="button" onClick={() => onPreviewDoc?.(doc)} className="flex items-center justify-center gap-1 text-center text-[9px] text-indigo-500 mt-0.5 w-full hover:text-indigo-700 py-1 rounded hover:bg-indigo-50">
              <Eye className="h-3.5 w-3.5" />
              <span>Lihat file</span>
            </button>
          )}
        </div>

        {/* Toggle Kompetitif/Non-Kompetitif */}
        <div>
          <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400 block mb-1">Jenis Prestasi</label>
          <div className={cn("flex border rounded overflow-hidden", isAcademic ? "border-[#AFA9EC]" : "border-[#5DCAA5]")}>
            {["Kompetisi", "Non-Kompetisi"].map((jenis) => {
              const isActive = jenis === "Kompetisi" ? !doc.jenisPrestasi.toLowerCase().includes("non") : doc.jenisPrestasi.toLowerCase().includes("non");
              return (
                <button
                  key={jenis}
                  type="button"
                  onClick={() => onUpdate(doc.id, { jenisPrestasi: jenis })}
                  disabled={locked}
                  className={cn(
                    "flex-1 text-[9px] font-medium py-1 transition-all border-0",
                    jenis !== "Kompetisi" && "border-l border-slate-200",
                    isActive
                      ? isAcademic ? "bg-[#7F77DD] text-white" : "bg-[#1D9E75] text-white"
                      : "bg-transparent text-slate-500"
                  )}
                >
                  {jenis === "Kompetisi" ? "Komp." : "Non Komp."}
                </button>
              );
            })}
          </div>
          {doc.jenisPrestasi && (
            <span className="text-[8px] text-indigo-500 mt-0.5 block">
              {isKompetitif ? "Tabel A" : "Tabel B"}
            </span>
          )}
        </div>

        {/* Tingkat kejuaraan */}
        <div>
          <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400 block mb-1">Tingkat Kejuaraan</label>
          <select value={doc.tingkatPrestasi} onChange={(e) => onUpdate(doc.id, { tingkatPrestasi: e.target.value })} disabled={locked} className={ddClass} style={{ appearance: "none" }}>
            <option value="">— Pilih tingkat —</option>
            {tingkatOptions.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        {/* Jenis peserta */}
        <div>
          <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400 block mb-1">Jenis Peserta</label>
          <select value={doc.kategoriPrestasi} onChange={(e) => onUpdate(doc.id, { kategoriPrestasi: e.target.value })} disabled={locked} className={ddClass} style={{ appearance: "none" }}>
            <option value="">— Pilih jenis —</option>
            <option value="Perorangan">Perorangan</option>
            <option value="Beregu (2 sd 11)">Beregu (2 sd 11)</option>
            <option value="Masal (12 ke atas)">Masal (12 ke atas)</option>
          </select>
        </div>

        {/* Juara */}
        <div>
          <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400 block mb-1">Juara</label>
          <select value={doc.jenisJuara} onChange={(e) => onUpdate(doc.id, { jenisJuara: e.target.value })} disabled={locked} className={ddClass} style={{ appearance: "none" }}>
            <option value="">— Pilih juara —</option>
            {[1, 2, 3].map(n => {
              return <option key={n} value={`Juara ${n}`}>Juara {n}</option>;
            })}
          </select>
        </div>

        {/* Score otomatis */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-2 text-center">
          <p className="text-lg font-medium text-slate-900">{autoScore || "—"}</p>
          <p className="text-[9px] text-slate-400 uppercase tracking-wider">Skor otomatis</p>
        </div>
      </div>

    </div>
  );
}
