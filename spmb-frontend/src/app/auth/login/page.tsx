"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  GraduationCap,
  Eye,
  EyeOff,
  Lock,
  AlertCircle,
  ArrowLeft,
  IdCard,
} from "lucide-react"
import { useSystemSettings } from "@/contexts/SystemSettingsContext"

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { login, isAuthenticated } = useAuth()
  const { settings } = useSystemSettings()

  const [nik, setNik] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [captchaData, setCaptchaData] = useState<{ id: string, image: string } | null>(null)
  const [captchaAnswer, setCaptchaAnswer] = useState("")
  const [captchaLoading, setCaptchaLoading] = useState(false)

  // Cek apakah diarahkan karena sesi expired
  const sessionExpired = searchParams.get("reason") === "session_expired"

  useEffect(() => {
    if (isAuthenticated) {
      router.push("/dashboard")
    }
  }, [isAuthenticated, router])

  useEffect(() => {
    if (settings?.enable_captcha) {
      fetchCaptcha()
    }
  }, [settings?.enable_captcha])

  const fetchCaptcha = async () => {
    setCaptchaLoading(true)
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/api/v1/info/captcha`)
      const data = await res.json()
      if (data.status) {
        setCaptchaData(data.data)
        setCaptchaAnswer("")
      }
    } catch (err) {
      console.error("Failed to fetch captcha", err)
    } finally {
      setCaptchaLoading(false)
    }
  }

  if (isAuthenticated) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      await login(nik, password, captchaData?.id, captchaAnswer)
      router.push("/dashboard")
    } catch (err: unknown) {
      if (settings?.enable_captcha) {
        fetchCaptcha()
      }
      const message =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } }; message?: string }).response?.data
            ?.message ||
          (err as { message?: string }).message
          : (err as { message?: string })?.message
      setError(message || "Login gagal. Periksa NIK dan password Anda.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 sm:p-8 bg-white dark:bg-slate-900">
      <div className="w-full max-w-[420px] mx-auto">
        {/* Header - satu baris untuk semua ukuran layar */}
        <div className="flex items-center justify-between mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Beranda
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center shadow-md shadow-emerald-500/20 overflow-hidden">
              {settings?.login_logo ? (
                <img src={settings.login_logo} alt="Logo" className="h-full w-full object-contain" />
              ) : (
                <GraduationCap className="h-5 w-5 text-white" />
              )}
            </div>
            <div className="text-left">
              <span className="block text-[10px] font-semibold tracking-wider uppercase text-emerald-600 dark:text-emerald-400 leading-tight">
                Sistem Penerimaan
              </span>
              <span className="block text-sm font-bold text-slate-800 dark:text-white leading-tight">
                {settings?.text_navbar || "SPMB Kota Batam"}
              </span>
            </div>
          </div>
        </div>

        {/* Card form - di tengah, enggak di pojok */}
        <Card className="border border-slate-300 dark:border-slate-700/80 shadow-xl shadow-slate-200/50 dark:shadow-none bg-white dark:bg-slate-800/95 rounded-2xl overflow-hidden">
          <CardHeader className="space-y-4 text-center pb-5 pt-8">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20 overflow-hidden">
              {settings?.login_logo ? (
                <img src={settings.login_logo} alt="Logo" className="h-full w-full object-contain" />
              ) : (
                <GraduationCap className="h-7 w-7 text-white" />
              )}
            </div>
            <div className="space-y-1.5">
              <CardTitle className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">
                Masuk ke akun
              </CardTitle>
              <CardDescription className="text-base text-slate-500 dark:text-slate-400">
                Gunakan NIK dan password yang terdaftar
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-5 px-6 sm:px-8 pb-6">
            {/* Banner sesi habis */}
            {sessionExpired && (
              <Alert className="border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/40 rounded-xl text-amber-800 dark:text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <AlertDescription className="text-sm font-medium">
                  Sesi Anda telah habis. Silakan login kembali.
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert className="border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 rounded-xl text-red-800 dark:text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <AlertDescription className="text-sm">{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="nik"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  NIK
                </Label>
                <div className="relative group">
                  <IdCard className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 pointer-events-none transition-colors" />
                  <Input
                    id="nik"
                    type="text"
                    inputMode="numeric"
                    value={nik}
                    onChange={(e) => setNik(e.target.value.replace(/\D/g, ""))}
                    maxLength={16}
                    className="h-12 pl-11 pr-4 text-base rounded-xl border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/80 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-emerald-500/25 focus-visible:border-emerald-500/50 transition-colors"
                    placeholder="16 digit NIK"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="password"
                    className="text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Password
                  </Label>
                  <Link
                    href="/auth/forgot-password"
                    className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                  >
                    Lupa password?
                  </Link>
                </div>
                <div className="relative group">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 pointer-events-none transition-colors" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    className="h-12 pl-11 pr-12 text-base rounded-xl border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/80 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-emerald-500/25 focus-visible:border-emerald-500/50 transition-colors"
                    placeholder="Masukkan password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {settings?.enable_captcha && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Verifikasi Keamanan
                    </Label>
                    <button
                      type="button"
                      onClick={fetchCaptcha}
                      disabled={captchaLoading}
                      className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium flex items-center gap-1"
                    >
                      <svg className={`h-3 w-3 ${captchaLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Ganti gambar
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="relative h-12 bg-slate-100 dark:bg-slate-900/50 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 flex items-center justify-center p-1">
                      {captchaLoading ? (
                        <div className="h-4 w-4 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
                      ) : captchaData?.image ? (
                        <img
                          src={captchaData.image}
                          alt="Captcha"
                          className="h-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400">Gagal load</span>
                      )}
                    </div>
                    <Input
                      type="text"
                      value={captchaAnswer}
                      onChange={(e) => setCaptchaAnswer(e.target.value)}
                      className="h-12 text-center text-lg font-bold tracking-widest rounded-xl border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/80 focus-visible:ring-emerald-500/25 placeholder:text-slate-300 placeholder:text-xs placeholder:font-normal placeholder:tracking-normal"
                      placeholder="Kode"
                      required={settings.enable_captcha}
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 text-base font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-900/15 hover:shadow-emerald-900/20 transition-all dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Memproses...
                  </span>
                ) : (
                  "Masuk"
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="flex flex-col gap-4 px-6 sm:px-8 pb-8 pt-0">
            <div className="text-center text-sm">
              <span className="text-slate-500 dark:text-slate-400">Belum punya akun? </span>
              <Link
                href="/auth/register"
                className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
              >
                Daftar sekarang
              </Link>
            </div>
          </CardFooter>
        </Card>

        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Butuh bantuan?{" "}
          <a
            href="tel:(0778)1234567"
            className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
          >
            (0778) 123-4567
          </a>
        </p>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin"></div></div>}>
      <LoginForm />
    </Suspense>
  )
}

export const dynamic = "force-dynamic"
