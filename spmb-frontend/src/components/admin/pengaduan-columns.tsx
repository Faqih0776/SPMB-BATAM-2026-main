"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import {
  Clock,
  MessageSquare,
  CheckCircle,
  XCircle,
  Building2,
  School,
  Ticket,
  Eye,
} from "lucide-react";

export interface Pengaduan {
  id: number;
  ticket_no: string;
  nik: string;
  nama: string;
  subjek: string;
  target: string;
  email: string | null;
  no_hp: string;
  pengaduan: string;
  status: string;
  file_ktp?: string | null;
  created_at: string;
}

// Normalize status — handle both new string values AND old integer values from DB
function normalizeStatus(raw: string | number | undefined | null): string {
  if (!raw && raw !== 0) return "OPEN";
  const s = String(raw).trim();
  // Old integer status mapping
  const legacyMap: Record<string, string> = {
    "0": "OPEN",
    "1": "RESPONDED",
    "2": "RESOLVED",
    "3": "CLOSED",
  };
  return legacyMap[s] ?? s.toUpperCase();
}

const statusMap: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  OPEN: {
    label: "Menunggu Respons",
    cls: "bg-amber-50 text-amber-700 border-amber-200 shadow-sm shadow-amber-100/50",
    icon: <Clock className="h-3 w-3" />,
  },
  IN_PROGRESS: {
    label: "Sedang Diproses",
    cls: "bg-orange-50 text-orange-700 border-orange-200",
    icon: <Clock className="h-3 w-3" />,
  },
  RESPONDED: {
    label: "Sudah Dibalas",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
    icon: <MessageSquare className="h-3 w-3" />,
  },
  RESOLVED: {
    label: "Selesai",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: <CheckCircle className="h-3 w-3" />,
  },
  CLOSED: {
    label: "Ditutup",
    cls: "bg-slate-100 text-slate-500 border-slate-200",
    icon: <XCircle className="h-3 w-3" />,
  },
};


const targetMap: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  DINAS: {
    label: "Dinas",
    cls: "bg-purple-50 text-purple-700 border-purple-200",
    icon: <Building2 className="h-3 w-3" />,
  },
  SEKOLAH_1: {
    label: "Sekolah P1",
    cls: "bg-teal-50 text-teal-700 border-teal-200",
    icon: <School className="h-3 w-3" />,
  },
  SEKOLAH_2: {
    label: "Sekolah P2",
    cls: "bg-cyan-50 text-cyan-700 border-cyan-200",
    icon: <School className="h-3 w-3" />,
  },
};

export const pengaduanColumns: ColumnDef<Pengaduan>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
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
    size: 40,
  },
  {
    accessorKey: "id",
    header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
    cell: ({ row }) => (
      <div className="font-mono text-sm text-slate-500">{row.getValue("id")}</div>
    ),
  },
  {
    accessorKey: "ticket_no",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Tiket" />,
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5 min-w-[90px]">
        <span className="text-[10px] font-mono text-slate-400 tracking-tight leading-none">
          {row.original.ticket_no || `#${row.original.id}`}
        </span>
        {(() => {
          const t = targetMap[row.original.target] ?? {
            label: row.original.target,
            cls: "bg-slate-100 text-slate-600 border-slate-200",
            icon: <Ticket className="h-3 w-3" />,
          };
          return (
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${t.cls}`}>
              {t.icon}{t.label}
            </span>
          );
        })()}
      </div>
    ),
  },
  {
    accessorKey: "nama",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Pelapor" />,
    cell: ({ row }) => (
      <div className="min-w-[140px]">
        <p className="text-xs font-bold text-slate-900 leading-tight">{row.original.nama}</p>
        <p className="text-[10px] text-slate-500 font-mono mt-0.5">NIK: {row.original.nik}</p>
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          <p className="text-[10px] text-slate-400">{row.original.no_hp}</p>
          {row.original.email && (
            <>
              <span className="w-0.5 h-0.5 rounded-full bg-slate-300" />
              <p className="text-[10px] text-slate-400 truncate max-w-[120px]">{row.original.email}</p>
            </>
          )}
        </div>
      </div>
    ),
    filterFn: (row, _, filterValue: string) => {
      const v = filterValue.toLowerCase();
      return (
        row.original.nama.toLowerCase().includes(v) ||
        row.original.nik.toLowerCase().includes(v) ||
        (row.original.email ?? "").toLowerCase().includes(v)
      );
    },
  },
  {
    accessorKey: "subjek",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Isi Laporan" />,
    cell: ({ row }) => (
      <div className="max-w-[220px] space-y-1">
        <p className="text-xs font-bold text-slate-800 line-clamp-1">{row.original.subjek}</p>
        <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">{row.original.pengaduan}</p>
        {row.original.file_ktp && (
          <span className="inline-flex items-center gap-1 text-[9px] text-teal-600 font-bold bg-teal-50 border border-teal-100 px-1.5 py-0.5 rounded-full">
            <Eye className="h-2.5 w-2.5" /> Ada Lampiran
          </span>
        )}
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
    cell: ({ row }) => {
      const normalized = normalizeStatus(row.original.status);
      const s = statusMap[normalized] ?? {
        label: row.original.status ?? "—",
        cls: "bg-slate-100 text-slate-600 border-slate-300",
        icon: null,
      };
      return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${s.cls}`}>
          {s.icon}{s.label}
        </span>
      );
    },
    filterFn: (row, _, filterValue: string) => {
      if (filterValue === "all") return true;
      return normalizeStatus(row.original.status) === filterValue.toUpperCase();
    },
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Tanggal" />,
    cell: ({ row }) => (
      <div className="text-xs font-medium text-slate-500 whitespace-nowrap">
        {new Date(row.original.created_at).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
        <br />
        <span className="text-[10px] text-slate-400">
          {new Date(row.original.created_at).toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </div>
    ),
  },
  {
    id: "actions",
    header: "Aksi",
    cell: ({ row, table }) => {
      const meta = table.options.meta as any;
      return (
        <button
          onClick={() => meta?.onViewTicket?.(row.original.id)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wide hover:bg-slate-700 transition-all shadow-sm"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Detail
        </button>
      );
    },
    enableSorting: false,
    enableHiding: false,
  },
];
