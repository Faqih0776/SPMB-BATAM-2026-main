"use client";

import { useEffect, useState, useCallback } from "react";
import {
  CheckCircle2,
  XCircle,
  FileUp,
  Loader2,
  Eye,
  AlertCircle,
  Trophy,
  Save,
  ShieldAlert,
  Plus,
} from "lucide-react";
import { getApiUrl } from "@/lib/api";
import { isSelectionEnabled } from "@/lib/prestasi-summary";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// ─── Scoring matrix sesuai Juknis SPMB 2026/2027 ────────────────────────────
const TABEL_A: Record<string, Record<number, number[]>> = {
  internasional: { 1: [100, 95, 90], 2: [95, 90, 85], 3: [90, 85, 80] },
  nasional:      { 1: [85, 80, 75],  2: [80, 75, 70], 3: [75, 70, 65] },
  regional:      { 1: [70, 65, 60],  2: [65, 60, 55], 3: [60, 55, 50] },
  provinsi:      { 1: [55, 50, 45],  2: [50, 45, 40], 3: [45, 40, 35] },
  kota:          { 1: [40, 35, 30],  2: [35, 30, 25], 3: [30, 25, 20] },
};
const TABEL_B: Record<string, Record<number, number[]>> = {
  internasional: { 1: [85, 80, 75], 2: [80, 75, 70], 3: [75, 70, 65] },
  nasional:      { 1: [70, 65, 60], 2: [65, 60, 55], 3: [60, 55, 50] },
  provinsi:      { 1: [55, 50, 45], 2: [50, 45, 40], 3: [45, 40, 35] },
  kota:          { 1: [40, 35, 30], 2: [35, 30, 25], 3: [30, 25, 20] },
};

const RAPORT_BAND_SCORE: Record<string, number> = {
  "85-87": 30, "88-90": 40, "91-93": 50, "94-96": 60, "97-100": 70,
};

function normTingkat(v: string) {
  const s = (v || "").toLowerCase().replace(/[^a-z]/g, "");
  if (s.includes("internasional")) return "internasional";
  if (s.includes("nasional")) return "nasional";
  if (s.includes("regional") || s.includes("wilayah")) return "regional";
  if (s.includes("provinsi")) return "provinsi";
  if (s.includes("kota") || s.includes("kabupaten")) return "kota";
  return "";
}

function getJuknisScore(tingkat: string, juara: string, kategori: string, isKomp: boolean) {
  const tbl = isKomp ? TABEL_A : TABEL_B;
  const tk  = normTingkat(tingkat);
  const row = tbl[tk];
  if (!row) return 0;
  const j = parseInt((juara || "").replace(/\D/g, "")) || 0;
  if (j < 1 || j > 3) return 0;
  const scores = row[j];
  if (!scores) return 0;
  const kat = (kategori || "").toLowerCase();
  if (kat.includes("beregu")) return scores[1];
  if (kat.includes("masal"))  return scores[2];
  return scores[0];
}

// ─── Types ───────────────────────────────────────────────────────────────────
interface PrestasiDocItem {
  id?: number;
  item_name?: string;
  section?: string;
  jenis_prestasi?: string;
  tingkat_prestasi?: string;
  jenis_juara?: string;
  kategori_prestasi?: string;
  kategori_sertifikat?: string;
  kategori_tka?: string;
  nilai?: number;
  sekolah_selected_value?: number | null;
  sekolah_verified?: boolean;
  sekolah_notes?: string | null;
  operator_nilai_set?: boolean;
  file_url?: string;
  original_filename?: string;
}

interface PrestasiData {
  rapor_band?: string;
  nilai_rapor_avg?: number;
  kategori_tka?: string;
  skor_akademik?: number;
  skor_non_akademik?: number;
  skor_tka?: number;
  total_skor_prestasi?: number;
  academic_selected?: boolean;
  non_academic_selected?: boolean;
  raport_url?: string;
}

interface Props {
  pesertaId: number;
  role: "sekolah" | "dinas" | "super";
  readOnly?: boolean;
}

// ─── Helper ──────────────────────────────────────────────────────────────────
function docSection(doc: PrestasiDocItem) {
  const s = (doc.section || "").toLowerCase();
  const j = (doc.jenis_prestasi || "").toLowerCase();
  const n = (doc.item_name || "").toLowerCase();
  if (s.includes("raport")) return "raport";
  if (s.includes("tka") || j.includes("tka")) return "tka";
  if (s.includes("olimpiade")) return "olimpiade";
  if (n.includes("osis") || n.includes("osim") || n.includes("mpk") || n.includes("bes") || n.includes("pramuka")) return "org";
  return "nonakademik";
}

function isVerified(doc: PrestasiDocItem) { return doc.sekolah_verified === true; }
function isRejected(doc: PrestasiDocItem) { return doc.sekolah_verified === false && !!doc.sekolah_notes?.trim(); }

function calcAutoScore(doc: PrestasiDocItem): number {
  const sec = docSection(doc);
  if (sec === "tka") {
    return doc.kategori_tka === "Istimewa" ? 70 : doc.kategori_tka === "Baik" ? 60 : 0;
  }
  if (sec === "org") return 30;
  const isKomp = !(doc.jenis_prestasi || "").toLowerCase().includes("non");
  return getJuknisScore(doc.tingkat_prestasi || "", doc.jenis_juara || "", doc.kategori_prestasi || "", isKomp);
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function AdminPrestasiVerifikasi({ pesertaId, role, readOnly = false }: Props) {
  const [data, setData] = useState<PrestasiData | null>(null);
  const [docs, setDocs] = useState<PrestasiDocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // panel toggle state (left panel)
  const [panelOpen, setPanelOpen] = useState({ rapor: false, tka: false, osis: false, pramuka: false });
  const togglePanel = (k: keyof typeof panelOpen) => setPanelOpen(p => ({ ...p, [k]: !p[k] }));

  // edit state per doc
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editScore, setEditScore] = useState<number | null>(null);
  const [editCatatan, setEditCatatan] = useState("");

  const token = typeof window !== "undefined" ? (localStorage.getItem("admin_token") || "") : "";
  const apiBase = `/api/v1/admin/${role}`;

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;

      // Fetch peserta info (untuk rapor_band, total skor, dll)
      const pesertaEndpoint =
        role === "dinas" ? `${apiBase}/peserta/${pesertaId}/detail` : `${apiBase}/peserta/${pesertaId}`;

      const [pesertaRes, docsRes] = await Promise.all([
        fetch(getApiUrl(pesertaEndpoint), { headers }),
        fetch(getApiUrl(`${apiBase}/prestasi-doc/${pesertaId}`), { headers }),
      ]);

      if (pesertaRes.ok) {
        const p = await pesertaRes.json();
        const d = p.data || p;
        setData({
          rapor_band: d.rapor_band,
          nilai_rapor_avg: d.nilai_rapor_avg,
          kategori_tka: d.kategori_tka,
          skor_akademik: d.skor_akademik,
          skor_non_akademik: d.skor_non_akademik,
          skor_tka: d.skor_tka,
          total_skor_prestasi: d.total_skor_prestasi,
          academic_selected: isSelectionEnabled(d.academic_selected),
          non_academic_selected: isSelectionEnabled(d.non_academic_selected),
          raport_url: d.raport_url,
        });
      }

      if (docsRes.ok) {
        const d = await docsRes.json();
        setDocs(Array.isArray(d.data) ? d.data : []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, [pesertaId, role, token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const putDoc = async (docId: number, body: Record<string, unknown>) => {
    setSaving(docId);
    try {
      const res = await fetch(getApiUrl(`${apiBase}/prestasi-doc/${docId}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Gagal menyimpan");
      }
      toast.success("Berhasil disimpan & disync ke peserta");
      setEditingId(null);
      await fetchData();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setSaving(null);
    }
  };

  const handleVerify = (doc: PrestasiDocItem) => {
    if (!doc.id) return;
    const score = editingId === doc.id ? (editScore ?? calcAutoScore(doc)) : calcAutoScore(doc);
    putDoc(doc.id, { status: "VERIFIED", sekolah_selected_value: score });
  };

  const handleReject = (doc: PrestasiDocItem) => {
    if (!doc.id) return;
    if (!editCatatan.trim()) { toast.error("Isi alasan penolakan terlebih dahulu"); return; }
    putDoc(doc.id, { status: "REJECTED", catatan: editCatatan });
    setEditCatatan("");
  };

  const handleSaveScore = (doc: PrestasiDocItem) => {
    if (!doc.id) return;
    putDoc(doc.id, { status: "VERIFIED", sekolah_selected_value: editScore ?? calcAutoScore(doc) });
  };

  // derived
  const raporScore = RAPORT_BAND_SCORE[data?.rapor_band || ""] ?? 0;
  const raportDoc = docs.find(d => docSection(d) === "raport");
  const tkaDoc    = docs.find(d => docSection(d) === "tka");
  const osisDoc   = docs.find(d => (d.item_name || "").toLowerCase().includes("osis") || (d.item_name || "").toLowerCase().includes("osim") || (d.item_name || "").toLowerCase().includes("mpk") || (d.item_name || "").toLowerCase().includes("bes"));
  const pramukaDoc = docs.find(d => (d.item_name || "").toLowerCase().includes("pramuka"));
  const kompetisiDocs = docs.filter(d => !["raport","tka","org"].includes(docSection(d)) && !(d.item_name || "").toLowerCase().match(/osis|osim|mpk|bes|pramuka/));
  const academicDocs   = kompetisiDocs.filter(d => d.section === "olimpiade");
  const nonAcademicDocs = kompetisiDocs.filter(d => d.section === "olahraga_seni");
  const showAcademic = isSelectionEnabled(data?.academic_selected);
  const showNonAcademic = isSelectionEnabled(data?.non_academic_selected);

  if (loading) return <div className="flex items-center justify-center py-12 text-slate-500"><Loader2 className="h-5 w-5 animate-spin mr-2" /> Memuat data prestasi...</div>;

  // ─── Left toggle card ──────────────────────────────────────────────────────
  const ToggleCard = ({
    id, label, isOpen, onToggle, children, color = "indigo",
  }: {
    id: keyof typeof panelOpen;
    label: string;
    isOpen: boolean;
    onToggle: () => void;
    children: React.ReactNode;
    color?: string;
  }) => (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className={cn("w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left", isOpen ? "bg-[#EEEDFE]" : "hover:bg-slate-50")}
      >
        <div className={cn("w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all", isOpen ? "bg-[#7F77DD] border-[#7F77DD]" : "border-slate-300")}>
          {isOpen && <CheckCircle2 className="h-2.5 w-2.5 text-white" />}
        </div>
        <span className={cn("text-[11px] font-medium leading-snug flex-1", isOpen ? "text-[#3C3489]" : "text-slate-600")}>{label}</span>
      </button>
      {isOpen && <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">{children}</div>}
    </div>
  );

  // ─── Status badge ──────────────────────────────────────────────────────────
  const StatusBadge = ({ doc }: { doc: PrestasiDocItem | undefined }) => {
    if (!doc) return <span className="text-[9px] text-slate-400">Belum ada dokumen</span>;
    if (isVerified(doc)) return <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">✓ Terverifikasi</span>;
    if (isRejected(doc)) return <span className="text-[9px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">✕ Ditolak</span>;
    return <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Menunggu</span>;
  };

  // ─── File link ─────────────────────────────────────────────────────────────
  const FileLink = ({ doc }: { doc?: PrestasiDocItem }) => {
    if (!doc?.file_url) return <span className="text-[9px] text-slate-400 italic">Belum ada file</span>;
    return (
      <a href={getApiUrl(doc.file_url)} target="_blank" rel="noopener noreferrer"
        className="flex items-center gap-1 text-[9px] text-indigo-600 hover:underline">
        <Eye className="h-3 w-3" />
        {doc.original_filename || "Lihat file"}
      </a>
    );
  };

  // ─── Verify/Reject buttons ─────────────────────────────────────────────────
  const VerifButtons = ({ doc, customScore }: { doc?: PrestasiDocItem; customScore?: number }) => {
    if (!doc?.id || readOnly) return null;
    const isSaving = saving === doc.id;
    const score = customScore ?? calcAutoScore(doc);
    return (
      <div className="flex gap-1 mt-1">
        <button
          type="button"
          onClick={() => putDoc(doc.id!, { status: "VERIFIED", sekolah_selected_value: score })}
          disabled={isSaving}
          className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-emerald-500 text-white text-[9px] font-bold py-1.5 hover:bg-emerald-600 disabled:opacity-40"
        >
          {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
          Verifikasi
        </button>
        <button
          type="button"
          onClick={() => {
            if (!editCatatan.trim()) { toast.error("Isi alasan dulu"); return; }
            putDoc(doc.id!, { status: "REJECTED", catatan: editCatatan });
            setEditCatatan("");
          }}
          disabled={isSaving}
          className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-red-500 text-white text-[9px] font-bold py-1.5 hover:bg-red-600 disabled:opacity-40"
        >
          {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
          Tolak
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-indigo-50 flex items-center justify-center">
            <Trophy className="h-4 w-4 text-indigo-600" />
          </div>
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Verifikasi Prestasi</p>
            <h3 className="text-sm font-black text-slate-900">Data Prestasi Peserta</h3>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[9px] text-slate-400 uppercase tracking-wider">Total Skor</p>
          <p className="text-xl font-black text-slate-900">{Number(data?.total_skor_prestasi || 0).toFixed(2)}</p>
        </div>
      </div>

      {error && (
        <div className="flex gap-2 items-center rounded-xl bg-red-50 border border-red-100 p-3 text-red-700 text-sm">
          <AlertCircle className="h-4 w-4 flex-shrink-0" /> {error}
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid gap-4 items-start" style={{ gridTemplateColumns: "218px 1fr" }}>

        {/* LEFT: Toggle accordion */}
        <div className="flex flex-col gap-2">

          {/* Rapor */}
          {showAcademic && (
          <ToggleCard id="rapor" label="Academic — Rapor" isOpen={panelOpen.rapor} onToggle={() => togglePanel("rapor")}>
            <div className="flex items-center justify-between">
              <StatusBadge doc={raportDoc} />
              <FileLink doc={raportDoc} />
            </div>
            {data?.rapor_band && (
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-2">
                <p className="text-[9px] text-slate-400 uppercase tracking-wider">Rentang Nilai</p>
                <p className="text-sm font-medium text-slate-800">{data.rapor_band}</p>
                <p className="text-[9px] text-slate-400 mt-0.5">Skor: <b className="text-slate-700">{raporScore}</b></p>
              </div>
            )}
            {raportDoc && !readOnly && (
              <>
                <textarea
                  value={editingId === (raportDoc.id ?? -1) ? editCatatan : ""}
                  onFocus={() => setEditingId(raportDoc.id ?? null)}
                  onChange={(e) => setEditCatatan(e.target.value)}
                  placeholder="Alasan penolakan (isi jika ingin tolak)..."
                  className="w-full text-[10px] border border-slate-200 rounded-lg p-2 resize-none focus:outline-none focus:border-red-300"
                  rows={2}
                />
                <VerifButtons doc={raportDoc} customScore={raporScore} />
              </>
            )}
          </ToggleCard>
          )}

          {/* TKA */}
          {showAcademic && (
          <ToggleCard id="tka" label="TKA Academic" isOpen={panelOpen.tka} onToggle={() => togglePanel("tka")}>
            <div className="flex items-center justify-between">
              <StatusBadge doc={tkaDoc} />
              <FileLink doc={tkaDoc} />
            </div>
            {(tkaDoc?.kategori_tka || data?.kategori_tka) && (
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-2">
                <p className="text-[9px] text-slate-400 uppercase tracking-wider">Kategori</p>
                <p className="text-sm font-medium text-slate-800">{tkaDoc?.kategori_tka || data?.kategori_tka}</p>
                <p className="text-[9px] text-slate-400 mt-0.5">Skor: <b className="text-slate-700">{tkaDoc?.kategori_tka === "Istimewa" || data?.kategori_tka === "Istimewa" ? 70 : 60}</b></p>
              </div>
            )}
            {tkaDoc && !readOnly && (
              <>
                <textarea
                  value={editingId === (tkaDoc.id ?? -1) ? editCatatan : ""}
                  onFocus={() => setEditingId(tkaDoc.id ?? null)}
                  onChange={(e) => setEditCatatan(e.target.value)}
                  placeholder="Alasan penolakan (isi jika ingin tolak)..."
                  className="w-full text-[10px] border border-slate-200 rounded-lg p-2 resize-none focus:outline-none focus:border-red-300"
                  rows={2}
                />
                <VerifButtons doc={tkaDoc} />
              </>
            )}
          </ToggleCard>
          )}

          {/* OSIS */}
          {showNonAcademic && (
          <ToggleCard id="osis" label="Ketua OSIS / OSIM / MPK / BES" isOpen={panelOpen.osis} onToggle={() => togglePanel("osis")}>
            <div className="flex items-center justify-between">
              <StatusBadge doc={osisDoc} />
              <FileLink doc={osisDoc} />
            </div>
            {osisDoc && (
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-2">
                <p className="text-[9px] text-slate-400 uppercase tracking-wider">Skor Tetap</p>
                <p className="text-sm font-medium text-slate-800">30</p>
              </div>
            )}
            {!osisDoc && <p className="text-[9px] text-slate-400 italic text-center">Peserta tidak mengisi</p>}
            {osisDoc && !readOnly && (
              <>
                <textarea
                  value={editingId === (osisDoc.id ?? -1) ? editCatatan : ""}
                  onFocus={() => setEditingId(osisDoc.id ?? null)}
                  onChange={(e) => setEditCatatan(e.target.value)}
                  placeholder="Alasan penolakan (isi jika ingin tolak)..."
                  className="w-full text-[10px] border border-slate-200 rounded-lg p-2 resize-none focus:outline-none focus:border-red-300"
                  rows={2}
                />
                <VerifButtons doc={osisDoc} customScore={30} />
              </>
            )}
          </ToggleCard>
          )}

          {/* Pramuka */}
          {showNonAcademic && (
          <ToggleCard id="pramuka" label="Kenpanduan (Pramuka) Garuda" isOpen={panelOpen.pramuka} onToggle={() => togglePanel("pramuka")}>
            <div className="flex items-center justify-between">
              <StatusBadge doc={pramukaDoc} />
              <FileLink doc={pramukaDoc} />
            </div>
            {pramukaDoc && (
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-2">
                <p className="text-[9px] text-slate-400 uppercase tracking-wider">Skor Tetap</p>
                <p className="text-sm font-medium text-slate-800">30</p>
              </div>
            )}
            {!pramukaDoc && <p className="text-[9px] text-slate-400 italic text-center">Peserta tidak mengisi</p>}
            {pramukaDoc && !readOnly && (
              <>
                <textarea
                  value={editingId === (pramukaDoc.id ?? -1) ? editCatatan : ""}
                  onFocus={() => setEditingId(pramukaDoc.id ?? null)}
                  onChange={(e) => setEditCatatan(e.target.value)}
                  placeholder="Alasan penolakan (isi jika ingin tolak)..."
                  className="w-full text-[10px] border border-slate-200 rounded-lg p-2 resize-none focus:outline-none focus:border-red-300"
                  rows={2}
                />
                <VerifButtons doc={pramukaDoc} customScore={30} />
              </>
            )}
          </ToggleCard>
          )}

        </div>

        {/* RIGHT: Horizontal scroll cards + totals */}
        <div className="flex flex-col gap-4">

          {/* Horizontal scroll */}
          <div className="overflow-x-auto pb-2" style={{ scrollbarWidth: "thin" }}>
            <div className="flex gap-3 items-start" style={{ minWidth: "max-content" }}>

              {/* Academic cards */}
              {showAcademic && academicDocs.map(doc => (
                <AdminCompCard
                  key={doc.id}
                  doc={doc}
                  type="ac"
                  readOnly={readOnly}
                  saving={saving === doc.id}
                  onVerify={(score) => putDoc(doc.id!, { status: "VERIFIED", sekolah_selected_value: score })}
                  onReject={(catatan) => putDoc(doc.id!, { status: "REJECTED", catatan })}
                  onSaveScore={(score) => putDoc(doc.id!, { status: "VERIFIED", sekolah_selected_value: score })}
                />
              ))}

              {/* Non-Academic cards */}
              {showNonAcademic && nonAcademicDocs.map(doc => (
                <AdminCompCard
                  key={doc.id}
                  doc={doc}
                  type="na"
                  readOnly={readOnly}
                  saving={saving === doc.id}
                  onVerify={(score) => putDoc(doc.id!, { status: "VERIFIED", sekolah_selected_value: score })}
                  onReject={(catatan) => putDoc(doc.id!, { status: "REJECTED", catatan })}
                  onSaveScore={(score) => putDoc(doc.id!, { status: "VERIFIED", sekolah_selected_value: score })}
                />
              ))}

              {/* Empty state */}
              {((showAcademic ? academicDocs.length : 0) === 0 && (showNonAcademic ? nonAcademicDocs.length : 0) === 0) && (
                <div className="flex flex-col items-center justify-center text-center border-2 border-dashed border-slate-100 rounded-xl p-8" style={{ minWidth: "240px" }}>
                  <Trophy className="h-8 w-8 text-slate-200 mb-2" />
                  <p className="text-xs text-slate-400">Belum ada dokumen prestasi kompetisi</p>
                </div>
              )}

            </div>
          </div>

          {/* Score summary bar */}
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-2 text-center">
              {showAcademic && (
                <>
                  <div className="bg-slate-50 rounded-lg py-1.5">
                    <p className="text-[8px] uppercase tracking-wider text-slate-400">Rapor</p>
                    <p className="text-sm font-medium text-slate-700">{raporScore || "—"}</p>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5">
                    <p className="text-[8px] uppercase tracking-wider text-slate-400">TKA</p>
                    <p className="text-sm font-medium text-slate-700">{data?.skor_tka ?? "—"}</p>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5">
                    <p className="text-[8px] uppercase tracking-wider text-slate-400">Akademik</p>
                    <p className="text-sm font-medium text-slate-700">{data?.skor_akademik ?? "—"}</p>
                  </div>
                </>
              )}
              {showNonAcademic && (
                <div className="bg-slate-50 rounded-lg py-1.5">
                  <p className="text-[8px] uppercase tracking-wider text-slate-400">Non Akad</p>
                  <p className="text-sm font-medium text-slate-700">{data?.skor_non_akademik ?? "—"}</p>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-2">
              <div>
                <p className="text-[9px] text-slate-400 uppercase tracking-widest">Total Skor Prestasi</p>
                <p className="text-2xl font-black text-slate-900">{Number(data?.total_skor_prestasi || 0).toFixed(2)}</p>
              </div>
              <p className="text-[9px] text-slate-400 font-medium">** Penilai sesuaikan juknis</p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

// ─── AdminCompCard: card horizontal scroll untuk kompetisi ───────────────────
interface AdminCompCardProps {
  doc: PrestasiDocItem;
  type: "ac" | "na";
  readOnly: boolean;
  saving: boolean;
  onVerify: (score: number) => void;
  onReject: (catatan: string) => void;
  onSaveScore: (score: number) => void;
}

function AdminCompCard({ doc, type, readOnly, saving, onVerify, onReject, onSaveScore }: AdminCompCardProps) {
  const [catatan, setCatatan] = useState("");
  const [customScore, setCustomScore] = useState<number | "">(calcAutoScore(doc));
  const [showReject, setShowReject] = useState(false);

  const isAcademic   = type === "ac";
  const verified     = isVerified(doc);
  const rejected     = isRejected(doc);
  const isKomp       = !(doc.jenis_prestasi || "").toLowerCase().includes("non");
  const autoScore    = calcAutoScore(doc);
  const displayScore = typeof customScore === "number" ? customScore : autoScore;

  const tingkatOptions = isKomp
    ? ["Internasional", "Nasional", "Regional/Wilayah", "Provinsi", "Tingkat Kota"]
    : ["Internasional", "Nasional", "Provinsi", "Tingkat Kota"];

  const ddClass = "w-full text-[10px] px-1.5 py-1 border border-slate-200 rounded bg-slate-50 text-slate-800 focus:outline-none disabled:opacity-50";

  return (
    <div
      className={cn("bg-white border border-slate-200 rounded-xl overflow-hidden flex-shrink-0", verified ? "ring-1 ring-emerald-300" : rejected ? "ring-1 ring-red-200" : "")}
      style={{ minWidth: "200px", maxWidth: "200px", borderTopWidth: "2px", borderTopColor: isAcademic ? "#7F77DD" : "#1D9E75" }}
    >
      {/* Header */}
      <div className="px-2.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
        <span className={cn("text-[9px] font-medium uppercase px-2 py-0.5 rounded-full", isAcademic ? "bg-[#EEEDFE] text-[#534AB7]" : "bg-[#E1F5EE] text-[#0F6E56]")}>
          {isAcademic ? "Academic" : "Non Academic"}
        </span>
        {verified && <span className="text-[8px] text-emerald-600 font-bold">✓ Verified</span>}
        {rejected && <span className="text-[8px] text-red-500 font-bold">✕ Ditolak</span>}
      </div>

      <div className="p-2.5 flex flex-col gap-2">
        {/* Nama item */}
        <p className="text-[10px] font-semibold text-slate-800 leading-snug">{doc.item_name || (isAcademic ? "Prestasi Academic" : "Prestasi Non Academic")}</p>

        {/* Rejection note */}
        {rejected && doc.sekolah_notes && (
          <div className="rounded-lg bg-red-50 border border-red-100 p-1.5">
            <p className="text-[8px] text-red-600 font-bold">Alasan tolak:</p>
            <p className="text-[9px] text-red-700">{doc.sekolah_notes}</p>
          </div>
        )}

        {/* File */}
        {doc.file_url ? (
          <a href={getApiUrl(doc.file_url)} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1 text-[9px] text-indigo-600 hover:underline">
            <Eye className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{doc.original_filename || "Lihat file"}</span>
          </a>
        ) : (
          <p className="text-[9px] text-slate-400 italic">Belum ada file</p>
        )}

        {/* Jenis Kompetisi badge */}
        <div className="flex gap-1">
          <span className={cn("text-[8px] font-medium px-1.5 py-0.5 rounded", isKomp ? "bg-[#EEEDFE] text-[#534AB7]" : "bg-slate-100 text-slate-600")}>Tabel {isKomp ? "A" : "B"}</span>
          <span className="text-[8px] text-slate-500 self-center">{isKomp ? "Kompetitif" : "Non-Kompetitif"}</span>
        </div>

        {/* Info: Tingkat / Juara / Kategori */}
        <div className="bg-slate-50 border border-slate-100 rounded-lg p-1.5 grid grid-cols-1 gap-0.5">
          {[
            ["Tingkat", doc.tingkat_prestasi],
            ["Juara", doc.jenis_juara],
            ["Kategori", doc.kategori_prestasi],
          ].map(([label, val]) => (
            <div key={label} className="flex justify-between items-center">
              <span className="text-[8px] text-slate-400 uppercase">{label}</span>
              <span className="text-[9px] font-medium text-slate-700">{val || "—"}</span>
            </div>
          ))}
        </div>

        {/* Score display + edit */}
        {!readOnly ? (
          <div>
            <p className="text-[8px] text-slate-400 uppercase tracking-wider mb-0.5">Nilai Operator</p>
            <div className="flex gap-1 items-center">
              <input
                type="number"
                min={0}
                max={100}
                value={customScore}
                onChange={(e) => setCustomScore(e.target.value === "" ? "" : Number(e.target.value))}
                className="w-full text-[11px] px-2 py-1 border border-slate-200 rounded bg-white focus:outline-none focus:border-indigo-400"
                placeholder={String(autoScore)}
              />
              <span className="text-[8px] text-slate-400">auto: {autoScore}</span>
            </div>
          </div>
        ) : (
          <div className="bg-slate-50 border border-slate-100 rounded-lg px-2 py-1.5 text-center">
            <p className="text-base font-medium text-slate-900">{doc.sekolah_selected_value ?? (autoScore || "—")}</p>
            <p className="text-[8px] text-slate-400 uppercase">Skor</p>
          </div>
        )}

        {/* Actions */}
        {!readOnly && (
          <div className="flex flex-col gap-1">
            {!showReject ? (
              <>
                <button
                  type="button"
                  onClick={() => onVerify(displayScore)}
                  disabled={saving}
                  className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500 text-white text-[9px] font-bold py-1.5 hover:bg-emerald-600 disabled:opacity-40"
                >
                  {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                  Verifikasi ({displayScore})
                </button>
                <button
                  type="button"
                  onClick={() => setShowReject(true)}
                  className="rounded-lg border border-red-200 text-red-500 text-[9px] font-bold py-1 hover:bg-red-50"
                >
                  Tolak
                </button>
              </>
            ) : (
              <>
                <textarea
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Alasan penolakan..."
                  className="w-full text-[9px] border border-red-200 rounded-lg p-1.5 resize-none focus:outline-none"
                  rows={2}
                />
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => { if (!catatan.trim()) { toast.error("Isi alasan dulu"); return; } onReject(catatan); setShowReject(false); setCatatan(""); }}
                    disabled={saving}
                    className="flex-1 rounded-lg bg-red-500 text-white text-[9px] font-bold py-1.5 hover:bg-red-600 disabled:opacity-40"
                  >
                    {saving ? <Loader2 className="h-3 w-3 animate-spin inline" /> : "Konfirmasi Tolak"}
                  </button>
                  <button type="button" onClick={() => { setShowReject(false); setCatatan(""); }}
                    className="rounded-lg border border-slate-200 text-slate-500 text-[9px] px-2 py-1.5 hover:bg-slate-50">
                    Batal
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
