import type { Metadata } from "next";
import { HomePageClient } from "@/components/home/HomePageClient";
import { getAbsoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Portal Resmi SPMB Batam",
  description: "Portal resmi Sistem Penerimaan Murid Baru Kota Batam. Akses jadwal, panduan, jalur, pengumuman, FAQ, dan pencarian sekolah SD serta SMP.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Portal Resmi SPMB Batam",
    description: "Jadwal, panduan, jalur, pengumuman, FAQ, dan pencarian sekolah SD serta SMP di Kota Batam.",
    url: getAbsoluteUrl("/"),
  },
};

export default function Home() {
  return <HomePageClient />;
}

