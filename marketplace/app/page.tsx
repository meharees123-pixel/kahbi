import type { Metadata } from "next";
import HomeExperience from "@/components/home-experience";
import { getMarketplaceStats } from "@/lib/marketplace-data";
import { SITE_URL, sitePath } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Food Ordering Reimagined with AI | KABHI",
  description:
    "Order smarter, discover local restaurants, and grow restaurant sales with KABHI's AI-powered food marketplace in Qatar.",
  alternates: { canonical: sitePath("/") },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "KABHI",
      url: SITE_URL,
      logo: sitePath("/icon.svg"),
      areaServed: { "@type": "Country", name: "Qatar" },
      sameAs: [],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "KABHI",
      url: SITE_URL,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en",
      potentialAction: {
        "@type": "SearchAction",
        target: sitePath("/explore?q={search_term_string}"),
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "WebApplication",
      name: "KABHI AI Food Marketplace",
      applicationCategory: "Food & Drink",
      operatingSystem: "Web",
      areaServed: { "@type": "Country", name: "Qatar" },
      description: "AI-powered food discovery and restaurant marketplace for Qatar.",
    },
  ],
};

export default async function HomePage() {
  const statsResult = await getMarketplaceStats();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <HomeExperience stats={statsResult.ok ? statsResult.data : null} />
    </>
  );
}
