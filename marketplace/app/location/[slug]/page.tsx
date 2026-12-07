import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RestaurantDirectory from "@/components/restaurant-directory";
import { locations } from "@/lib/locations";
import { getPublicRestaurants } from "@/lib/marketplace-data";
import { socialMetadata } from "@/lib/seo-metadata";
import { sitePath } from "@/lib/site-config";

type Props = { params: Promise<{ slug: string }> };

function findLocation(slug: string) {
  return locations.find((location) => location.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const location = findLocation(slug);
  if (!location) return { title: "Location not found", robots: { index: false, follow: true } };
  return {
    title: location.title,
    description: location.description,
    keywords: [`food delivery ${location.name}`, `restaurants ${location.name}`, `food marketplace ${location.name}`, `AI food search ${location.name}`, `cuisine ${location.name} Qatar`],
    alternates: { canonical: sitePath(`/location/${location.slug}`) },
    ...socialMetadata(location.title, location.description, sitePath(`/location/${location.slug}`)),
  };
}

export default async function LocationPage({ params }: Props) {
  const { slug } = await params;
  const location = findLocation(slug);
  if (!location) notFound();
  const result = await getPublicRestaurants(location.name);
  return <RestaurantDirectory
    result={result}
    title={location.title}
    description={location.description}
    currentPath={`/location/${slug}`}
    filterTerms={location.matchTerms}
    seoContent={{
      articleTitle: location.articleTitle,
      articleParagraphs: location.articleParagraphs,
      faqs: location.faqs,
    }}
  />;
}
