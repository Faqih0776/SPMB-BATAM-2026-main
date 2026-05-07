"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Badge } from "@/components/ui/badge";
import {
  Clock, Network, Monitor, Smartphone, Globe,
  ShieldCheck, GraduationCap, Building2, FileText,
  Settings, Archive, MessageCircle, Database, Layers,
  LogIn, LogOut, Trash2, Plus, Pencil, Users,
  CheckCircle, XCircle, Zap, Upload, FolderOpen,
} from "lucide-react";

export interface AuditLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number;
  admin_id: number;
  admin_username: string;
  admin_role: string;
  sekolah_id?: number;
  ip_address: string;
  user_agent: string;
  details: string;
  created_at: string;
}

// ── Action config ─────────────────────────────────────────────────────────────
type ActionConfig = {
  label: string;
  color: string;   // tailwind bg+text classes
  icon: React.FC<{ className?: string }>;
};

const ACTION_MAP: Record<string, ActionConfig> = {
  // Generic lowercase (backend may send these)
  login:               { label: "Login",              color: "bg-blue-100 text-blue-800",      icon: LogIn },
  logout:              { label: "Logout",             color: "bg-slate-100 text-slate-600",    icon: LogOut },
  create:              { label: "Tambah",             color: "bg-emerald-100 text-emerald-800", icon: Plus },
  update:              { label: "Edit",               color: "bg-yellow-100 text-yellow-800",  icon: Pencil },
  delete:              { label: "Hapus",              color: "bg-red-100 text-red-800",        icon: Trash2 },
  verify:              { label: "Verifikasi",         color: "bg-indigo-100 text-indigo-800",  icon: CheckCircle },
  reject:              { label: "Tolak",              color: "bg-red-100 text-red-800",        icon: XCircle },
  upload:              { label: "Upload",             color: "bg-sky-100 text-sky-800",        icon: Upload },

  // Auth
  LOGIN:               { label: "Login",              color: "bg-blue-100 text-blue-800",      icon: LogIn },
  LOGOUT:              { label: "Logout",             color: "bg-slate-100 text-slate-600",    icon: LogOut },
  RESET_PASSWORD:      { label: "Reset Password",     color: "bg-amber-100 text-amber-800",    icon: ShieldCheck },

  // Peserta
  CREATE_PESERTA:      { label: "Tambah Peserta",     color: "bg-emerald-100 text-emerald-800", icon: Plus },
  UPDATE_PESERTA:      { label: "Edit Peserta",       color: "bg-yellow-100 text-yellow-800",  icon: Pencil },
  DELETE_PESERTA:      { label: "Hapus Peserta",      color: "bg-red-100 text-red-800",        icon: Trash2 },
  BULK_ACTION_PESERTA: { label: "Aksi Massal",        color: "bg-purple-100 text-purple-800",  icon: Zap },
  SEND_CHAT_PESERTA:   { label: "Kirim Chat",         color: "bg-sky-100 text-sky-800",        icon: MessageCircle },

  // Berkas
  BERKAS_TERVERIFIKASI:{ label: "Berkas Diterima",    color: "bg-indigo-100 text-indigo-800",  icon: CheckCircle },
  BERKAS_DITOLAK:      { label: "Berkas Ditolak",     color: "bg-red-100 text-red-800",        icon: XCircle },
  BERKAS_DITERIMA:     { label: "Terima ke Sekolah",  color: "bg-emerald-100 text-emerald-800",icon: CheckCircle },
  BERKAS_PENDING:      { label: "Reset Berkas",       color: "bg-slate-100 text-slate-600",    icon: FileText },
  CREATE_BERKAS:       { label: "Upload Berkas",      color: "bg-sky-100 text-sky-800",        icon: Upload },
  UPDATE_BERKAS:       { label: "Edit Berkas",        color: "bg-yellow-100 text-yellow-800",  icon: Pencil },
  DELETE_BERKAS:       { label: "Hapus Berkas",       color: "bg-red-100 text-red-800",        icon: Trash2 },
  CREATE_MASTER_BERKAS:{ label: "Tambah Tipe Berkas", color: "bg-teal-100 text-teal-800",      icon: FolderOpen },
  UPDATE_MASTER_BERKAS:{ label: "Edit Tipe Berkas",   color: "bg-yellow-100 text-yellow-800",  icon: Pencil },
  DELETE_MASTER_BERKAS:{ label: "Hapus Tipe Berkas",  color: "bg-red-100 text-red-800",        icon: Trash2 },

  // Akun verifikasi
  BULK_VERIFY_OTP:     { label: "Verifikasi OTP",     color: "bg-indigo-100 text-indigo-800",  icon: ShieldCheck },
  BULK_UPDATE_ACCOUNT: { label: "Update Akun",        color: "bg-purple-100 text-purple-800",  icon: Users },

  // Sekolah
  CREATE_SEKOLAH:      { label: "Tambah Sekolah",     color: "bg-teal-100 text-teal-800",      icon: Plus },
  UPDATE_SEKOLAH:      { label: "Edit Sekolah",       color: "bg-yellow-100 text-yellow-800",  icon: Pencil },
  DELETE_SEKOLAH:      { label: "Hapus Sekolah",      color: "bg-red-100 text-red-800",        icon: Trash2 },
  UPDATE_SEKOLAH_ZONES:{ label: "Update Zonasi",      color: "bg-cyan-100 text-cyan-800",      icon: Building2 },
  UPDATE_SEKOLAH_SETTING:{ label: "Setting Sekolah",  color: "bg-slate-100 text-slate-700",    icon: Settings },
  UPDATE_SEKOLAH_PROFILE:{ label: "Profil Sekolah",   color: "bg-sky-100 text-sky-800",        icon: Building2 },
  IMPORT_SEKOLAH_DECREE:{ label: "Import SK",         color: "bg-purple-100 text-purple-800",  icon: Upload },
  SYNC_QUOTA:          { label: "Sync Kuota",         color: "bg-orange-100 text-orange-800",  icon: Zap },

  // Jalur
  CREATE_JALUR:        { label: "Tambah Jalur",       color: "bg-violet-100 text-violet-800",  icon: Plus },
  UPDATE_JALUR:        { label: "Edit Jalur",         color: "bg-yellow-100 text-yellow-800",  icon: Pencil },
  DELETE_JALUR:        { label: "Hapus Jalur",        color: "bg-red-100 text-red-800",        icon: Trash2 },

  // Admin management
  CREATE_ADMIN:        { label: "Tambah Admin",       color: "bg-violet-100 text-violet-800",  icon: Plus },
  UPDATE_ADMIN:        { label: "Edit Admin",         color: "bg-yellow-100 text-yellow-800",  icon: Pencil },
  DELETE_ADMIN:        { label: "Hapus Admin",        color: "bg-red-100 text-red-800",        icon: Trash2 },

  // Settings
  UPDATE_SETTINGS:     { label: "Update Settings",   color: "bg-slate-100 text-slate-700",    icon: Settings },
  UPLOAD_LOGO:         { label: "Upload Logo",        color: "bg-amber-100 text-amber-800",    icon: Upload },
  UPLOAD_VIDEO:        { label: "Upload Video",       color: "bg-amber-100 text-amber-800",    icon: Upload },

  // Backup
  CREATE_BACKUP:       { label: "Buat Backup",        color: "bg-orange-100 text-orange-800",  icon: Archive },
  RESTORE_BACKUP:      { label: "Restore Backup",     color: "bg-rose-100 text-rose-800",      icon: Archive },
  DELETE_BACKUP:       { label: "Hapus Backup",       color: "bg-red-100 text-red-800",        icon: Trash2 },

  // WhatsApp
  WA_CONNECT:          { label: "WA Connect",         color: "bg-green-100 text-green-800",    icon: MessageCircle },
  WA_DISCONNECT:       { label: "WA Disconnect",      color: "bg-red-100 text-red-800",        icon: MessageCircle },
  WA_SEND_TEST:        { label: "WA Send Test",       color: "bg-green-100 text-green-800",    icon: MessageCircle },

  // Coverage
  UPDATE_COVERAGE:     { label: "Update Coverage",   color: "bg-cyan-100 text-cyan-800",      icon: Globe },

  // Master data
  CREATE_MASTER_DATA:  { label: "Tambah Master Data",color: "bg-teal-100 text-teal-800",      icon: Database },
  UPDATE_MASTER_DATA:  { label: "Edit Master Data",  color: "bg-yellow-100 text-yellow-800",  icon: Pencil },
  DELETE_MASTER_DATA:  { label: "Hapus Master Data", color: "bg-red-100 text-red-800",        icon: Trash2 },

  // Aduan
  CREATE_ADUAN:        { label: "Buat Aduan",         color: "bg-sky-100 text-sky-800",        icon: Plus },
  UPDATE_ADUAN:        { label: "Tanggapi Aduan",     color: "bg-teal-100 text-teal-800",      icon: Pencil },
  DELETE_ADUAN:        { label: "Hapus Aduan",        color: "bg-red-100 text-red-800",        icon: Trash2 },
};

function getActionConfig(action: string): ActionConfig {
  // Exact match (lowercase or uppercase)
  if (ACTION_MAP[action]) return ACTION_MAP[action];
  // Try uppercase exact match
  if (ACTION_MAP[action.toUpperCase()]) return ACTION_MAP[action.toUpperCase()];
  // Fuzzy fallback — use friendly label, not raw action string
  const a = action.toUpperCase();
  if (a.includes("DELETE") || a.includes("HAPUS"))
    return { label: "Hapus", color: "bg-red-100 text-red-800", icon: Trash2 };
  if (a.includes("CREATE") || a.includes("ADD") || a.includes("TAMBAH"))
    return { label: "Tambah", color: "bg-emerald-100 text-emerald-800", icon: Plus };
  if (a.includes("UPDATE") || a.includes("EDIT"))
    return { label: "Edit", color: "bg-yellow-100 text-yellow-800", icon: Pencil };
  if (a.includes("LOGIN"))
    return { label: "Login", color: "bg-blue-100 text-blue-800", icon: LogIn };
  if (a.includes("LOGOUT"))
    return { label: "Logout", color: "bg-slate-100 text-slate-600", icon: LogOut };
  if (a.includes("VERIFY") || a.includes("VERIF"))
    return { label: "Verifikasi", color: "bg-indigo-100 text-indigo-800", icon: CheckCircle };
  if (a.includes("REJECT") || a.includes("TOLAK"))
    return { label: "Tolak", color: "bg-red-100 text-red-800", icon: XCircle };
  if (a.includes("UPLOAD") || a.includes("IMPORT"))
    return { label: "Upload", color: "bg-sky-100 text-sky-800", icon: Upload };
  if (a.includes("BACKUP"))
    return { label: "Backup", color: "bg-orange-100 text-orange-800", icon: Archive };
  if (a.includes("RESTORE"))
    return { label: "Restore", color: "bg-rose-100 text-rose-800", icon: Archive };
  // Last resort — show raw action but with neutral style
  const label = action.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  return { label, color: "bg-slate-100 text-slate-600", icon: FileText };
}

const ENTITY_ICON: Record<string, React.FC<{ className?: string }>> = {
  peserta:     GraduationCap,
  sekolah:     Building2,
  admin:       ShieldCheck,
  auth:        ShieldCheck,
  jalur:       Layers,
  berkas:      FolderOpen,
  settings:    Settings,
  backup:      Archive,
  whatsapp:    MessageCircle,
  master_data: Database,
  cms:         FileText,
  kelurahan:   Globe,
  aduan:       MessageCircle,
  quota:       Zap,
  system:      Monitor,
};

function getEntityIcon(entityType: string) {
  const key = (entityType || "").toLowerCase();
  return ENTITY_ICON[key] ?? FileText;
}

function parseDevice(ua: string) {
  if (!ua || ua.length < 5) return { browser: "—", os: "—" };
  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("OPR/") || ua.includes("Opera")) browser = "Opera";
  else if (ua.includes("Chrome")) browser = "Chrome";
  else if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("Safari")) browser = "Safari";
  else if (ua.includes("curl")) browser = "cURL";

  let os = "OS";
  if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";

  return { browser, os };
}

const ROLE_COLOR: Record<string, string> = {
  superadmin: "bg-violet-100 text-violet-800",
  dinas:      "bg-teal-100 text-teal-800",
  sekolah:    "bg-blue-100 text-blue-800",
};

function formatDetail(details: string): string {
  if (!details) return "—";
  // Strip the first "ACTION | METHOD /path" part, show only extra info
  const parts = details.split(" | ");
  if (parts.length >= 3) return parts.slice(2).join(" | ");
  if (parts.length === 2) return parts[1];
  return details;
}

// ── Column definitions ────────────────────────────────────────────────────────

export const auditLogColumns: ColumnDef<AuditLog>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Pilih semua"
        className="rounded-md border-slate-300"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Pilih baris"
        className="rounded-md border-slate-300"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "id",
    header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
    cell: ({ row }) => (
      <span className="font-mono text-xs text-slate-400">#{row.getValue("id")}</span>
    ),
    enableHiding: false,
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Waktu" />,
    cell: ({ row }) => {
      const d = new Date(row.getValue("created_at") as string);
      return (
        <div className="min-w-[90px]">
          <div className="flex items-center gap-1 font-semibold text-sm text-slate-800">
            <Clock className="h-3 w-3 text-slate-400 shrink-0" />
            {d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "admin_username",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Admin" />,
    cell: ({ row }) => {
      const username = row.getValue("admin_username") as string;
      const role = row.original.admin_role || "";
      const roleColor = ROLE_COLOR[role] ?? "bg-slate-100 text-slate-600";
      return (
        <div className="flex items-center gap-2.5 min-w-[130px]">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-purple-600 text-white text-xs font-bold shrink-0">
            {username?.charAt(0)?.toUpperCase() || "?"}
          </div>
          <div>
            <div className="font-semibold text-sm text-slate-900">{username || "—"}</div>
            <span className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-full mt-0.5 ${roleColor}`}>
              {role}
            </span>
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "action",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Aksi" />,
    cell: ({ row }) => {
      const action = row.getValue("action") as string;
      const cfg = getActionConfig(action);
      const Icon = cfg.icon;
      return (
        <div className="min-w-[140px]">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${cfg.color}`}>
            <Icon className="h-3.5 w-3.5 shrink-0" />
            {cfg.label}
          </span>
          <div className="text-[10px] text-slate-400 font-mono mt-1">{action}</div>
        </div>
      );
    },
  },
  {
    id: "entity",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Target & Detail" />,
    cell: ({ row }) => {
      const entityType = row.original.entity_type || "";
      const entityId = row.original.entity_id;
      const details = row.original.details || "";
      const Icon = getEntityIcon(entityType);
      const extraDetail = formatDetail(details);
      
      const { nama_peserta, jalur, jenjang, kelurahan } = row.original as any;

      return (
        <div className="max-w-[280px] space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Icon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="text-sm font-semibold text-slate-700 capitalize">{entityType || "—"}</span>
            {entityId > 0 && (
              <span className="text-[10px] font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                #{entityId}
              </span>
            )}
          </div>

          {/* Enriched Data for Peserta */}
          {entityType === "peserta" && (nama_peserta || jalur || jenjang) && (
            <div className="bg-slate-50 border border-slate-100 p-2 rounded-lg space-y-1.5">
              {nama_peserta && (
                <p className="text-xs font-bold text-slate-900 leading-tight">
                  {nama_peserta}
                </p>
              )}
              <div className="flex flex-wrap gap-1">
                {jalur && (
                  <Badge variant="outline" className="text-[9px] font-bold uppercase px-1.5 py-0 bg-white border-blue-100 text-blue-600">
                    {jalur}
                  </Badge>
                )}
                {jenjang && (
                  <Badge variant="outline" className="text-[9px] font-bold uppercase px-1.5 py-0 bg-white border-slate-200 text-slate-500">
                    {jenjang}
                  </Badge>
                )}
              </div>
              {kelurahan && (
                <p className="text-[10px] text-slate-400 font-medium italic">
                  Kel. {kelurahan}
                </p>
              )}
            </div>
          )}

          {extraDetail && extraDetail !== "—" && (
            <div
              className="text-[11px] text-slate-500 mt-1 leading-relaxed line-clamp-2 italic"
              title={extraDetail}
            >
              "{extraDetail}"
            </div>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "ip_address",
    header: ({ column }) => <DataTableColumnHeader column={column} title="IP / Device" />,
    cell: ({ row }) => {
      const ip = row.getValue("ip_address") as string;
      const ua = row.original.user_agent || "";
      const { browser, os } = parseDevice(ua);
      const isMobile = ua.includes("Mobile") || ua.includes("Android") || ua.includes("iPhone");
      const DevIcon = isMobile ? Smartphone : Monitor;
      return (
        <div className="min-w-[120px]">
          <div className="flex items-center gap-1.5">
            <Network className="h-3 w-3 text-slate-400 shrink-0" />
            <code className="text-xs text-slate-700 font-mono">
              {ip || "—"}
            </code>
          </div>
          <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500">
            <DevIcon className="h-3 w-3 shrink-0" />
            {browser} · {os}
          </div>
        </div>
      );
    },
  },
];
