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
  Eye,
  Edit,
  Trash2,
  Shield,
  MoreHorizontal,
  MapPinned,
  Activity,
} from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";
import { cn } from "@/lib/utils";

export interface Sekolah {
  id: number;
  npsn?: string;
  nama_sekolah: string;
  jenjang?: "SD" | "SMP";
  quota_zonasi?: number;
  quota_afirmasi?: number;
  quota_perpindahan?: number;
  quota_prestasi?: number;
  alamat?: string;
  lat?: number;
  long?: number;
  no_telp?: string;
  website?: string;
  total_quota?: number;
  irisan?: string | null;
  kecamatan?: string;
  status?: number;
  pending_verifikasi?: number;
  kuota?: number;
  total_pendaftar?: number;
  diterima?: number;
  ditolak?: number;
  sisa_kuota?: number;
}

const getCoverageCount = (irisan?: string | null) =>
  (irisan || "")
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value > 0).length;

export const columns = (
  handleView: (s: Sekolah) => void,
  handleEdit: (s: Sekolah) => void,
  handleDelete: (id: number) => void,
  handleToggleStatus: (id: number) => void,
  router: any,
): ColumnDef<Sekolah>[] => [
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
      <div className="font-mono text-sm">{row.getValue("id")}</div>
    ),
  },
  {
    accessorKey: "nama_sekolah",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Nama Sekolah" />
    ),
    cell: ({ row }) => {
      return (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs font-semibold">
            {row.original.nama_sekolah.charAt(0).toUpperCase()}
          </div>
          <div className="font-medium">{row.getValue("nama_sekolah")}</div>
        </div>
      );
    },
  },
  {
    accessorKey: "npsn",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="NPSN" />
    ),
    cell: ({ row }) => <div className="text-sm">{row.getValue("npsn")}</div>,
  },
  {
    accessorKey: "kecamatan",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Kecamatan" />
    ),
    cell: ({ row }) => (
      <div className="text-sm">{row.getValue("kecamatan") || "-"}</div>
    ),
  },
  {
    accessorKey: "jenjang",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Jenjang" />
    ),
    cell: ({ row }) => {
      const jenjang = row.getValue("jenjang") as string;
      return (
        <Badge
          className={
            jenjang === "SD"
              ? "bg-blue-600 text-white"
              : "bg-purple-600 text-white"
          }
        >
          {jenjang}
        </Badge>
      );
    },
  },
  {
    accessorKey: "total_quota",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Total Kuota" />
    ),
    cell: ({ row }) => {
      return (
        <div className="text-sm font-medium">
          {row.original.total_quota || 0}
        </div>
      );
    },
  },
  {
    id: "coverage_count",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Cakupan" />
    ),
    cell: ({ row }) => {
      const coverageCount = getCoverageCount(row.original.irisan);
      return (
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{coverageCount} kelurahan</Badge>
        </div>
      );
    },
  },
  {
    accessorKey: "no_telp",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="No. Telepon" />
    ),
    cell: ({ row }) => {
      const noTelp = row.original.no_telp;
      return (
        <div className="text-sm">
          {noTelp ? (
            <a href={`tel:${noTelp}`} className="text-blue-600 hover:underline">
              {noTelp}
            </a>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const status = row.getValue("status") as number;
      return (
        <Badge
          className={cn(
            "gap-1 border-none shadow-sm text-white",
            status === 1 ? "bg-emerald-600" : "bg-red-600",
          )}
        >
          <Activity className="h-3 w-3" />
          {status === 1 ? "Aktif" : "Nonaktif"}
        </Badge>
      );
    },
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const sekolah = row.original;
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
            <DropdownMenuItem onClick={() => handleView(sekolah)}>
              <Eye className="mr-2 h-4 w-4" />
              Lihat Detail
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleToggleStatus(sekolah.id)}>
              <Shield className="mr-2 h-4 w-4" />
              {sekolah.status === 1 ? "Nonaktifkan" : "Aktifkan"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() =>
                router.push(
                  `/admin/dashboard/dinas/sekolah/${sekolah.id}/zonasi`,
                )
              }
            >
              <MapPinned className="mr-2 h-4 w-4" />
              Kelola Irisan
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleEdit(sekolah)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleDelete(sekolah.id)}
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
