"use client";

import { Badge } from "@/components/ui/badge";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Clock, RefreshCw, CheckCircle, MessageSquare, Send, Trash } from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";
import { getApiUrl } from "@/lib/api";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export interface Complaint {
    id: number;
    nik: string;
    nama: string;
    email: string | null;
    no_hp: string;
    pengaduan: string;
    status: number;
    balasan: string;
    admin_name?: string;
    created_at: string;
}

export const columns: ColumnDef<Complaint>[] = [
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
    },
    {
        accessorKey: "id",
        header: ({ column }) => <DataTableColumnHeader column={column} title="#" />,
        cell: ({ row }) => <div className="text-slate-600 font-bold text-xs">{row.index + 1}</div>,
        enableSorting: false,
    },
    {
        accessorKey: "nama",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Pelapor" />,
        cell: ({ row }) => (
            <div>
                <p className="font-bold text-slate-900">{row.getValue("nama")}</p>
                <p className="text-[10px] text-slate-700 font-bold">NIK: {row.original.nik}</p>
                <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-[10px] text-slate-600 font-medium">{row.original.email || "-"}</p>
                    <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                    <p className="text-[10px] text-slate-600 font-medium">{row.original.no_hp}</p>
                </div>
            </div>
        ),
    },
    {
        accessorKey: "pengaduan",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Isi & Balasan" />,
        cell: ({ row }) => {
            const pesan = row.getValue("pengaduan") as string;
            const balasan = row.original.balasan;
            const admin = row.original.admin_name;
            return (
                <div className="max-w-xs space-y-2">
                    <div className="text-slate-600">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mb-0.5">Laporan:</p>
                        <div
                            className="text-xs leading-relaxed line-clamp-2"
                            title={pesan}
                        >
                            {pesan}
                        </div>
                    </div>
                    {balasan && (
                        <div className="bg-teal-50 border-l-2 border-teal-500 p-2 rounded-r-md">
                            <div className="flex justify-between items-center mb-0.5">
                                <p className="text-[10px] font-bold text-teal-600 uppercase tracking-tight">Balasan:</p>
                                {admin && <p className="text-[9px] text-teal-500 italic">Oleh: {admin}</p>}
                            </div>
                            <div className="text-[11px] text-teal-700 leading-tight line-clamp-2 italic">{balasan}</div>
                        </div>
                    )}
                </div>
            );
        },
    },
    {
        accessorKey: "status",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
        cell: ({ row }) => {
            const statusVal = row.getValue("status") as number;
            const map: Record<number, { label: string; cls: string; icon: React.ReactNode }> = {
                0: { label: "Dalam Verifikasi", cls: "bg-amber-50 text-amber-700 border-amber-200", icon: <Clock className="h-3 w-3" /> },
                1: { label: "Diproses", cls: "bg-blue-50 text-blue-700 border-blue-300", icon: <RefreshCw className="h-3 w-3" /> },
                2: { label: "Selesai", cls: "bg-emerald-50 text-emerald-700 border-emerald-300", icon: <CheckCircle className="h-3 w-3" /> },
            };
            const s = map[statusVal] ?? { label: "Lainnya", cls: "bg-slate-100 text-slate-600 border-slate-300", icon: null };
            return (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${s.cls}`}>
                    {s.icon}{s.label}
                </span>
            );
        },
    },
    {
        accessorKey: "created_at",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Tanggal" />,
        cell: ({ row }) => (
            <div className="text-xs font-medium text-slate-500">
                {new Date(row.getValue("created_at")).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                })}
            </div>
        ),
    },
    {
        id: "actions",
        header: "Aksi",
        cell: ({ row }) => <RowActions row={row} />,
    },
];

function RowActions({ row }: { row: any }) {
    const data = row.original as Complaint;
    const [isUpdating, setIsUpdating] = useState(false);
    const [showReply, setShowReply] = useState(false);
    const [balasan, setBalasan] = useState(data.balasan || "");

    const handleUpdate = async (newStatus: number) => {
        const token = localStorage.getItem('admin_token');
        if (!token) return;
        setIsUpdating(true);
        try {
            const res = await fetch(getApiUrl(`/api/v1/admin/super/aduan/${data.id}`), {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ status: newStatus, balasan: balasan }),
            });
            if (res.ok) {
                toast.success("Aduan berhasil diperbarui");
                // Use a proper state management Refresh instead of reload if possible, 
                // but for now keeping it simple as per original
                window.location.reload();
            } else {
                toast.error("Gagal memperbarui aduan");
            }
        } catch (e) {
            console.error(e);
            toast.error("Kesalahan koneksi");
        } finally {
            setIsUpdating(false);
            setShowReply(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm("Apakah Anda yakin ingin menghapus aduan ini?")) return;
        const token = localStorage.getItem('admin_token');
        if (!token) return;
        setIsUpdating(true);
        try {
            const res = await fetch(getApiUrl(`/api/v1/admin/super/aduan/${data.id}`), {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            if (res.ok) {
                toast.success("Aduan berhasil dihapus");
                window.location.reload();
            } else {
                toast.error("Gagal menghapus aduan");
            }
        } catch (e) {
            console.error(e);
            toast.error("Kesalahan koneksi");
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        <div className="flex flex-col gap-2 min-w-[140px]">
            {!showReply ? (
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setShowReply(true)}
                        className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-teal-600 hover:text-white transition-all shadow-sm border border-slate-100 flex items-center gap-1.5 px-2"
                        title="Balas/Detail"
                    >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span className="text-[10px] font-bold uppercase">Balas</span>
                    </button>
                    {data.status < 2 && (
                        <button
                            disabled={isUpdating}
                            onClick={() => handleUpdate(2)}
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-all shadow-sm border border-emerald-100 flex items-center gap-1.5 px-2"
                            title="Selesaikan"
                        >
                            <CheckCircle className="h-3.5 w-3.5" />
                            <span className="text-[10px] font-bold uppercase">Selesai</span>
                        </button>
                    )}
                    <button
                        disabled={isUpdating}
                        onClick={handleDelete}
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-all shadow-sm border border-red-100 flex items-center gap-1.5 px-2"
                        title="Hapus"
                    >
                        <Trash className="h-3.5 w-3.5" />
                        <span className="text-[10px] font-bold uppercase">Hapus</span>
                    </button>
                </div>
            ) : (
                <div className="bg-slate-100 p-2 rounded-lg border border-slate-300 animate-in fade-in zoom-in duration-200">
                    <textarea
                        className="w-full p-2 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-teal-500 mb-2"
                        placeholder="Tulis balasan..."
                        rows={3}
                        value={balasan}
                        onChange={(e) => setBalasan(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                        <button
                            onClick={() => setShowReply(false)}
                            className="px-2 py-1 text-[9px] font-bold uppercase text-slate-500 hover:text-slate-700"
                        >
                            Batal
                        </button>
                        <button
                            onClick={() => handleUpdate(data.status === 0 ? 1 : data.status)}
                            disabled={isUpdating}
                            className="px-2 py-1 bg-teal-600 text-white rounded text-[9px] font-bold uppercase flex items-center gap-1 shadow-sm"
                        >
                            {isUpdating ? <RefreshCw className="h-2.5 w-2.5 animate-spin" /> : <Send className="h-2.5 w-2.5" />}
                            Simpan
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
