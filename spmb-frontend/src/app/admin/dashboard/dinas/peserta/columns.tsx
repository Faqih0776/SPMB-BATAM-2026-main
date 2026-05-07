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
  Edit,
  Trash2,
  FileText,
  CheckCircle,
  XCircle,
  KeyRound,
} from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";

export interface Participant {
  id: string;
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
  jenjang: string;
  jalur?: string;
  major?: string;
  status: string;
  verification_status: string;
  created_at: string;
  sekolah_diterima?: string;
  jalur_diterima?: string;
  nama_sekolah1?: string;
  nama_sekolah2?: string;
  berasal_dari_tk?: number;
  asal_tk?: string;
  kota?: string;
  provinsi?: string;
  complete_datadiri?: number;
  complete_perwalian?: number;
  complete_berkas?: number;
  self_konfirmation?: number;
  catatan_berkas?: string;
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
    accessorKey: "id",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="ID" />
    ),
    cell: ({ row }) => (
      <code className="px-2 py-1 rounded bg-slate-100 text-xs font-mono text-slate-700">
        {row.getValue("id")}
      </code>
    ),
  },
  {
    accessorKey: "registration_number",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Nomor Pendaftaran" />
    ),
    cell: ({ row }) => (
      <div className="font-mono text-sm">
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
      return (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs font-semibold">
            {row.original.full_name?.charAt(0)?.toUpperCase() || "?"}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-slate-800 leading-tight">
              {row.getValue("full_name") || "N/A"}
            </div>
            <div className="text-[10px] text-muted-foreground font-mono mt-0.5">
              {row.original.nik || "N/A"}
            </div>
            {row.original.berasal_dari_tk === 1 && (
              <div className="mt-1">
                <Badge
                  variant="outline"
                  className="text-[9px] h-4 px-1.5 bg-orange-50 text-orange-600 border-orange-200"
                >
                  Eks TK: {row.original.asal_tk || "Ya"}
                </Badge>
              </div>
            )}
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "school_name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Sekolah" />
    ),
    cell: ({ row }) => (
      <div className="max-w-[220px]">
        <div
          className="font-medium text-sm truncate"
          title={row.getValue("school_name")}
        >
          {row.getValue("school_name")}
        </div>
        {row.original.sekolah_diterima ? (
          <div
            className="text-xs text-emerald-600 font-bold truncate mt-0.5"
            title={`${row.original.sekolah_diterima} (${row.original.jalur_diterima})`}
          >
            ✅ Diterima: {row.original.sekolah_diterima}
          </div>
        ) : (
          <div className="space-y-0.5 mt-1">
            {row.original.nama_sekolah1 && (
              <div className="text-[10px] text-muted-foreground truncate">
                <span className="font-semibold">P1:</span>{" "}
                {row.original.nama_sekolah1}
              </div>
            )}
            {row.original.nama_sekolah2 && (
              <div className="text-[10px] text-muted-foreground truncate">
                <span className="font-semibold">P2:</span>{" "}
                {row.original.nama_sekolah2}
              </div>
            )}
          </div>
        )}
      </div>
    ),
  },
  {
    accessorKey: "kecamatan",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Wilayah" />
    ),
    cell: ({ row }) => {
      const kota = row.original.kota || "";
      const isOutside = kota && !kota.toLowerCase().includes("batam");
      return (
        <div className="text-sm">
          <div>{row.getValue("kecamatan") || "-"}</div>
          <div
            className={`text-[10px] ${isOutside ? "text-rose-500 font-bold" : "text-muted-foreground"}`}
          >
            {row.original.kota || "Kota Batam"},{" "}
            {row.original.provinsi || "Kepri"}
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "jenjang",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Jenjang" />
    ),
    cell: ({ row }) => {
      const jenjang = row.getValue("jenjang") as string;
      const getJenjangBadge = (jenjang: string) => {
        const badges: Record<
          string,
          {
            variant: "default" | "secondary" | "outline" | "destructive";
            label: string;
          }
        > = {
          SD: { variant: "default", label: "SD" },
          SMP: { variant: "secondary", label: "SMP" },
        };
        return badges[jenjang] || { variant: "outline", label: jenjang };
      };
      const badge = getJenjangBadge(jenjang);
      return <Badge variant={badge.variant}>{badge.label}</Badge>;
    },
  },
  {
    accessorKey: "jalur",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Jalur" />
    ),
    cell: ({ row }) => (
      <span className="text-sm font-medium">
        {row.getValue("jalur") || "-"}
      </span>
    ),
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const raw = ((row.getValue("status") as string) || "").toUpperCase();
      if (raw === "DITERIMA")
        return (
          <Badge className="bg-emerald-600 text-white text-xs border-none shadow-sm">
            ✅ Diterima
          </Badge>
        );
      if (raw === "TERVERIFIKASI")
        return (
          <Badge className="bg-indigo-600 text-white text-xs border-none shadow-sm">
            📂 Berkas Diterima
          </Badge>
        );
      if (raw === "DITOLAK")
        return (
          <Badge
            variant="destructive"
            className="bg-red-600 text-white text-xs border-none shadow-sm"
          >
            ❌ Ditolak
          </Badge>
        );
      return (
        <Badge
          variant="outline"
          className="text-blue-700 border-blue-300 bg-blue-50 text-xs font-bold"
        >
          ⏳ Dalam Verifikasi
        </Badge>
      );
    },
  },
  {
    accessorKey: "verification_status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Verifikasi" />
    ),
    cell: ({ row }) => {
      const verified = row.getValue("verification_status") === "verified";
      const status = (row.original.status || "").toUpperCase();
      const isVerifiedStatus =
        status === "DITERIMA" || status === "TERVERIFIKASI";
      if (verified || isVerifiedStatus) {
        return (
          <Badge className="bg-indigo-600 text-white gap-1 text-xs border-none shadow-sm">
            <CheckCircle className="h-3 w-3" /> Terverifikasi
          </Badge>
        );
      }
      return (
        <Badge
          variant="outline"
          className="text-amber-700 border-amber-400 bg-amber-50 gap-1 text-xs font-bold"
        >
          <XCircle className="h-3 w-3" /> Belum Verifikasi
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
          className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${ok ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-400"}`}
        >
          {ok ? "✓" : "○"} {label}
        </span>
      );
      return (
        <div className="flex flex-wrap gap-1 min-w-[110px]">
          {dot(dd, "Data")}
          {dot(pw, "Wali")}
          {dot(bk, "Berkas")}
          {dot(kf, "Konfirm")}
        </div>
      );
    },
    enableSorting: false,
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Tanggal Daftar" />
    ),
    cell: ({ row }) => {
      const date = new Date(row.getValue("created_at"));
      return (
        <div className="text-sm">
          {date.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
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
      const onViewDocument = (table.options.meta as any)?.onViewDocument;
      const onDeleteParticipant = (table.options.meta as any)
        ?.onDeleteParticipant;
      const onResetPassword = (table.options.meta as any)?.onResetPassword;

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <span className="sr-only">Buka menu</span>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Aksi</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onViewParticipant?.(participant)}>
              <Eye className="mr-2 h-4 w-4" />
              Lihat Detail
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onEditParticipant?.(participant)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            {onResetPassword && (
              <DropdownMenuItem onClick={() => onResetPassword(participant)}>
                <KeyRound className="mr-2 h-4 w-4" />
                Reset Password
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onViewDocument?.(participant)}>
              <FileText className="mr-2 h-4 w-4" />
              Lihat Dokumen
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDeleteParticipant?.(participant.id)}
              className="text-red-600"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
