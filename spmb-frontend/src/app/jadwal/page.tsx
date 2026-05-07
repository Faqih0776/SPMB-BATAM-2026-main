import Link from "next/link"
import { Calendar, Clock, MapPin, GraduationCap } from "lucide-react"

export default function JadwalPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-primary/[0.03] to-background">
      {/* Header */}
      <div className="bg-gradient-to-br from-primary to-accent text-primary-foreground py-16">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl">
            <div className="flex items-center gap-3 mb-4">
              <Calendar className="h-8 w-8" />
              <h1 className="text-4xl md:text-5xl font-bold">Jadwal Seleksi</h1>
            </div>
            <p className="text-xl text-primary-foreground/90">
              Jadwal lengkap pendaftaran dan seleksi SPMB Kota Batam Tahun 2025/2026
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-6 py-12">
        <div className="max-w-4xl mx-auto space-y-8">

          {/* Gelombang 1 */}
          <div className="glass rounded-xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
                <span className="font-bold text-xl">1</span>
              </div>
              <div>
                <h2 className="text-2xl font-bold">Gelombang 1</h2>
                <p className="text-muted-foreground">Jalur Domisili & Afirmasi</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex gap-4 items-start p-4 bg-background/50 rounded-lg">
                <div className="flex-shrink-0 w-10 h-10 bg-success/10 rounded-lg flex items-center justify-center text-success">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Pendaftaran Online</h3>
                  <p className="text-sm text-muted-foreground">1 - 15 Juni 2025</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Daftar melalui website SPMB dan lengkapi semua berkas
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start p-4 bg-background/50 rounded-lg">
                <div className="flex-shrink-0 w-10 h-10 bg-warning/10 rounded-lg flex items-center justify-center text-warning">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Verifikasi Berkas</h3>
                  <p className="text-sm text-muted-foreground">16 - 20 Juni 2025</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Verifikasi dokumen di sekolah tujuan pilihan
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start p-4 bg-background/50 rounded-lg">
                <div className="flex-shrink-0 w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Pengumuman Hasil</h3>
                  <p className="text-sm text-muted-foreground">25 Juni 2025, Pukul 13:00 WIB</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Hasil seleksi diumumkan melalui website dan dashboard masing-masing
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Gelombang 2 */}
          <div className="glass rounded-xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-accent/10 rounded-lg flex items-center justify-center text-accent">
                <span className="font-bold text-xl">2</span>
              </div>
              <div>
                <h2 className="text-2xl font-bold">Gelombang 2</h2>
                <p className="text-muted-foreground">Jalur Mutasi & Prestasi</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex gap-4 items-start p-4 bg-background/50 rounded-lg">
                <div className="flex-shrink-0 w-10 h-10 bg-success/10 rounded-lg flex items-center justify-center text-success">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Pendaftaran Online</h3>
                  <p className="text-sm text-muted-foreground">20 Juni - 5 Juli 2025</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Daftar melalui website SPMB dan lengkapi semua berkas
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start p-4 bg-background/50 rounded-lg">
                <div className="flex-shrink-0 w-10 h-10 bg-warning/10 rounded-lg flex items-center justify-center text-warning">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Verifikasi Berkas</h3>
                  <p className="text-sm text-muted-foreground">6 - 10 Juli 2025</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Verifikasi dokumen di sekolah tujuan pilihan
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start p-4 bg-background/50 rounded-lg">
                <div className="flex-shrink-0 w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Pengumuman Hasil</h3>
                  <p className="text-sm text-muted-foreground">15 Juli 2025, Pukul 13:00 WIB</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Hasil seleksi diumumkan melalui website dan dashboard masing-masing
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Important Notes */}
          <div className="glass rounded-xl p-8 border-l-4 border-warning">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <span className="text-warning">⚠️</span>
              Catatan Penting
            </h3>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">•</span>
                <span>Pastikan semua dokumen lengkap dan valid sebelum mendaftar</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">•</span>
                <span>Perhatikan batas waktu pendaftaran setiap gelombang</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">•</span>
                <span>Hasil seleksi bersifat final dan tidak dapat diganggu gugat</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">•</span>
                <span>Hubungi sekolah tujuan untuk informasi lebih lanjut mengenai proses verifikasi</span>
              </li>
            </ul>
          </div>

          {/* CTA */}
          <div className="glass rounded-xl p-8 text-center">
            <h2 className="text-2xl font-bold mb-4">Siap Mendaftar?</h2>
            <p className="text-muted-foreground mb-6">
              Pilih gelombang yang sesuai dengan kualifikasi Anda
            </p>
            <Link
              href="/auth/register"
              className="inline-block bg-primary text-primary-foreground px-8 py-3 rounded-lg font-semibold hover:bg-primary/90 transition-colors"
            >
              Daftar Sekarang
            </Link>
          </div>

        </div>
      </div>
    </div>
  )
}
