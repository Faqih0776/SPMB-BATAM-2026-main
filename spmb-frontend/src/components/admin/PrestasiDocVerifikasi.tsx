"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Trophy,
} from "lucide-react";
import { getApiUrl } from "@/lib/api";

interface PrestasiDocItem {
  id: number;
  item_name: string;
  section: string;
  jenis_prestasi: string;
  tingkat_prestasi: string;
  jenis_juara: string;
  kategori_prestasi: string;
  kategori_sertifikat: string;
  kategori_tka: string;
  nilai: number;
  file_url: string;
  original_filename: string;
  operator_nilai_set: boolean;
  sekolah_selected_value: number | null;
  sekolah_notes: string | null;
  student_academic_selected: boolean;
  student_non_academic_selected: boolean;
}

interface Props {
  pesertaId: number;
  role: "sekolah" | "dinas" | "super";
  readOnly?: boolean;
}

type ScoreRow = {
  tingkat: string;
  juara: string;
  perorangan: number;
  beregu: number;
  masal: number;
};

const academicBands = [
  { minAvg: 97, score: 70 },
  { minAvg: 94, score: 60 },
  { minAvg: 91, score: 50 },
  { minAvg: 88, score: 40 },
  { minAvg: 85, score: 30 },
  { minAvg: 0, score: 0 },
];

const competitionRows: ScoreRow[] = [
  { tingkat: "Internasional", juara: "Juara 1", perorangan: 100, beregu: 95, masal: 90 },
  { tingkat: "Internasional", juara: "Juara 2", perorangan: 95, beregu: 90, masal: 85 },
  { tingkat: "Internasional", juara: "Juara 3", perorangan: 90, beregu: 85, masal: 80 },
  { tingkat: "Nasional", juara: "Juara 1", perorangan: 85, beregu: 80, masal: 75 },
  { tingkat: "Nasional", juara: "Juara 2", perorangan: 80, beregu: 75, masal: 70 },
  { tingkat: "Nasional", juara: "Juara 3", perorangan: 75, beregu: 70, masal: 65 },
  { tingkat: "Regional/Wilayah", juara: "Juara 1", perorangan: 70, beregu: 65, masal: 60 },
  { tingkat: "Regional/Wilayah", juara: "Juara 2", perorangan: 65, beregu: 60, masal: 55 },
  { tingkat: "Regional/Wilayah", juara: "Juara 3", perorangan: 60, beregu: 55, masal: 50 },
  { tingkat: "Provinsi", juara: "Juara 1", perorangan: 55, beregu: 50, masal: 45 },
  { tingkat: "Provinsi", juara: "Juara 2", perorangan: 50, beregu: 45, masal: 40 },
  { tingkat: "Provinsi", juara: "Juara 3", perorangan: 45, beregu: 40, masal: 35 },
  { tingkat: "Kota", juara: "Juara 1", perorangan: 40, beregu: 35, masal: 30 },
  { tingkat: "Kota", juara: "Juara 2", perorangan: 35, beregu: 30, masal: 25 },
  { tingkat: "Kota", juara: "Juara 3", perorangan: 30, beregu: 25, masal: 20 },
];

const nonCompetitionRows: ScoreRow[] = [
  { tingkat: "Internasional", juara: "Juara 1", perorangan: 85, beregu: 80, masal: 75 },
  { tingkat: "Internasional", juara: "Juara 2", perorangan: 80, beregu: 75, masal: 70 },
  { tingkat: "Internasional", juara: "Juara 3", perorangan: 75, beregu: 70, masal: 65 },
  { tingkat: "Nasional", juara: "Juara 1", perorangan: 70, beregu: 65, masal: 60 },
  { tingkat: "Nasional", juara: "Juara 2", perorangan: 65, beregu: 60, masal: 55 },
  { tingkat: "Nasional", juara: "Juara 3", perorangan: 60, beregu: 55, masal: 50 },
  { tingkat: "Provinsi", juara: "Juara 1", perorangan: 55, beregu: 50, masal: 45 },
  { tingkat: "Provinsi", juara: "Juara 2", perorangan: 50, beregu: 45, masal: 40 },
  { tingkat: "Provinsi", juara: "Juara 3", perorangan: 45, beregu: 40, masal: 35 },
  { tingkat: "Kota", juara: "Juara 1", perorangan: 40, beregu: 35, masal: 30 },
  { tingkat: "Kota", juara: "Juara 2", perorangan: 35, beregu: 30, masal: 25 },
  { tingkat: "Kota", juara: "Juara 3", perorangan: 30, beregu: 25, masal: 20 },
];

function normalizeCompact(value: unknown) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function getBandScore(avg?: number | null) {
  const value = Number(avg || 0);
  return academicBands.find((band) => value >= band.minAvg)?.score ?? 0;
}

function getRowScore(rows: ScoreRow[], tingkat?: string, juara?: string, kategori?: string) {
  const row = rows.find(
    (item) =>
      normalizeCompact(item.tingkat) === normalizeCompact(tingkat) &&
      normalizeCompact(item.juara) === normalizeCompact(juara),
  );
  if (!row) return 0;

  const normalizedCategory = normalizeCompact(kategori);
  if (normalizedCategory.includes("beregu")) return row.beregu;
  if (normalizedCategory.includes("masal")) return row.masal;
  return row.perorangan;
}

function calculateOfficialScore(doc: PrestasiDocItem, kategoriOverride?: string): number {
  const section = normalizeCompact(doc.section);
  const jenis = normalizeCompact(doc.jenis_prestasi);
  const itemName = normalizeCompact(doc.item_name);
  const kategoriSertifikat = String(kategoriOverride || doc.kategori_sertifikat || "").toUpperCase();
  const kategoriPrestasi = doc.kategori_prestasi || "";

  if (section === "raport" || jenis.includes("rapor") || itemName.includes("rapor")) {
    return getBandScore(doc.nilai);
  }

  if (section === "tka" || jenis.includes("tka") || normalizeCompact(doc.kategori_tka).length > 0) {
    const kategoriTka = normalizeCompact(doc.kategori_tka);
    if (kategoriTka.includes("istimewa")) return 70;
    if (kategoriTka.includes("baik")) return 60;
    return 0;
  }

  if (
    itemName.includes("osis") ||
    itemName.includes("osim") ||
    itemName.includes("mpk") ||
    itemName.includes("bes") ||
    itemName.includes("pramuka")
  ) {
    return 30;
  }

  const rows = kategoriSertifikat.includes("NON_KOMPETITIF")
    ? nonCompetitionRows
    : competitionRows;

  return getRowScore(rows, doc.tingkat_prestasi, doc.jenis_juara, kategoriPrestasi);
}

function normalizeText(value: unknown) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function formatScore(value?: number | null) {
  return Number(value || 0).toFixed(2);
}

export default function PrestasiDocVerifikasi({
  pesertaId,
  role,
  readOnly = false,
}: Props) {
  const [docs, setDocs] = useState<PrestasiDocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingDoc, setEditingDoc] = useState<number | null>(null);
  const [editValues, setEditValues] = useState<{
    kategoriSertifikat: string;
    score: number | null;
    catatan: string;
  }>({
    kategoriSertifikat: "",
    score: null,
    catatan: "",
  });

  const apiBase = `/api/v1/admin/${role}/prestasi-doc`;

  useEffect(() => {
    fetchDocs();
  }, [pesertaId, role]);

  const fetchDocs = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("admin_token") || "";
      const res = await fetch(getApiUrl(`${apiBase}/${pesertaId}`), {
        headers: token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : undefined,
      });
      if (!res.ok) throw new Error("Gagal mengambil data dokumen");
      const data = await res.json();
      setDocs(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error tidak diketahui");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (doc: PrestasiDocItem) => {
    const kategoriValue = (() => {
      const normalized = normalizeText(doc.kategori_sertifikat);
      if (normalized.includes("nonkompetitif")) return "NON_KOMPETITIF";
      if (normalized.includes("kompetitif")) return "KOMPETITIF";
      return "";
    })();
    setEditingDoc(doc.id);
    setEditValues({
      kategoriSertifikat: kategoriValue,
      score:
        doc.sekolah_selected_value ??
        calculateOfficialScore(doc, kategoriValue || doc.kategori_sertifikat),
      catatan: doc.sekolah_notes || "",
    });
  };

  const handleSave = async (docId: number) => {
    try {
      setSaving(docId);
      const doc = docs.find((item) => item.id === docId);
      if (!doc) {
        throw new Error("Dokumen tidak ditemukan");
      }
      const computedScore = calculateOfficialScore(
        doc,
        editValues.kategoriSertifikat || doc.kategori_sertifikat,
      );
      const scoreToSave = editValues.score ?? computedScore;
      const token = localStorage.getItem("admin_token") || "";
      const res = await fetch(getApiUrl(`${apiBase}/${docId}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          status: "VERIFIED",
          sekolah_selected_value: scoreToSave,
          ...(editValues.kategoriSertifikat && { kategori_sertifikat: editValues.kategoriSertifikat }),
          ...(scoreToSave === 0 && editValues.catatan && { catatan: editValues.catatan }),
        }),
      });

      if (!res.ok) throw new Error("Gagal menyimpan data");

      setEditingDoc(null);
      await fetchDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error tidak diketahui");
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-6 text-slate-500">
        Memuat data prestasi...
      </div>
    );
  }

  if (!docs.length) {
    return (
      <div className="text-center py-6 text-slate-500">
        Tidak ada dokumen prestasi
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Step 2B · Rincian Prestasi
            </p>
            <h3 className="text-lg font-black text-slate-900">
              Verifikasi Dokumen Prestasi
            </h3>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex gap-3 rounded-2xl bg-red-50 p-4 text-red-800">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {docs.map((doc) => {
            const isTekaDoc =
              normalizeCompact(doc.section) === "tka" ||
              normalizeCompact(doc.kategori_tka).length > 0 ||
              normalizeCompact(doc.jenis_prestasi).includes("tka");
            const categoryLabel = isTekaDoc ? "Kategori TKA" : "Kategori Sertifikat";
            const categoryValue = isTekaDoc
              ? doc.kategori_tka || doc.kategori_sertifikat || "-"
              : doc.kategori_sertifikat || doc.kategori_tka || "-";
            const isRejected =
              !doc.operator_nilai_set &&
              typeof doc.sekolah_notes === "string" &&
              doc.sekolah_notes.trim().length > 0;
            const status = doc.operator_nilai_set
              ? "VERIFIED"
              : isRejected
                ? "REJECTED"
                : "PENDING";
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
            const scoreValue =
              status === "REJECTED"
                ? 0
                : doc.sekolah_selected_value ??
                  calculateOfficialScore(doc, doc.kategori_sertifikat);
            const editingScore =
              editingDoc === doc.id
                ? calculateOfficialScore(doc, editValues.kategoriSertifikat || doc.kategori_sertifikat)
                : scoreValue;

            return (
              <div
                key={doc.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      {isTekaDoc ? "TKA" : doc.section}
                    </p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {doc.item_name}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest ${statusClass}`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      {statusLabel}
                    </span>
                  </span>
                </div>

                <div className="mt-3 grid gap-3 rounded-2xl border border-slate-100 bg-white p-3 text-xs text-slate-600">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Nama Item
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.item_name}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Nilai
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {formatScore(scoreValue)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        File
                      </span>
                      <div className="mt-1 flex items-center gap-2">
                        <Download className="h-3.5 w-3.5 text-slate-400" />
                        <a
                          href={doc.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-blue-600 hover:underline break-all"
                        >
                          {doc.original_filename}
                        </a>
                      </div>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        {categoryLabel}
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {categoryValue}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Tingkat / Juara
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {[doc.tingkat_prestasi, doc.jenis_juara]
                          .filter(Boolean)
                          .join(" / ") || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Jenis Prestasi
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.jenis_prestasi || "-"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Kategori Prestasi
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {doc.kategori_prestasi || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                        {categoryLabel}
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {categoryValue}
                      </p>
                    </div>
                  </div>
                </div>

                {editingDoc === doc.id ? (
                  <div className="mt-3 space-y-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {categoryLabel}
                      </label>
                      <select
                        value={editValues.kategoriSertifikat}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            kategoriSertifikat: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border px-3 py-2 text-sm"
                      >
                        <option value="">Pilih kategori</option>
                        <option value="KOMPETITIF">Kompetitif</option>
                        <option value="NON_KOMPETITIF">Non-Kompetitif</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        Nilai operator / skor akhir
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={editValues.score ?? editingScore}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            score: e.target.value === "" ? null : Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-blue-300"
                        placeholder={formatScore(editingScore)}
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Default mengikuti tabel Juknis. Operator boleh menyesuaikan jika ada koreksi yang valid.
                      </p>
                    </div>

                    {editingScore === 0 && (
                      <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                          Catatan (wajib untuk nilai 0)
                        </label>
                        <textarea
                          value={editValues.catatan}
                          onChange={(e) =>
                            setEditValues({
                              ...editValues,
                              catatan: e.target.value,
                            })
                          }
                          placeholder="Alasan penolakan sertifikat..."
                          className="w-full rounded-lg border px-3 py-2 text-sm"
                          rows={3}
                        />
                      </div>
                    )}

                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => setEditingDoc(null)}
                        className="rounded-lg border px-4 py-2 text-sm hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        onClick={() => handleSave(doc.id)}
                        disabled={saving === doc.id}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {saving === doc.id && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        Simpan
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3">
                    <div className="text-sm text-slate-600">
                      {status === "VERIFIED" ? (
                        <span>
                          Nilai operator / skor:{" "}
                          <b className="text-slate-900">
                            {doc.sekolah_selected_value}
                          </b>
                        </span>
                      ) : status === "REJECTED" ? (
                        <span className="font-semibold text-red-700">
                          Dokumen ditolak, silakan perbaiki dan simpan ulang
                        </span>
                      ) : (
                        <span>Menunggu verifikasi operator</span>
                      )}
                    </div>
                    {!readOnly && (
                      <button
                        onClick={() => handleEdit(doc)}
                        className="rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-600 hover:bg-blue-100"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
