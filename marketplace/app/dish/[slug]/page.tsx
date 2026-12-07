import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumbs from "@/components/breadcrumbs";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import { dishIdsFromSlug, dishSlug, getPublicDishDetail, restaurantSlug } from "@/lib/marketplace-data";
import { socialMetadata } from "@/lib/seo-metadata";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://kabhi.qa").replace(/\/+$/, "");
const orderUrl = process.env.NEXT_PUBLIC_ORDERING_URL || "http://localhost:4200";
type Props = { params: Promise<{ slug: string }> };

async function loadDish(slug: string) {
  const ids = dishIdsFromSlug(slug);
  if (!ids) return { ok: false as const, reason: "not-found" as const };
  const result = await getPublicDishDetail(ids.restaurantId, ids.menuItemId);
  if (!result.ok) return result;
  return result;
}

function getDishFaqs(itemName: string, restaurantName: string, available: boolean): [string, string][] {
  return [
    [`Is ${itemName} listed by ${restaurantName}?`, available
      ? `${itemName} is currently marked as available in ${restaurantName}'s marketplace menu. Restaurant availability can change; confirm the latest details before ordering.`
      : `${itemName} appears in ${restaurantName}'s menu listing, but is not currently marked available. Check with the restaurant for updates.`],
    [`Does ${restaurantName} deliver ${itemName}?`, `Delivery depends on ${restaurantName}'s service area and current availability. Check its listing and ordering details for your address.`],
    [`How can I ask about ${itemName}'s ingredients?`, `Menu information is supplied by ${restaurantName}. Contact the restaurant directly about ingredients, allergens, or dietary requirements.`],
  ];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await loadDish(slug);
  if (!result.ok) return { title: "Menu item listing", robots: { index: false, follow: true } };
  const { item, restaurant } = result.data;
  const title = `${item.name} at ${restaurant.name} in Qatar`;
  const description = `Explore ${item.name} on ${restaurant.name}'s KABHI menu in Qatar. Check the listed price, current availability, and restaurant details before ordering.`;
  return {
    title,
    description,
    keywords: [
      item.name,
      `${item.name} Qatar`,
      `${item.name} ${restaurant.name}`,
      `${restaurant.name} menu`,
      ...restaurant.cuisine.map((cuisine) => `${item.name} ${cuisine}`),
      ...(restaurant.address ? [`${item.name} ${restaurant.address}`] : []),
      `${item.name} food delivery Qatar`,
      `AI food discovery ${item.name}`,
      "food marketplace Qatar",
    ],
    alternates: { canonical: `/dish/${dishSlug(item, restaurant)}` },
    ...socialMetadata(title, description, `/dish/${dishSlug(item, restaurant)}`),
  };
}

export default async function DishPage({ params }: Props) {
  const { slug } = await params;
  const result = await loadDish(slug);
  if (!result.ok && result.reason === "not-found") notFound();
  if (result.ok) {
    const canonicalSlug = dishSlug(result.data.item, result.data.restaurant);
    if (slug !== canonicalSlug) permanentRedirect(`/dish/${canonicalSlug}`);
  }

  const restaurantPath = result.ok ? `/restaurant/${restaurantSlug(result.data.restaurant)}` : `/restaurant/${slug}`;
  const faqs = result.ok ? getDishFaqs(result.data.item.name, result.data.restaurant.name, result.data.item.availability === "AVAILABLE") : [];
  const jsonLd = result.ok ? {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "MenuItem",
        name: result.data.item.name,
        description: result.data.item.description || undefined,
        offers: {
          "@type": "Offer",
          price: result.data.item.discountPrice !== null && result.data.item.discountPrice < result.data.item.price ? result.data.item.discountPrice : result.data.item.price,
          priceCurrency: result.data.item.currency,
          availability: result.data.item.availability === "AVAILABLE" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          seller: { "@type": "Restaurant", name: result.data.restaurant.name, url: `${siteUrl}${restaurantPath}` },
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  } : null;

  return (
    <div className="seo-page">
      <Header />
      <main className="seo-main">
        <section className="seo-hero">
          <div className="section-shell seo-hero-inner">
            <Breadcrumbs items={[
              { name: "Home", href: "/" },
              { name: "Restaurants", href: "/restaurants" },
              ...(result.ok ? [
                { name: result.data.restaurant.name, href: restaurantPath },
                { name: result.data.item.name, href: `/dish/${dishSlug(result.data.item, result.data.restaurant)}` },
              ] : [{ name: "Menu item", href: `/dish/${slug}` }]),
            ]} />
            <div className="eyebrow"><span className="eyebrow-orb" /> KABHI MENU LISTING</div>
            <h1>{result.ok ? result.data.item.name : "Menu item listing"}</h1>
            <p>{result.ok ? `${result.data.item.name} is listed on ${result.data.restaurant.name}'s menu. Check the restaurant's current listing for price, ingredients, and availability.` : "Menu item details are temporarily unavailable."}</p>
            {result.ok && <Link className="button button-dark button-large" href={restaurantPath}>View {result.data.restaurant.name} <span aria-hidden="true">↗</span></Link>}
          </div>
        </section>
        <section className="section-shell restaurant-detail-content">
          {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
          {!result.ok
            ? <div className="directory-empty"><h2>Menu item details are temporarily unavailable.</h2><p>Please try again shortly, or browse <Link href="/restaurants">restaurant listings</Link>.</p></div>
            : <>
              <div className="restaurant-detail-meta">
                <span>{result.data.restaurant.name}</span>
                <span>{result.data.item.category}</span>
                {result.data.restaurant.cuisine.map((cuisine) => <span key={cuisine}>{cuisine}</span>)}
                <span>{result.data.item.availability === "AVAILABLE" ? "Listed available" : "Availability varies"}</span>
              </div>
              <section className="dish-detail-copy">
                <h2>Menu details</h2>
                {result.data.item.description && <p>{result.data.item.description}</p>}
                <p>Listed price: <strong>{result.data.item.currency} {(result.data.item.discountPrice !== null && result.data.item.discountPrice < result.data.item.price ? result.data.item.discountPrice : result.data.item.price).toFixed(2)}</strong>. Prices and availability are managed by the restaurant and may change.</p>
                <p>For a current menu and restaurant details, visit <Link href={restaurantPath}>{result.data.restaurant.name}</Link>. Ordering, preparation, and delivery are handled through the separate ordering experience and by the restaurant.</p>
                <a className="button button-dark button-large" href={orderUrl}>Continue to ordering <span aria-hidden="true">↗</span></a>
              </section>
              <section className="restaurant-detail-faq"><h2>Menu item FAQs</h2><div className="faq-list">{faqs.map(([question, answer]) => <details className="faq-item" key={question}><summary><h3>{question}</h3><i>+</i></summary><p>{answer}</p></details>)}</div></section>
            </>}
        </section>
      </main>
      <Footer />
    </div>
  );
}
