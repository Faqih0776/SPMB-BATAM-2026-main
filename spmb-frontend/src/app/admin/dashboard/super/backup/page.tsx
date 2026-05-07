"use client"

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Database, Download, Trash2, RefreshCw } from "lucide-react";

interface BackupFile {
  filename: string;
  size: number;
  created_at: string;
}

export const dynamic = "force-dynamic";

export default function SuperAdminBackup() {
  const { token, admin } = useAdminAuth();
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadBackups();
  }, [token]);

  const loadBackups = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/backups"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setBackups(data.data || []);
      } else {
        const errorText = await res.text();
        console.error("Error loading backups:", res.status, errorText);
        setMessage("Fitur backup belum tersedia di backend");
      }
    } catch (error) {
      console.error("Error loading backups:", error);
      setMessage("Gagal memuat data backup");
    } finally {
      setLoading(false);
    }
  };

  const createBackup = async () => {
    setProcessing(true);
    setMessage("");
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/backup"), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMessage(`✅ Backup created: ${data.data.filename}`);
        loadBackups();
      } else {
        const errorData = await res.json();
        setMessage(`❌ Failed to create backup: ${errorData.message || "Unknown error"}`);
      }
    } catch (error) {
      setMessage(`❌ Failed to create backup: ${error}`);
    } finally {
      setProcessing(false);
    }
  };

  const restoreBackup = async (filename: string) => {
    if (!confirm(`Restore from ${filename}?`)) return;
    setProcessing(true);
    try {
      const res = await fetch(getApiUrl("api/v1/admin/super/restore"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ filename }),
      });
      if (res.ok) {
        setMessage("✅ Database restored successfully");
      } else {
        const errorData = await res.json();
        setMessage(`❌ Failed to restore: ${errorData.message || "Unknown error"}`);
      }
    } catch (error) {
      setMessage(`❌ Failed to restore: ${error}`);
    } finally {
      setProcessing(false);
    }
  };

  const deleteBackup = async (filename: string) => {
    if (!confirm(`Delete ${filename}?`)) return;
    setProcessing(true);
    try {
      const res = await fetch(getApiUrl(`api/v1/admin/super/backups/${filename}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        loadBackups();
      } else {
        const errorData = await res.json();
        alert(`Failed to delete backup: ${errorData.message || "Unknown error"}`);
      }
    } catch (error) {
      alert(`Failed to delete backup: ${error}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = async (filename: string) => {
    try {
      const res = await fetch(getApiUrl(`api/v1/admin/super/backups/${filename}/download`), {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Download failed");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      alert(`Gagal mengunduh backup: ${error}`);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  return (
    <AdminLayout
      title="Backup & Restore"
      description="Kelola backup database sistem"
    >
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="p-6">
          {message && (
            <div
              className={`mb-6 p-4 rounded-lg ${message.includes("✅")
                ? "bg-green-50 text-green-800 border border-green-200"
                : "bg-red-50 text-red-800 border border-red-200"
                }`}
            >
              {message}
            </div>
          )}

          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold">Database Backup</h2>
            <button
              onClick={createBackup}
              disabled={processing}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
            >
              <Database className="mr-2 h-4 w-4" />
              {processing ? "Creating..." : "Create Backup"}
            </button>
          </div>

          {loading ? (
            <div className="p-12 text-center">
              <div className="flex flex-col items-center gap-4">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                <p className="text-sm text-muted-foreground">Loading backups...</p>
              </div>
            </div>
          ) : backups.length === 0 ? (
            <div className="p-12 text-center">
              <Database className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No backups available</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full">
                <thead className="bg-muted">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-medium">Filename</th>
                    <th className="px-6 py-3 text-left text-sm font-medium">Size</th>
                    <th className="px-6 py-3 text-left text-sm font-medium">Created</th>
                    <th className="px-6 py-3 text-left text-sm font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {backups.map((backup: BackupFile, idx: number) => (
                    <tr key={idx} className="hover:bg-muted/50">
                      <td className="px-6 py-4 text-sm font-medium">{backup.filename}</td>
                      <td className="px-6 py-4 text-sm">{formatFileSize(backup.size)}</td>
                      <td className="px-6 py-4 text-sm">
                        {new Date(backup.created_at).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex gap-2">
                          <button
                            onClick={() => restoreBackup(backup.filename)}
                            disabled={processing}
                            className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-blue-600 text-white hover:bg-blue-700 h-8 px-3"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Restore
                          </button>
                          <button
                            onClick={() => handleDownload(backup.filename)}
                            disabled={processing}
                            className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-green-600 text-white hover:bg-green-700 h-8 px-3"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </button>
                          <button
                            onClick={() => deleteBackup(backup.filename)}
                            disabled={processing}
                            className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-red-600 text-white hover:bg-red-700 h-8 px-3"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
