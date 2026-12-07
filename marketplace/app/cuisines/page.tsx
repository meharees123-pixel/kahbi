import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/breadcrumbs";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import { cuisines } from "@/lib/cuisines";
import { sitePath } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Explore Food Cuisines in Qatar",
  description: "Browse KABHI food discovery pages for Arabic, Indian, South Indian, biryani, grill, pizza, burgers, and healthy meals in Qatar.",
  alternates: { canonical: sitePath("/cuisines") },
};

export default function CuisinesPage() {
  return (
    <div className="seo-page"><Header /><main className="seo-main">
      <section className="seo-hero"><div className="section-shell seo-hero-inner"><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Cuisines", href: "/cuisines" }]} /><div className="eyebrow"><span className="eyebrow-orb" /> FIND YOUR FLAVOUR</div><h1>Explore food by craving.</h1><p>Browse cuisine and dish discovery pages. Restaurant listings, menus, and availability depend on current marketplace data.</p></div></section>
      <section className="section-shell topic-grid-section"><div className="topic-grid">{cuisines.map((cuisine) => <Link className="topic-card" href={`/cuisine/${cuisine.slug}`} key={cuisine.slug}><span className="topic-card-arrow" aria-hidden="true">↗</span><h2>{cuisine.name}</h2><p>{cuisine.description}</p><span className="text-link">Explore {cuisine.name.toLowerCase()} <span aria-hidden="true">→</span></span></Link>)}</div></section>
    </main><Footer /></div>
  );
}
