"use client";

import { useState, useEffect, useRef } from "react";
import { AdminLayout } from "@/components/admin/admin-layout";
import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { getApiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, RefreshCw, Mail, Tablet as Smartphone, Zap, ZapOff } from "lucide-react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface UnverifiedUser {
    id: number;
    nik: string;
    email: string;
    phone: string;
    jenjang: string;
    created_at: string;
    account_verification_status: string;
    account_verification_reason?: string | null;
}

export default function UnverifiedOTPPage() {
    const [users, setUsers] = useState<UnverifiedUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [actionStatus, setActionStatus] = useState<"verified" | "rejected">("verified");
    const [rejectReason, setRejectReason] = useState("");
    const [isBulkVerifying, setIsBulkVerifying] = useState(false);
    const [autoVerify, setAutoVerify] = useState(false);
    const [autoVerifyLoading, setAutoVerifyLoading] = useState(false);
    const pollRef = useRef<NodeJS.Timeout | null>(null);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem("admin_token");
            const res = await fetch(getApiUrl("/api/v1/admin/super/account-verifications/pending"), {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await res.json();
            if (data.status) {
                setUsers(data.data || []);
            } else {
                toast.error(data.message || "Gagal mengambil data");
            }
        } catch (error) {
            console.error(error);
            toast.error("Terjadi kesalahan koneksi");
        } finally {
            setLoading(false);
        }
    };

    const fetchAutoVerifySetting = async () => {
        try {
            const token = localStorage.getItem("admin_token");
            const res = await fetch(getApiUrl("/api/v1/admin/super/settings"), {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (data.status && data.data) {
                setAutoVerify(!!data.data.auto_verify_account);
            }
        } catch (_) {}
    };

    const toggleAutoVerify = async () => {
        setAutoVerifyLoading(true);
        try {
            const token = localStorage.getItem("admin_token");
            const newVal = !autoVerify;
            const res = await fetch(getApiUrl("/api/v1/admin/super/settings"), {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ auto_verify_account: newVal }),
            });
            const data = await res.json();
            if (data.status) {
                setAutoVerify(newVal);
                toast.success(
                    newVal
                        ? "Auto-verifikasi AKTIF — peserta baru akan otomatis terverifikasi setelah 2 detik"
                        : "Auto-verifikasi NONAKTIF"
                );
            } else {
                toast.error(data.message || "Gagal mengubah pengaturan");
            }
        } catch (_) {
            toast.error("Terjadi kesalahan koneksi");
        } finally {
            setAutoVerifyLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
        fetchAutoVerifySetting();
    }, []);

    // Poll setiap 5 detik ketika auto-verify aktif untuk refresh daftar
    useEffect(() => {
        if (autoVerify) {
            pollRef.current = setInterval(() => {
                fetchUsers();
            }, 5000);
        } else {
            if (pollRef.current) {
                clearInterval(pollRef.current);
                pollRef.current = null;
            }
        }
        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
        };
    }, [autoVerify]);

    const handleBulkVerify = async () => {
        if (selectedIds.length === 0) return;
        if (actionStatus === "rejected" && !rejectReason.trim()) {
            toast.error("Alasan penolakan wajib diisi");
            return;
        }

        setIsBulkVerifying(true);
        try {
            const token = localStorage.getItem("admin_token");
            const res = await fetch(getApiUrl("/api/v1/admin/super/account-verifications/bulk-update"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    ids: selectedIds,
                    status: actionStatus,
                    reason: actionStatus === "rejected" ? rejectReason : undefined,
                }),
            });

            const data = await res.json();
            if (data.status) {
                toast.success(data.message || "Berhasil memverifikasi peserta");
                setSelectedIds([]);
                setRejectReason("");
                fetchUsers();
            } else {
                toast.error(data.message || "Gagal memverifikasi");
            }
        } catch (error) {
            toast.error("Terjadi kesalahan koneksi");
        } finally {
            setIsBulkVerifying(false);
            setIsConfirmOpen(false);
        }
    };

    const columns = [
        {
            id: "select",
            header: ({ table }: any) => (
                <input
                    type="checkbox"
                    onChange={(e) => {
                        if (e.target.checked) {
                            setSelectedIds(users.map((u) => u.id));
                        } else {
                            setSelectedIds([]);
                        }
                    }}
                    checked={selectedIds.length === users.length && users.length > 0}
                    className="rounded border-gray-300"
                />
            ),
            cell: ({ row }: any) => (
                <input
                    type="checkbox"
                    checked={selectedIds.includes(row.original.id)}
                    onChange={(e) => {
                        if (e.target.checked) {
                            setSelectedIds([...selectedIds, row.original.id]);
                        } else {
                            setSelectedIds(selectedIds.filter((id) => id !== row.original.id));
                        }
                    }}
                    className="rounded border-gray-300"
                />
            ),
        },
        {
            accessorKey: "nik",
            header: "NIK",
        },
        {
            accessorKey: "email",
            header: "Email",
            cell: ({ row }: any) => (
                <div className="flex items-center gap-2">
                    <Mail className="w-3 h-3 text-slate-400" />
                    <span>{row.original.email}</span>
                </div>
            )
        },
        {
            accessorKey: "phone",
            header: "No. HP",
            cell: ({ row }: any) => (
                <div className="flex items-center gap-2">
                    <Smartphone className="w-3 h-3 text-slate-400" />
                    <span>{row.original.phone}</span>
                </div>
            )
        },
        {
            accessorKey: "jenjang",
            header: "Jenjang",
            cell: ({ row }: any) => (
                <Badge variant={row.original.jenjang === "SD" ? "default" : "secondary"}>
                    {row.original.jenjang}
                </Badge>
            ),
        },
        {
            accessorKey: "created_at",
            header: "Tgl Daftar",
            cell: ({ row }: any) => new Date(row.original.created_at).toLocaleString("id-ID"),
        },
        {
            id: "actions",
            header: "Aksi",
            cell: ({ row }: any) => (
                <Button
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-2 hover:bg-green-50 hover:text-green-600 hover:border-green-200"
                    onClick={() => {
                        setSelectedIds([row.original.id]);
                        setIsConfirmOpen(true);
                    }}
                >
                    <CheckCircle2 className="w-4 h-4" />
                    Setujui Akun
                </Button>
            ),
        },
    ];

    return (
        <AdminLayout
            title="Verifikasi Akun Peserta"
            description="Daftar peserta yang masih menunggu verifikasi akun internal"
        >
            <div className="space-y-4">
                {/* Auto-verify Banner */}
                <div className={`flex items-center justify-between rounded-xl border px-4 py-3 ${autoVerify ? "bg-green-50 border-green-200" : "bg-slate-50 border-slate-200"}`}>
                    <div className="flex items-center gap-3">
                        {autoVerify ? (
                            <Zap className="w-5 h-5 text-green-600" />
                        ) : (
                            <ZapOff className="w-5 h-5 text-slate-400" />
                        )}
                        <div>
                            <div className={`font-semibold text-sm ${autoVerify ? "text-green-800" : "text-slate-600"}`}>
                                Auto-Verifikasi Akun {autoVerify ? "AKTIF" : "NONAKTIF"}
                            </div>
                            <div className="text-xs text-slate-500">
                                {autoVerify
                                    ? "Peserta yang baru mendaftar akan otomatis terverifikasi setelah 2 detik. Daftar diperbarui setiap 5 detik."
                                    : "Aktifkan untuk memverifikasi akun peserta baru secara otomatis setelah 2 detik."}
                            </div>
                        </div>
                    </div>
                    <Button
                        size="sm"
                        variant={autoVerify ? "default" : "outline"}
                        className={autoVerify ? "bg-green-600 hover:bg-green-700 text-white" : ""}
                        onClick={toggleAutoVerify}
                        disabled={autoVerifyLoading}
                    >
                        {autoVerifyLoading ? (
                            <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                        ) : autoVerify ? (
                            <ZapOff className="w-4 h-4 mr-2" />
                        ) : (
                            <Zap className="w-4 h-4 mr-2" />
                        )}
                        {autoVerify ? "Matikan" : "Aktifkan"}
                    </Button>
                </div>

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={fetchUsers} disabled={loading}>
                            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                            Refresh
                        </Button>
                        {selectedIds.length > 0 && (
                            <Button
                                variant="default"
                                size="sm"
                                className="bg-green-600 hover:bg-green-700"
                                onClick={() => {
                                    setActionStatus("verified");
                                    setIsConfirmOpen(true);
                                }}
                            >
                                Setujui {selectedIds.length} Terpilih
                            </Button>
                        )}
                        {selectedIds.length > 0 && (
                            <Button
                                variant="outline"
                                size="sm"
                                className="border-rose-200 text-rose-600 hover:bg-rose-50"
                                onClick={() => {
                                    setActionStatus("rejected");
                                    setIsConfirmOpen(true);
                                }}
                            >
                                Tolak {selectedIds.length} Terpilih
                            </Button>
                        )}
                    </div>
                    <div className="text-sm text-slate-500">
                        Total: <strong>{users.length}</strong> peserta
                        {autoVerify && <span className="ml-2 text-green-600 font-medium">(auto-verifikasi aktif)</span>}
                    </div>
                </div>

                <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
                    <DataTable
                        columns={columns}
                        data={users}
                    />
                </div>
            </div>

            <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{actionStatus === "verified" ? "Konfirmasi Persetujuan Akun" : "Konfirmasi Penolakan Akun"}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {actionStatus === "verified"
                                ? "Peserta terpilih akan ditandai sebagai akun terverifikasi dan dapat melanjutkan pengisian data."
                                : "Peserta terpilih akan ditolak dan alasan penolakan akan tampil saat peserta login."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    {actionStatus === "rejected" && (
                        <textarea
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Tulis alasan penolakan akun"
                            className="w-full min-h-24 rounded-lg border border-slate-200 p-3 text-sm"
                        />
                    )}
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isBulkVerifying}>Batal</AlertDialogCancel>
                        <AlertDialogAction
                            className={actionStatus === "verified" ? "bg-green-600 hover:bg-green-700" : "bg-rose-600 hover:bg-rose-700"}
                            onClick={(e) => {
                                e.preventDefault();
                                handleBulkVerify();
                            }}
                            disabled={isBulkVerifying}
                        >
                            {isBulkVerifying ? "Memproses..." : actionStatus === "verified" ? "Ya, Setujui" : "Ya, Tolak"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </AdminLayout>
    );
}
