"use client";

import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";

export interface AuditLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number;
  admin_id: number;
  admin_username: string;
  admin_role: string;
  sekolah_id: number;
  ip_address: string;
  user_agent: string;
  details: string;
  created_at: string;
}

function roleBadge(role: string) {
  const map: Record<string, string> = {
    superadmin: "bg-purple-100 text-purple-700",
    dinas: "bg-blue-100 text-blue-700",
    sekolah: "bg-teal-100 text-teal-700",
  };
  return map[role] ?? "bg-slate-100 text-slate-600";
}

function actionBadge(action: string) {
  const a = action.toUpperCase();
  if (a.includes("LOGIN")) return "bg-green-100 text-green-700";
  if (a.includes("LOGOUT")) return "bg-slate-100 text-slate-600";
  if (a.includes("DELETE")) return "bg-red-100 text-red-700";
  if (a.includes("CREATE")) return "bg-blue-100 text-blue-700";
  if (a.includes("UPDATE") || a.includes("EDIT")) return "bg-amber-100 text-amber-700";
  if (a.includes("VERIFIKASI") || a.includes("TERIMA") || a.includes("BERKAS")) return "bg-teal-100 text-teal-700";
  if (a.includes("BULK")) return "bg-orange-100 text-orange-700";
  return "bg-indigo-100 text-indigo-700";
}

export const columns: ColumnDef<AuditLog>[] = [
  {
    accessorKey: "id",
    header: ({ column }) => <DataTableColumnHeader column={column} title="#" />,
    cell: ({ row }) => <div className="text-slate-400 text-xs">#{row.original.id}</div>,
    enableSorting: false,
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Waktu" />,
    cell: ({ row }) => (
      <div className="text-xs text-slate-500 whitespace-nowrap">
        {new Date(row.getValue("created_at")).toLocaleString("id-ID", {
          dateStyle: "short",
          timeStyle: "short",
        })}
      </div>
    ),
  },
  {
    accessorKey: "admin_username",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Admin" />,
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="font-medium text-slate-800 text-sm">{row.original.admin_username}</span>
        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium w-fit ${roleBadge(row.original.admin_role)}`}>
          {row.original.admin_role}
        </span>
      </div>
    ),
  },
  {
    accessorKey: "action",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Aksi" />,
    cell: ({ row }) => (
      <span className={`text-xs px-2 py-1 rounded-full font-semibold tracking-wide ${actionBadge(row.original.action)}`}>
        {row.original.action}
      </span>
    ),
  },
  {
    accessorKey: "entity_type",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Entitas" />,
    cell: ({ row }) => (
      <div className="text-xs text-slate-600">
        {row.original.entity_type}
        {row.original.entity_id > 0 && (
          <span className="text-slate-400 ml-1">#{row.original.entity_id}</span>
        )}
      </div>
    ),
  },
  {
    accessorKey: "ip_address",
    header: ({ column }) => <DataTableColumnHeader column={column} title="IP" />,
    cell: ({ row }) => (
      <div className="font-mono text-xs text-slate-400">{row.original.ip_address || "—"}</div>
    ),
  },
  {
    accessorKey: "details",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Detail" />,
    cell: ({ row }) => (
      <div className="text-xs text-slate-500 max-w-[220px] truncate" title={row.original.details}>
        {row.original.details || "—"}
      </div>
    ),
  },
];
