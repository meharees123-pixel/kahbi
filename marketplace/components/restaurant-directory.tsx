import Link from "next/link";
import Breadcrumbs from "@/components/breadcrumbs";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import type { DataResult, PublicRestaurant } from "@/lib/marketplace-data";
import { restaurantSlug } from "@/lib/marketplace-data";

function RestaurantCard({ restaurant }: { restaurant: PublicRestaurant }) {
  return (
    <article className="restaurant-listing-card">
      <div className="restaurant-card-top">
        <span className={`restaurant-availability${restaurant.availability === "OPEN" ? " is-open" : ""}`}>
          <i /> {restaurant.availability === "OPEN" ? "Open" : restaurant.availability === "CLOSED" ? "Currently marked closed" : "Availability varies"}
        </span>
        {restaurant.ratingCount > 0 && <span className="restaurant-rating" aria-label={`${restaurant.ratingAverage.toFixed(1)} out of 5 from ${restaurant.ratingCount} reviews`}>★ {restaurant.ratingAverage.toFixed(1)} <small>({restaurant.ratingCount})</small></span>}
      </div>
      <h2><Link href={`/restaurant/${restaurantSlug(restaurant)}`}>{restaurant.name}</Link></h2>
      {restaurant.cuisine.length > 0 && <p className="restaurant-cuisines">{restaurant.cuisine.join(" · ")}</p>}
      {restaurant.description && <p className="restaurant-listing-description">{restaurant.description}</p>}
      <div className="restaurant-card-meta">
        {restaurant.address && <span>{restaurant.address}</span>}
        {restaurant.minOrder !== null && <span>Minimum order QAR {restaurant.minOrder.toFixed(2)}</span>}
      </div>
      <Link className="text-link" href={`/restaurant/${restaurantSlug(restaurant)}`}>View restaurant <span aria-hidden="true">↗</span></Link>
    </article>
  );
}

export default function RestaurantDirectory({
  result,
  title,
  description,
  currentPath,
  filterTerms,
  query,
  seoContent,
}: {
  result: DataResult<{ restaurants: PublicRestaurant[]; promotions: unknown[] }>;
  title: string;
  description: string;
  currentPath: string;
  filterTerms?: string[];
  query?: string;
  seoContent?: {
    articleTitle: string;
    articleParagraphs: string[];
    popularDishes?: string[];
    faqs: [string, string][];
  };
}) {
  const matchingRestaurants = result.ok
    ? result.data.restaurants.filter((restaurant) => !filterTerms || filterTerms.some((term) => `${restaurant.address} ${restaurant.name}`.toLocaleLowerCase().includes(term.toLocaleLowerCase())))
    : [];
  matchingRestaurants.sort((left, right) => {
    const leftHasRatings = left.ratingCount > 0;
    const rightHasRatings = right.ratingCount > 0;
    return Number(rightHasRatings) - Number(leftHasRatings)
      || right.ratingAverage - left.ratingAverage
      || right.ratingCount - left.ratingCount
      || left.name.localeCompare(right.name);
  });
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://kabhi.qa").replace(/\/+$/, "");
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: title,
        description,
        url: `${siteUrl}${currentPath}`,
        mainEntity: {
          "@type": "ItemList",
          itemListElement: matchingRestaurants.slice(0, 50).map((restaurant, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: restaurant.name,
            url: `${siteUrl}/restaurant/${restaurantSlug(restaurant)}`,
          })),
        },
      },
      ...(seoContent?.faqs.length ? [{
        "@type": "FAQPage",
        mainEntity: seoContent.faqs.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      }] : []),
    ],
  };
  return (
    <div className="seo-page">
      <Header />
      <main className="seo-main">
        <section className="seo-hero"><div className="section-shell seo-hero-inner">
          <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Restaurants", href: "/restaurants" }, { name: title, href: currentPath }]} />
          <div className="eyebrow"><span className="eyebrow-orb" /> KABHI MARKETPLACE</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div></section>
        <section className="section-shell directory-content">
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
          <form action="/marketplace" method="get" className="directory-search">
            <label htmlFor="restaurant-search">Search restaurants and dishes</label>
            <div><input id="restaurant-search" type="search" name="q" defaultValue={query || ""} maxLength={80} placeholder="Try a cuisine, dish, or craving" /><button className="button button-dark" type="submit">Search <span aria-hidden="true">⌕</span></button></div>
          </form>
          {seoContent && <article className="directory-editorial">
            <h2>{seoContent.articleTitle}</h2>
            {seoContent.articleParagraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {seoContent.popularDishes && <section><h2>Popular dishes to search</h2><div className="directory-dish-links">{seoContent.popularDishes.map((dish) => <Link key={dish} href={`/marketplace?q=${encodeURIComponent(dish)}`}><h3>{dish}</h3><span>Search menus <span aria-hidden="true">↗</span></span></Link>)}</div></section>}
          </article>}
          {!result.ok
            ? <div className="directory-empty"><h2>Restaurant listings are temporarily unavailable.</h2><p>Please try again shortly, or <Link href="/contact">contact the KABHI team</Link>.</p></div>
            : matchingRestaurants.length === 0
              ? <div className="directory-empty"><h2>{query ? "No listings matched that search." : "No restaurant listings to show here just yet."}</h2><p>Listings and service areas depend on participating restaurants. Try another search or <Link href="/contact">get in touch with our team</Link>.</p></div>
              : <><h2 className="directory-results-title">{seoContent ? "Top matching restaurant listings" : "Restaurant listings"}</h2><p className="directory-count">{matchingRestaurants.length} {matchingRestaurants.length === 1 ? "restaurant" : "restaurants"} listed. {seoContent ? "Listings with recorded feedback appear first; availability varies by restaurant." : ""}</p><div className="restaurant-listing-grid">{matchingRestaurants.map((restaurant) => <RestaurantCard key={restaurant.id} restaurant={restaurant} />)}</div></>}
          {seoContent?.faqs.length ? <section className="directory-faq"><h2>Frequently asked questions</h2><div className="faq-list">{seoContent.faqs.map(([question, answer]) => <details className="faq-item" key={question}><summary><h3>{question}</h3><i>+</i></summary><p>{answer}</p></details>)}</div></section> : null}
          <div className="directory-links"><h2>Explore by cuisine or area</h2><p><Link href="/cuisines">Browse cuisines</Link><span> · </span><Link href="/locations">Browse locations</Link></p></div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
