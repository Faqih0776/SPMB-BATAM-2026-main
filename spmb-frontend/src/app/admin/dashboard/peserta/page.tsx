"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";

interface Peserta {
  id: number;
  no_pendaftaran: string;
  nama: string;
  nik: string;
  jalur: string;
  sekolah_pilihan1: string;
  sekolah_pilihan2: string;
  status: string;
  status_data_diri: boolean;
  status_berkas: boolean;
  status_sekolah: boolean;
}

export default function PesertaPage() {
  const { token, isAuthenticated } = useAdminAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [pesertaList, setPesertaList] = useState<Peserta[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPeserta = async () => {
      if (!isAuthenticated || !token) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch("http://localhost:8080/api/v1/admin/peserta", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.ok) {
          const result = await response.json();
          setPesertaList(result.data || []);
        } else {
          setError("Gagal mengambil data peserta");
        }
      } catch (err) {
        console.error("Error:", err);
        setError("Gagal menghubungi server");
      } finally {
        setIsLoading(false);
      }
    };

    fetchPeserta();
  }, [isAuthenticated, token]);

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Silakan login terlebih dahulu</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Loading...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-destructive">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Data Peserta</h1>
      <div className="rounded-md border bg-white">
        <div className="p-4 border-b">
          <p className="text-sm text-muted-foreground">
            Total peserta: {pesertaList.length}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left p-3 text-sm font-medium">No Pendaftaran</th>
                <th className="text-left p-3 text-sm font-medium">Nama</th>
                <th className="text-left p-3 text-sm font-medium">NIK</th>
                <th className="text-left p-3 text-sm font-medium">Jalur</th>
                <th className="text-left p-3 text-sm font-medium">Sekolah 1</th>
                <th className="text-left p-3 text-sm font-medium">Sekolah 2</th>
                <th className="text-left p-3 text-sm font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {pesertaList.map((peserta) => (
                <tr key={peserta.id} className="border-b hover:bg-muted/50">
                  <td className="p-3 text-sm">{peserta.no_pendaftaran}</td>
                  <td className="p-3 text-sm">{peserta.nama}</td>
                  <td className="p-3 text-sm">{peserta.nik}</td>
                  <td className="p-3 text-sm">{peserta.jalur}</td>
                  <td className="p-3 text-sm">{peserta.sekolah_pilihan1}</td>
                  <td className="p-3 text-sm">{peserta.sekolah_pilihan2}</td>
                  <td className="p-3 text-sm">{peserta.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
