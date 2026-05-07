"use client";

import { useState } from "react";
import { FileUp, Eye, Download, X, CheckCircle2, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { buildPrestasiSummaryRows, calculatePrestasiTotal, PrestasiSummarySource, PrestasiSummaryDocLike } from "@/lib/prestasi-summary";

interface PrestasiReadonlyViewProps {
  source?: PrestasiSummarySource | null;
  showVerifyButtons?: boolean;
  onVerifySection?: (section: string, docId?: string | number) => void;
  onRejectSection?: (section: string, docId?: string | number) => void;
  onPreviewDoc?: (doc: PrestasiSummaryDocLike) => void;
  getFileUrl?: (url: string) => string;
  defaultExpandAll?: boolean;
}

interface PanelState {
  [key: string]: boolean;
}

export default function PrestasiReadonlyView({
  source,
  showVerifyButtons = false,
  onVerifySection,
  onRejectSection,
  onPreviewDoc,
  getFileUrl,
  defaultExpandAll = true,
}: PrestasiReadonlyViewProps) {
  const [panelOpen, setPanelOpen] = useState<PanelState>({
    rapor: defaultExpandAll ? true : (source?.nilai_rapor_avg ?? 0) > 0 || !!source?.rapor_band,
    tka: defaultExpandAll ? true : (source?.skor_tka ?? 0) > 0 || !!source?.kategori_tka,
    osis: defaultExpandAll ? true : (source?.osis_selected ?? false) || (source?.skor_osis ?? 0) > 0,
    pramuka: defaultExpandAll ? true : (source?.pramuka_selected ?? false) || (source?.skor_pramuka ?? 0) > 0,
  });

  const togglePanel = (key: string) => {
    setPanelOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const docs = Array.isArray(source?.prestasi_items) ? source.prestasi_items : [];

  const getDocBySection = (section: string) => {
    return docs.find((d) => (d.section || "").toLowerCase() === section.toLowerCase());
  };

  const getDocsBySection = (section: string) => {
    return docs.filter((d) => (d.section || "").toLowerCase() === section.toLowerCase());
  };

  const getRaporScore = (avg: number): number => {
    if (avg >= 97) return 70;
    if (avg >= 94) return 60;
    if (avg >= 91) return 50;
    if (avg >= 88) return 40;
    if (avg >= 85) return 30;
    return 0;
  };

  const summaryRows = buildPrestasiSummaryRows(source);
  const visibleSummaryRows = summaryRows.filter((r) => r.isSelected);
  const totalSkorPrestasi = calculatePrestasiTotal(visibleSummaryRows);

  const raporDoc = getDocBySection("raport");
  const tkaDoc = getDocBySection("tka");
  const osisDoc = getDocsBySection("olahraga_seni").find((d) => {
    const name = (d.nama || d.item_name || "").toLowerCase();
    return name.includes("osis") || name.includes("osim") || name.includes("mpk") || name.includes("bes");
  });
  const pramukaDoc = getDocsBySection("olahraga_seni").find((d) => {
    const name = (d.nama || d.item_name || "").toLowerCase();
    return name.includes("pramuka");
  });

  const akademikDocs = getDocsBySection("olimpiade");
  const nonAkademikDocs = getDocsBySection("olahraga_seni").filter((d) => {
    const name = (d.nama || d.item_name || "").toLowerCase();
    return !name.includes("osis") && !name.includes("osim") && !name.includes("mpk") && !name.includes("bes") && !name.includes("pramuka");
  });

  const academicSelected = source?.academic_selected !== false;
  const nonAcademicSelected = source?.non_academic_selected !== false;

  const formatScore = (value?: number) => {
    if (typeof value !== "number" || Number.isNaN(value)) return "0";
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  };

  return (
    <div className="space-y-4">
      {/* LEFT PANEL: Rapor, TKA, OSIS, Pramuka */}
      <div className="space-y-3 max-w-sm">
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
                {panelOpen.rapor && <CheckCircle2 className="h-2.5 w-2.5 text-white" />}
              </div>
              <span className={cn("text-[11px] font-medium leading-snug", panelOpen.rapor ? "text-[#3C3489]" : "text-slate-600")}>
                Prestasi Akademik - Upload Rapor
              </span>
            </button>
            {panelOpen.rapor && (
              <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">
                {raporDoc?.file_url && (
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-slate-50 rounded-lg text-[9px]">
                    <span className="truncate text-slate-600">{raporDoc.original_filename || "raport.pdf"}</span>
                    <div className="flex gap-1">
                      <button onClick={() => onPreviewDoc?.(raporDoc)} className="text-indigo-600 hover:text-indigo-700" title="Preview">
                        <Eye className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400">Rentang Nilai Rata-rata</label>
                  <div className="text-[9px] bg-slate-50 rounded px-2 py-1.5 text-slate-700">{source?.rapor_band || "—"}</div>
                </div>
                {showVerifyButtons && (
                  <div className="flex gap-1 pt-1 border-t border-slate-100">
                    <button onClick={() => onVerifySection?.("rapor")} className="flex-1 text-[9px] font-bold bg-green-600 text-white rounded py-1 hover:bg-green-700">
                      Verifikasi
                    </button>
                    <button onClick={() => onRejectSection?.("rapor")} className="flex-1 text-[9px] font-bold bg-red-600 text-white rounded py-1 hover:bg-red-700">
                      Tolak
                    </button>
                  </div>
                )}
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
              {panelOpen.tka && <CheckCircle2 className="h-2.5 w-2.5 text-white" />}
            </div>
            <span className={cn("text-[11px] font-medium leading-snug", panelOpen.tka ? "text-[#3C3489]" : "text-slate-600")}>
              TKA Prestasi
            </span>
          </button>
          {panelOpen.tka && (
            <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">
              {tkaDoc?.file_url && (
                <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-slate-50 rounded-lg text-[9px]">
                  <span className="truncate text-slate-600">{tkaDoc.original_filename || "tka.pdf"}</span>
                  <button onClick={() => onPreviewDoc?.(tkaDoc)} className="text-indigo-600 hover:text-indigo-700" title="Preview">
                    <Eye className="h-3 w-3" />
                  </button>
                </div>
              )}
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-medium uppercase tracking-wider text-slate-400">Kategori Nilai TKA</label>
                <div className="text-[9px] bg-slate-50 rounded px-2 py-1.5 text-slate-700">{source?.kategori_tka || "—"}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-wider text-slate-400">Skor TKA</span>
                <span className="text-base font-medium text-slate-800">{source?.skor_tka || "—"}</span>
              </div>
              {showVerifyButtons && (
                <div className="flex gap-1 pt-1 border-t border-slate-100">
                  <button onClick={() => onVerifySection?.("tka")} className="flex-1 text-[9px] font-bold bg-green-600 text-white rounded py-1 hover:bg-green-700">
                    Verifikasi
                  </button>
                  <button onClick={() => onRejectSection?.("tka")} className="flex-1 text-[9px] font-bold bg-red-600 text-white rounded py-1 hover:bg-red-700">
                    Tolak
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* OSIS */}
        {source?.osis_selected !== false && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => togglePanel("osis")}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left",
                panelOpen.osis ? "bg-[#EEEDFE]" : "hover:bg-slate-50"
              )}
            >
              <div className={cn(
                "w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all",
                panelOpen.osis ? "bg-[#7F77DD] border-[#7F77DD]" : "border-slate-300"
              )}>
                {panelOpen.osis && <CheckCircle2 className="h-2.5 w-2.5 text-white" />}
              </div>
              <span className={cn("text-[11px] font-medium leading-snug", panelOpen.osis ? "text-[#3C3489]" : "text-slate-600")}>
                OSIS / OSIM / MPK / BES
              </span>
            </button>
            {panelOpen.osis && (
              <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">
                {osisDoc?.file_url && (
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-slate-50 rounded-lg text-[9px]">
                    <span className="truncate text-slate-600">{osisDoc.original_filename || "osis.pdf"}</span>
                    <button onClick={() => onPreviewDoc?.(osisDoc)} className="text-indigo-600 hover:text-indigo-700" title="Preview">
                      <Eye className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <div className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">Skor otomatis</span>
                  <span className="text-base font-medium text-slate-800">30</span>
                </div>
                {showVerifyButtons && (
                  <div className="flex gap-1 pt-1 border-t border-slate-100">
                    <button onClick={() => onVerifySection?.("osis")} className="flex-1 text-[9px] font-bold bg-green-600 text-white rounded py-1 hover:bg-green-700">
                      Verifikasi
                    </button>
                    <button onClick={() => onRejectSection?.("osis")} className="flex-1 text-[9px] font-bold bg-red-600 text-white rounded py-1 hover:bg-red-700">
                      Tolak
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Pramuka */}
        {source?.pramuka_selected !== false && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => togglePanel("pramuka")}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left",
                panelOpen.pramuka ? "bg-[#EEEDFE]" : "hover:bg-slate-50"
              )}
            >
              <div className={cn(
                "w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all",
                panelOpen.pramuka ? "bg-[#7F77DD] border-[#7F77DD]" : "border-slate-300"
              )}>
                {panelOpen.pramuka && <CheckCircle2 className="h-2.5 w-2.5 text-white" />}
              </div>
              <span className={cn("text-[11px] font-medium leading-snug", panelOpen.pramuka ? "text-[#3C3489]" : "text-slate-600")}>
                Kepanduan (Pramuka) Garuda
              </span>
            </button>
            {panelOpen.pramuka && (
              <div className="border-t border-slate-100 p-2.5 flex flex-col gap-2">
                {pramukaDoc?.file_url && (
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-slate-50 rounded-lg text-[9px]">
                    <span className="truncate text-slate-600">{pramukaDoc.original_filename || "pramuka.pdf"}</span>
                    <button onClick={() => onPreviewDoc?.(pramukaDoc)} className="text-indigo-600 hover:text-indigo-700" title="Preview">
                      <Eye className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <div className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">Skor otomatis</span>
                  <span className="text-base font-medium text-slate-800">30</span>
                </div>
                {showVerifyButtons && (
                  <div className="flex gap-1 pt-1 border-t border-slate-100">
                    <button onClick={() => onVerifySection?.("pramuka")} className="flex-1 text-[9px] font-bold bg-green-600 text-white rounded py-1 hover:bg-green-700">
                      Verifikasi
                    </button>
                    <button onClick={() => onRejectSection?.("pramuka")} className="flex-1 text-[9px] font-bold bg-red-600 text-white rounded py-1 hover:bg-red-700">
                      Tolak
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* RIGHT PANEL: Kompetisi cards (read-only, no input) */}
      {(akademikDocs.length > 0 || nonAkademikDocs.length > 0) && (
        <div className="flex flex-col gap-4">
          <div className="overflow-x-auto pb-2">
            <div className="flex gap-3 items-start min-w-max">
              {/* Kompetisi Akademik */}
              {academicSelected && akademikDocs.map((doc) => (
                <div key={doc.id} className="flex-shrink-0 w-44 bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="text-[9px] font-bold uppercase bg-[#EEEDFE] text-[#534AB7] px-2 py-1 rounded">Prestasi Akademik</div>
                  {doc.file_url && (
                    <div className="text-[9px] text-slate-600 truncate">{doc.original_filename || "doc.pdf"}</div>
                  )}
                  <div className="text-[9px]"><span className="text-slate-400">Jenis:</span> {doc.jenis_prestasi || "—"}</div>
                  <div className="text-[9px]"><span className="text-slate-400">Tingkat:</span> {doc.tingkat_prestasi || "—"}</div>
                  <div className="text-[9px]"><span className="text-slate-400">Juara:</span> {doc.jenis_juara || "—"}</div>
                  <div className="bg-slate-50 px-2 py-1.5 rounded flex items-center justify-between">
                    <span className="text-[8px] text-slate-400">Skor</span>
                    <span className="font-bold text-sm">{doc.nilai || "0"}</span>
                  </div>
                </div>
              ))}

              {/* Kompetisi Non-Akademik */}
              {nonAcademicSelected && nonAkademikDocs.map((doc) => (
                <div key={doc.id} className="flex-shrink-0 w-44 bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="text-[9px] font-bold uppercase bg-[#E1F5EE] text-[#0F6E56] px-2 py-1 rounded">{doc.section || "Kompetisi"}</div>
                  {doc.file_url && (
                    <div className="text-[9px] text-slate-600 truncate">{doc.original_filename || "doc.pdf"}</div>
                  )}
                  <div className="text-[9px]"><span className="text-slate-400">Jenis:</span> {doc.jenis_prestasi || "—"}</div>
                  <div className="text-[9px]"><span className="text-slate-400">Tingkat:</span> {doc.tingkat_prestasi || "—"}</div>
                  <div className="text-[9px]"><span className="text-slate-400">Juara:</span> {doc.jenis_juara || "—"}</div>
                  <div className="bg-slate-50 px-2 py-1.5 rounded flex items-center justify-between">
                    <span className="text-[8px] text-slate-400">Skor</span>
                    <span className="font-bold text-sm">{doc.nilai || "0"}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUMMARY GRID + TOTAL */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col gap-3">
        {/* Breakdown 6 kolom */}
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-3 lg:grid-cols-6">
          <div className="bg-slate-50 rounded-lg py-1.5 px-2">
            <p className="text-[8px] uppercase tracking-wider text-slate-400">Rapor</p>
            <p className="text-sm font-medium text-slate-700">{summaryRows.find(r => r.kind === "rapor")?.value || "—"}</p>
          </div>
          <div className="bg-slate-50 rounded-lg py-1.5 px-2">
            <p className="text-[8px] uppercase tracking-wider text-slate-400">TKA</p>
            <p className="text-sm font-medium text-slate-700">{summaryRows.find(r => r.kind === "tka")?.value || "—"}</p>
          </div>
          <div className="bg-slate-50 rounded-lg py-1.5 px-2">
            <p className="text-[8px] uppercase tracking-wider text-slate-400">Skor Akademik</p>
            <p className="text-sm font-medium text-slate-700">{Number(summaryRows.find(r => r.kind === "rapor")?.value || 0).toFixed(1)}</p>
          </div>
          <div className="bg-slate-50 rounded-lg py-1.5 px-2">
            <p className="text-[8px] uppercase tracking-wider text-slate-400">OSIS</p>
            <p className="text-sm font-medium text-slate-700">{summaryRows.find(r => r.kind === "osis")?.value || "—"}</p>
          </div>
          <div className="bg-slate-50 rounded-lg py-1.5 px-2">
            <p className="text-[8px] uppercase tracking-wider text-slate-400">Pramuka</p>
            <p className="text-sm font-medium text-slate-700">{summaryRows.find(r => r.kind === "pramuka")?.value || "—"}</p>
          </div>
          <div className="bg-slate-50 rounded-lg py-1.5 px-2">
            <p className="text-[8px] uppercase tracking-wider text-slate-400">Skor Non Akademik</p>
            <p className="text-sm font-medium text-slate-700">
              {visibleSummaryRows
                .filter(r => r.kind === "non_academic" || r.kind === "other")
                .reduce((sum, r) => sum + Number(r.value || 0), 0)
                .toFixed(1)}
            </p>
          </div>
        </div>

        {/* Total */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Total skor</p>
            <p className="text-2xl font-medium text-slate-900">{formatScore(totalSkorPrestasi)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
