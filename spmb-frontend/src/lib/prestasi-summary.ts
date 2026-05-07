export interface PrestasiSummaryDocLike {
  client_id?: string | null;
  id?: number | null;
  status?: string | null;
  section?: string | null;
  group_key?: string | null;
  item_name?: string | null;
  nama?: string | null;
  original_filename?: string | null;
  file_url?: string | null;
  uploaded_at?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  peserta_uploaded?: boolean | null;
  sekolah_verified?: boolean | null;
  dinas_verified?: boolean | null;
  super_admin_verified?: boolean | null;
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
}

export interface PrestasiSummarySource {
  academic_selected?: boolean | number | null;
  non_academic_selected?: boolean | number | null;
  tka_selected?: boolean | null;
  osis_selected?: boolean | null;
  pramuka_selected?: boolean | null;
  nilai_rapor_avg?: number | null;
  rapor_band?: string | null;
  skor_akademik?: number | null;
  skor_non_akademik?: number | null;
  skor_tka?: number | null;
  skor_osis?: number | null;
  skor_pramuka?: number | null;
  total_skor_prestasi?: number | null;
  jenis_prestasi?: string | null;
  tingkat_prestasi?: string | null;
  jenis_juara?: string | null;
  kategori_prestasi?: string | null;
  kategori_tka?: string | null;
  prestasi_items?: PrestasiSummaryDocLike[] | null;
  prestasi_doc_statuses?: PrestasiSummaryDocLike[] | null;
}

export type PrestasiSummaryKind =
  | "rapor"
  | "academic"
  | "non_academic"
  | "tka"
  | "osis"
  | "pramuka"
  | "other";

export interface PrestasiSummaryRow {
  key: string;
  title: string;
  value: number;
  kind: PrestasiSummaryKind;
  statusLabel: string;
  hasFile: boolean;
  isRejected: boolean;
  isSelected: boolean;
  fileName?: string;
  fileUrl?: string;
}

function normalizeText(value?: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9\/\-\s]/g, "");
}

function compactText(value?: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function pickFirst(...values: unknown[]) {
  for (const value of values) {
    if (value == null) continue;
    if (typeof value === "string" && value.trim().length === 0) continue;
    if (typeof value === "number" && !Number.isFinite(value)) continue;
    if (typeof value === "boolean") return value;
    return value;
  }
  return "";
}

function isVerified(doc: PrestasiSummaryDocLike): boolean {
  return Boolean(
    doc.sekolah_verified || doc.dinas_verified || doc.super_admin_verified,
  );
}

function getRejectReason(doc: PrestasiSummaryDocLike): string {
  if (isVerified(doc)) return "";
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

function isRejectedStatusText(value?: string | null): boolean {
  const status = String(value ?? "").toUpperCase();
  return status === "REJECTED" || status === "DITOLAK" || status === "REVISI";
}

function signatureFromDoc(doc: PrestasiSummaryDocLike): string {
  const parts = [
    doc.id,
    doc.client_id,
    doc.file_url,
    doc.section,
    doc.group_key,
    doc.item_name || doc.nama || doc.original_filename,
    doc.jenis_prestasi,
    doc.tingkat_prestasi,
    doc.jenis_juara,
    doc.kategori_prestasi,
    doc.kategori_tka,
  ];

  return parts.map((value) => normalizeText(value)).filter(Boolean).join("|");
}

export function isSelectionEnabled(value?: boolean | number | string | null): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value > 0;
  if (typeof value === "string") {
    const normalized = String(value).trim().toLowerCase();
    return ["1", "true", "yes", "y"].includes(normalized);
  }
  return false;
}

function isAcademicKind(kind: PrestasiSummaryKind): boolean {
  return kind === "rapor" || kind === "academic";
}

function isNonAcademicKind(kind: PrestasiSummaryKind): boolean {
  return kind === "non_academic" || kind === "other";
}

function getRaporScore(avg: number): number {
  if (avg >= 97) return 70;
  if (avg >= 94) return 60;
  if (avg >= 91) return 50;
  if (avg >= 88) return 40;
  if (avg >= 85) return 30;
  return 0;
}

function getJuknisScore(
  tingkat: string,
  juara: string,
  kategori: string,
  isKompetitif: boolean,
): number {
  const level = compactText(tingkat);
  const isInternasional = level.includes("internasional");
  const isNasional = level.includes("nasional");
  const isProvinsi = level.includes("provinsi");
  const isRegional = level.includes("regional") || level.includes("wilayah");
  const isKota = level.includes("kota") || level.includes("kabupaten") || level.includes("kab");

  const scoreTable = isKompetitif
    ? {
        international: {
          1: [100, 95, 90],
          2: [95, 90, 85],
          3: [90, 85, 80],
        },
        nasional: {
          1: [85, 80, 75],
          2: [80, 75, 70],
          3: [75, 70, 65],
        },
        regional: {
          1: [70, 65, 60],
          2: [65, 60, 55],
          3: [60, 55, 50],
        },
        provinsi: {
          1: [55, 50, 45],
          2: [50, 45, 40],
          3: [45, 40, 35],
        },
        kota: {
          1: [40, 35, 30],
          2: [35, 30, 25],
          3: [30, 25, 20],
        },
      }
    : {
        international: {
          1: [85, 80, 75],
          2: [80, 75, 70],
          3: [75, 70, 65],
        },
        nasional: {
          1: [70, 65, 60],
          2: [65, 60, 55],
          3: [60, 55, 50],
        },
        provinsi: {
          1: [55, 50, 45],
          2: [50, 45, 40],
          3: [45, 40, 35],
        },
        kota: {
          1: [40, 35, 30],
          2: [35, 30, 25],
          3: [30, 25, 20],
        },
      };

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
  const juaraKey = juara.includes("1")
    ? 1
    : juara.includes("2")
      ? 2
      : juara.includes("3")
        ? 3
        : 0;
  if (!levelKey || !juaraKey) return 0;

  const sizeKey = /beregu/.test(compactText(kategori))
    ? 1
    : /masal|massal/.test(compactText(kategori))
      ? 2
      : 0;
  const row = (scoreTable as any)[levelKey]?.[juaraKey];
  return Number(row?.[sizeKey] || 0);
}

function computeDocScore(doc: PrestasiSummaryDocLike): number {
  const directValue = Number(
    pickFirst(doc.nilai, doc.value, doc.sekolah_selected_value, 0),
  );
  if (Number.isFinite(directValue) && directValue > 0) return directValue;

  const name = compactText(
    pickFirst(doc.item_name, doc.nama, doc.original_filename, ""),
  );
  if (name.includes("osis") || name.includes("osim") || name.includes("mpk") || name.includes("bes")) {
    return 30;
  }
  if (name.includes("pramuka")) return 30;

  const kategoriTka = compactText(pickFirst(doc.kategori_tka, "", ""));
  if (kategoriTka.includes("istimewa")) return 70;
  if (kategoriTka.includes("baik")) return 60;

  const jenis = compactText(doc.jenis_prestasi);
  const tingkat = String(doc.tingkat_prestasi || "");
  const juara = String(doc.jenis_juara || "");
  const kategori = String(doc.kategori_prestasi || "");

  if (!tingkat || !juara) return 0;
  return getJuknisScore(tingkat, juara, kategori, !jenis.includes("non"));
}

function classifyDocKind(doc: PrestasiSummaryDocLike): PrestasiSummaryKind {
  const name = compactText(
    pickFirst(doc.item_name, doc.nama, doc.original_filename, ""),
  );
  const section = compactText(doc.section);
  const jenis = compactText(doc.jenis_prestasi);

  if (section.includes("rapor") || name.includes("rapor")) return "rapor";
  if (section.includes("tka") || name.includes("tka") || jenis.includes("tka")) return "tka";
  if (
    name.includes("osis") ||
    name.includes("osim") ||
    name.includes("mpk") ||
    name.includes("bes")
  ) {
    return "osis";
  }
  if (name.includes("pramuka")) return "pramuka";
  if (section.includes("olimpiade") || jenis.includes("akademik")) return "academic";
  if (section.includes("olahraga_seni") || jenis.includes("non")) return "non_academic";
  return "other";
}

function displayNameForDoc(doc: PrestasiSummaryDocLike): string {
  const name = String(
    pickFirst(doc.item_name, doc.nama, doc.original_filename, "Dokumen Prestasi"),
  ).trim();

  const compact = compactText(name);
  if (compact.includes("osis") || compact.includes("osim") || compact.includes("mpk") || compact.includes("bes")) {
    return "Ketua OSIS/OSIM/MPK/BES";
  }
  if (compact.includes("pramuka")) return "Kepanduan (Pramuka) Garuda";
  if (compact.includes("tka")) return "TKA";
  if (compact.includes("rapor")) return "Rata-rata Rapor";
  return name || "Dokumen Prestasi";
}

function statusLabelForDoc(doc: PrestasiSummaryDocLike, fallbackHasFile = false): string {
  const statusText = String(doc.status || "").toUpperCase();
  if (isVerified(doc) || statusText === "VERIFIED" || statusText === "DITERIMA") {
    return "Terverifikasi";
  }
  if (isRejectedStatusText(statusText) || getRejectReason(doc)) {
    return "Ditolak";
  }
  if (fallbackHasFile || Boolean(doc.file_url)) return "Menunggu";
  return "Belum Upload";
}

export function buildPrestasiSummaryRows(
  source?: PrestasiSummarySource | null,
): PrestasiSummaryRow[] {
  const academicEnabled = isSelectionEnabled(source?.academic_selected);
  const nonAcademicEnabled = isSelectionEnabled(source?.non_academic_selected);
  const tkaEnabled = source?.tka_selected === true;
  const osisEnabled = source?.osis_selected === true;
  const pramukaEnabled = source?.pramuka_selected === true;
  const docs = Array.isArray(source?.prestasi_items)
    ? source!.prestasi_items!
    : [];

  const rows = new Map<string, PrestasiSummaryRow>();
  const upsert = (row: PrestasiSummaryRow) => {
    const prev = rows.get(row.key);
    if (!prev) {
      rows.set(row.key, row);
      return;
    }

    const shouldReplace =
      row.value > prev.value ||
      (row.hasFile && !prev.hasFile) ||
      (row.kind !== "other" && prev.kind === "other") ||
      (row.statusLabel === "Terverifikasi" && prev.statusLabel !== "Terverifikasi");

    if (shouldReplace) {
      rows.set(row.key, { ...prev, ...row });
      return;
    }

    rows.set(row.key, {
      ...prev,
      ...row,
      value: Math.max(prev.value, row.value),
      hasFile: prev.hasFile || row.hasFile,
      isRejected: prev.isRejected || row.isRejected,
      statusLabel: prev.statusLabel === "Terverifikasi" ? prev.statusLabel : row.statusLabel,
    });
  };

  const addSynthetic = (
    key: string,
    title: string,
    kind: PrestasiSummaryKind,
    value: number,
    hasFile: boolean,
    statusLabel?: string,
  ) => {
    const selected =
      (kind === "tka" && (tkaEnabled || value > 0)) ||
      (kind === "osis" && (osisEnabled || value > 0)) ||
      (kind === "pramuka" && (pramukaEnabled || value > 0)) ||
      (isAcademicKind(kind) && academicEnabled) ||
      (isNonAcademicKind(kind) && nonAcademicEnabled);
    upsert({
      key,
      title,
      kind,
      value: selected ? value : 0,
      hasFile,
      isSelected: selected,
      statusLabel:
        statusLabel ||
        (selected ? (hasFile ? "Terisi" : "Belum Upload") : "Belum Di Isi"),
      isRejected: false,
    });
  };

  const raporValue = getRaporScore(Number(source?.nilai_rapor_avg || 0));
  addSynthetic(
    "meta-rapor",
    "Rata-rata Rapor",
    "rapor",
    raporValue,
    Number(source?.nilai_rapor_avg || 0) > 0 || Boolean(source?.rapor_band),
    Number(source?.nilai_rapor_avg || 0) > 0 || Boolean(source?.rapor_band)
      ? "Terisi"
      : "Belum Upload",
  );

  const tkaValue = (() => {
    if (Number(source?.skor_tka || 0) > 0) return Number(source?.skor_tka || 0);
    const kategori = compactText(source?.kategori_tka);
    if (kategori.includes("istimewa")) return 70;
    if (kategori.includes("baik")) return 60;
    return 0;
  })();
  addSynthetic(
    "meta-tka",
    "TKA",
    "tka",
    tkaValue,
    Number(source?.skor_tka || 0) > 0 || Boolean(source?.kategori_tka),
    Number(source?.skor_tka || 0) > 0 || Boolean(source?.kategori_tka)
      ? "Terisi"
      : "Belum Upload",
  );

  const osisValue = (() => {
    if (Number(source?.skor_osis || 0) > 0) return Number(source?.skor_osis || 0);
    const osisDoc = docs.find(d => classifyDocKind(d) === "osis");
    return osisDoc ? computeDocScore(osisDoc) : 0;
  })();
  addSynthetic(
    "meta-osis",
    "Ketua OSIS/OSIM/MPK/BES",
    "osis",
    osisValue,
    osisValue > 0,
    osisValue > 0 ? "Terisi" : "Belum Upload",
  );

  const pramukaValue = (() => {
    if (Number(source?.skor_pramuka || 0) > 0) return Number(source?.skor_pramuka || 0);
    const pramukaDoc = docs.find(d => classifyDocKind(d) === "pramuka");
    return pramukaDoc ? computeDocScore(pramukaDoc) : 0;
  })();
  addSynthetic(
    "meta-pramuka",
    "Kepanduan (Pramuka) Garuda",
    "pramuka",
    pramukaValue,
    pramukaValue > 0,
    pramukaValue > 0 ? "Terisi" : "Belum Upload",
  );

  let academicCount = 0;
  let nonAcademicCount = 0;

  docs.forEach((doc) => {
    const kind = classifyDocKind(doc);
    const docValue = computeDocScore(doc);

    const selected =
      (kind === "tka" && (tkaEnabled || docValue > 0)) ||
      (kind === "osis" && (osisEnabled || docValue > 0)) ||
      (kind === "pramuka" && (pramukaEnabled || docValue > 0)) ||
      (isAcademicKind(kind) && (academicEnabled || docValue > 0)) ||
      (isNonAcademicKind(kind) && (nonAcademicEnabled || docValue > 0)) ||
      (!isAcademicKind(kind) && !isNonAcademicKind(kind) && kind !== "tka" && kind !== "osis" && kind !== "pramuka");

    // Generate display name dengan counter untuk akademik dan non-akademik
    let displayTitle = displayNameForDoc(doc);
    if (isAcademicKind(kind)) {
      academicCount++;
      displayTitle = `Prestasi Akademik ${academicCount}`;
    } else if (isNonAcademicKind(kind)) {
      nonAcademicCount++;
      displayTitle = `Prestasi Non Akademik ${nonAcademicCount}`;
    }

    const key =
      kind === "rapor"
        ? "meta-rapor"
        : kind === "tka"
          ? "meta-tka"
          : kind === "osis"
            ? "meta-osis"
            : kind === "pramuka"
              ? "meta-pramuka"
              : signatureFromDoc(doc) || String(doc.id ?? doc.client_id ?? displayTitle);
    const value = kind === "rapor"
      ? raporValue
      : kind === "tka"
        ? tkaValue
        : computeDocScore(doc);
    upsert({
      key,
      title: displayTitle,
      kind,
      value: selected ? value : 0,
      isSelected: selected,
      statusLabel:
        !selected
          ? "Belum Di Isi"
          : statusLabelForDoc(doc, Boolean(doc.file_url)),
      hasFile: Boolean(doc.file_url),
      isRejected: Boolean(getRejectReason(doc)),
      fileName: String(doc.original_filename || "").trim() || undefined,
      fileUrl: doc.file_url || undefined,
    });
  });

  return Array.from(rows.values()).sort((a, b) => {
    const order = (kind: PrestasiSummaryKind) => {
      switch (kind) {
        case "rapor":
          return 0;
        case "tka":
          return 1;
        case "osis":
          return 2;
        case "pramuka":
          return 3;
        case "academic":
          return 4;
        case "non_academic":
          return 5;
        default:
          return 6;
      }
    };
    const diff = order(a.kind) - order(b.kind);
    if (diff !== 0) return diff;
    return a.title.localeCompare(b.title);
  });
}

export function calculatePrestasiTotal(rows: PrestasiSummaryRow[]): number {
  const activeRows = rows.filter((r) => r.isSelected);

  const tkaValue = activeRows
    .filter((r) => r.kind === "tka")
    .reduce((max, r) => Math.max(max, Number(r.value || 0)), 0);

  const raporValue = activeRows
    .filter((r) => r.kind === "rapor")
    .reduce((max, r) => Math.max(max, Number(r.value || 0)), 0);

  const academicDocValue = activeRows
    .filter((r) => r.kind === "academic")
    .reduce((sum, r) => sum + Number(r.value || 0), 0);

  const nonAcademicSum = activeRows
    .filter(
      (r) =>
        r.kind === "non_academic" ||
        r.kind === "osis" ||
        r.kind === "pramuka" ||
        r.kind === "other",
    )
    .reduce((sum, r) => sum + Number(r.value || 0), 0);

  return raporValue + academicDocValue + nonAcademicSum + tkaValue;
}
