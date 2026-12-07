import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumbs from "@/components/breadcrumbs";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import { getRestaurantDetail, restaurantIdFromSlug, restaurantSlug, type PublicMenuItem, type PublicRestaurant } from "@/lib/marketplace-data";
import { socialMetadata } from "@/lib/seo-metadata";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://kabhi.qa";
const orderUrl = process.env.NEXT_PUBLIC_ORDERING_URL || "http://localhost:4200";

type Props = { params: Promise<{ slug: string }> };

async function loadRestaurant(slug: string) {
  const id = restaurantIdFromSlug(slug);
  if (!id) return { ok: false as const, reason: "not-found" as const };
  return getRestaurantDetail(id);
}

function getRestaurantFaqs(restaurant: PublicRestaurant, items: PublicMenuItem[]): [string, string][] {
  const cuisineAnswer = restaurant.cuisine.length
    ? `${restaurant.name} is listed with ${restaurant.cuisine.join(", ")} cuisine. Restaurant listings and menu details may change.`
    : `Review ${restaurant.name}'s current menu listing for cuisine and dish details.`;
  const listedDishes = items.slice(0, 6).map((item) => item.name);
  const menuAnswer = listedDishes.length
    ? `Current listing examples include ${listedDishes.join(", ")}. Menu items and availability can change, so check the latest restaurant details.`
    : `No menu items are listed on this page right now. Check back later for updates from ${restaurant.name}.`;
  const locationAnswer = restaurant.address
    ? `${restaurant.name}'s listing shows ${restaurant.address}. Confirm service coverage for your address with the restaurant.`
    : `A location address is not currently listed for ${restaurant.name}. Check its listing or contact the restaurant for service-area details.`;
  return [
    [`What food does ${restaurant.name} serve?`, cuisineAnswer],
    [`What can I find on ${restaurant.name}'s menu?`, menuAnswer],
    [`Does ${restaurant.name} deliver to my location?`, `${restaurant.name} manages its own service area and delivery. Check its current listing and ordering details for your address.`],
    [`Where is ${restaurant.name} located?`, locationAnswer],
  ];
}

function restaurantMetaDescription(restaurant: PublicRestaurant, items: PublicMenuItem[]): string {
  const cuisine = restaurant.cuisine.length ? `${restaurant.cuisine.join(", ")} food` : "restaurant menu";
  const dishes = items.slice(0, 3).map((item) => item.name).join(", ");
  const menu = dishes ? ` Menu listings include ${dishes}.` : "";
  const location = restaurant.address ? ` Located at ${restaurant.address}.` : "";
  return `Explore ${restaurant.name} in Qatar on KABHI. Browse ${cuisine}.${menu}${location} Check current prices and availability.`.slice(0, 160);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await loadRestaurant(slug);
  if (!result.ok) return { title: "Restaurant listing", robots: { index: false, follow: true } };
  const { restaurant } = result.data;
  const titleName = restaurant.name.length > 38 ? `${restaurant.name.slice(0, 35).trimEnd()}...` : restaurant.name;
  const title = `${titleName} Restaurant in Qatar`;
  const description = restaurantMetaDescription(restaurant, result.data.items);
  const keywords = [
    restaurant.name,
    `${restaurant.name} restaurant`,
    `${restaurant.name} menu`,
    ...restaurant.cuisine.map((cuisine) => `${cuisine} food Qatar`),
    ...result.data.items.slice(0, 8).map((item) => `${item.name} Qatar`),
    ...(restaurant.address ? [`restaurants near ${restaurant.address}`] : []),
    `food delivery ${restaurant.name} Qatar`,
    `AI food discovery ${restaurant.name}`,
    "food restaurant marketplace Qatar",
    "KABHI restaurant marketplace",
  ];
  return {
    title,
    description,
    keywords,
    alternates: { canonical: `/restaurant/${restaurantSlug(restaurant)}` },
    ...socialMetadata(title, description, `/restaurant/${restaurantSlug(restaurant)}`),
  };
}

export default async function RestaurantPage({ params }: Props) {
  const { slug } = await params;
  const result = await loadRestaurant(slug);
  if (!result.ok && result.reason === "not-found") notFound();
  if (result.ok) {
    const canonicalPath = `/restaurant/${restaurantSlug(result.data.restaurant)}`;
    if (slug !== restaurantSlug(result.data.restaurant)) permanentRedirect(canonicalPath);
  }

  const siteUrlForPage = siteUrl.replace(/\/+$/, "");
  const breadcrumbItems = [{ name: "Home", href: "/" }, { name: "Restaurants", href: "/restaurants" }, ...(result.ok ? [{ name: result.data.restaurant.name, href: `/restaurant/${restaurantSlug(result.data.restaurant)}` }] : [{ name: "Restaurant", href: `/restaurant/${slug}` }])];
  const restaurantFaqs = result.ok ? getRestaurantFaqs(result.data.restaurant, result.data.items) : [];
  const jsonLd = result.ok ? {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Restaurant",
        "@id": `${siteUrlForPage}/restaurant/${restaurantSlug(result.data.restaurant)}#restaurant`,
        name: result.data.restaurant.name,
        url: `${siteUrlForPage}/restaurant/${restaurantSlug(result.data.restaurant)}`,
        description: result.data.restaurant.description || undefined,
        servesCuisine: result.data.restaurant.cuisine.length ? result.data.restaurant.cuisine : undefined,
        address: result.data.restaurant.address ? { "@type": "PostalAddress", streetAddress: result.data.restaurant.address, addressCountry: "QA" } : undefined,
        hasMenu: result.data.items.length ? {
          "@type": "Menu",
          hasMenuSection: [{
            "@type": "MenuSection",
            name: "Listed menu items",
            hasMenuItem: result.data.items.slice(0, 50).map((item) => ({
              "@type": "MenuItem",
              name: item.name,
              description: item.description || undefined,
              offers: {
                "@type": "Offer",
                price: item.discountPrice !== null && item.discountPrice < item.price ? item.discountPrice : item.price,
                priceCurrency: item.currency,
                availability: item.availability === "AVAILABLE" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
              },
            })),
          }],
        } : undefined,
        aggregateRating: result.data.restaurant.ratingCount > 0 ? {
          "@type": "AggregateRating",
          ratingValue: result.data.restaurant.ratingAverage,
          reviewCount: result.data.restaurant.ratingCount,
          bestRating: 5,
        } : undefined,
      },
      {
        "@type": "FAQPage",
        mainEntity: restaurantFaqs.map(([question, answer]) => ({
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
        <section className="seo-hero"><div className="section-shell seo-hero-inner"><Breadcrumbs items={breadcrumbItems} /><div className="eyebrow"><span className="eyebrow-orb" /> KABHI RESTAURANT LISTING</div><h1>{result.ok ? result.data.restaurant.name : "Restaurant listing"}</h1><p>{result.ok ? result.data.restaurant.description || `Explore ${result.data.restaurant.name} on KABHI. Restaurant menu, hours, and service availability are managed by the restaurant.` : "Restaurant menu details are temporarily unavailable."}</p></div></section>
        <section className="section-shell restaurant-detail-content">
          {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
          {!result.ok
            ? <div className="directory-empty"><h2>Menu details are temporarily unavailable.</h2><p>Please try again shortly, or browse <Link href="/restaurants">other restaurant listings</Link>.</p></div>
            : <>
              <div className="restaurant-detail-meta">
                <span>{result.data.restaurant.cuisine.length ? result.data.restaurant.cuisine.join(" · ") : "Restaurant"}</span>
                {result.data.restaurant.address && <span>{result.data.restaurant.address}</span>}
                <span>{result.data.restaurant.availability === "OPEN" ? "Currently marked open" : "Availability varies; check current details"}</span>
                {result.data.restaurant.ratingCount > 0 && <span>★ {result.data.restaurant.ratingAverage.toFixed(1)} from {result.data.restaurant.ratingCount} reviews</span>}
              </div>
              <a className="button button-dark button-large restaurant-order-cta" href={orderUrl}>Continue to ordering <span aria-hidden="true">↗</span></a>
              <div className="restaurant-menu-heading"><div><span className="eyebrow"><span className="eyebrow-orb" /> MENU LISTING</span><h2>Explore the menu</h2></div><p>Items, prices, and availability are supplied by the restaurant and may change.</p></div>
              {result.data.items.length === 0
                ? <div className="directory-empty"><h3>No menu items are listed right now.</h3><p>Check back later or explore more <Link href="/restaurants">restaurants in Qatar</Link>.</p></div>
                : <div className="menu-item-grid">{result.data.items.map((item) => <article className="menu-listing-card" key={item.id}><div><span className="menu-category">{item.category}</span><h3>{item.name}</h3>{item.description && <p>{item.description}</p>}</div><div className="menu-price">{item.discountPrice !== null && item.discountPrice < item.price && <del>{item.currency} {item.price.toFixed(2)}</del>}<strong>{item.currency} {(item.discountPrice !== null && item.discountPrice < item.price ? item.discountPrice : item.price).toFixed(2)}</strong><small>{item.availability === "AVAILABLE" ? "Listed available" : "Availability varies"}</small></div></article>)}</div>}
              <section className="restaurant-detail-faq"><h2>Restaurant FAQs</h2><div className="faq-list">{restaurantFaqs.map(([question, answer]) => <details className="faq-item" key={question}><summary><h3>{question}</h3><i>+</i></summary><p>{answer}</p></details>)}</div></section>
              <p className="restaurant-detail-disclaimer">KABHI listings help customers discover restaurants. Ordering, payment, food preparation, and delivery are handled through the separate ordering experience and by the restaurant.</p>
            </>}
        </section>
      </main>
      <Footer />
    </div>
  );
}
