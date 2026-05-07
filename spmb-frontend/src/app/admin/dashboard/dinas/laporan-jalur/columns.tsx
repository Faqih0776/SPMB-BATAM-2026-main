"use client";

import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";

export interface LaporanJalur {
    jalur: string;
    total: number;
    diterima: number;
    ditolak: number;
}

export const columns: ColumnDef<LaporanJalur>[] = [
    {
        id: "select",
        header: ({ table }) => (
            <Checkbox
                checked={
                    table.getIsAllPageRowsSelected() ||
                    (table.getIsSomePageRowsSelected() && "indeterminate")
                }
                onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                aria-label="Select all"
                className="translate-y-[2px]"
            />
        ),
        cell: ({ row }) => (
            <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Select row"
                className="translate-y-[2px]"
            />
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "jalur",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Jalur Masuk" />,
        cell: ({ row }) => <div className="font-semibold text-slate-800">{row.getValue("jalur")}</div>,
    },
    {
        accessorKey: "total",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Pendaftar" />,
        cell: ({ row }) => <div className="text-center font-semibold text-blue-600">{row.getValue("total")}</div>,
    },
    {
        accessorKey: "diterima",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Diterima" />,
        cell: ({ row }) => {
            const val = row.getValue("diterima") as number;
            return (
                <div className="flex justify-center">
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-none">{val}</Badge>
                </div>
            );
        },
    },
    {
        accessorKey: "ditolak",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Ditolak" />,
        cell: ({ row }) => {
            const val = row.getValue("ditolak") as number;
            return val > 0 ? (
                <div className="flex justify-center">
                    <Badge variant="outline" className="bg-red-50 text-red-600 border-none">{val}</Badge>
                </div>
            ) : (
                <div className="text-center text-slate-300">—</div>
            );
        },
    },
    {
        id: "pending",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Dalam Verifikasi" />,
        cell: ({ row }) => {
            const total = row.original.total;
            const diterima = row.original.diterima;
            const ditolak = row.original.ditolak;
            const pending = total - diterima - ditolak;
            return pending > 0 ? (
                <div className="flex justify-center">
                    <Badge variant="outline" className="bg-emerald-50 text-amber-700 border-none">{pending}</Badge>
                </div>
            ) : (
                <div className="text-center text-slate-300">—</div>
            );
        },
    },
    {
        id: "acceptance_rate",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Acceptance Rate" />,
        cell: ({ row }) => {
            const item = row.original;
            const acc = item.total > 0 ? Math.round((item.diterima / item.total) * 100) : 0;
            const Trend = acc >= 70 ? TrendingUp : acc >= 30 ? Minus : TrendingDown;
            const trendColor = acc >= 70 ? "text-emerald-500" : acc >= 30 ? "text-emerald-500" : "text-red-500";

            return (
                <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden min-w-[50px] max-w-[100px]">
                        <div className="h-full bg-teal-500 rounded-full transition-all" style={{ width: `${acc}%` }} />
                    </div>
                    <div className="flex items-center gap-1 w-16">
                        <span className={`text-xs font-semibold ${trendColor}`}>{acc}%</span>
                        <Trend className={`h-3 w-3 ${trendColor}`} />
                    </div>
                </div>
            );
        },
    },
];
