import { redirect } from "next/navigation";

// Halaman lama /super/aduan dialihkan ke /super/pengaduan
export default function AduanRedirectPage() {
  redirect("/admin/dashboard/super/pengaduan");
}
