"use client";

import { Badge } from "@/components/ui/badge";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Eye, ArrowRight } from "lucide-react";
import Link from "next/link";

export interface PesertaJalurItem {
  id: number;
  no_pendaftaran: string;
  nama: string;
  nik: string;
  jalur: string;
  status_berkas: string;
  complete_berkas: number;
  pilihan_sekolah?: number;
  created_at: string;
  updated_at?: string;
  kelurahan?: string;
  kecamatan?: string;
  distance?: number;
}

function normalizeStatus(value: string) {
  const s = String(value || "").toUpperCase();
  if (s === "APPROVED") return "TERVERIFIKASI";
  if (s === "REJECTED") return "DITOLAK";
  if (s === "REVISI") return "REVISI";
  if (!s) return "PENDING";
  return s;
}

export const columns: ColumnDef<PesertaJalurItem>[] = [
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
    cell: ({ row }) => {
        const p = row.original;
        const status = normalizeStatus(p.status_berkas);
        const selectable = status !== "DITERIMA" && status !== "DITOLAK";
        
        return (
            <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                disabled={!selectable}
                aria-label={`Pilih ${p.nama}`}
            />
        );
    },
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "no_pendaftaran",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="No. Pendaftaran" />
    ),
    cell: ({ row }) => (
      <div className="font-mono text-[10px] font-bold text-slate-400">
        {row.getValue("no_pendaftaran")}
      </div>
    ),
  },
  {
    accessorKey: "nama",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Nama Lengkap" />
    ),
    cell: ({ row }) => {
      const p = row.original;
      return (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900 leading-tight">{p.nama}</span>
          <span className="text-[10px] text-slate-400 font-mono font-bold tracking-tighter">{p.nik}</span>
        </div>
      );
    },
  },
  {
    accessorKey: "kelurahan",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Wilayah" />
    ),
    cell: ({ row }) => {
      const p = row.original;
      return (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
            <span className="text-[11px] font-black text-slate-700 uppercase tracking-tight">{p.kelurahan || "-"}</span>
          </div>
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest pl-3">{p.kecamatan || "-"}</span>
        </div>
      );
    },
  },
  {
    accessorKey: "distance",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Jarak" />
    ),
    cell: ({ row }) => {
      const d = row.original.distance;
      if (d === undefined || d === null) return <span className="text-slate-300">-</span>;
      return (
        <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-blue-50 border border-blue-100 font-mono text-[11px] font-black text-blue-700 shadow-sm">
          {d.toFixed(2)} km
        </div>
      );
    },
  },
  {
    accessorKey: "status_berkas",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const p = row.original;
      const complete = p.complete_berkas;
      if (!complete) return <Badge variant="outline" className="bg-slate-50 text-slate-400 border-slate-200 text-[9px] font-black uppercase">Belum Upload</Badge>;
      
      const normalized = normalizeStatus(p.status_berkas);
      if (normalized === "TERVERIFIKASI" || normalized === "DITERIMA") {
        return <Badge className="bg-emerald-500 text-white border-emerald-600 text-[9px] font-black uppercase shadow-sm">Terverifikasi</Badge>;
      }
      if (normalized === "DITOLAK") return <Badge className="bg-rose-500 text-white border-rose-600 text-[9px] font-black uppercase shadow-sm">Ditolak</Badge>;
      if (normalized === "REVISI") return <Badge className="bg-violet-600 text-white border-violet-700 text-[9px] font-black uppercase shadow-sm">Revisi</Badge>;
      return <Badge className="bg-amber-500 text-white border-amber-600 text-[9px] font-black uppercase shadow-sm">Menunggu</Badge>;
    },
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Tgl Daftar" />
    ),
    cell: ({ row }) => {
      const date = row.original.created_at;
      if (!date) return <span className="text-slate-300">-</span>;
      return (
        <div className="text-[10px] font-bold text-slate-500">
          {new Date(date).toLocaleString("id-ID", { 
            day: "2-digit", 
            month: "short", 
            year: "numeric",
          })}
        </div>
      );
    },
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const p = row.original;
      return (
        <Link href={`/admin/dashboard/sekolah/peserta/${p.id}`}>
          <Button variant="ghost" size="sm" className="h-9 w-9 p-0 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all border border-transparent hover:border-blue-100">
            <Eye className="h-4 w-4" />
          </Button>
        </Link>
      );
    },
  },
];
