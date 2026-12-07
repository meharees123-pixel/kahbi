import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RestaurantDirectory from "@/components/restaurant-directory";
import { cuisines } from "@/lib/cuisines";
import { getPublicRestaurants } from "@/lib/marketplace-data";
import { socialMetadata } from "@/lib/seo-metadata";
import { sitePath } from "@/lib/site-config";

type Props = { params: Promise<{ slug: string }> };

function findCuisine(slug: string) {
  return cuisines.find((cuisine) => cuisine.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cuisine = findCuisine(slug);
  if (!cuisine) return { title: "Cuisine not found", robots: { index: false, follow: true } };
  return {
    title: cuisine.seoTitle,
    description: cuisine.description,
    keywords: [`${cuisine.name} food Qatar`, `${cuisine.name} restaurants Qatar`, ...cuisine.popularDishes.map((dish) => `${dish} Qatar`), `food delivery ${cuisine.name} Qatar`, `AI food discovery ${cuisine.name}`, "restaurant marketplace Qatar"],
    alternates: { canonical: sitePath(`/cuisine/${cuisine.slug}`) },
    ...socialMetadata(cuisine.seoTitle, cuisine.description, sitePath(`/cuisine/${cuisine.slug}`)),
  };
}

export default async function CuisinePage({ params }: Props) {
  const { slug } = await params;
  const cuisine = findCuisine(slug);
  if (!cuisine) notFound();
  const result = await getPublicRestaurants(cuisine.search);
  return <RestaurantDirectory
    result={result}
    title={cuisine.title}
    description={cuisine.intro}
    currentPath={`/cuisine/${slug}`}
    seoContent={{
      articleTitle: cuisine.articleTitle,
      articleParagraphs: cuisine.articleParagraphs,
      popularDishes: cuisine.popularDishes,
      faqs: cuisine.faqs,
    }}
  />;
}
