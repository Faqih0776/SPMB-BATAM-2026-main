"use client";

import { useEffect, useState, useCallback } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CheckCircle,
  XCircle,
  FileUp,
  Trophy,
  Loader2,
  ShieldAlert,
  Eye,
  Download,
  X,
} from "lucide-react";
import { getApiUrl } from "@/lib/api";
import {
  buildPrestasiSummaryRows,
  calculatePrestasiTotal,
  isSelectionEnabled,
} from "@/lib/prestasi-summary";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface PrestasiData {
  academic_selected: boolean;
  non_academic_selected: boolean;
  tka_selected?: boolean | null;
  osis_selected?: boolean | null;
  pramuka_selected?: boolean | null;
  rapor_band: string;
  nilai_rapor_avg: number;
  jenis_prestasi: string;
  tingkat_prestasi: string;
  jenis_juara: string;
  kategori_prestasi: string;
  kategori_tka: string;
  skor_akademik: number;
  skor_non_akademik: number;
  skor_tka: number;
  skor_osis: number;
  skor_pramuka: number;
  total_skor_prestasi: number;
  rapor_status?: string;
  catatan_berkas?: string;
}

interface PrestasiDocItem {
  id?: number;
  client_id?: string;
  item_name?: string;
  nama?: string;
  section?: string;
  jenis_prestasi?: string;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  kategori_prestasi?: string;
  kategori_sertifikat?: string;
  kategori_tka?: string;
  file_url?: string;
  original_filename?: string;
  uploaded_at?: string;
  created_at?: string;
  updated_at?: string;
  nilai?: number;
  sekolah_selected_value?: number;
  status?: string;
  sekolah_verified?: boolean;
  dinas_verified?: boolean;
  super_admin_verified?: boolean;
  catatan?: string;
  sekolah_notes?: string;
  dinas_notes?: string;
  super_admin_notes?: string;
}

interface Props {
  pesertaId: number;
}

const sectionMeta = {
  raport: {
    title: "Raport",
    description: "Hanya sekali. Tidak ada menu tambah.",
    accent: "border-blue-200 bg-blue-50/40",
  },
  tka: {
    title: "TKA",
    description: "Hanya sekali. Tidak ada menu tambah.",
    accent: "border-purple-200 bg-purple-50/40",
  },
  olimpiade: {
    title: "Akademik Lain",
    description: "Untuk sertifikat akademik tambahan.",
    accent: "border-amber-200 bg-amber-50/40",
  },
  osis: {
    title: "Ketua OSIS/OSIM/MPK/BES",
    description: "Untuk organisasi siswa.",
    accent: "border-sky-200 bg-sky-50/40",
  },
  pramuka: {
    title: "Kepanduan (Pramuka) Garuda",
    description: "Untuk prestasi kepramukaan.",
    accent: "border-lime-200 bg-lime-50/40",
  },
  olahraga_seni: {
    title: "Non Akademik",
    description: "Untuk organisasi, olahraga, seni, dan kegiatan lain.",
    accent: "border-emerald-200 bg-emerald-50/40",
  },
} as const;

type DocSection = keyof typeof sectionMeta;

function normalizeDocTitle(doc: PrestasiDocItem) {
  const raw = String(
    doc.item_name || doc.nama || doc.section || "Dokumen prestasi",
  )
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .trim();

  if (raw.includes("rapor") || raw.includes("report")) return "File Rapor";
  if (raw.includes("tka")) return "TKA";
  if (
    raw.includes("osis") ||
    raw.includes("osim") ||
    raw.includes("mpk") ||
    raw.includes("bes")
  ) {
    return "Ketua OSIS/OSIM/MPK/BES";
  }
  if (raw.includes("pramuka")) return "Kepanduan (Pramuka) Garuda";
  if (
    raw.includes("sertifikat") ||
    raw.includes("juara") ||
    raw.includes("olimpiade") ||
    raw.includes("olahraga") ||
    raw.includes("seni")
  ) {
    return "Sertifikat Juara";
  }

  return doc.item_name || doc.nama || "Dokumen prestasi";
}

function normalizeDocSection(doc: PrestasiDocItem): DocSection {
  const section = String(doc.section || "").toLowerCase();
  const jenis = String(doc.jenis_prestasi || "").toLowerCase();
  const name = String(doc.item_name || doc.nama || "").toLowerCase();

  // Match peserta page normalization logic
  if (section === "raport") return "raport";
  if (section === "olimpiade") return "olimpiade";
  if (section === "olahraga_seni") return "olahraga_seni";
  if (section === "tka" || jenis.includes("tka")) return "tka";

  // Additional checks based on jenis_prestasi
  if (
    jenis.includes("sains") ||
    jenis.includes("olimpiade") ||
    jenis.includes("matematika") ||
    jenis.includes("ipa") ||
    jenis.includes("bahasa") ||
    jenis.includes("akademik")
  ) {
    return "olimpiade";
  }
  if (jenis.includes("olahraga") || jenis.includes("seni")) return "olahraga_seni";

  // Check by name for OSIS/Pramuka
  if (name.includes("osis") || name.includes("osim") || name.includes("mpk") || name.includes("bes")) return "osis";
  if (name.includes("pramuka")) return "pramuka";

  // Default
  return "olahraga_seni";
}

function pickPrimarySummaryDoc(docs: PrestasiDocItem[]): PrestasiDocItem | null {
  const rankedDocs = docs.filter(
    (doc) => !["raport", "tka"].includes(normalizeDocSection(doc)),
  );

  return rankedDocs.find(
    (doc) =>
      Boolean(
        doc.jenis_prestasi ||
        doc.tingkat_prestasi ||
        doc.jenis_juara ||
        doc.kategori_prestasi,
      ),
  ) || rankedDocs[0] || docs[0] || null;
}

function buildDocSignature(doc: PrestasiDocItem): string {
  const section = String(doc.section || "").toLowerCase().trim();
  const parts = [
    section,
    String(doc.jenis_prestasi || "").toLowerCase().trim(),
    String(doc.tingkat_prestasi || "").toLowerCase().trim(),
    String(doc.jenis_juara || "").toLowerCase().trim(),
    String(doc.kategori_prestasi || "").toLowerCase().trim(),
    String(doc.kategori_tka || "").toLowerCase().trim(),
    // Include item name for olimpiade & olahraga_seni to differentiate same-metadata items
    // BUT don't include file_url - items dari form tidak punya file_url, jadi akan menyebabkan mismatch
    String(doc.item_name || doc.nama || "").toLowerCase().trim(),
  ].filter(Boolean);

  return parts.join("|");
}

function mergePrestasiForms(
  items: PrestasiDocItem[],
  docs: PrestasiDocItem[],
): PrestasiDocItem[] {
  // Gunakan sourceMap approach seperti peserta page buildDocumentsFromStatus
  // Match berdasarkan client_id dulu, baru signature
  const sourceMap = new Map<string, PrestasiDocItem>();

  // Helper untuk upsert
  const upsertSource = (entry: PrestasiDocItem, isDoc: boolean = false) => {
    const clientId = String(entry.client_id || "").trim();
    const signature = buildDocSignature(entry);
    const clientKey = clientId ? `client:${clientId}` : "";
    const signatureKey = signature ? `sig:${signature}` : "";

    // Cari existing key: client_id dulu, baru signature (tapi hanya untuk docs atau items dengan file_url)
    let existingKey: string | null = null;
    if (clientKey && sourceMap.has(clientKey)) {
      existingKey = clientKey;
    } else if (isDoc && signatureKey && sourceMap.has(signatureKey)) {
      // Hanya match signature untuk docs (yang punya file_url)
      // Items dari form tidak boleh merge signature-based agar multiple items tetap ada
      existingKey = signatureKey;
    }

    const key = existingKey || clientKey || signatureKey || `entry:${sourceMap.size}`;
    const prev = sourceMap.get(key) || {};

    // Merge: prev fields + new entry fields
    // Docs win for file_url, items win for metadata
    sourceMap.set(key, {
      ...prev,
      ...entry,
      client_id: prev.client_id || clientId || key,
      id: prev.id || entry.id, // Keep existing id
    });

    // DEBUG: log if merge happened
    if (existingKey) {
      console.log(`MERGE: "${entry.item_name || entry.nama}" matched by ${existingKey}`);
    }
  };

  // Process items dulu
  items.forEach((item) => {
    console.log(`ITEM: section="${item.section}" name="${item.item_name || item.nama}" clientId="${item.client_id}" file_url="${item.file_url || "-"}"`);
    upsertSource(item, false);
  });

  // Process docs setelah items, sehingga file_url dari docs bisa merged ke items
  docs.forEach((doc, index) => {
    console.log(`DOC: section="${doc.section}" name="${doc.item_name || doc.nama}" clientId="${doc.client_id}"`);
    const enrichedDoc = {
      ...doc,
      id: doc.id || Number(`-${index}`), // Generate negative id jika tidak ada
    };
    upsertSource(enrichedDoc, true);
  });

  // Konversi map ke array dan ensure semua punya id
  const result = Array.from(sourceMap.values()).map((entry, index) => ({
    ...entry,
    id: entry.id || Number(`${index}`),
  }));

  return result;
}

function deduplicateDocsBySection(docs: PrestasiDocItem[]): PrestasiDocItem[] {
  const sectionMap = new Map<string, PrestasiDocItem[]>();

  // Group docs by section
  docs.forEach((doc) => {
    const section = normalizeDocSection(doc);
    if (!sectionMap.has(section)) {
      sectionMap.set(section, []);
    }
    sectionMap.get(section)!.push(doc);
  });

  // For each section, decide: deduplicate or keep all
  const result: PrestasiDocItem[] = [];
  sectionMap.forEach((docsInSection, section) => {
    if (docsInSection.length === 0) return;

    // ONLY deduplicate TKA, Rapor - keep all kompetisi items (olimpiade, olahraga_seni)
    if (section === "tka" || section === "raport") {
      // Prioritize docs with file_url and complete metadata
      const sorted = docsInSection.sort((a, b) => {
        const scoreA = (a.file_url ? 1 : 0) + (a.original_filename ? 1 : 0);
        const scoreB = (b.file_url ? 1 : 0) + (b.original_filename ? 1 : 0);
        return scoreB - scoreA;
      });
      result.push(sorted[0]);
    } else {
      // For olimpiade, olahraga_seni, osis, pramuka - keep ALL
      result.push(...docsInSection);
    }
  });

  return result;
}

function formatScore(value?: number | null) {
  return Number(value || 0).toFixed(2);
}

function formatDate(dateStr?: string) {
  if (!dateStr) return "-";
  try {
    return new Date(dateStr).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

function hasFileUrl(doc: PrestasiDocItem): boolean {
  // Check file_url - hanya file_url yang real file path
  // original_filename hanya metadata, tidak bisa di-access via getApiUrl()
  return !!(doc.file_url && String(doc.file_url).trim().length > 0);
}

function getFileUrl(doc: PrestasiDocItem): string {
  // Get actual file URL - hanya dari file_url
  return (doc.file_url && String(doc.file_url).trim()) || "";
}

export default function PrestasiInputDisplay({ pesertaId }: Props) {
  const [data, setData] = useState<PrestasiData | null>(null);
  const [raportUrl, setRaportUrl] = useState<string>("");
  const [raportFilename, setRaportFilename] = useState<string>("");
  const [docs, setDocs] = useState<PrestasiDocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [rejectDialog, setRejectDialog] = useState<PrestasiDocItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string>("");

  const openPreview = (url: string, name?: string) => {
    setPreviewUrl(getApiUrl(url));
    setPreviewName(name || url.split("/").pop() || "Dokumen");
  };

  const handleDownload = (url: string, filename?: string) => {
    const a = document.createElement("a");
    a.href = getApiUrl(url);
    a.download = filename || url.split("/").pop() || "dokumen";
    a.target = "_blank";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const isImage = (url?: string) =>
    /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(url || "");
  const isPdf = (url?: string) => /\.pdf$/i.test(url || "");

  const handleUpdateStatus = async (docId: number, status: string, reason?: string) => {
    try {
      setProcessingId(docId);
      const token = localStorage.getItem("admin_token") || "";
      const pathname = window.location.pathname;
      const role = pathname.includes("/admin/dashboard/sekolah/")
        ? "sekolah"
        : pathname.includes("/admin/dashboard/dinas/")
          ? "dinas"
          : "super";

      const res = await fetch(getApiUrl(`api/v1/admin/${role}/prestasi-doc/${docId}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          catatan: reason,
        }),
      });

      if (res.ok) {
        toast.success(`Dokumen berhasil ${status === "VERIFIED" ? "diverifikasi" : "ditolak"}`);
        setRejectDialog(null);
        setRejectReason("");
        // Re-fetch data
        fetchData();
      } else {
        const err = await res.json();
        toast.error(err.message || "Gagal memperbarui status");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan saat menghubungi server");
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateGranularStatus = async (category: string, status: string, reason?: string) => {
    try {
      setProcessingId(-1); // Special ID for granular
      const token = localStorage.getItem("admin_token") || "";
      const pathname = window.location.pathname;
      const role = pathname.includes("/admin/dashboard/sekolah/") ? "sekolah" : "super";

      const res = await fetch(getApiUrl(`api/v1/admin/${role}/peserta/${pesertaId}/status-bagian`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category,
          status,
          reason,
        }),
      });

      if (res.ok) {
        toast.success(`Bagian ${category} berhasil ${status === "VERIFIED" ? "diverifikasi" : "ditolak"}`);
        setRejectDialog(null);
        setRejectReason("");
        fetchData();
      } else {
        const err = await res.json();
        toast.error(err.message || "Gagal memperbarui status");
      }
    } catch (error) {
      toast.error("Terjadi kesalahan saat menghubungi server");
    } finally {
      setProcessingId(null);
    }
  };

  const fetchData = useCallback(async () => {
    try {
      const token = localStorage.getItem("admin_token") || "";
      const pathname = window.location.pathname;
      // Gunakan endpoint yang mengembalikan data lengkap termasuk prestasi_doc_statuses
      const endpoint = pathname.includes("/admin/dashboard/sekolah/")
        ? `/api/v1/admin/sekolah/peserta/${pesertaId}`
        : pathname.includes("/admin/dashboard/dinas/")
          ? `/api/v1/admin/dinas/peserta/${pesertaId}`
          : `/api/v1/admin/super/peserta/${pesertaId}`;

      const res = await fetch(getApiUrl(endpoint), {
        headers: token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : undefined,
      });
      if (res.ok) {
        const result = await res.json();
        if (result.data) {
          setData({
            academic_selected: isSelectionEnabled(
              result.data.academic_selected ??
                result.data.student_academic_selected,
            ),
            non_academic_selected: isSelectionEnabled(
              result.data.non_academic_selected ??
                result.data.student_non_academic_selected,
            ),
            tka_selected: result.data.tka_selected ?? null,
            osis_selected: result.data.osis_selected ?? null,
            pramuka_selected: result.data.pramuka_selected ?? null,
            rapor_band: result.data.rapor_band || result.data.band_rapor || "",
            nilai_rapor_avg: result.data.nilai_rapor_avg || 0,
            jenis_prestasi: result.data.jenis_prestasi || "",
            tingkat_prestasi: result.data.tingkat_prestasi || "",
            jenis_juara: result.data.jenis_juara || "",
            kategori_prestasi: result.data.kategori_prestasi || "",
            kategori_tka: result.data.kategori_tka || "",
            skor_akademik: result.data.skor_akademik || 0,
            skor_non_akademik: result.data.skor_non_akademik || 0,
            skor_tka: result.data.skor_tka || 0,
            skor_osis: result.data.skor_osis || 0,
            skor_pramuka: result.data.skor_pramuka || 0,
            total_skor_prestasi: result.data.total_skor_prestasi || 0,
          });
          // Simpan raport_url dari data peserta (upload via berkas)
          const rUrl = result.data.raport_url || result.data.berkasRaport || "";
          setRaportUrl(rUrl);
          setRaportFilename(rUrl ? rUrl.split("/").pop() || "rapor" : "");

          // Ambil prestasi_items dan prestasi_doc_statuses dari response utama peserta
          // Ini matching logika halaman peserta yang menggunakan buildDocumentsFromStatus
          let allItems: PrestasiDocItem[] = [];
          if (result.data.prestasi_items && Array.isArray(result.data.prestasi_items)) {
            allItems = result.data.prestasi_items;
          }

          let docs: PrestasiDocItem[] = [];
          if (result.data.prestasi_doc_statuses && Array.isArray(result.data.prestasi_doc_statuses)) {
            docs = result.data.prestasi_doc_statuses;
          } else {
            // Fallback ke prestasi-doc endpoint jika prestasi_doc_statuses tidak ada di response
            const docsRes = await fetch(
              getApiUrl(
                `${
                  pathname.includes("/admin/dashboard/sekolah/")
                    ? "/api/v1/admin/sekolah/prestasi-doc"
                    : pathname.includes("/admin/dashboard/dinas/")
                      ? "/api/v1/admin/dinas/prestasi-doc"
                      : "/api/v1/admin/super/prestasi-doc"
                }/${pesertaId}`,
              ),
              {
                headers: token
                  ? {
                      Authorization: `Bearer ${token}`,
                    }
                  : undefined,
              },
            );

            if (docsRes.ok) {
              const docsJson = await docsRes.json();
              docs = Array.isArray(docsJson?.data) ? docsJson.data : [];
            }
          }

          // Gabung prestasi_items dengan docs, eliminasi duplikat berdasarkan signature
          const merged = mergePrestasiForms(allItems, docs);
          console.log("DEBUG: allItems count:", allItems.length, "docs count:", docs.length, "merged count:", merged.length);
          console.log("DEBUG: allItems sample:", allItems.slice(0, 2));
          console.log("DEBUG: docs sample:", docs.slice(0, 2));
          const deduplicated = deduplicateDocsBySection(merged);
          console.log("DEBUG: deduplicated count:", deduplicated.length);
          console.log("DEBUG: academicDocs filter result:", deduplicated.filter((d) => normalizeDocSection(d) === "olimpiade"));
          console.log("DEBUG: nonAcademicDocs filter result:", deduplicated.filter((d) => normalizeDocSection(d) === "olahraga_seni"));
          setDocs(deduplicated);
        }
      }
    } catch (err) {
      console.error("Error fetching prestasi data:", err);
    } finally {
      setLoading(false);
    }
  }, [pesertaId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="text-center py-6 text-slate-500">
        Memuat data prestasi...
      </div>
    );
  }

  // Gunakan data dari API, atau default kosong jika belum diisi
  const prestasiData: PrestasiData = data ?? {
    academic_selected: false,
    non_academic_selected: false,
    tka_selected: null,
    osis_selected: null,
    pramuka_selected: null,
    rapor_band: "",
    nilai_rapor_avg: 0,
    jenis_prestasi: "",
    tingkat_prestasi: "",
    jenis_juara: "",
    kategori_prestasi: "",
    kategori_tka: "",
    skor_akademik: 0,
    skor_non_akademik: 0,
    skor_tka: 0,
    skor_osis: 0,
    skor_pramuka: 0,
    total_skor_prestasi: 0,
  };

  // Filter docs berdasarkan selection flags - sama logic seperti halaman prestasi peserta
  const academicSelected = isSelectionEnabled(prestasiData.academic_selected);
  const nonAcademicSelected = isSelectionEnabled(prestasiData.non_academic_selected);
  const filteredDocs = docs.filter((doc) => {
    const section = normalizeDocSection(doc);
    const isAcademic = section === "olimpiade";
    const isNonAcademic = section === "olahraga_seni";

    // Skip academic items jika academic_selected != true
    if (isAcademic && !academicSelected) return false;
    // Skip non-academic items jika non_academic_selected != true
    if (isNonAcademic && !nonAcademicSelected) return false;
    return true;
  });

  const prestasiSummaryRows = buildPrestasiSummaryRows({
    academic_selected: prestasiData.academic_selected,
    non_academic_selected: prestasiData.non_academic_selected,
    tka_selected: prestasiData.tka_selected,
    osis_selected: prestasiData.osis_selected,
    pramuka_selected: prestasiData.pramuka_selected,
    nilai_rapor_avg: prestasiData.nilai_rapor_avg,
    rapor_band: prestasiData.rapor_band,
    skor_akademik: prestasiData.skor_akademik,
    skor_non_akademik: prestasiData.skor_non_akademik,
    skor_tka: prestasiData.skor_tka,
    skor_osis: prestasiData.skor_osis,
    skor_pramuka: prestasiData.skor_pramuka,
    total_skor_prestasi: prestasiData.total_skor_prestasi,
    jenis_prestasi: prestasiData.jenis_prestasi,
    tingkat_prestasi: prestasiData.tingkat_prestasi,
    jenis_juara: prestasiData.jenis_juara,
    kategori_prestasi: prestasiData.kategori_prestasi,
    kategori_tka: prestasiData.kategori_tka,
    prestasi_items: filteredDocs,
  });

  const raporBandLabel = {
    "85-87": "85-87",
    "88-90": "88-90",
    "91-93": "91-93",
    "94-96": "94-96",
    "97-100": "97-100",
  } as Record<string, string>;

  const showAcademic = isSelectionEnabled(prestasiData.academic_selected);
  const showNonAcademic = isSelectionEnabled(prestasiData.non_academic_selected);
  const visibleSummaryRows = prestasiSummaryRows.filter((row) => row.isSelected);
  const visibleRaporRow = visibleSummaryRows.find((row) => row.kind === "rapor");
  const visibleTkaRow = visibleSummaryRows.find((row) => row.kind === "tka");
  const visibleAcademicRows = visibleSummaryRows.filter((row) => row.kind === "academic");
  const visibleNonAcademicRows = visibleSummaryRows.filter(
    (row) => row.kind === "non_academic" || row.kind === "other",
  );
  const visibleOsisRow = visibleSummaryRows.find((row) => row.kind === "osis");
  const visiblePramukaRow = visibleSummaryRows.find((row) => row.kind === "pramuka");
  const totalSkorTampil = calculatePrestasiTotal(visibleSummaryRows);
  const primarySummaryDoc = pickPrimarySummaryDoc(docs);
  const summaryJenisPrestasi =
    primarySummaryDoc?.jenis_prestasi || prestasiData.jenis_prestasi || "-";
  const summaryKategoriPrestasi =
    primarySummaryDoc?.kategori_prestasi || prestasiData.kategori_prestasi || "-";
  const summaryTingkatJuara = [
    primarySummaryDoc?.tingkat_prestasi || prestasiData.tingkat_prestasi,
    primarySummaryDoc?.jenis_juara || prestasiData.jenis_juara,
  ]
    .filter(Boolean)
    .join(" / ") || "-";
  const skorAkademikSummary = Number(visibleRaporRow?.value || 0);
  const skorNonAkademikSummary =
    (Number(visibleOsisRow?.value || 0)) +
    (Number(visiblePramukaRow?.value || 0)) +
    visibleNonAcademicRows.reduce((sum: number, r: any) => sum + Number(r.value || 0), 0);
  const totalSkorSummary = totalSkorTampil;

  const raportDoc = docs.find((doc) => normalizeDocSection(doc) === "raport");
  const tkaDocs = docs.filter((doc) => normalizeDocSection(doc) === "tka");
  const osisDocs = docs.filter((doc) => normalizeDocSection(doc) === "osis");
  const pramukaDocs = docs.filter((doc) => normalizeDocSection(doc) === "pramuka");
  const academicDocs = filteredDocs.filter(
    (doc) => normalizeDocSection(doc) === "olimpiade",
  );
  const nonAcademicDocs = filteredDocs.filter(
    (doc) => normalizeDocSection(doc) === "olahraga_seni",
  );
  const completionChecks = [
    !showAcademic || Boolean(prestasiData.rapor_band),
    !showAcademic || Boolean(visibleTkaRow?.hasFile || tkaDocs.length),
    !showNonAcademic || Boolean(visibleOsisRow?.hasFile || osisDocs.length),
    !showNonAcademic || Boolean(visiblePramukaRow?.hasFile || pramukaDocs.length),
    visibleAcademicRows.length + visibleNonAcademicRows.length > 0,
  ];
  const completionPercent = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100,
  );

  return (
    <div className="space-y-6">

      {/* Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreviewUrl(null)}>
          <div className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50">
              <span className="text-sm font-bold text-slate-700 truncate max-w-[80%]">{previewName}</span>
              <div className="flex items-center gap-2">
                <a
                  href={previewUrl}
                  download={previewName}
                  className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <button onClick={() => setPreviewUrl(null)} className="p-1.5 rounded-lg hover:bg-slate-200">
                  <X className="h-4 w-4 text-slate-600" />
                </button>
              </div>
            </div>
            <div className="overflow-auto max-h-[80vh] bg-slate-100 flex items-center justify-center p-2">
              {isImage(previewUrl) ? (
                <img src={previewUrl} alt={previewName} className="max-w-full max-h-[75vh] object-contain rounded-lg" />
              ) : isPdf(previewUrl) ? (
                <iframe src={previewUrl} className="w-full h-[75vh] rounded-lg border-0" title={previewName} />
              ) : (
                <div className="text-center py-12 space-y-3">
                  <p className="text-slate-500 text-sm">Pratinjau tidak tersedia untuk jenis file ini.</p>
                  <a href={previewUrl} download={previewName} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700">
                    <Download className="h-4 w-4" /> Download File
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-indigo-50 p-3">
                <Trophy className="h-5 w-5 text-indigo-600" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-black text-slate-900">
                  Data Jalur Prestasi
                </h3>
                <p className="text-sm text-slate-600">
                  Nilai dan skor hanya berlaku untuk peserta jalur prestasi.
                </p>
              </div>
            </div>
            <div className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-black uppercase tracking-widest text-emerald-700">
              Terisi
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <PrestasiMetric label="Rata-rata Rapor" value={String(Number(prestasiData.nilai_rapor_avg || 0))} />
            <PrestasiMetric label="Skor Akademik" value={formatScore(skorAkademikSummary)} />
            <PrestasiMetric label="Skor TKA" value={formatScore(Number(visibleTkaRow?.value || 0))} />
            <PrestasiMetric label="Skor OSIS" value={formatScore(Number(visibleOsisRow?.value || 0))} />
            <PrestasiMetric label="Skor Pramuka" value={formatScore(Number(visiblePramukaRow?.value || 0))} />
            <PrestasiMetric label="Skor Non Akademik" value={formatScore(skorNonAkademikSummary)} />
            <PrestasiMetric label="Total Skor Prestasi" value={formatScore(totalSkorSummary)} />
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="space-y-1 text-sm text-slate-800">
              <p>Jenis: <b>{summaryJenisPrestasi}</b></p>
              <p>Kategori: <b>{summaryKategoriPrestasi}</b></p>
              <p>Tingkat/Juara: <b>{summaryTingkatJuara}</b></p>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Data prestasi ini mengikuti isi prestasi peserta yang tersimpan di sistem.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-emerald-600 p-1.5 text-white">
                <CheckCircle className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-black text-emerald-800">
                  {completionPercent}% 
                </p>
                <p className="text-xs text-emerald-700">
                  {completionPercent === 100 ? "Semua Data Lengkap!" : "Data prestasi peserta sudah terbaca otomatis."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        {showAcademic && (
          <div className="space-y-1 pt-2">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-700">
              Band rapor
            </label>
            <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 font-bold">
              {raporBandLabel[prestasiData.rapor_band] || prestasiData.rapor_band || "Belum ada"}
            </div>

            <div className="mt-3 space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/30 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                  Upload rapor
                </span>
                {(raportDoc?.file_url || raportUrl) ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openPreview(raportDoc?.file_url || raportUrl, raportDoc?.original_filename || raportFilename)}
                      className="flex items-center gap-1 rounded-full border border-indigo-100 bg-white px-2 py-1 text-[10px] font-bold text-indigo-600 hover:bg-indigo-50"
                    >
                      <Eye className="h-3 w-3" /> Preview
                    </button>
                    <button
                      onClick={() => handleDownload(raportDoc?.file_url || raportUrl, raportDoc?.original_filename || raportFilename)}
                      className="flex items-center gap-1 rounded-full border border-indigo-100 bg-white px-2 py-1 text-[10px] font-bold text-indigo-600 hover:bg-indigo-50"
                    >
                      <Download className="h-3 w-3" /> Download
                    </button>
                  </div>
                ) : null}
              </div>
              <div className="flex-1">
                <div
                  className={`flex items-center gap-2 rounded-lg border-2 border-dashed px-3 py-2 text-xs font-medium ${
                    (raportDoc?.file_url || raportUrl)
                      ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                      : "border-slate-300 bg-white text-slate-500"
                  }`}
                >
                  <FileUp
                    className={`h-4 w-4 ${
                      (raportDoc?.file_url || raportUrl) ? "text-emerald-500" : "text-slate-400"
                    }`}
                  />
                  <span className="truncate">
                    {(raportDoc?.original_filename || raportUrl)
                      ? "Sudah diunggah"
                      : "Belum ada file"}
                  </span>
                </div>
                <p className="mt-2 truncate text-[11px] text-slate-500">
                  File:{" "}
                  {raportDoc?.original_filename ||
                    raportDoc?.file_url?.split("/").pop() ||
                    raportFilename ||
                    "-"}
                </p>

                {(raportDoc?.file_url || raportUrl) && (
                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-indigo-100 pt-3">
                    {(raportDoc?.status || data?.rapor_status) === "VERIFIED" ? (
                      <span className="flex items-center gap-1 text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                        <CheckCircle className="h-3 w-3" /> Terverifikasi
                      </span>
                    ) : (raportDoc?.status || data?.rapor_status) === "REJECTED" ? (
                      <div className="flex flex-col items-end gap-1">
                        <span className="flex items-center gap-1 text-[10px] font-black text-red-600 uppercase tracking-widest">
                          <XCircle className="h-3 w-3" /> Ditolak
                        </span>
                        {(raportDoc?.catatan || data?.catatan_berkas) && (
                          <p className="text-[10px] text-red-500 italic text-right max-w-[200px]">"{raportDoc?.catatan || data?.catatan_berkas}"</p>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[10px] font-bold rounded-lg border-red-200 text-red-600 mt-1"
                          onClick={() => handleUpdateGranularStatus("raport", "VERIFIED")}
                          disabled={processingId === -1}
                        >
                          Ubah Jadi Verifikasi
                        </Button>
                      </div>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[10px] font-bold rounded-lg border-red-200 text-red-600"
                          onClick={() => {
                            setRejectDialog({ id: -1, item_name: "Rapor" } as any);
                            setRejectReason("");
                          }}
                          disabled={processingId === -1}
                        >
                          Tolak
                        </Button>
                        <Button
                          size="sm"
                          className="h-7 text-[10px] font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          onClick={() => handleUpdateGranularStatus("raport", "VERIFIED")}
                          disabled={processingId === -1}
                        >
                          Verifikasi
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {showAcademic && docs.length === 0 && !raportUrl && !raportDoc?.file_url && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-bold text-amber-800">Peserta belum mengupload dokumen prestasi</p>
              <p className="text-xs text-amber-700 mt-0.5">
                Peserta harus mengupload minimal 1 dokumen (sertifikat/rapor) agar langkah berikutnya terbuka. Menu berkas, perwalian, dan sekolah akan terkunci sampai dokumen diunggah.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-2">
          <div className="space-y-4">
            {tkaDocs.length > 0 && (
              <PrestasiSectionCard
                title={sectionMeta.tka.title}
                description={sectionMeta.tka.description}
                accent={sectionMeta.tka.accent}
                docs={tkaDocs}
                onUpdateStatus={handleUpdateStatus}
                processingId={processingId}
                onRejectClick={(doc) => {
                  setRejectDialog(doc);
                  setRejectReason(doc.catatan || "");
                }}
                onPreview={openPreview}
                onDownload={handleDownload}
              />
            )}
            {showAcademic && academicDocs.length > 0 && (
              <PrestasiSectionCard
                title={sectionMeta.olimpiade.title}
                description={sectionMeta.olimpiade.description}
                accent={sectionMeta.olimpiade.accent}
                docs={academicDocs}
                onUpdateStatus={handleUpdateStatus}
                processingId={processingId}
                onRejectClick={(doc) => {
                  setRejectDialog(doc);
                  setRejectReason(doc.catatan || "");
                }}
                onPreview={openPreview}
                onDownload={handleDownload}
              />
            )}
          </div>

          <div className="space-y-4">
            {showNonAcademic && nonAcademicDocs.length > 0 && (
              <PrestasiSectionCard
                title={sectionMeta.olahraga_seni.title}
                description={sectionMeta.olahraga_seni.description}
                accent={sectionMeta.olahraga_seni.accent}
                docs={nonAcademicDocs}
                onUpdateStatus={handleUpdateStatus}
                processingId={processingId}
                onRejectClick={(doc) => {
                  setRejectDialog(doc);
                  setRejectReason(doc.catatan || "");
                }}
                onPreview={openPreview}
                onDownload={handleDownload}
              />
            )}
            {osisDocs.length > 0 && (
              <PrestasiSectionCard
                title={sectionMeta.osis.title}
                description={sectionMeta.osis.description}
                accent={sectionMeta.osis.accent}
                docs={osisDocs}
                onUpdateStatus={handleUpdateStatus}
                processingId={processingId}
                onRejectClick={(doc) => {
                  setRejectDialog(doc);
                  setRejectReason(doc.catatan || "");
                }}
                onPreview={openPreview}
                onDownload={handleDownload}
              />
            )}
            {pramukaDocs.length > 0 && (
              <PrestasiSectionCard
                title={sectionMeta.pramuka.title}
                description={sectionMeta.pramuka.description}
                accent={sectionMeta.pramuka.accent}
                docs={pramukaDocs}
                onUpdateStatus={handleUpdateStatus}
                processingId={processingId}
                onRejectClick={(doc) => {
                  setRejectDialog(doc);
                  setRejectReason(doc.catatan || "");
                }}
                onPreview={openPreview}
                onDownload={handleDownload}
              />
            )}
          </div>
        </div>

        <Dialog
          open={!!rejectDialog}
          onOpenChange={(open) => {
            if (!open) {
              setRejectDialog(null);
              setRejectReason("");
            }
          }}
        >
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600" />
                Tolak Dokumen Prestasi
              </DialogTitle>
              <DialogDescription>
                Berikan alasan penolakan yang jelas agar siswa dapat memperbaiki dokumen jika diperlukan.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-4">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Alasan Penolakan
              </label>
              <Textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Sertifikat tidak terbaca atau kategori tidak sesuai."
                className="min-h-[100px] rounded-xl border-slate-200"
              />
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setRejectDialog(null)} className="rounded-xl">
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (!rejectReason.trim()) {
                    toast.error("Wajib mengisi alasan penolakan.");
                    return;
                  }
                  if (rejectDialog?.id === -1) {
                    handleUpdateGranularStatus("raport", "REJECTED", rejectReason.trim());
                  } else if (rejectDialog?.id) {
                    handleUpdateStatus(rejectDialog.id, "REJECTED", rejectReason.trim());
                  }
                }}
                disabled={processingId === rejectDialog?.id}
                className="rounded-xl px-8"
              >
                {processingId === rejectDialog?.id ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : null}
                Tolak Sekarang
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PrestasiMetric
            label="Total Skor Prestasi"
            value={formatScore(totalSkorTampil)}
          />

          {/* Detail Breakdown - Academic */}
          {showAcademic && (
            <div className="col-span-full space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600 px-1">Rincian Skor Akademik</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                <div className="bg-[#EEEDFE] rounded-lg py-2 px-2.5 border border-[#AFA9EC]">
                  <p className="text-[7px] uppercase tracking-wider text-[#534AB7] font-bold leading-tight">Rapor Rata-rata</p>
                  <p className="text-sm font-black text-[#534AB7] mt-1">{formatScore(visibleRaporRow?.value ?? 0)}</p>
                  <p className="text-[7px] text-[#8A7FD9] mt-0.5">{prestasiData.rapor_band || '-'}</p>
                </div>
                <div className="bg-[#EEEDFE] rounded-lg py-2 px-2.5 border border-[#AFA9EC]">
                  <p className="text-[7px] uppercase tracking-wider text-[#534AB7] font-bold leading-tight">Akademik Lain</p>
                  <p className="text-sm font-black text-[#534AB7] mt-1">
                    {visibleAcademicRows.length > 0 ? formatScore(Math.max(...visibleAcademicRows.map((r: any) => Number(r.value || 0)))) : '0'}
                  </p>
                  <p className="text-[7px] text-[#8A7FD9] mt-0.5">{visibleAcademicRows.length > 0 ? `${visibleAcademicRows.length} item` : '-'}</p>
                </div>
                <div className="bg-[#EEEDFE] rounded-lg py-2 px-2.5 border border-[#AFA9EC]">
                  <p className="text-[7px] uppercase tracking-wider text-[#534AB7] font-bold leading-tight">TKA</p>
                  <p className="text-sm font-black text-[#534AB7] mt-1">{formatScore(visibleTkaRow?.value ?? 0)}</p>
                  <p className="text-[7px] text-[#8A7FD9] mt-0.5">{visibleTkaRow?.hasFile ? 'Ada file' : '-'}</p>
                </div>
                <div className="bg-[#534AB7] rounded-lg py-2 px-2.5 border border-[#534AB7]">
                  <p className="text-[7px] uppercase tracking-wider text-white font-bold leading-tight">Skor Akademik</p>
                  <p className="text-sm font-black text-white mt-1">
                    {formatScore(Number(visibleRaporRow?.value || 0))}
                  </p>
                  <p className="text-[7px] text-purple-200 mt-0.5">rapor saja</p>
                </div>
              </div>
            </div>
          )}

          {/* Detail Breakdown - Non Academic */}
          {showNonAcademic && (
            <div className="col-span-full space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600 px-1">Rincian Skor Non-Akademik</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <div className="bg-[#E1F5EE] rounded-lg py-2 px-2.5 border border-[#5DCAA5]">
                  <p className="text-[7px] uppercase tracking-wider text-[#0F6E56] font-bold leading-tight">OSIS</p>
                  <p className="text-sm font-black text-[#0F6E56] mt-1">{formatScore(visibleOsisRow?.value ?? 0)}</p>
                  <p className="text-[7px] text-[#4DB391] mt-0.5">{visibleOsisRow?.hasFile ? 'Ada file' : '-'}</p>
                </div>
                <div className="bg-[#E1F5EE] rounded-lg py-2 px-2.5 border border-[#5DCAA5]">
                  <p className="text-[7px] uppercase tracking-wider text-[#0F6E56] font-bold leading-tight">Pramuka</p>
                  <p className="text-sm font-black text-[#0F6E56] mt-1">{formatScore(visiblePramukaRow?.value ?? 0)}</p>
                  <p className="text-[7px] text-[#4DB391] mt-0.5">{visiblePramukaRow?.hasFile ? 'Ada file' : '-'}</p>
                </div>
                <div className="bg-[#E1F5EE] rounded-lg py-2 px-2.5 border border-[#5DCAA5]">
                  <p className="text-[7px] uppercase tracking-wider text-[#0F6E56] font-bold leading-tight">Olahraga/Seni</p>
                  <p className="text-sm font-black text-[#0F6E56] mt-1">
                    {visibleNonAcademicRows.length > 0 ? formatScore(Math.max(...visibleNonAcademicRows.map((r: any) => Number(r.value || 0)))) : '0'}
                  </p>
                  <p className="text-[7px] text-[#4DB391] mt-0.5">{visibleNonAcademicRows.length > 0 ? `${visibleNonAcademicRows.length} item` : '-'}</p>
                </div>
                <div className="bg-[#1D9E75] rounded-lg py-2 px-2.5 border border-[#1D9E75]">
                  <p className="text-[7px] uppercase tracking-wider text-white font-bold leading-tight">Total Non Akademik</p>
                  <p className="text-sm font-black text-white mt-1">
                    {formatScore(
                      (Number(visibleOsisRow?.value || 0)) +
                      (Number(visiblePramukaRow?.value || 0)) +
                      visibleNonAcademicRows.reduce((sum: number, r: any) => sum + Number(r.value || 0), 0)
                    )}
                  </p>
                  <p className="text-[7px] text-emerald-200 mt-0.5">sum</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PrestasiMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
        {label}
      </p>
      <p className="mt-2 text-2xl font-black text-slate-900">{value}</p>
    </div>
  );
}

function PrestasiSectionCard({
  title,
  description,
  accent,
  docs,
  onUpdateStatus,
  processingId,
  onRejectClick,
  onPreview,
  onDownload,
}: {
  title: string;
  description: string;
  accent: string;
  docs: PrestasiDocItem[];
  onUpdateStatus: (id: number, status: string, reason?: string) => Promise<void>;
  processingId: number | null;
  onRejectClick: (doc: PrestasiDocItem) => void;
  onPreview: (url: string, name?: string) => void;
  onDownload: (url: string, filename?: string) => void;
}) {
  return (
    <div className={`rounded-3xl border p-5 shadow-sm ${accent}`}>
      <div className="mb-4">
        <h3 className="text-base font-black text-slate-900">{title}</h3>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>

      {docs.length > 0 ? (
        <div className="space-y-3">
          {docs.map((doc, index) => {
            // sekolah_verified = true → VERIFIED
            // sekolah_verified = false + ada sekolah_notes (artinya sudah diproses) → REJECTED
            // sekolah_verified = false + tidak ada notes → PENDING (belum ditinjau)
            const isVerified = doc.sekolah_verified === true;
            const isRejected =
              !isVerified &&
              typeof doc.sekolah_notes === "string" &&
              doc.sekolah_notes.trim().length > 0;
            const status = isVerified ? "VERIFIED" : isRejected ? "REJECTED" : "PENDING";
              const statusLabel =
                status === "VERIFIED"
                  ? "Terverifikasi"
                  : status === "REJECTED"
                  ? "Perlu Perbaikan"
                  : "Menunggu";
            const statusClass =
              status === "VERIFIED"
                ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                : status === "REJECTED"
                  ? "bg-red-100 text-red-700 border-red-200"
                  : "bg-amber-100 text-amber-700 border-amber-200";
            const nilaiText = formatScore(
              doc.sekolah_selected_value ?? doc.nilai ?? 0,
            );
            const catatanText =
              doc.sekolah_notes ||
              doc.dinas_notes ||
              doc.super_admin_notes ||
              doc.catatan ||
              "";

            return (
              <div
                key={doc.id || doc.client_id || index}
                className="rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        {normalizeDocTitle(doc)}
                      </p>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-tighter ${statusClass}`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-slate-900 leading-tight">
                      {doc.item_name || doc.nama || "Dokumen prestasi"}
                    </p>
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Tombol Verifikasi - selalu ada, bisa dipake untuk ubah status dari REJECTED ke VERIFIED */}
                    <Button
                      size="sm"
                      className={`h-8 w-8 rounded-full p-0 shadow-sm ${
                        status === "VERIFIED"
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-slate-300 hover:bg-slate-400"
                      } text-white`}
                      onClick={() => doc.id && onUpdateStatus(doc.id, "VERIFIED")}
                      disabled={!doc.id || processingId === doc.id}
                      title={status === "VERIFIED" ? "Sudah Terverifikasi" : "Verifikasi"}
                    >
                      {processingId === doc.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </Button>

                    {/* Tombol Tolak - selalu ada */}
                    <Button
                      size="sm"
                      variant={status === "REJECTED" ? "secondary" : "destructive"}
                      className="h-8 w-8 rounded-full p-0 shadow-sm"
                      onClick={() => onRejectClick(doc)}
                      disabled={!doc.id || processingId === doc.id}
                      title={status === "REJECTED" ? "Ubah Alasan" : "Tolak"}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                    </Button>

                    {/* Tombol Preview & Download - selalu ada */}
                    {hasFileUrl(doc) ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 w-8 rounded-full p-0 border-slate-200 hover:bg-indigo-50"
                          onClick={() => onPreview(getFileUrl(doc), doc.original_filename || "dokumen")}
                          title="Preview dokumen"
                        >
                          <Eye className="h-3.5 w-3.5 text-indigo-600" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 w-8 rounded-full p-0 border-slate-200 hover:bg-indigo-50"
                          onClick={() => onDownload(getFileUrl(doc), doc.original_filename || "dokumen")}
                          title="Download dokumen"
                        >
                          <Download className="h-3.5 w-3.5 text-indigo-600" />
                        </Button>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">Belum ada file</span>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-600">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Nama Item
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.item_name || doc.nama || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Nilai
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {nilaiText}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Berkas
                      </span>
                      <p className="mt-1 break-all font-semibold text-slate-800">
                        {doc.original_filename || doc.file_url || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Upload
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {formatDate(doc.uploaded_at)}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Jenis Prestasi
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.jenis_prestasi || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Tingkat Kejuaraan
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.tingkat_prestasi || "-"}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Jenis Peserta
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.kategori_prestasi || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Juara
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.jenis_juara || "-"}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Kategori Dokumen
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.kategori_tka || doc.kategori_sertifikat || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Catatan
                      </span>
                      <p className={`mt-1 font-semibold ${catatanText ? "text-slate-800" : "text-slate-400 italic"}`}>
                        {catatanText || "Belum ada catatan"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">
          Tidak ada dokumen prestasi.
        </div>
      )}
    </div>
  );
}
