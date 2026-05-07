"use client";

import { useState, useEffect } from "react";
export const dynamic = 'force-dynamic';
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export default function ResetPasswordPage() {
  const params = useParams();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);
  const [isValidToken, setIsValidToken] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Verify token first
  useEffect(() => {
    const verifyToken = async () => {
      try {
        const token = params.token;
        const response = await fetch(`${API_URL}/api/v1/verify-reset-token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });

        if (response.ok) {
          setIsValidToken(true);
        } else {
          setMessage({
            type: "error",
            text: "Link reset password tidak valid atau sudah kadaluarsa. Silakan minta link baru.",
          });
        }
      } catch (error) {
        console.error("Error:", error);
        setMessage({ type: "error", text: "Gagal memverifikasi token" });
      } finally {
        setIsVerifying(false);
      }
    };

    verifyToken();
  }, [params.token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validasi password
    if (password.length < 6) {
      setMessage({ type: "error", text: "Password minimal 6 karakter" });
      return;
    }

    if (password !== confirmPassword) {
      setMessage({ type: "error", text: "Password dan konfirmasi password tidak cocok" });
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`${API_URL}/api/v1/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: params.token,
          password,
          password_confirmation: confirmPassword,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        setMessage({
          type: "success",
          text: "Password berhasil direset! Silakan login dengan password baru.",
        });
        setTimeout(() => {
          router.push("/auth/login");
        }, 3000);
      } else {
        setMessage({ type: "error", text: result.message || "Gagal mereset password" });
      }
    } catch (error) {
      console.error("Error:", error);
      setMessage({ type: "error", text: "Gagal menghubungi server" });
    } finally {
      setIsLoading(false);
    }
  };

  if (isVerifying) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background via-primary/[0.03] to-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Memverifikasi link...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-primary/[0.03] to-background flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary mb-2">SPMB Batam</h1>
          <p className="text-muted-foreground">Sistem Penerimaan Murid Baru</p>
        </div>

        {/* Card */}
        <div className="glass shadow-2xl rounded-2xl p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary mb-4">
              <span className="text-3xl block">🔑</span>
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Reset Password</h2>
            <p className="text-sm text-muted-foreground">Masukkan password baru Anda</p>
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

          {isValidToken ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Password Baru *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-input rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent bg-background"
                  placeholder="Minimal 6 karakter"
                  required
                  minLength={6}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Konfirmasi Password *
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-input rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent bg-background"
                  placeholder="Ulangi password baru"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-primary text-primary-foreground py-3 px-4 rounded-lg hover:bg-primary/90 disabled:opacity-50 font-semibold transition-colors"
              >
                {isLoading ? "Memproses..." : "Reset Password"}
              </button>
            </form>
          ) : (
            <div className="text-center">
              <p className="text-muted-foreground mb-4">Link reset tidak valid atau sudah kadaluarsa.</p>
              <Link
                href="/auth/forgot-password"
                className="inline-block bg-primary text-primary-foreground py-2 px-6 rounded-lg hover:bg-primary/90 transition-colors"
              >
                Minta Link Baru
              </Link>
            </div>
          )}

          <div className="mt-6 text-center">
            <Link href="/auth/login" className="text-sm text-primary hover:text-primary/80">
              ← Kembali ke Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
