import type { Metadata } from "next";
import "./globals.css";
import "./magic-bento.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { AdminAuthProvider } from "@/contexts/AdminAuthContext";
import { SystemSettingsProvider } from "@/contexts/SystemSettingsContext";
import { ThemeProvider } from "@/components/theme-provider";
import { MaintenanceGuard } from "@/components/common/MaintenanceGuard";
import { PDFInitializer } from "@/components/common/PDFInitializer";
import { Toaster } from "sonner";
import { getAbsoluteUrl, getSiteUrl, publicSiteLinks } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "SPMB Batam",
    template: "%s | SPMB Batam",
  },
  description: "Portal resmi Sistem Penerimaan Murid Baru Kota Batam untuk SD dan SMP, lengkap dengan jadwal, panduan, jalur, pengumuman, dan pencarian sekolah.",
  keywords: [
    "SPMB Batam",
    "PPDB Batam",
    "penerimaan murid baru Batam",
    "sekolah dasar Batam",
    "SMP Batam",
    "jadwal SPMB Batam",
    "jalur SPMB Batam",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "SPMB Batam",
    description: "Portal resmi Sistem Penerimaan Murid Baru Kota Batam untuk SD dan SMP.",
    url: getAbsoluteUrl("/"),
    siteName: "SPMB Batam",
    locale: "id_ID",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SPMB Batam",
    description: "Portal resmi Sistem Penerimaan Murid Baru Kota Batam untuk SD dan SMP.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  category: "education",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "SPMB Batam",
    url: getAbsoluteUrl("/"),
    inLanguage: "id-ID",
    potentialAction: {
      "@type": "SearchAction",
      target: `${getAbsoluteUrl("/cari")}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "GovernmentOrganization",
    name: "SPMB Batam",
    url: getAbsoluteUrl("/"),
    sameAs: [],
  };

  const navigationJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: publicSiteLinks.map((item, index) => ({
      "@type": "SiteNavigationElement",
      position: index + 1,
      name: item.name,
      url: getAbsoluteUrl(item.path),
    })),
  };

  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-25..0" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(navigationJsonLd) }} />
      </head>
      <body className="font-sans antialiased">
        <PDFInitializer />
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <SystemSettingsProvider>
            <AuthProvider>
              <AdminAuthProvider>
                <MaintenanceGuard>{children}</MaintenanceGuard>
              </AdminAuthProvider>
            </AuthProvider>
          </SystemSettingsProvider>
        </ThemeProvider>
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
