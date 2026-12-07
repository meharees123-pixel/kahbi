import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/breadcrumbs";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import { blogArticles } from "@/lib/blog";

type Props = { params: Promise<{ slug: string }> };

function findArticle(slug: string) {
  return blogArticles.find((article) => article.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) return { title: "Article not found", robots: { index: false, follow: true } };
  return {
    title: article.title,
    description: article.description,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: { type: "article", title: article.title, description: article.description },
  };
}

export default async function BlogArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) notFound();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://kabhi.qa").replace(/\/+$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.description,
    articleSection: article.category,
    keywords: article.keywords.join(", "),
    mainEntityOfPage: `${siteUrl}/blog/${article.slug}`,
    publisher: { "@type": "Organization", name: "KABHI", url: siteUrl },
  };
  return (
    <div className="seo-page"><Header /><main className="seo-main">
      <section className="seo-hero"><div className="section-shell seo-hero-inner"><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Journal", href: "/blog" }, { name: article.title, href: `/blog/${article.slug}` }]} /><div className="eyebrow"><span className="eyebrow-orb" /> {article.category.toUpperCase()}</div><h1>{article.title}</h1><p>{article.description}</p></div></section>
      <article className="section-shell blog-article-content">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <p className="blog-article-intro">{article.intro}</p>
        {article.sections.map((section) => <section key={section.heading}><h2>{section.heading}</h2>{section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}{section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}</section>)}
        <p className="blog-article-footer">Explore the <Link href="/marketplace">KABHI marketplace</Link> or <Link href="/contact">contact our team</Link> to learn more.</p>
      </article>
    </main><Footer /></div>
  );
}
