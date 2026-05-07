"use client";

import { Badge } from "@/components/ui/badge";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Bell, 
  Eye, 
  ArrowRight,
  Info
} from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { Button } from "@/components/ui/button";

import { Checkbox } from "@/components/ui/checkbox";

export interface Notifikasi {
  id: number;
  tipe: string;
  judul: string;
  pesan: string;
  waktu: string;
  is_read: boolean;
  peserta_id?: number;
}

export const columns: ColumnDef<Notifikasi>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
        className="rounded-md border-slate-300"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
        className="rounded-md border-slate-300"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "tipe",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Tipe" />,
    cell: ({ row }) => {
      const tipe = row.getValue("tipe") as string;
      const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
        "DITERIMA": { label: "Diterima", cls: "text-emerald-600 border-emerald-100 bg-emerald-50", icon: <CheckCircle2 className="h-3 w-3" /> },
        "DITOLAK": { label: "Ditolak", cls: "text-rose-600 border-rose-100 bg-rose-50", icon: <XCircle className="h-3 w-3" /> },
        "REVISI": { label: "Revisi", cls: "text-amber-600 border-amber-100 bg-amber-50", icon: <AlertTriangle className="h-3 w-3" /> },
        "KUOTA": { label: "Kuota", cls: "text-amber-600 border-amber-100 bg-amber-50", icon: <AlertTriangle className="h-3 w-3" /> },
        "PENDING": { label: "Pending", cls: "text-amber-600 border-amber-200 bg-amber-50", icon: <Clock className="h-3 w-3" /> },
      };
      const s = map[tipe] ?? { label: tipe, cls: "text-slate-600 border-slate-200 bg-slate-50", icon: <Info className="h-3 w-3" /> };
      
      return (
        <Badge variant="outline" className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 border ${s.cls} gap-1 shadow-none rounded-lg`}>
          {s.icon}{s.label}
        </Badge>
      );
    },
  },
  {
    accessorKey: "judul",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Konten Notifikasi" />,
    cell: ({ row }) => {
      const isRead = row.original.is_read;
      return (
        <div className="max-w-md py-1">
          <div className="flex items-center gap-2">
            {!isRead && (
              <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />
            )}
            <span className={`font-bold text-sm leading-tight ${!isRead ? "text-slate-900" : "text-slate-500"}`}>
              {row.getValue("judul")}
            </span>
          </div>
          <p className={`text-xs leading-relaxed mt-1 line-clamp-1 ${!isRead ? "text-slate-600 font-bold" : "text-slate-400 font-medium"}`}>
            {row.original.pesan}
          </p>
        </div>
      );
    },
  },
  {
    accessorKey: "waktu",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Waktu" />,
    cell: ({ row }) => {
      const date = new Date(row.getValue("waktu"));
      return (
        <div className="flex flex-col min-w-[100px]">
          <span className="text-xs font-bold text-slate-800">
            {date.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}
          </span>
          <span className="text-[10px] text-slate-400 font-medium">
            {date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB
          </span>
        </div>
      );
    },
  },
  {
    id: "actions",
    header: "Aksi",
    cell: ({ row }) => {
      const data = row.original;
      return (
        <div className="flex items-center gap-2">
        {data.peserta_id && (
          <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-[10px] font-bold border-slate-300 hover:bg-slate-50 transition-all shadow-sm">
            <Link href={`/admin/dashboard/sekolah/peserta/${data.peserta_id}`}>
              Lihat Berkas <ArrowRight className="h-3 w-3 ml-1.5" />
            </Link>
          </Button>
        )}
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-slate-400 hover:text-blue-600" title="Tandai Sudah Baca">
             <Eye className="h-4 w-4" />
          </Button>
        </div>
      );
    },
  },
];
