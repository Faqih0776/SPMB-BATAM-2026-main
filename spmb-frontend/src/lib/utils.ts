import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function calculateAge(birthDate: string): number {
  const birth = new Date(birthDate)
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const monthDiff = today.getMonth() - birth.getMonth()
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--
  }
  
  return age
}

export function calculateAgeAt(
  birthDate: string,
  cutoffDate?: string,
): { years: number; totalMonths: number } {
  const birth = new Date(birthDate)
  const cutoff = cutoffDate ? new Date(cutoffDate) : new Date()
  let totalMonths =
    (cutoff.getFullYear() - birth.getFullYear()) * 12 +
    (cutoff.getMonth() - birth.getMonth())
  if (cutoff.getDate() < birth.getDate()) {
    totalMonths -= 1
  }
  if (totalMonths < 0) totalMonths = 0
  return { years: Math.floor(totalMonths / 12), totalMonths }
}

/**
 * Normalize nomor HP/WhatsApp ke format internasional (62...)
 * Terima format: 08xx, 62 8xx, atau 8xx
 * Return format: 628xxxx... (tanpa spasi)
 */
export function normalizePhoneNumber(phone: string): string {
  if (!phone) return ""

  // Hapus semua karakter non-digit
  let clean = phone.replace(/\D/g, "")

  // Jika kosong setelah di-clean
  if (!clean) return ""

  // Jika dimulai dengan 0, ganti dengan 62
  if (clean.startsWith("0")) {
    clean = "62" + clean.slice(1)
  }
  // Jika dimulai dengan 62, sudah benar
  else if (!clean.startsWith("62")) {
    // Assume angka 8 atau lainnya adalah nomor lokal tanpa 0, prepend 62
    clean = "62" + clean
  }

  return clean
}

/**
 * Format nomor HP untuk display (dari format 628xxx ke 08xx)
 * Digunakan untuk menampilkan di UI agar lebih familiar bagi user Indonesia
 */
export function formatPhoneForDisplay(phone: string): string {
  if (!phone) return ""

  const clean = phone.replace(/\D/g, "")

  // Jika dimulai dengan 62, ganti dengan 0
  if (clean.startsWith("62")) {
    return "0" + clean.slice(2)
  }

  return clean
}
