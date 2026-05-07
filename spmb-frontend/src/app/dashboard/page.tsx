"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle,
  CheckSquare,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  GraduationCap,
  Mail,
  MessageSquare,
  Printer,
  Route,
  School,
  ShieldCheck,
  Trophy,
  User,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";
import PrestasiReadonlyView from "@/components/shared/PrestasiReadonlyView";
import { buildPrestasiSummaryRows } from "@/lib/prestasi-summary";
import {
  getRegistrationStepState,
  isActivePrestasiJalur,
  isStepReopenableAfterFinalization,
} from "@/lib/registration-steps";
import { socketClient } from "@/lib/socket";
import { cn } from "@/lib/utils";

interface DashboardStats {
  no_pendaftaran: string;
  nama: string;
  status: string;
  complete_datadiri?: number;
  complete_perwalian?: number;
  complete_berkas?: number;
  complete_prestasi?: number;
  self_konfirmation?: number;
  catatan_berkas?: string | null;
  status_data_diri: boolean;
  status_perwalian: boolean;
  status_berkas: boolean;
  status_prestasi: boolean;
  status_sekolah: boolean;
  status_konfirmasi: boolean;
  id_jalur: number | null;
  jalur_nama: string;
  progress: number;
  academic_selected?: boolean;
  non_academic_selected?: boolean;
  rapor_band?: string;
  status_biodata?: string;
  alasan_biodata?: string;
  status_orang_tua?: string;
  alasan_orang_tua?: string;
  status_alamat?: string;
  alasan_alamat?: string;
  nilai_rapor_avg?: number;
  skor_akademik?: number;
  skor_non_akademik?: number;
  skor_tka?: number;
  skor_osis?: number;
  skor_pramuka?: number;
  total_skor_prestasi?: number;
  jenis_prestasi?: string;
  kategori_prestasi?: string;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  kategori_tka?: string;
  prestasi_doc_statuses?: DashboardPrestasiDoc[];
  prestasi_items?: DashboardPrestasiDoc[];
}

interface DashboardRejectedBerkas {
  id_berkas: number;
  nama_berkas: string;
  status: string;
  catatan_admin?: string;
}

interface DashboardPrestasiDoc {
  client_id?: string;
  id?: number;
  status?: string;
  nilai?: number;
  value?: number;
  sekolah_selected_value?: number;
  kategori_tka?: string;
  section?: string;
  group_key?: string;
  sekolah_verified?: boolean;
  dinas_verified?: boolean;
  super_admin_verified?: boolean;
  item_name?: string;
  nama?: string;
  original_filename?: string;
  jenis_prestasi?: string;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  kategori_prestasi?: string;
  catatan?: string;
  sekolah_notes?: string;
  dinas_notes?: string;
  super_admin_notes?: string;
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
  return (value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9()\/\-\s]/g, "")
    .trim();
}

function normalizePrestasiSignatureValue(value?: string | number | boolean | null): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9\/\-\s]/g, "");
}

function buildPrestasiDocSignature(doc: Partial<DashboardPrestasiDoc>) {
  return [
    doc.client_id,
    doc.section,
    doc.group_key,
    doc.item_name || doc.nama || doc.original_filename,
    doc.jenis_prestasi,
    doc.tingkat_prestasi,
    doc.jenis_juara,
    doc.kategori_prestasi,
    doc.kategori_tka,
  ]
    .map(normalizePrestasiSignatureValue)
    .filter(Boolean)
    .join("|");
}

function pickFirst(...values: unknown[]) {
  for (const value of values) {
    if (value == null) continue;
    if (typeof value === "string" && value.trim().length === 0) continue;
    if (typeof value === "number" && !Number.isFinite(value)) continue;
    return value;
  }
  return "";
}

function computePrestasiDocValue(doc: DashboardPrestasiDoc) {
  const nilai = Number(
    pickFirst(doc.nilai, doc.value, doc.sekolah_selected_value, 0),
  );
  if (Number.isFinite(nilai) && nilai > 0) return nilai;

  const kategoriTka = String(
    pickFirst(doc.kategori_tka, (doc as any).kategoriTka, ""),
  ).toLowerCase();
  if (kategoriTka.includes("istimewa")) return 70;
  if (kategoriTka.includes("baik")) return 60;

  const jenisPrestasi = String(
    pickFirst(doc.jenis_prestasi, (doc as any).jenisPrestasi, ""),
  ).toLowerCase();
  const tingkatPrestasi = String(
    pickFirst(doc.tingkat_prestasi, (doc as any).tingkatPrestasi, ""),
  ).toLowerCase();
  const jenisJuara = String(
    pickFirst(doc.jenis_juara, (doc as any).jenisJuara, ""),
  )
    .toLowerCase()
    .replace(/\s+/g, "_");
  const kategoriPrestasi = String(
    pickFirst(doc.kategori_prestasi, (doc as any).kategoriPrestasi, ""),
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

function isNonAcademicPrestasiDoc(doc: DashboardPrestasiDoc): boolean {
  const name = normalizeDocName(
    String(pickFirst(doc.item_name, doc.nama, doc.original_filename, "")),
  );
  const section = normalizeDocName(doc.section || "");
  const jenis = normalizeDocName(doc.jenis_prestasi || "");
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

function getPrestasiDocName(doc: DashboardPrestasiDoc): string {
  return String(
    doc.item_name || doc.nama || doc.original_filename || "Dokumen Prestasi",
  ).trim();
}

function getPrestasiSummaryValue(doc: DashboardPrestasiDoc): number {
  const directValue = Number(
    pickFirst(doc.nilai, doc.value, doc.sekolah_selected_value, 0),
  );
  if (directValue > 0) return directValue;

  const name = normalizeDocName(getPrestasiDocName(doc));
  if (
    name.includes("osis") ||
    name.includes("osim") ||
    name.includes("mpk") ||
    name.includes("bes") ||
    name.includes("pramuka")
  ) {
    return 30;
  }

  if (name.includes("tka")) {
    const kategori = String(doc.kategori_tka || "").toLowerCase();
    if (kategori.includes("istimewa")) return 70;
    if (kategori.includes("baik")) return 60;
  }

  return computePrestasiDocValue(doc);
}

function getPrestasiRejectReason(doc: DashboardPrestasiDoc): string {
  const isVerified = Boolean(
    doc.sekolah_verified || doc.dinas_verified || doc.super_admin_verified,
  );
  if (isVerified) return "";

  return String(
    doc.sekolah_notes ||
      doc.dinas_notes ||
      doc.super_admin_notes ||
      doc.catatan ||
      "",
  ).trim();
}

function isPrestasiRejected(doc: DashboardPrestasiDoc): boolean {
  return getPrestasiRejectReason(doc).length > 0;
}

function dedupePrestasiDocs<T extends { client_id?: string; id?: number; item_name?: string; nama?: string; original_filename?: string }>(
  docs: T[],
): T[] {
  const seen = new Set<string>();
  return docs.filter((doc) => {
    const signature = buildPrestasiDocSignature(doc as Partial<DashboardPrestasiDoc>);
    const key =
      signature ||
      String(doc.client_id || "").trim() ||
      (doc.id ? `id:${doc.id}` : "") ||
      String(doc.item_name || doc.nama || doc.original_filename || "").trim();
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

interface JadwalItem {
  id: number;
  tanggal: string;
  judul: string;
  deskripsi: string;
  status: string;
  urutan: number;
}

interface SiteSettings {
  email_url: string;
  website_url: string;
  whatsapp_url: string;
  announcement_open?: boolean;
}

interface JuknisItem {
  id: number;
  judul: string;
  file_url: string;
  is_active: boolean;
}

export default function DashboardPage() {
  const { user, token, isAuthenticated } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [rejectedBerkas, setRejectedBerkas] = useState<
    DashboardRejectedBerkas[]
  >([]);
  const [pendingReverificationBerkas, setPendingReverificationBerkas] =
    useState<DashboardRejectedBerkas[]>([]);
  const [prestasiDocs, setPrestasiDocs] = useState<DashboardPrestasiDoc[]>([]);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [jadwal, setJadwal] = useState<JadwalItem[]>([]);
  const [juknisList, setJuknisList] = useState<JuknisItem[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>({
    email_url: "spmb@batamkota.go.id",
    website_url: "https://spmb.batamkota.go.id",
    whatsapp_url: "https://wa.me/6282378522341",
  });

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

    const fetchStats = async () => {
      try {
        const [statusResponse, berkasResponse, prestasiResponse] =
          await Promise.all([
            fetch(`${apiUrl}/api/v1/peserta/status`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
            fetch(`${apiUrl}/api/v1/peserta/berkas/dynamic`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
            fetch(`${apiUrl}/api/v1/peserta/prestasi/docs`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);

        let rejectedDocs: DashboardRejectedBerkas[] = [];
        let pendingReverificationDocs: DashboardRejectedBerkas[] = [];
        if (berkasResponse.ok) {
          const berkasResult = await berkasResponse.json();
          const berkasList = Array.isArray(berkasResult.data)
            ? berkasResult.data
            : [];
          rejectedDocs = berkasList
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
            }));
          pendingReverificationDocs = berkasList
            .filter((doc: any) => isPendingReverification(doc))
            .map((doc: any) => ({
              id_berkas: doc.id_berkas,
              nama_berkas:
                doc.master_berkas?.nama_berkas ||
                doc.nama_berkas ||
                `Berkas #${doc.id_berkas}`,
              status: String(doc.status || ""),
              catatan_admin: doc.catatan_admin || "",
            }));
        }
        setRejectedBerkas(rejectedDocs);
        setPendingReverificationBerkas(pendingReverificationDocs);

        if (statusResponse.ok) {
          const result = await statusResponse.json();
          const data = result.data;
          const effectiveStatus =
            rejectedDocs.length > 0 &&
            String(data.status_berkas || "").toUpperCase() !== "DITERIMA"
              ? "REVISI"
              : data.status_berkas;
          const effectiveCatatan =
            data.catatan_berkas || rejectedDocs[0]?.catatan_admin || null;
          const stepState = getRegistrationStepState({
            idsekolah1: data.idsekolah1,
            idjalur: data.idjalur,
            complete_datadiri: data.complete_datadiri,
            complete_perwalian: data.complete_perwalian,
            complete_berkas: data.complete_berkas,
            complete_prestasi: data.complete_prestasi,
            self_konfirmation: data.self_konfirmation,
            status_berkas: effectiveStatus,
            nama_jalur: data.nama_jalur,
            prestasi_doc_statuses: Array.isArray(data.prestasi_doc_statuses)
              ? data.prestasi_doc_statuses
              : [],
          });

          setStats({
            no_pendaftaran: data.no_pendaftaran,
            nama: data.nama_lengkap || "Peserta",
            status: effectiveStatus,
            complete_datadiri: data.complete_datadiri,
            complete_perwalian: data.complete_perwalian,
            complete_berkas: data.complete_berkas,
            complete_prestasi: data.complete_prestasi,
            self_konfirmation: data.self_konfirmation,
            catatan_berkas: effectiveCatatan,
            status_data_diri: stepState.dataDiriDone,
            status_perwalian: stepState.perwalianDone,
            status_berkas: stepState.berkasDone,
            status_prestasi: stepState.prestasiDone,
            status_sekolah: stepState.sekolahDone,
            status_konfirmasi: stepState.konfirmasiDone,
            id_jalur: data.idjalur || null,
            jalur_nama: data.nama_jalur || "",
            progress: stepState.progressPercent,
            status_biodata: data.status_biodata,
            alasan_biodata: data.alasan_biodata,
            status_orang_tua: data.status_orang_tua,
            alasan_orang_tua: data.alasan_orang_tua,
            status_alamat: data.status_alamat,
            alasan_alamat: data.alasan_alamat,
            academic_selected: data.academic_selected,
            non_academic_selected: data.non_academic_selected,
            rapor_band: data.rapor_band,
            nilai_rapor_avg: data.nilai_rapor_avg,
            skor_akademik: data.skor_akademik,
            skor_non_akademik: data.skor_non_akademik,
            skor_tka: data.skor_tka,
            skor_osis: data.skor_osis,
            skor_pramuka: data.skor_pramuka,
            total_skor_prestasi: data.total_skor_prestasi,
            jenis_prestasi: data.jenis_prestasi,
            kategori_prestasi: data.kategori_prestasi,
            tingkat_prestasi: data.tingkat_prestasi,
            jenis_juara: data.jenis_juara,
            prestasi_items: Array.isArray(data.prestasi_items)
              ? data.prestasi_items
              : [],
            prestasi_doc_statuses: Array.isArray(data.prestasi_doc_statuses)
              ? data.prestasi_doc_statuses
              : [],
          });
        }
        if (prestasiResponse.ok) {
          const prestasiResult = await prestasiResponse.json();
          setPrestasiDocs(
            Array.isArray(prestasiResult.data) ? prestasiResult.data : [],
          );
        } else {
          setPrestasiDocs([]);
        }
      } catch (error) {
        console.error("Error fetching stats:", error);
      } finally {
        setIsLoadingStats(false);
      }
    };

    const fetchPublicInfo = async () => {
      try {
        const [jadwalRes, settingsRes, juknisRes] = await Promise.all([
          fetch(`${apiUrl}/api/v1/info/timeline`),
          fetch(`${apiUrl}/api/v1/info/settings`),
          fetch(`${apiUrl}/api/v1/info/juknis`),
        ]);

        if (jadwalRes.ok) {
          const result = await jadwalRes.json();
          if (result.data?.length > 0) setJadwal(result.data);
        }

        if (settingsRes.ok) {
          const result = await settingsRes.json();
          if (result.data) {
            setSiteSettings({
              email_url: result.data.email_url || "spmb@batamkota.go.id",
              website_url:
                result.data.website_url || "https://spmb.batamkota.go.id",
              whatsapp_url:
                result.data.whatsapp_url || "https://wa.me/6282378522341",
              announcement_open: result.data.announcement_open === true,
            });
          }
        }

        if (juknisRes.ok) {
          const result = await juknisRes.json();
          if (result.data)
            setJuknisList(
              result.data.filter((item: JuknisItem) => item.is_active),
            );
        }
      } catch (error) {
        console.error("Gagal fetch public info:", error);
      }
    };

    if (isAuthenticated && token) fetchStats();
    fetchPublicInfo();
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

  if (!user) return null;

  const isJalurPrestasi = isActivePrestasiJalur({
    nama_jalur: stats?.jalur_nama,
  });

  const registrationStatus = {
    idsekolah1: stats?.status_sekolah ? 1 : 0,
    idjalur: stats?.id_jalur ?? 0,
    complete_datadiri: stats?.complete_datadiri ?? (stats?.status_data_diri ? 1 : 0),
    complete_perwalian:
      stats?.complete_perwalian ?? (stats?.status_perwalian ? 1 : 0),
    complete_berkas: stats?.complete_berkas ?? (stats?.status_berkas ? 1 : 0),
    complete_prestasi:
      stats?.complete_prestasi ?? (stats?.status_prestasi ? 1 : 0),
    self_konfirmation:
      stats?.self_konfirmation ?? (stats?.status_konfirmasi ? 1 : 0),
    status_berkas: stats?.status,
    status_biodata: stats?.status_biodata,
    status_orang_tua: stats?.status_orang_tua,
    status_alamat: stats?.status_alamat,
    nama_jalur: stats?.jalur_nama,
    prestasi_doc_statuses: stats?.prestasi_doc_statuses ?? [],
  } satisfies Parameters<typeof getRegistrationStepState>[0];

  const stepState = getRegistrationStepState(registrationStatus);
  const flowLocked = stepState.konfirmasiDone;

  const totalSteps = isJalurPrestasi ? 7 : 6;
  const dashboardProgress = Math.round(stepState.progressPercent);
  const displayStatus = getDisplayStatus(
    stats?.status,
    siteSettings.announcement_open,
  );
  const statusMeta = getDashboardStatusMeta(
    stats?.status,
    siteSettings.announcement_open,
    stats?.status === "DITOLAK" || stats?.status === "REVISI"
      ? stats?.catatan_berkas || "status perlu diperbaiki"
      : undefined,
  );
  const isStepLockedAfterFinalization = (stepKey: Parameters<
    typeof isStepReopenableAfterFinalization
  >[1]) =>
    flowLocked && !isStepReopenableAfterFinalization(registrationStatus, stepKey);
  const isAllComplete = stepState.completedCount === totalSteps;
  const isGranularRejected =
    stats?.status_biodata === "REJECTED" ||
    stats?.status_orang_tua === "REJECTED" ||
    stats?.status_alamat === "REJECTED";
  const summaryPrestasiRows = buildPrestasiSummaryRows({
    academic_selected: stats?.academic_selected,
    non_academic_selected: stats?.non_academic_selected,
    tka_selected: (stats as any)?.tka_selected,
    osis_selected: (stats as any)?.osis_selected,
    pramuka_selected: (stats as any)?.pramuka_selected,
    nilai_rapor_avg: stats?.nilai_rapor_avg,
    rapor_band: stats?.rapor_band,
    skor_akademik: stats?.skor_akademik,
    skor_non_akademik: stats?.skor_non_akademik,
    skor_tka: stats?.skor_tka,
    total_skor_prestasi: stats?.total_skor_prestasi,
    jenis_prestasi: stats?.jenis_prestasi,
    tingkat_prestasi: stats?.tingkat_prestasi,
    jenis_juara: stats?.jenis_juara,
    kategori_prestasi: stats?.kategori_prestasi,
    kategori_tka: stats?.kategori_tka,
    skor_osis: stats?.skor_osis,
    skor_pramuka: stats?.skor_pramuka,
    prestasi_items: Array.isArray(stats?.prestasi_items)
      ? stats.prestasi_items
      : [],
    prestasi_doc_statuses: dedupePrestasiDocs([
      ...(Array.isArray(stats?.prestasi_doc_statuses)
        ? stats.prestasi_doc_statuses
        : []),
      ...prestasiDocs,
    ]),
  });
  const visibleSummaryRows = summaryPrestasiRows.filter((row) => row.isSelected);
  const summaryRaporRow = visibleSummaryRows.find((row) => row.kind === "rapor");
  const summaryTkaRow = visibleSummaryRows.find((row) => row.kind === "tka");
  const summaryNonAcademicRows = visibleSummaryRows.filter(
    (row) => row.kind === "non_academic" || row.kind === "other",
  );
  const topStatusLabel = isLoadingStats
    ? "..."
    : isGranularRejected
      ? "PERLU PERBAIKAN"
      : statusMeta.title;
  const visibleRejectedNames =
    rejectedBerkas.length > 0
      ? rejectedBerkas.map((doc) => doc.nama_berkas)
      : parseRevisionDocuments(stats?.catatan_berkas);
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
  const rejectedPrestasiDocs = [
    ...(Array.isArray(stats?.prestasi_doc_statuses)
      ? stats.prestasi_doc_statuses
      : []),
    ...prestasiDocs,
  ]
    .map((doc) => ({
      ...doc,
      display_name: getPrestasiDocName(doc),
      reject_reason: getPrestasiRejectReason(doc),
      computed_value: getPrestasiRejectReason(doc) ? 0 : 1,
    }))
    .filter(
      (doc) =>
        doc.display_name &&
        isPrestasiRejected(doc) &&
        !/ditolak|revisi/i.test(String(doc.status || "")),
  );
  const dedupedRejectedPrestasiDocs = dedupePrestasiDocs(rejectedPrestasiDocs);
  const derivedRaporScore = summaryRaporRow?.value || 0;
  const derivedNonAcademicScore = summaryNonAcademicRows.reduce(
    (sum, row) => sum + Number(row.value || 0),
    0,
  );
  const derivedTkaScore = summaryTkaRow?.value || 0;
  const topStatusClassName = cn(
    "mt-2 px-3 py-1 text-xs font-semibold",
    stats?.status?.toUpperCase() === "DITOLAK" ||
      stats?.status?.toUpperCase() === "REVISI" ||
      isGranularRejected
      ? "bg-red-600 hover:bg-red-700 text-white"
      : stats?.status?.toUpperCase() === "TERVERIFIKASI"
        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
        : stats?.status?.toUpperCase() === "DITERIMA"
          ? "bg-green-600 hover:bg-green-700 text-white"
          : isAllComplete
            ? "bg-emerald-600 hover:bg-emerald-700"
            : "bg-blue-600 hover:bg-blue-700",
  );

  const statCards = [
    {
      title: "Progress",
      value: isLoadingStats ? "..." : `${dashboardProgress}%`,
      subtitle: `${stepState.completedCount} dari ${totalSteps} langkah`,
      icon: CheckCircle,
      iconClassName: "bg-blue-50 text-blue-600",
    },
    {
      title: "No. Pendaftaran",
      value: stats?.no_pendaftaran || "-",
      subtitle: "Nomor peserta",
      icon: FileText,
      iconClassName: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Jalur",
      value: stats?.jalur_nama || "Belum dipilih",
      subtitle: "Jalur pendaftaran",
      icon: GraduationCap,
      iconClassName: "bg-violet-50 text-violet-600",
    },
    {
      title: "Status Berkas",
      value: displayStatus,
      subtitle: statusMeta.subtitle,
      icon: ShieldCheck,
      iconClassName: statusMeta.iconClassName,
    },
    {
      title: "Item Prestasi",
      value: summaryPrestasiRows.length > 0 ? `${summaryPrestasiRows.length} item` : "-",
      subtitle: "Lihat detail ringkasan prestasi",
      icon: Trophy,
      iconClassName: "bg-amber-50 text-amber-600",
    },
  ];

  const steps = [
    {
      title: "Data Diri",
      desc: "Lengkapi identitas peserta",
      href: "/dashboard/data-diri",
      icon: User,
      done: stepState.dataDiriDone,
      rejected: stats?.status_biodata === "REJECTED",
      locked: isStepLockedAfterFinalization("data-diri"),
    },
    {
      title: "Pilih Jalur",
      desc: "Tentukan jalur pendaftaran",
      href: "/dashboard/jalur",
      icon: Route,
      done: stepState.jalurDone,
      locked: isStepLockedAfterFinalization("jalur"),
    },
    {
      title: "Data Prestasi",
      desc: "Lengkapi prestasi Anda",
      href: "/dashboard/prestasi",
      icon: GraduationCap,
      done: stepState.prestasiDone,
      rejected: dedupedRejectedPrestasiDocs.length > 0,
      locked: isStepLockedAfterFinalization("prestasi"),
      isHidden: !isJalurPrestasi,
    },
    {
      title: "Berkas",
      desc: "Unggah dokumen persyaratan",
      href: "/dashboard/berkas",
      icon: FileText,
      done: stepState.berkasDone,
      rejected: ["DITOLAK", "REVISI", "REJECTED"].includes(
        String(stats?.status_berkas || "").toUpperCase(),
      ),
      locked: isStepLockedAfterFinalization("berkas"),
    },
    {
      title: "Orang Tua",
      desc: "Lengkapi data ayah dan ibu",
      href: "/dashboard/perwalian",
      icon: Users,
      done: stepState.perwalianDone,
      rejected: ["REJECTED", "DITOLAK", "REVISI"].includes(
        String(stats?.status_orang_tua || "").toUpperCase(),
      ),
      locked: isStepLockedAfterFinalization("perwalian"),
    },
    {
      title: "Pilih Sekolah",
      desc: "Pilih sekolah tujuan",
      href: "/dashboard/sekolah",
      icon: School,
      done: stepState.sekolahDone,
      rejected: ["REJECTED", "DITOLAK", "REVISI"].includes(
        String(stats?.status_alamat || "").toUpperCase(),
      ),
      locked: isStepLockedAfterFinalization("sekolah"),
    },
    {
      title: "Konfirmasi",
      desc: "Kunci pendaftaran",
      href: "/dashboard/konfirmasi",
      icon: CheckSquare,
      done: stepState.konfirmasiDone,
      locked: flowLocked,
    },
  ].filter((step) => !("isHidden" in step) || !step.isHidden);

  const quickActions = [
    {
      href: "/dashboard/status",
      icon: CheckCircle,
      label: "Status Verifikasi",
      desc: "Pantau proses verifikasi berkas",
    },
    {
      href: "#ringkasan-prestasi",
      icon: Trophy,
      label: "Ringkasan Prestasi",
      desc: "Lihat item dan nilai prestasi",
    },
    {
      href: "/dashboard/kelulusan",
      icon: GraduationCap,
      label: "Hasil Seleksi",
      desc: "Cek pengumuman kelulusan",
    },
    ...(stats?.status?.toUpperCase() === "TERVERIFIKASI" ||
    stats?.status?.toUpperCase() === "DITERIMA"
      ? [
          {
            href: "/dashboard/cetak",
            icon: Printer,
            label: "Cetak Kartu",
            desc: "Unduh bukti pendaftaran",
          },
        ]
      : []),
    {
      href: "/dashboard/pengaduan",
      icon: MessageSquare,
      label: "Pusat Bantuan",
      desc: "Layanan pengaduan peserta",
    },
  ];

  return (
    <div className="flex-1 space-y-6 p-4 pt-6 sm:p-6">
      <div className="rounded-2xl bg-gradient-to-br from-blue-50 via-slate-50 to-emerald-50 p-6 sm:p-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
              Selamat Datang, {stats?.nama || "Peserta"}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Dashboard pendaftaran peserta SPMB Batam
            </p>
          </div>
          <div className="hidden text-right sm:block">
            <p className="text-xs font-medium uppercase text-slate-500">
              Status
            </p>
            <Badge className={topStatusClassName}>{topStatusLabel}</Badge>
          </div>
        </div>
        <div className="mt-5">
          <div
            className={cn(
              "rounded-2xl border p-4 sm:p-5",
              statusMeta.bannerClassName,
            )}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                    statusMeta.iconPillClassName,
                  )}
                >
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p
                    className={cn(
                      "text-xs font-black uppercase tracking-widest",
                      statusMeta.titleClassName,
                    )}
                  >
                    {statusMeta.title}
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-sm font-medium",
                      statusMeta.textClassName,
                    )}
                  >
                    {statusMeta.description}
                  </p>
                </div>
              </div>
              <Link
                href={statusMeta.actionHref}
                className={cn(
                  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider transition-colors",
                  statusMeta.actionClassName,
                )}
              >
                {statusMeta.actionLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.title}
              className="rounded-xl border-0 bg-white shadow-sm transition-shadow hover:shadow-md"
            >
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={cn(
                      "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
                      item.iconClassName,
                    )}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium uppercase text-slate-500">
                      {item.title}
                    </p>
                    <p className="mt-1 truncate text-2xl font-bold text-slate-900">
                      {item.value}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
                {item.title === "Progress" && (
                  <Progress
                    value={dashboardProgress}
                    className="mt-4 h-2 bg-slate-100"
                    indicatorClassName="bg-blue-600"
                  />
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card
        id="ringkasan-prestasi"
        className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white shadow-sm"
      >
        <CardHeader className="border-b border-amber-100 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-slate-900">
                Ringkasan Prestasi
              </CardTitle>
              <p className="mt-1 text-sm text-slate-500">
                Daftar item prestasi dan nilai yang dibaca sistem.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 sm:p-6">
          <PrestasiReadonlyView source={stats} defaultExpandAll={true} />
        </CardContent>
      </Card>

      {filteredRejectedNames.length > 0 && (
        <Card className="rounded-xl border-red-200 bg-red-50/70 shadow-sm">
          <CardHeader className="border-b border-red-100 p-5 sm:p-6">
            <CardTitle className="text-lg font-semibold text-red-800">
              Dokumen Perlu Perbaikan
            </CardTitle>
            <p className="mt-1 text-sm text-red-700">
              Berikut dokumen yang ditolak dan perlu kamu unggah ulang.
            </p>
          </CardHeader>
          <CardContent className="p-5 sm:p-6">
            <div className="space-y-3">
              {filteredRejectedNames.map((name, index) => (
                <div
                  key={`${name}-${index}`}
                  className="rounded-lg border border-red-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{name}</p>
                      <p className="mt-1 text-sm text-slate-600">
                        {rejectedBerkas
                          .find((doc) => doc.nama_berkas === name)
                          ?.catatan_admin?.trim() ||
                          "Dokumen perlu diperbaiki dan diunggah ulang."}
                      </p>
                    </div>
                    <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-red-700">
                      Ditolak
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Granular Rejection Alert */}
      {(stats?.status_biodata === "REJECTED" ||
        stats?.status_orang_tua === "REJECTED" ||
        stats?.status_alamat === "REJECTED") && (
        <Card className="rounded-xl border-red-200 bg-red-50/70 shadow-sm border-l-4 border-l-red-600">
          <CardHeader className="border-b border-red-100 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-6 w-6 text-red-600" />
              <CardTitle className="text-lg font-bold text-red-800 uppercase tracking-tight">
                Perbaikan Data Diperlukan
              </CardTitle>
            </div>
            <p className="mt-2 text-sm text-red-700 font-medium">
              Mohon maaf, beberapa bagian data pendaftaran kamu ditolak oleh
              admin dan memerlukan perbaikan segera.
            </p>
          </CardHeader>
          <CardContent className="p-5 sm:p-6 space-y-4">
            {stats?.status_biodata === "REJECTED" && (
              <div className="rounded-xl border border-red-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-black text-slate-900 uppercase text-[10px] tracking-widest">
                    Bagian: Biodata Peserta
                  </p>
                  <Badge
                    variant="destructive"
                    className="text-[10px] px-2 py-0"
                  >
                    DITOLAK
                  </Badge>
                </div>
                <p className="text-sm text-red-600 font-bold bg-red-50/50 p-2 rounded border border-red-100 italic">
                  Alasan:{" "}
                  {stats?.alasan_biodata ||
                    "Data tidak sesuai atau kurang lengkap."}
                </p>
                <Button
                  variant="link"
                  className="p-0 h-auto text-blue-600 text-xs mt-3 font-bold"
                  asChild
                >
                  <Link href="/dashboard/data-diri">
                    Perbaiki Biodata Sekarang{" "}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Link>
                </Button>
              </div>
            )}

            {stats?.status_alamat === "REJECTED" && (
              <div className="rounded-xl border border-red-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-black text-slate-900 uppercase text-[10px] tracking-widest">
                    Bagian: Alamat & Domisili
                  </p>
                  <Badge
                    variant="destructive"
                    className="text-[10px] px-2 py-0"
                  >
                    DITOLAK
                  </Badge>
                </div>
                <p className="text-sm text-red-600 font-bold bg-red-50/50 p-2 rounded border border-red-100 italic">
                  Alasan:{" "}
                  {stats?.alasan_alamat ||
                    "Data alamat tidak valid atau tidak sesuai dokumen."}
                </p>
                <Button
                  variant="link"
                  className="p-0 h-auto text-blue-600 text-xs mt-3 font-bold"
                  asChild
                >
                  <Link href="/dashboard/data-diri">
                    Perbaiki Alamat Sekarang{" "}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Link>
                </Button>
              </div>
            )}

            {stats?.status_orang_tua === "REJECTED" && (
              <div className="rounded-xl border border-red-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-black text-slate-900 uppercase text-[10px] tracking-widest">
                    Bagian: Data Orang Tua
                  </p>
                  <Badge
                    variant="destructive"
                    className="text-[10px] px-2 py-0"
                  >
                    DITOLAK
                  </Badge>
                </div>
                <p className="text-sm text-red-600 font-bold bg-red-50/50 p-2 rounded border border-red-100 italic">
                  Alasan:{" "}
                  {stats?.alasan_orang_tua ||
                    "Data orang tua kurang lengkap atau salah."}
                </p>
                <Button
                  variant="link"
                  className="p-0 h-auto text-blue-600 text-xs mt-3 font-bold"
                  asChild
                >
                  <Link href="/dashboard/perwalian">
                    Perbaiki Data Orang Tua{" "}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {pendingReverificationNames.length > 0 && (
        <Card className="rounded-xl border-amber-200 bg-amber-50/70 shadow-sm">
          <CardHeader className="border-b border-amber-100 p-5 sm:p-6">
            <CardTitle className="text-lg font-semibold text-amber-800">
              Menunggu Verifikasi Ulang
            </CardTitle>
            <p className="mt-1 text-sm text-amber-700">
              File baru sudah terkirim dan sedang menunggu operator sekolah
              memeriksa ulang berkas ini.
            </p>
          </CardHeader>
          <CardContent className="p-5 sm:p-6">
            <div className="space-y-3">
              {pendingReverificationNames.map((name, index) => (
                <div
                  key={`${name}-${index}`}
                  className="rounded-lg border border-amber-200 bg-white p-4"
                >
                  <p className="font-semibold text-slate-900">{name}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {rejectedBerkas
                      .find((doc) => doc.nama_berkas === name)
                      ?.catatan_admin?.trim() ||
                      "File baru sudah terkirim dan sedang menunggu operator sekolah memeriksa ulang berkas ini."}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {dedupedRejectedPrestasiDocs.length > 0 && (
        <Card className="rounded-xl border-red-200 bg-red-50/70 shadow-sm">
          <CardHeader className="border-b border-red-100 p-5 sm:p-6">
            <CardTitle className="text-lg font-semibold text-red-800">
              Dokumen Prestasi Perlu Perbaikan
            </CardTitle>
            <p className="mt-1 text-sm text-red-700">
              Berikut sertifikat prestasi yang perlu kamu perbaiki.
            </p>
          </CardHeader>
          <CardContent className="p-5 sm:p-6">
            <div className="space-y-3">
              {dedupedRejectedPrestasiDocs.map((doc, index) => (
                <div
                  key={`${doc.client_id || doc.id || doc.display_name}-${index}`}
                  className="rounded-lg border border-red-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {doc.display_name}
                      </p>
                      <p className="mt-1 text-sm text-red-700">
                        {doc.reject_reason ||
                          "Dokumen perlu diperbaiki dan diunggah ulang."}
                      </p>
                    </div>
                    <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-red-700">
                      Perlu Perbaikan
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {!stepState.jalurDone && (
        <Card className="rounded-xl border-l-4 border-l-amber-500 border-0 bg-amber-50 shadow-sm">
          <CardContent className="flex items-start gap-4 p-4 sm:p-5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold text-amber-900">Langkah Berikutnya</p>
              <p className="mt-1 text-sm text-amber-800">
                Lengkapi data diri terlebih dahulu, lalu pilih jalur pendaftaran
                untuk membuka pilihan sekolah.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 space-y-6 xl:col-span-8">
          <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardHeader className="border-b border-slate-100 p-5 sm:p-6">
                <CardTitle className="text-lg font-semibold text-slate-900">
                  Tahapan Pendaftaran
                </CardTitle>
                <p className="mt-1 text-sm text-slate-500">
                  {stepState.completedCount} dari {totalSteps} langkah selesai
                </p>
              </CardHeader>
            <CardContent className="p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {steps.map((step, index) => {
                  const Icon = step.icon;
                  const isLocked = step.locked;
                  const content = (
                    <div
                      className={cn(
                        "group relative flex h-full flex-col items-start gap-3 rounded-lg border-2 p-4 transition-all sm:p-5",
                        step.done &&
                          "border-emerald-200 bg-emerald-50 hover:border-emerald-300",
                        isLocked &&
                          "border-slate-200 bg-slate-50 opacity-60",
                        !step.done &&
                          !isLocked &&
                          "border-blue-200 bg-blue-50 hover:border-blue-300 hover:shadow-md",
                      )}
                    >
                      <div className="flex w-full items-start justify-between">
                        <div
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-semibold",
                            step.done && "bg-emerald-100 text-emerald-700",
                            isLocked && "bg-slate-200 text-slate-500",
                            !step.done &&
                              !isLocked &&
                              "bg-blue-100 text-blue-700",
                          )}
                        >
                          {step.done ? (
                            <CheckCircle className="h-5 w-5" />
                          ) : (
                            index + 1
                          )}
                        </div>
                        <StepBadge
                          done={step.done}
                          rejected={Boolean((step as any).rejected)}
                          showDone={stepState.konfirmasiDone}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">
                          {step.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {step.desc}
                        </p>
                        {!isLocked && (
                          <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-blue-600 transition-transform group-hover:translate-x-0.5">
                            Buka <ArrowRight className="h-3 w-3" />
                          </div>
                        )}
                      </div>
                    </div>
                  );

                  return isLocked ? (
                    <div key={step.title}>{content}</div>
                  ) : (
                    <Link
                      key={step.title}
                      href={step.href}
                      className="cursor-pointer"
                    >
                      {content}
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-0 bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 p-5 sm:p-6">
              <CardTitle className="text-lg font-semibold text-slate-900">
                Menu Cepat
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                {quickActions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex items-start gap-3 rounded-lg border-2 border-slate-200 bg-white p-4 transition-all hover:border-blue-300 hover:bg-blue-50 hover:shadow-sm"
                    >
                      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-slate-600 transition-colors group-hover:text-blue-600" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900">
                          {item.label}
                        </p>
                        <p className="text-xs text-slate-600">{item.desc}</p>
                      </div>
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-12 space-y-6 xl:col-span-4">
          <Card className="rounded-xl border-0 bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 p-5 sm:p-6">
              <CardTitle className="text-lg font-semibold text-slate-900">
                Timeline Pendaftaran
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 sm:p-6">
              <div className="space-y-5">
                {jadwal.length > 0 ? (
                  [...jadwal]
                    .sort((a, b) => a.urutan - b.urutan)
                    .map((item, idx) => (
                      <div key={item.id} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div
                            className={cn(
                              "flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold",
                              item.status === "active" &&
                                "bg-blue-600 text-white",
                              item.status === "done" &&
                                "bg-emerald-600 text-white",
                              item.status !== "active" &&
                                item.status !== "done" &&
                                "bg-slate-200 text-slate-500",
                            )}
                          >
                            {idx + 1}
                          </div>
                          {idx < jadwal.length - 1 && (
                            <div className="h-6 w-0.5 bg-slate-200" />
                          )}
                        </div>
                        <div className="pb-2">
                          <p className="font-semibold text-slate-900">
                            {item.judul}
                          </p>
                          <p className="text-xs text-slate-600">
                            {item.tanggal}
                          </p>
                          {item.deskripsi && (
                            <p className="mt-1 text-xs text-slate-500">
                              {item.deskripsi}
                            </p>
                          )}
                        </div>
                      </div>
                    ))
                ) : (
                  <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">
                    <Clock className="h-5 w-5 text-slate-500" />
                    <div>
                      <p className="font-medium text-slate-900">
                        Jadwal Pendaftaran
                      </p>
                      <p className="text-xs text-slate-600">
                        Akan segera diumumkan
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-0 bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 p-5 sm:p-6">
              <CardTitle className="text-lg font-semibold text-slate-900">
                Pusat Bantuan
              </CardTitle>
              <p className="mt-1 text-sm text-slate-500">
                Hubungi kami untuk bantuan
              </p>
            </CardHeader>
            <CardContent className="p-5 sm:p-6">
              <div className="space-y-2">
                {siteSettings.whatsapp_url && (
                  <ContactLink
                    href={siteSettings.whatsapp_url}
                    icon={MessageSquare}
                    label="WhatsApp"
                    desc="Konsultasi via chat"
                  />
                )}
                {siteSettings.email_url && (
                  <ContactLink
                    href={`mailto:${siteSettings.email_url}`}
                    icon={Mail}
                    label="Email"
                    desc={siteSettings.email_url}
                  />
                )}
                {siteSettings.website_url && (
                  <ContactLink
                    href={siteSettings.website_url}
                    icon={Globe}
                    label="Website"
                    desc="Informasi resmi SPMB"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          {juknisList.length > 0 && (
            <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardHeader className="border-b border-slate-100 p-5 sm:p-6">
                <CardTitle className="text-lg font-semibold text-slate-900">
                  Juknis & Panduan
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 sm:p-6">
                <div className="space-y-2">
                  {juknisList.map((item) => (
                    <a
                      key={item.id}
                      href={item.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start gap-3 rounded-lg border-2 border-slate-200 bg-white p-3 transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:shadow-sm"
                    >
                      <FileText className="mt-0.5 h-5 w-5 shrink-0 text-slate-600 transition-colors group-hover:text-emerald-600" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900 group-hover:text-emerald-900">
                          {item.judul}
                        </p>
                        <p className="text-xs text-slate-600">
                          Buka / unduh dokumen
                        </p>
                      </div>
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                    </a>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function StepBadge({
  done,
  rejected,
  showDone,
}: {
  done: boolean;
  rejected?: boolean;
  showDone?: boolean;
}) {
  if (rejected) return <Badge className="bg-red-600">Ditolak</Badge>;
  if (showDone && done) return <Badge className="bg-emerald-600">Selesai</Badge>;
  return null;
}

function ContactLink({
  href,
  icon: Icon,
  label,
  desc,
}: {
  href: string;
  icon: typeof MessageSquare;
  label: string;
  desc: string;
}) {
  return (
    <a
      href={href}
      target={href.startsWith("mailto:") ? undefined : "_blank"}
      rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
      className="flex items-center gap-3 rounded-lg border border-slate-300 p-3 transition-colors hover:bg-slate-100"
    >
      <Icon className="h-5 w-5 text-slate-600" />
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">{label}</p>
        <p className="truncate text-xs text-slate-500">{desc}</p>
      </div>
    </a>
  );
}

function formatScore(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return "0";
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function getDisplayStatus(status?: string, announcementOpen?: boolean) {
  const normalized = status?.toUpperCase();

  if (normalized === "TERVERIFIKASI") return "VERIFIED";
  if (normalized === "DITERIMA" && announcementOpen) return "DITERIMA";
  if (normalized === "DITERIMA" && !announcementOpen) return "VERIFIED";
  if (normalized === "DITOLAK" || normalized === "REVISI")
    return "PERLU PERBAIKAN";
  return normalized || "MENUNGGU";
}

function getDashboardStatusMeta(
  status?: string,
  announcementOpen?: boolean,
  overrideSubtitle?: string,
) {
  const normalized = status?.toUpperCase();

  if (normalized === "DITOLAK" || normalized === "REVISI") {
    return {
      title: "Berkas Perlu Perbaikan",
      subtitle: "Ada dokumen yang harus diperbaiki",
      description:
        overrideSubtitle ||
        "Silakan buka menu berkas atau status untuk melihat catatan verifikator dan unggah ulang dokumen yang ditolak.",
      iconClassName: "bg-red-50 text-red-600",
      iconPillClassName: "bg-red-100 text-red-700",
      bannerClassName: "border-red-200 bg-red-50",
      titleClassName: "text-red-700",
      textClassName: "text-red-900",
      actionHref: "/dashboard/status",
      actionLabel: "Lihat Catatan",
      actionClassName: "bg-red-600 text-white hover:bg-red-700",
    };
  }

  if (normalized === "TERVERIFIKASI") {
    return {
      title: "Berkas Sedang Diverifikasi",
      subtitle: "Menunggu penetapan akhir",
      description:
        "Berkas Anda sudah dicek dan menunggu proses lanjutan dari panitia.",
      iconClassName: "bg-emerald-50 text-emerald-600",
      iconPillClassName: "bg-emerald-100 text-emerald-700",
      bannerClassName: "border-emerald-200 bg-emerald-50",
      titleClassName: "text-emerald-700",
      textClassName: "text-emerald-900",
      actionHref: "/dashboard/status",
      actionLabel: "Cek Status",
      actionClassName: "bg-emerald-600 text-white hover:bg-emerald-700",
    };
  }

  if (normalized === "DITERIMA" && announcementOpen) {
    return {
      title: "Selamat, Anda Lulus Seleksi",
      subtitle: "Pengumuman sudah dibuka",
      description:
        "Status Anda sudah final. Silakan lanjutkan ke menu kelulusan atau cetak bukti pendaftaran.",
      iconClassName: "bg-green-50 text-green-600",
      iconPillClassName: "bg-green-100 text-green-700",
      bannerClassName: "border-green-200 bg-green-50",
      titleClassName: "text-green-700",
      textClassName: "text-green-900",
      actionHref: "/dashboard/kelulusan",
      actionLabel: "Lihat Kelulusan",
      actionClassName: "bg-green-600 text-white hover:bg-green-700",
    };
  }

  return {
    title: "Pendaftaran Sedang Diproses",
    subtitle: "Dalam Verifikasi",
    description:
      "Lengkapi seluruh data dan berkas agar proses verifikasi bisa berjalan tanpa hambatan.",
    iconClassName: "bg-amber-50 text-amber-600",
    iconPillClassName: "bg-amber-100 text-amber-700",
    bannerClassName: "border-amber-200 bg-amber-50",
    titleClassName: "text-amber-700",
    textClassName: "text-amber-900",
    actionHref: "/dashboard/status",
    actionLabel: "Lihat Detail",
    actionClassName: "bg-amber-600 text-white hover:bg-amber-700",
  };
}
