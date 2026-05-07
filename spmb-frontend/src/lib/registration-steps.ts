export interface RegistrationStatusSource {
  idsekolah1?: number | null;
  idjalur?: number | null;
  nama_jalur?: string | null;
  complete_datadiri?: number | null;
  complete_perwalian?: number | null;
  complete_berkas?: number | null;
  complete_prestasi?: number | null;
  self_konfirmation?: number | null;
  status_berkas?: string | null;
  status_biodata?: string | null;
  status_orang_tua?: string | null;
  status_alamat?: string | null;
  academic_selected?: boolean | number | null;
  non_academic_selected?: boolean | number | null;
  nilai_rapor_avg?: number | null;
  skor_akademik?: number | null;
  skor_non_akademik?: number | null;
  skor_tka?: number | null;
  total_skor_prestasi?: number | null;
  jenis_prestasi?: string | null;
  tingkat_prestasi?: string | null;
  jenis_juara?: string | null;
  kategori_prestasi?: string | null;
  kategori_tka?: string | null;
  prestasi_items?: unknown[] | null;
  prestasi_doc_statuses?: {
    id?: number | null;
    client_id?: string | null;
    section?: string | null;
    group_key?: string | null;
    item_name?: string | null;
    file_url?: string | null;
    original_filename?: string | null;
    sekolah_verified?: boolean | null;
    dinas_verified?: boolean | null;
    super_admin_verified?: boolean | null;
    uploaded_at?: string | null;
    updated_at?: string | null;
    sekolah_notes?: string | null;
    dinas_notes?: string | null;
    super_admin_notes?: string | null;
    catatan?: string | null;
    status?: string | null;
    jenis_prestasi?: string | null;
    tingkat_prestasi?: string | null;
    jenis_juara?: string | null;
    kategori_prestasi?: string | null;
    kategori_tka?: string | null;
  }[] | null;
}

export interface RegistrationStepState {
  dataDiriDone: boolean;
  jalurDone: boolean;
  prestasiDone: boolean;
  perwalianDone: boolean;
  berkasDone: boolean;
  sekolahDone: boolean;
  konfirmasiDone: boolean;
  dataDiriOpen: boolean;
  jalurOpen: boolean;
  prestasiOpen: boolean;
  perwalianOpen: boolean;
  berkasOpen: boolean;
  sekolahOpen: boolean;
  konfirmasiOpen: boolean;
  completedCount: number;
  progressPercent: number;
}

export type RegistrationStepKey =
  | "data-diri"
  | "jalur"
  | "prestasi"
  | "berkas"
  | "perwalian"
  | "sekolah"
  | "konfirmasi";

function normalizeStepFlag(value?: number | string | boolean | null): number {
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }

  const numeric = Number(value ?? 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

function hasNonEmptyString(value?: string | null): boolean {
  return String(value ?? "").trim().length > 0;
}

function isRejectedStatusText(value?: string | null): boolean {
  const statusText = String(value ?? "").toUpperCase();
  return (
    statusText === "REJECTED" ||
    statusText === "DITOLAK" ||
    statusText === "REVISI"
  );
}

type PrestasiDocStatusEntry = NonNullable<
  RegistrationStatusSource["prestasi_doc_statuses"]
>[number];

function normalizePrestasiDocSignature(
  doc: PrestasiDocStatusEntry | null | undefined,
): string {
  const parts = [
    doc?.client_id,
    doc?.section,
    doc?.group_key,
    doc?.item_name,
    doc?.jenis_prestasi,
    doc?.tingkat_prestasi,
    doc?.jenis_juara,
    doc?.kategori_prestasi,
    doc?.kategori_tka,
  ];

  return parts
    .map((value) =>
      String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ")
        .replace(/[^a-z0-9\/\-\s]/g, ""),
    )
    .filter(Boolean)
    .join("|");
}

function getPrestasiEffectiveDocStatuses(
  status?: RegistrationStatusSource | null,
): PrestasiDocStatusEntry[] {
  if (!status || !Array.isArray(status.prestasi_doc_statuses)) return [];

  const grouped = new Map<string, PrestasiDocStatusEntry>();

  for (const doc of status.prestasi_doc_statuses) {
    const key = normalizePrestasiDocSignature(doc) || String(doc?.id ?? "");
    if (!key) continue;

    const prev = grouped.get(key);
    if (!prev) {
      grouped.set(key, doc);
      continue;
    }

    const prevVerified = Boolean(
      prev.sekolah_verified || prev.dinas_verified || prev.super_admin_verified,
    );
    const nextVerified = Boolean(
      doc?.sekolah_verified || doc?.dinas_verified || doc?.super_admin_verified,
    );
    if (nextVerified && !prevVerified) {
      grouped.set(key, doc);
      continue;
    }

    const prevUpdated = new Date(prev.updated_at || prev.uploaded_at || 0).getTime();
    const nextUpdated = new Date(doc?.updated_at || doc?.uploaded_at || 0).getTime();
    if (nextUpdated >= prevUpdated) {
      grouped.set(key, doc);
    }
  }

  return Array.from(grouped.values());
}

function hasPrestasiScores(status?: RegistrationStatusSource | null): boolean {
  if (!status) return false;

  return (
    Number(status.nilai_rapor_avg ?? 0) > 0 ||
    Number(status.skor_akademik ?? 0) > 0 ||
    Number(status.skor_non_akademik ?? 0) > 0 ||
    Number(status.skor_tka ?? 0) > 0 ||
    Number(status.total_skor_prestasi ?? 0) > 0
  );
}

export function hasPrestasiData(
  status?: RegistrationStatusSource | null,
): boolean {
  if (!status) return false;

  return (
    normalizeStepFlag(status.complete_prestasi) === 1 ||
    normalizeStepFlag(status.academic_selected) === 1 ||
    normalizeStepFlag(status.non_academic_selected) === 1 ||
    Number(status.nilai_rapor_avg ?? 0) > 0 ||
    Number(status.skor_akademik ?? 0) > 0 ||
    Number(status.skor_non_akademik ?? 0) > 0 ||
    Number(status.skor_tka ?? 0) > 0 ||
    Number(status.total_skor_prestasi ?? 0) > 0 ||
    hasNonEmptyString(status.jenis_prestasi) ||
    hasNonEmptyString(status.tingkat_prestasi) ||
    hasNonEmptyString(status.jenis_juara) ||
    hasNonEmptyString(status.kategori_prestasi) ||
    hasNonEmptyString(status.kategori_tka) ||
    (Array.isArray(status.prestasi_items) && status.prestasi_items.length > 0)
  );
}

export function hasRejectedPrestasiDoc(
  status?: RegistrationStatusSource | null,
): boolean {
  const docs = getPrestasiEffectiveDocStatuses(status);
  if (docs.length === 0) return false;

  return docs.some((doc) => {
    const isVerified = Boolean(
      doc?.sekolah_verified || doc?.dinas_verified || doc?.super_admin_verified,
    );
    if (isVerified) {
      return false;
    }

    const statusText = String(doc?.status ?? "").toUpperCase();
    if (isRejectedStatusText(statusText)) {
      return true;
    }
    return Boolean(
      String(doc?.sekolah_notes ?? "").trim() ||
        String(doc?.dinas_notes ?? "").trim() ||
        String(doc?.super_admin_notes ?? "").trim() ||
        String(doc?.catatan ?? "").trim(),
    );
  });
}

export function isPrestasiJalurStatus(
  status?: RegistrationStatusSource | null,
): boolean {
  const jalurName = String(status?.nama_jalur ?? "").toLowerCase();
  return (
    jalurName.includes("prestasi") ||
    jalurName.includes("akademik") ||
    hasPrestasiData(status)
  );
}

export function isStepReopenableAfterFinalization(
  status?: RegistrationStatusSource | null,
  stepKey?: RegistrationStepKey,
): boolean {
  if (!status || !stepKey) return false;

  switch (stepKey) {
    case "data-diri":
      return isRejectedStatusText(status.status_biodata);
    case "prestasi":
      return hasRejectedPrestasiDoc(status);
    case "berkas":
      return isRejectedStatusText(status.status_berkas);
    case "perwalian":
      return isRejectedStatusText(status.status_orang_tua);
    case "sekolah":
      return isRejectedStatusText(status.status_alamat);
    case "jalur":
    case "konfirmasi":
      return false;
    default:
      return false;
  }
}

export function isActivePrestasiJalur(
  status?: Pick<RegistrationStatusSource, "nama_jalur"> | null,
): boolean {
  const jalurName = String(status?.nama_jalur ?? "").toLowerCase();
  return jalurName.includes("prestasi") || jalurName.includes("akademik");
}

/**
 * Tentukan halaman next step berdasarkan registration status
 * Mengikuti flow sequential: data-diri → jalur → [prestasi] → berkas → perwalian → sekolah → konfirmasi
 */
export function getNextRegistrationPage(
  status?: RegistrationStatusSource | null,
): string {
  if (!status) return "/dashboard/data-diri";

  const stepState = getRegistrationStepState(status);

  // Jika belum selesai data-diri
  if (!stepState.dataDiriDone) return "/dashboard/data-diri";

  // Jika belum selesai jalur
  if (!stepState.jalurDone) return "/dashboard/jalur";

  // Jika jalur prestasi tapi prestasi belum selesai
  if (stepState.prestasiOpen && !stepState.prestasiDone)
    return "/dashboard/prestasi";

  // Jika berkas belum selesai
  if (stepState.berkasOpen && !stepState.berkasDone) return "/dashboard/berkas";

  // Jika perwalian belum selesai
  if (stepState.perwalianOpen && !stepState.perwalianDone)
    return "/dashboard/perwalian";

  // Jika sekolah belum selesai
  if (stepState.sekolahOpen && !stepState.sekolahDone) return "/dashboard/sekolah";

  // Jika konfirmasi belum selesai
  if (stepState.konfirmasiOpen && !stepState.konfirmasiDone)
    return "/dashboard/konfirmasi";

  // Default ke dashboard
  return "/dashboard";
}

export function getRegistrationStepState(
  status?: RegistrationStatusSource | null,
): RegistrationStepState {
  const statusBerkas = (status?.status_berkas ?? "").toUpperCase();
  const berkasNeedsRevision =
    statusBerkas === "REVISI" ||
    statusBerkas === "DITOLAK" ||
    statusBerkas === "REJECTED";

  const isJalurPrestasi = isPrestasiJalurStatus(status);

  const dataDiriDone = normalizeStepFlag(status?.complete_datadiri) === 1;
  const jalurDone = normalizeStepFlag(status?.idjalur) > 0;
  const prestasiDone =
    !isJalurPrestasi ||
    normalizeStepFlag(status?.complete_prestasi) === 1 ||
    hasPrestasiScores(status) ||
    hasPrestasiData(status);
  const perwalianDone = normalizeStepFlag(status?.complete_perwalian) === 1;
  const berkasDone = normalizeStepFlag(status?.complete_berkas) === 1;
  const sekolahDone = normalizeStepFlag(status?.idsekolah1) > 0;
  const konfirmasiDone = normalizeStepFlag(status?.self_konfirmation) === 1;

  // Before konfirmasi is completed, every step stays open so it can be accessed
  // from the dashboard/sidebar. Once konfirmasi is done, the flow is locked.
  const flowUnlocked = !konfirmasiDone;

  const dataDiriOpen = flowUnlocked;
  const jalurOpen = flowUnlocked;
  const prestasiOpen = isJalurPrestasi && flowUnlocked;
  const berkasOpen = flowUnlocked;
  const perwalianOpen = flowUnlocked;
  const sekolahOpen = flowUnlocked;

  // Konfirmasi opens after all previous steps are done (but NOT if berkas needs revision)
  const konfirmasiOpen =
    berkasDone &&
    sekolahDone &&
    !konfirmasiDone &&
    !berkasNeedsRevision;

  const completedCount = [
    dataDiriDone,
    jalurDone,
    isJalurPrestasi ? prestasiDone : true,
    perwalianDone,
    berkasDone,
    sekolahDone,
    konfirmasiDone,
  ].filter(Boolean).length;
  const totalSteps = isJalurPrestasi ? 7 : 6;

  return {
    dataDiriDone,
    jalurDone,
    prestasiDone,
    perwalianDone,
    berkasDone,
    sekolahDone,
    konfirmasiDone,
    dataDiriOpen,
    jalurOpen,
    prestasiOpen,
    perwalianOpen,
    berkasOpen,
    sekolahOpen,
    konfirmasiOpen,
    completedCount,
    progressPercent: (completedCount / totalSteps) * 100,
  };
}
