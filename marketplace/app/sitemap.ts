import type { MetadataRoute } from "next";
import { blogArticles } from "@/lib/blog";
import { cuisines } from "@/lib/cuisines";
import { locations } from "@/lib/locations";
import { dishSlug, getSeoIndexPage, restaurantSlug, type SeoIndexType } from "@/lib/marketplace-data";
import { SITE_URL, sitePath } from "@/lib/site-config";

export const dynamic = "force-dynamic";
const maxUrlsPerSitemap = 49_999;

const staticPages = [
  "restaurants",
  "restaurants-in-qatar",
  "ai-food-search",
  "ai-restaurant-discovery",
  "indian-food-qatar",
  "arabic-food-qatar",
  "south-indian-food-qatar",
  "biryani-qatar",
  "grill-restaurants-qatar",
  "restaurant-marketplace-qatar",
  "food-delivery-qatar",
  "food-delivery-doha",
  "food-delivery-lusail",
  "ai-food-ordering-platform",
  "partner-with-kabhi",
  "ai-food-assistant",
  "for-restaurants",
  "pricing",
  "success-stories",
  "contact",
  "faq",
  "explore",
  "cuisines",
  "locations",
  "blog",
  "privacy",
  "terms",
];

async function getDynamicPages(type: SeoIndexType, siteUrl: string, maxPages: number): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [];
  let cursor: string | undefined;
  const seenCursors = new Set<string>();

  while (pages.length < maxPages) {
    const result = await getSeoIndexPage(type, cursor);
    if (!result.ok) {
      console.error(`Could not load ${type} for the sitemap.`);
      break;
    }

    for (const entry of result.data.items) {
      let path: string;
      if (type === "restaurants") {
        path = `/restaurant/${restaurantSlug({ id: entry.id, name: entry.name })}`;
      } else {
        if (!entry.restaurantId) continue;
        path = `/dish/${dishSlug({ id: entry.id, name: entry.name }, { id: entry.restaurantId })}`;
      }
      pages.push({
        url: `${siteUrl}${path}`,
        lastModified: entry.updatedAt || undefined,
        changeFrequency: "weekly",
        priority: type === "restaurants" ? 0.7 : 0.6,
      });
      if (pages.length >= maxPages) break;
    }

    const nextCursor = result.data.nextCursor;
    if (pages.length >= maxPages && nextCursor) {
      console.error(`Sitemap URL limit reached for ${type}.`);
      break;
    }
    if (!nextCursor || seenCursors.has(nextCursor)) break;
    seenCursors.add(nextCursor);
    cursor = nextCursor;
  }

  return pages;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = SITE_URL;
  const paths = [
    "/",
    ...staticPages.map((slug) => `/${slug}`),
    ...cuisines.map((cuisine) => `/cuisine/${cuisine.slug}`),
    ...locations.map((location) => `/location/${location.slug}`),
    ...blogArticles.map((article) => `/blog/${article.slug}`),
  ];
  const staticEntries: MetadataRoute.Sitemap = [...new Set(paths)].map((path) => ({
    url: path === "/" ? siteUrl : sitePath(path),
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
  const maxDynamicPagesPerType = Math.floor((maxUrlsPerSitemap - staticEntries.length) / 2);
  const [restaurantPages, dishPages] = await Promise.all([
    getDynamicPages("restaurants", siteUrl, maxDynamicPagesPerType),
    getDynamicPages("dishes", siteUrl, maxDynamicPagesPerType),
  ]);
  return [...staticEntries, ...restaurantPages, ...dishPages];
}
