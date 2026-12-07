import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/breadcrumbs";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import { locations } from "@/lib/locations";
import { sitePath } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Explore Restaurant Locations in Qatar",
  description: "Browse KABHI food discovery pages for Doha, Lusail, and Al Wakrah. Check restaurant listings for current service areas.",
  alternates: { canonical: sitePath("/locations") },
};

export default function LocationsPage() {
  return (
    <div className="seo-page"><Header /><main className="seo-main">
      <section className="seo-hero"><div className="section-shell seo-hero-inner"><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Locations", href: "/locations" }]} /><div className="eyebrow"><span className="eyebrow-orb" /> FOOD, A LITTLE CLOSER</div><h1>Explore restaurant listings by area.</h1><p>Find location-specific discovery pages and check each restaurant for its current service area and delivery availability.</p></div></section>
      <section className="section-shell topic-grid-section"><div className="topic-grid">{locations.map((location) => <Link className="topic-card" href={`/location/${location.slug}`} key={location.slug}><span className="topic-card-arrow" aria-hidden="true">↗</span><h2>{location.name}</h2><p>{location.description}</p><span className="text-link">Explore {location.name} <span aria-hidden="true">→</span></span></Link>)}</div></section>
    </main><Footer /></div>
  );
}
