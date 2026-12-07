import type { Metadata } from "next";
import RestaurantDirectory from "@/components/restaurant-directory";
import { getPublicRestaurants } from "@/lib/marketplace-data";
import { sitePath } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Restaurants in Qatar",
  description: "Discover participating restaurants across Qatar. Explore current listings and search by cuisine, dish, or craving.",
  alternates: { canonical: sitePath("/restaurants") },
};

export const dynamic = "force-dynamic";

export default async function RestaurantsPage() {
  const result = await getPublicRestaurants();
  return <RestaurantDirectory result={result} title="Restaurants in Qatar" description="Explore current KABHI restaurant listings and search for food by name, cuisine, or craving. Restaurant menus and service availability can change." currentPath="/restaurants" />;
}
