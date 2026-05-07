export const DEFAULT_SITE_URL = "https://spmb.batam.go.id";

export function getSiteUrl() {
  const rawValue = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || DEFAULT_SITE_URL;
  return rawValue.replace(/\/+$/, "");
}

export function getAbsoluteUrl(path = "") {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getSiteUrl()}${normalizedPath === "/" ? "" : normalizedPath}`;
}

export const publicSiteLinks = [
  { name: "Beranda", path: "/" },
  { name: "Jadwal", path: "/jadwal" },
  { name: "Panduan", path: "/panduan" },
  { name: "FAQ", path: "/faq" },
  { name: "Pengumuman", path: "/pengumuman" },
  { name: "Kontak", path: "/kontak" },
  { name: "Pencarian Sekolah", path: "/cari" },
  { name: "Juknis", path: "/juknis" },
  { name: "Kebijakan Privasi", path: "/privacy" },
  { name: "Syarat dan Ketentuan", path: "/terms" },
] as const;

