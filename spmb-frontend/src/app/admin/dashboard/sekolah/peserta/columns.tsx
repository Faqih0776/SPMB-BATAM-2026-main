"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import {
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";

export interface Participant {
  id: string | number;
  registration_number: string;
  full_name: string;
  nik: string;
  date_of_birth: string;
  gender: string;
  phone: string;
  email?: string;
  address?: string;
  school_name: string;
  school_npsn: string;
  kecamatan?: string;
  kelurahan?: string;
  jalur?: string;
  jenjang: string;
  status: string;
  verification_status: string;
  created_at: string;
  sekolah_diterima?: string;
  jalur_diterima?: string;
  nama_sekolah1?: string;
  nama_sekolah2?: string;
  complete_datadiri?: number;
  complete_perwalian?: number;
  complete_berkas?: number;
  self_konfirmation?: number;
  catatan_berkas?: string;
  pilihan_sekolah?: number;
}

export const columns: ColumnDef<Participant>[] = [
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
    accessorKey: "registration_number",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="No. Pendaftaran" />
    ),
    cell: ({ row }) => (
      <div className="font-mono text-sm font-bold text-slate-500">
        {row.getValue("registration_number")}
      </div>
    ),
  },
  {
    accessorKey: "full_name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Nama Lengkap" />
    ),
    cell: ({ row }) => {
      const p = row.original;
      return (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all text-xs font-black">
            {p.full_name?.charAt(0)?.toUpperCase() || "?"}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
               <div className="font-bold text-slate-900 leading-tight truncate">
                 {p.full_name || "N/A"}
               </div>
            </div>
            <div className="text-[10px] text-muted-foreground font-mono mt-0.5">
              {p.nik || "N/A"}
            </div>
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status Berkas" />
    ),
    cell: ({ row }) => {
      const raw = ((row.getValue("status") as string) || "PENDING").toUpperCase();
      if (raw === "DITERIMA")
        return (
          <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[10px] rounded-full px-2.5 font-bold shadow-none hover:bg-emerald-100">
            ✅ Diterima
          </Badge>
        );
      if (raw === "TERVERIFIKASI")
        return (
          <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 text-[10px] rounded-full px-2.5 font-bold shadow-none hover:bg-indigo-100">
            📂 Terverifikasi
          </Badge>
        );
      if (raw === "DITOLAK")
        return (
          <Badge
            className="bg-red-100 text-red-700 border-red-200 text-[10px] rounded-full px-2.5 font-bold shadow-none hover:bg-red-100"
          >
            ❌ Ditolak
          </Badge>
        );
      return (
        <Badge
          className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] rounded-full px-2.5 font-bold shadow-none hover:bg-amber-50"
        >
          ⏳ Menunggu
        </Badge>
      );
    },
  },
  {
    id: "kelengkapan",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Kelengkapan" />
    ),
    cell: ({ row }) => {
      const dd = row.original.complete_datadiri ?? 0;
      const pw = row.original.complete_perwalian ?? 0;
      const bk = row.original.complete_berkas ?? 0;
      const kf = row.original.self_konfirmation ?? 0;
      const dot = (ok: number, label: string) => (
        <span
          title={label}
          className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${ok ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-400"}`}
        >
          {ok ? "✓" : "○"} {label}
        </span>
      );
      return (
        <div className="flex flex-wrap gap-1 min-w-[110px]">
          {dot(dd, "Data")}
          {dot(pw, "Wali")}
          {dot(bk, "Berkas")}
          {dot(kf, "Konf")}
        </div>
      );
    },
    enableSorting: false,
  },
  {
    accessorKey: "school_name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Sekolah Pilihan" />
    ),
    cell: ({ row }) => (
      <div className="max-w-[180px]">
         {row.original.nama_sekolah1 && (
           <div className="text-[10px] text-muted-foreground truncate">
             <span className="font-bold text-slate-400">Sekolah:</span> {row.original.nama_sekolah1}
           </div>
         )}
         {!row.original.nama_sekolah1 && (
           <span className="text-slate-300 italic text-[10px]">Belum memilih</span>
         )}
      </div>
    ),
  },
  {
    accessorKey: "jalur",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Jalur" />
    ),
    cell: ({ row }) => {
      const j = row.original.jalur;
      if (!j || j === "-") return <span className="text-[10px] text-slate-400 italic">-</span>;
      return (
        <Badge variant="outline" className="w-fit px-2 py-0.5 text-[9px] uppercase font-black tracking-widest bg-blue-50 text-blue-700 border-blue-200 shadow-sm">
          {j}
        </Badge>
      );
    },
  },
  {
    accessorKey: "kelurahan",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Kelurahan" />
    ),
    cell: ({ row }) => {
      const kel = row.original.kelurahan;
      if (!kel || kel === "-") return <span className="text-[10px] text-slate-400 italic">-</span>;
      return <span className="text-xs font-bold text-slate-700">{kel}</span>;
    },
  },
  {
    accessorKey: "kecamatan",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Kecamatan" />
    ),
    cell: ({ row }) => {
      const kec = row.original.kecamatan;
      if (!kec || kec === "-") return <span className="text-[10px] text-slate-400 italic">-</span>;
      return <span className="text-xs font-bold text-slate-700">{kec}</span>;
    },
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Tgl Daftar" />
    ),
    cell: ({ row }) => {
      const date = new Date(row.getValue("created_at"));
      return (
        <div className="text-xs font-bold text-slate-500">
          {date.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </div>
      );
    },
  },
  {
    id: "actions",
    cell: ({ row, table }) => {
      const participant = row.original;
      const onViewParticipant = (table.options.meta as any)?.onViewParticipant;
      const onEditParticipant = (table.options.meta as any)?.onEditParticipant;
      const onDeleteParticipant = (table.options.meta as any)?.onDeleteParticipant;

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <span className="sr-only">Buka menu</span>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl border-slate-200 shadow-xl">
            <DropdownMenuLabel>Aksi</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onViewParticipant?.(participant)} className="focus:bg-blue-50 cursor-pointer rounded-lg">
              <Eye className="mr-2 h-4 w-4 text-slate-500" /> Lihat Detail
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onEditParticipant?.(participant)} className="focus:bg-emerald-50 cursor-pointer rounded-lg">
              <Pencil className="mr-2 h-4 w-4 text-emerald-600" /> Edit Data
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDeleteParticipant?.(participant.id)}
              className="text-red-600 focus:bg-red-50 cursor-pointer rounded-lg"
            >
              <Trash2 className="mr-2 h-4 w-4" /> Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
