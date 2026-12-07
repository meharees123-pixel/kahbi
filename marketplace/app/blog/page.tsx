import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/breadcrumbs";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import { blogArticles } from "@/lib/blog";
import { sitePath } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Food, Restaurants & AI — KABHI Journal",
  description: "Original guides to food discovery in Qatar, restaurant menus and marketing, and useful applications of AI in food.",
  alternates: { canonical: sitePath("/blog") },
};

export default function BlogIndexPage() {
  return (
    <div className="seo-page"><Header /><main className="seo-main">
      <section className="seo-hero"><div className="section-shell seo-hero-inner"><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Journal", href: "/blog" }]} /><div className="eyebrow"><span className="eyebrow-orb" /> NOTES FROM KABHI</div><h1>Good food for thought.</h1><p>Original, practical notes on discovering food, running restaurants, and building a more thoughtful food marketplace.</p></div></section>
      <section className="section-shell topic-grid-section"><div className="blog-grid">{blogArticles.map((article) => <article className="blog-card" key={article.slug}><span className="blog-category">{article.category}</span><h2><Link href={`/blog/${article.slug}`}>{article.title}</Link></h2><p>{article.description}</p><Link className="text-link" href={`/blog/${article.slug}`}>Read article <span aria-hidden="true">↗</span></Link></article>)}</div></section>
    </main><Footer /></div>
  );
}
