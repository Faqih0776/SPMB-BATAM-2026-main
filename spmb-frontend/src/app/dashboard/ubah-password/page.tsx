"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  KeyRound,
  Lock,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";

const passwordSchema = z.object({
  current_password: z.string().min(1, "Password saat ini harus diisi"),
  new_password: z.string().min(6, "Password baru minimal 6 karakter"),
  new_password_confirmation: z.string().min(1, "Konfirmasi password harus diisi"),
}).refine((data) => data.new_password === data.new_password_confirmation, {
  message: "Konfirmasi password tidak cocok",
  path: ["new_password_confirmation"],
});

type PasswordForm = z.infer<typeof passwordSchema>;

export default function UbahPasswordPage() {
  const { token, isAuthenticated } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  const onSubmit = async (data: PasswordForm) => {
    setIsLoading(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/api/v1/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (response.ok) {
        setSuccessMessage("Password berhasil diubah!");
        reset();
      } else {
        setErrorMessage(result.message || "Gagal mengubah password");
      }
    } catch (error) {
      console.error("Error:", error);
      setErrorMessage("Gagal menghubungi server");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto pb-12">
      {/* Header */}
      <div className="mb-8 relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-800 to-slate-900 p-8 text-white shadow-xl">
        <div className="relative z-10 flex items-center gap-4">
          <div className="p-3 bg-white/10 rounded-xl backdrop-blur-md">
            <KeyRound className="h-8 w-8 text-blue-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Ubah Password</h1>
            <p className="text-slate-400">Jaga keamanan akun Anda dengan mengganti password secara berkala.</p>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl"></div>
      </div>

      <div className="grid gap-6">
        {/* Security Info */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-[24px] p-6 flex flex-col sm:flex-row gap-4 items-start">
          <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg shrink-0 text-blue-600 dark:text-blue-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-blue-900 dark:text-blue-100 mb-1">Tips Keamanan</h3>
            <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-1 list-disc list-inside">
              <li>Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.</li>
              <li>Hindari menggunakan data pribadi seperti tanggal lahir.</li>
              <li>Jangan berikan password Anda kepada siapapun.</li>
            </ul>
          </div>
        </div>

        {/* Change Password Form */}
        <div className="bg-white dark:bg-slate-900 rounded-[24px] p-8 shadow-sm border border-slate-100 dark:border-slate-800">
          {successMessage && (
            <div className="mb-6 bg-green-50 text-green-700 p-4 rounded-xl flex items-center gap-3 border border-green-200">
              <CheckCircle2 className="h-5 w-5" />
              <p className="font-medium">{successMessage}</p>
            </div>
          )}

          {errorMessage && (
            <div className="mb-6 bg-red-50 text-red-700 p-4 rounded-xl flex items-center gap-3 border border-red-200">
              <AlertCircle className="h-5 w-5" />
              <p className="font-medium">{errorMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Password Saat Ini</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  {...register("current_password")}
                  className="w-full pl-10 pr-4 py-3 bg-slate-100 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
                  placeholder="Masukkan password lama"
                />
              </div>
              {errors.current_password && (
                <p className="text-red-500 text-xs mt-1 ml-1">{errors.current_password.message}</p>
              )}
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Password Baru</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    {...register("new_password")}
                    className="w-full pl-10 pr-4 py-3 bg-slate-100 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
                    placeholder="Minimal 6 karakter"
                  />
                </div>
                {errors.new_password && (
                  <p className="text-red-500 text-xs mt-1 ml-1">{errors.new_password.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Konfirmasi Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    {...register("new_password_confirmation")}
                    className="w-full pl-10 pr-4 py-3 bg-slate-100 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
                    placeholder="Ulangi password baru"
                  />
                </div>
                {errors.new_password_confirmation && (
                  <p className="text-red-500 text-xs mt-1 ml-1">{errors.new_password_confirmation.message}</p>
                )}
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                disabled={isLoading}
                className="bg-slate-900 hover:bg-slate-800 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-slate-900/20 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    Simpan Perubahan
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
