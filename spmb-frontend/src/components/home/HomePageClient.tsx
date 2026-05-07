"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { TechNavbar } from "@/components/home/tech/TechNavbar";
import { TechHero } from "@/components/home/tech/TechHero";
import { TechSelectionCards } from "@/components/home/tech/TechSelectionCards";
import { TechRequirements } from "@/components/home/tech/TechRequirements";
import { TechMapSection } from "@/components/home/tech/TechMapSection";
import { TechTimeline } from "@/components/home/tech/TechTimeline";
import { TechFAQ } from "@/components/home/tech/TechFAQ";
import { TechCTA } from "@/components/home/tech/TechCTA";
import { TechFooter } from "@/components/home/tech/TechFooter";
import { TechDownloadSection } from "@/components/home/tech/TechDownloadSection";
import { GreetingVideoModal } from "@/components/home/GreetingVideoModal";

function HomeContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q");

  return (
    <div className="min-h-screen bg-white font-sans text-slate-900 transition-colors duration-300">
      <GreetingVideoModal />
      <TechNavbar />

      <main className="relative isolate z-0">
        {/* Hero Section with Floating Search */}
        <TechHero />
        
        {/* Stats Cards Section */}
        <TechSelectionCards />

        {/* Ease, Fast, Transparent Features Section */}
        <TechRequirements />

        {/* Detailed Info Sections (Timeline, Map, etc) */}
        <div className="bg-slate-50/50">
          <TechTimeline />
          <TechMapSection initialQuery={query} />
          <TechDownloadSection />
          <TechFAQ />
          <TechCTA />
        </div>
      </main>

      <TechFooter />
    </div>
  );
}

export function HomePageClient() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <HomeContent />
    </Suspense>
  );
}
