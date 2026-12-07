import type { Metadata } from "next";
import RestaurantDirectory from "@/components/restaurant-directory";
import { getPublicRestaurants } from "@/lib/marketplace-data";

export const metadata: Metadata = {
  title: "Explore the KABHI Marketplace",
  description: "Search participating restaurant listings in Qatar by restaurant, dish, cuisine, or craving.",
  alternates: { canonical: "/marketplace" },
};

export default async function MarketplacePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const query = (await searchParams).q?.trim().slice(0, 80) || "";
  const result = await getPublicRestaurants(query);
  return <RestaurantDirectory result={result} title="Find food that feels just right." description="Search participating restaurants and dishes in Qatar. Listings, menus, and service availability are maintained by each restaurant." currentPath="/marketplace" query={query} />;
}
