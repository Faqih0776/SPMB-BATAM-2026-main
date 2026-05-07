"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

// Use environment variable for API URL
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export default function ForgotPasswordPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [identifier, setIdentifier] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`${API_URL}/api/v1/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });

      const result = await response.json();

      if (response.ok) {
        setMessage({
          type: "success",
          text: "Link reset password telah dikirim ke Email / Nomor WA Anda. Silakan cek pesan masuk.",
        });
        setIdentifier("");
      } else {
        setMessage({ type: "error", text: result.message || "Gagal mengirim link reset password" });
      }
    } catch (error) {
      console.error("Error:", error);
      setMessage({ type: "error", text: "Gagal menghubungi server" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-primary/[0.03] to-background flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary mb-2">SPMB Batam</h1>
          <p className="text-muted-foreground">Sistem Murid Baru</p>
        </div>

        {/* Card */}
        <div className="glass rounded-2xl p-8 shadow-2xl">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary mb-4">
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 5-5h5" />
                <path d="M12 11a1 1 0 0 1 1v1" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Lupa Password?</h2>
            <p className="text-sm text-muted-foreground">
              Masukkan Email atau Nomor HP Anda untuk menerima reset token
            </p>
          </div>

          {message && (
            <div
              className={`p-4 rounded-lg mb-6 ${message.type === "success"
                ? "bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
                }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Email / Nomor HP Terdaftar *
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full px-4 py-3 border border-input rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent bg-background"
                placeholder="misal: contoh@email.com atau 0812345678"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-primary text-primary-foreground py-3 px-4 rounded-lg hover:bg-primary/90 disabled:opacity-50 font-semibold transition-colors"
            >
              {isLoading ? "Mengirim..." : "Kirim Link Reset"}
            </button>
          </form>

          <div className="mt-6 text-center space-y-2">
            <Link href="/auth/login" className="block text-sm text-primary hover:text-primary/80">
              ← Kembali ke Login
            </Link>
            <p className="text-sm text-muted-foreground">
              Belum punya akun?{" "}
              <Link href="/auth/register" className="text-primary hover:text-primary/80 font-semibold">
                Daftar Sekarang
              </Link>
            </p>
          </div>
        </div>

        {/* Help Info */}
        <div className="mt-6 glass rounded-lg p-4 shadow-lg">
          <div className="flex items-start">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-primary/10 text-primary mr-3">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18h6" />
                <path d="M10 22l8-4" />
                <path d="M15 6v-1a1 1 0 1 1h4a1 1 0 1 1-1v4a1 1 0 1-1 1h4a1 1 0 1-1 1v4" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-card-foreground text-sm mb-1">Tips:</h3>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• Periksa folder spam/junk jika menggunakan Email</li>
                <li>• Link reset password berlaku 1 jam</li>
                <li>• Hubungi admin bila pesan WA atau Email tidak terkirim</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
