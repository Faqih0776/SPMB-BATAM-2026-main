"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";
import { MapPin, CheckCircle2, Clock, AlertCircle } from "lucide-react";

export interface PesertaRankingItem {
  ranking: number;
  id: number;
  idps: number;
  no_pendaftaran: string;
  nama_lengkap: string;
  status_berkas: string;
  jalur: string;
  jarak_km: number;
  jarak_display: string;
  status_ranking: string;
  created_at: string;
  updated_at: string;
  total_skor_prestasi: number;
  kelurahan: string;
  kecamatan: string;
}

const STATUS_RANKING_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  LOLOS: { label: "LOLOS", color: "bg-emerald-100 text-emerald-800 border-emerald-200", icon: CheckCircle2 },
  CADANGAN: { label: "CADANGAN", color: "bg-amber-100 text-amber-800 border-amber-200", icon: Clock },
  MENUNGGU: { label: "MENUNGGU", color: "bg-slate-100 text-slate-600 border-slate-200", icon: AlertCircle },
};

export const columns: ColumnDef<PesertaRankingItem>[] = [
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
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "ranking",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="# RANK" />
    ),
    cell: ({ row }) => {
      const p = row.original;
      const isLolos = p.status_ranking === "LOLOS";
      const isTop3 = p.ranking <= 3;
      return (
        <div className={`h-9 w-9 rounded-full flex items-center justify-center font-black text-xs shadow-sm border ${
          isTop3
            ? "bg-amber-400 text-white border-amber-300"
            : isLolos
              ? "bg-emerald-100 text-emerald-800 border-emerald-200"
              : "bg-white text-slate-600 border-slate-200"
        }`}>
          {p.ranking}
        </div>
      );
    },
  },
  {
    accessorKey: "nama_lengkap",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Identitas Peserta" />
    ),
    cell: ({ row }) => {
      const p = row.original;
      return (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900 leading-tight">{p.nama_lengkap}</span>
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-tighter mt-0.5">
            {p.no_pendaftaran || "NO-REG"}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "kelurahan",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Kelurahan" />
    ),
    cell: ({ row }) => (
      <div className="text-[10px] font-bold text-slate-500 uppercase">
        {row.getValue("kelurahan") || "-"}
      </div>
    ),
  },
  {
    accessorKey: "kecamatan",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Kecamatan" />
    ),
    cell: ({ row }) => (
      <div className="text-[10px] font-bold text-slate-500 uppercase">
        {row.getValue("kecamatan") || "-"}
      </div>
    ),
  },
  {
    accessorKey: "jarak_display",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Jarak" />
    ),
    cell: ({ row }) => {
      const p = row.original;
      if (p.jarak_km === -1 || p.jarak_display === "-") {
        return (
          <div className="flex items-center gap-2 text-slate-500 text-[11px] font-bold">
            <Clock className="h-3 w-3" />
            WAKTU DAFTAR
          </div>
        );
      }
      return (
        <div className="flex items-center gap-2 text-slate-700 font-bold text-xs">
          <MapPin className="h-3 w-3 text-blue-600" />
          {p.jarak_display}
        </div>
      );
    },
  },
  {
    accessorKey: "updated_at",
    header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Waktu Verifikasi" />
    ),
    cell: ({ row }) => {
        const val = row.getValue("updated_at") as string;
        if (!val) return <span className="text-slate-300">-</span>;
        const date = new Date(val);
        return (
            <div className="flex flex-col text-[10px] font-bold text-slate-500 leading-tight">
                <span>{date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                <span className="text-slate-400 font-normal">{date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB</span>
            </div>
        );
    }
  },
  {
    accessorKey: "status_berkas",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status Berkas" />
    ),
    cell: ({ row }) => {
      return (
        <Badge variant="outline" className="text-[9px] font-black bg-slate-50 text-slate-500 border-slate-200 uppercase">
          {row.getValue("status_berkas")}
        </Badge>
      );
    },
  },
  {
    accessorKey: "status_ranking",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Hasil Seleksi" />
    ),
    cell: ({ row }) => {
      const status = row.getValue("status_ranking") as string;
      const cfg = STATUS_RANKING_CONFIG[status] ?? STATUS_RANKING_CONFIG.MENUNGGU;
      const Icon = cfg.icon;
      return (
        <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black border ${cfg.color} shadow-sm`}>
          <Icon className="h-3 w-3" />
          {cfg.label}
        </div>
      );
    },
  },
];
