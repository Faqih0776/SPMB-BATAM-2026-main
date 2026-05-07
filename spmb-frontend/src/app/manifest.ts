import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SPMB Batam",
    short_name: "SPMB Batam",
    description: "Portal resmi Sistem Penerimaan Murid Baru Kota Batam untuk SD dan SMP.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    lang: "id-ID",
  };
}

