"use client";

import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Badge } from "@/components/ui/badge";
import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { Eye, ShieldCheck, Ruler } from "lucide-react";

export interface PesertaList {
    id: number;
    no_pendaftaran: string;
    nama: string;
    jalur: string;
    status_berkas: string | null;
    created_at: string;
    jarak_km?: number;
    jarak_display?: string;
}

function isDistanceBased(jalur: string) {
    const n = (jalur ?? "").toLowerCase();
    return n.includes("domisili") || n.includes("afirmasi") || n.includes("zonasi");
}

export const columns: ColumnDef<PesertaList>[] = [
    {
        accessorKey: "no_pendaftaran",
        header: ({ column }) => <DataTableColumnHeader column={column} title="No. Pendaftaran" />,
        cell: ({ row }) => <div className="font-mono text-xs text-slate-500">{row.getValue("no_pendaftaran") || "—"}</div>,
    },
    {
        accessorKey: "nama",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Nama Lengkap" />,
        cell: ({ row }) => <div className="font-medium text-slate-800">{row.getValue("nama")}</div>,
    },
    {
        accessorKey: "jalur",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Jalur Masuk" />,
        cell: ({ row }) => <div className="text-slate-600 text-xs">{row.getValue("jalur") || "—"}</div>,
    },
    {
        accessorKey: "jarak_display",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="Jarak" />
        ),
        cell: ({ row }) => {
            const jalur = row.original.jalur ?? "";
            const display = row.original.jarak_display;
            const km = row.original.jarak_km ?? -1;
            if (!isDistanceBased(jalur)) {
                return <span className="text-slate-300 text-xs">—</span>;
            }
            return (
                <span className={`inline-flex items-center gap-1 text-xs font-bold ${km > 0 ? "text-emerald-700" : "text-slate-400"}`}>
                    <Ruler className="h-3 w-3" />
                    {display || "-"}
                </span>
            );
        },
    },
    {
        accessorKey: "status_berkas",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
        cell: ({ row }) => {
            const status = (row.getValue("status_berkas") as string || "PENDING").toUpperCase();

            if (status === "PENDING") {
                return (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-50 text-amber-700 border border-amber-200">
                        PENDING
                    </span>
                );
            }
            if (status === "APPROVED" || status === "DITERIMA") {
                return (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                        DISETUJUI
                    </span>
                );
            }
            if (status === "REJECTED" || status === "DITOLAK") {
                return (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-50 text-rose-600 border border-rose-200">
                        DITOLAK
                    </span>
                );
            }
            return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 text-slate-600">{status}</span>;
        },
        filterFn: (row, id, value) => {
            const val = row.getValue(id) as string | null;
            const effectiveVal = !val ? "pending" : val;
            return value.includes(effectiveVal);
        },
    },
    {
        accessorKey: "created_at",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Tanggal Daftar" />,
        cell: ({ row }) => (
            <div className="text-xs text-slate-400">
                {new Date(row.getValue("created_at")).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                })}
            </div>
        ),
    },
    {
        id: "actions",
        header: "Aksi",
        cell: ({ row }) => {
            const id = row.original.id;
            return (
                <div className="flex items-center gap-2">
                    <Link
                        href={`/admin/dashboard/dinas/peserta/${id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-600 hover:bg-teal-600 hover:text-white transition-all text-[11px] font-bold border border-teal-100 shadow-sm whitespace-nowrap group"
                    >
                        <ShieldCheck className="h-3.5 w-3.5 group-hover:scale-110 transition-transform" />
                        Verifikasi
                    </Link>
                </div>
            );
        }
    }
];
