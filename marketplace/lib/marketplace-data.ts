export type PublicRestaurant = {
  id: string;
  name: string;
  hotelName: string;
  cuisine: string[];
  description: string;
  address: string;
  availability: string;
  category: string;
  preparationMinutes: number | null;
  minOrder: number | null;
  ratingAverage: number;
  ratingCount: number;
  demo: boolean;
};

export type PublicMenuItem = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  discountPrice: number | null;
  currency: string;
  foodType: string | null;
  availability: string;
};

export type PublicPromotion = {
  id: string;
  restaurantId: string;
  title: string;
  description: string;
  code: string;
  discountType: string;
  discountValue: number;
  minimumOrder: number;
};

export type MarketplaceStats = {
  restaurantCount: number;
  dishCount: number;
  reviewCount: number;
  averageRating: number | null;
};

export type SeoIndexType = "restaurants" | "dishes";
export type SeoIndexEntry = {
  id: string;
  name: string;
  updatedAt: string | null;
  restaurantId?: string;
  restaurantName?: string;
};

type DataFailure = { ok: false; reason: "unavailable" | "not-found" };
type DataSuccess<T> = { ok: true; data: T };
export type DataResult<T> = DataFailure | DataSuccess<T>;

const apiOrigin = (process.env.MARKETPLACE_API_URL || "http://localhost:3000").replace(/\/+$/, "");

async function requestJson(path: string): Promise<DataResult<unknown>> {
  try {
    const response = await fetch(`${apiOrigin}${path}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) return { ok: false, reason: "not-found" };
    if (!response.ok) {
      console.error(`Marketplace data request failed with status ${response.status}.`);
      return { ok: false, reason: "unavailable" };
    }
    return { ok: true, data: await response.json() as unknown };
  } catch {
    console.error("Marketplace data service is unavailable.");
    return { ok: false, reason: "unavailable" };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toPublicRestaurant(value: unknown): PublicRestaurant | null {
  if (!isRecord(value) || typeof value._id !== "string" || typeof value.name !== "string") return null;
  if (value.demo === true) return null;
  return {
    id: value._id,
    name: value.name,
    hotelName: typeof value.hotelName === "string" ? value.hotelName : "",
    cuisine: Array.isArray(value.cuisine) ? value.cuisine.filter((item): item is string => typeof item === "string") : [],
    description: typeof value.description === "string" ? value.description : "",
    address: typeof value.address === "string" ? value.address : "",
    availability: typeof value.availability === "string" ? value.availability : "CLOSED",
    category: typeof value.category === "string" ? value.category : "Restaurant",
    preparationMinutes: typeof value.preparationMinutes === "number" ? value.preparationMinutes : null,
    minOrder: typeof value.minOrder === "number" ? value.minOrder : null,
    ratingAverage: typeof value.ratingAverage === "number" ? value.ratingAverage : 0,
    ratingCount: typeof value.ratingCount === "number" ? value.ratingCount : 0,
    demo: false,
  };
}

function toPromotion(value: unknown): PublicPromotion | null {
  if (!isRecord(value) || typeof value._id !== "string" || typeof value.restaurantId !== "string" || typeof value.title !== "string") return null;
  return {
    id: value._id,
    restaurantId: value.restaurantId,
    title: value.title,
    description: typeof value.description === "string" ? value.description : "",
    code: typeof value.code === "string" ? value.code : "",
    discountType: typeof value.discountType === "string" ? value.discountType : "",
    discountValue: typeof value.discountValue === "number" ? value.discountValue : 0,
    minimumOrder: typeof value.minimumOrder === "number" ? value.minimumOrder : 0,
  };
}

function toPublicMenuItem(value: unknown): PublicMenuItem | null {
  if (!isRecord(value)
    || typeof value._id !== "string"
    || typeof value.name !== "string"
    || typeof value.price !== "number"
    || !Number.isFinite(value.price)
    || value.price < 0
    || value.demo === true) return null;
  return {
    id: value._id,
    name: value.name,
    category: typeof value.category === "string" ? value.category : "Menu",
    description: typeof value.description === "string" ? value.description : "",
    price: value.price,
    discountPrice: typeof value.discountPrice === "number" && Number.isFinite(value.discountPrice) && value.discountPrice >= 0 ? value.discountPrice : null,
    currency: typeof value.currency === "string" ? value.currency : "QAR",
    foodType: typeof value.foodType === "string" ? value.foodType : null,
    availability: typeof value.availability === "string" ? value.availability : "UNAVAILABLE",
  };
}

export async function getPublicRestaurants(search = ""): Promise<DataResult<{ restaurants: PublicRestaurant[]; promotions: PublicPromotion[] }>> {
  const params = new URLSearchParams({ source: "marketing" });
  const query = search.trim().slice(0, 80);
  if (query) params.set("search", query);
  const result = await requestJson(`/api/restaurants?${params.toString()}`);
  if (!result.ok) return result;
  if (!isRecord(result.data) || !Array.isArray(result.data.restaurants)) {
    console.error("Marketplace data service returned an invalid restaurant list.");
    return { ok: false, reason: "unavailable" };
  }
  const restaurants = result.data.restaurants
    .map(toPublicRestaurant)
    .filter((restaurant): restaurant is PublicRestaurant => restaurant !== null);
  const restaurantIds = new Set(restaurants.map((restaurant) => restaurant.id));
  const promotions = Array.isArray(result.data.promotions)
    ? result.data.promotions
      .map(toPromotion)
      .filter((promotion): promotion is PublicPromotion => promotion !== null && restaurantIds.has(promotion.restaurantId))
    : [];
  return { ok: true, data: { restaurants, promotions } };
}

export async function getRestaurantDetail(id: string): Promise<DataResult<{ restaurant: PublicRestaurant; items: PublicMenuItem[] }>> {
  if (!/^[a-f\d]{24}$/i.test(id)) return { ok: false, reason: "not-found" };
  const result = await requestJson(`/api/public/seo/restaurants/${id}`);
  if (!result.ok) return result;
  if (!isRecord(result.data) || !isRecord(result.data.restaurant) || !Array.isArray(result.data.items)) {
    console.error("Marketplace data service returned an invalid restaurant detail.");
    return { ok: false, reason: "unavailable" };
  }
  const restaurant = toPublicRestaurant(result.data.restaurant);
  if (!restaurant) return { ok: false, reason: "not-found" };

  const items = result.data.items
    .map(toPublicMenuItem)
    .filter((item): item is PublicMenuItem => item !== null);
  return { ok: true, data: { restaurant, items } };
}

export async function getPublicDishDetail(restaurantId: string, menuItemId: string): Promise<DataResult<{ restaurant: PublicRestaurant; item: PublicMenuItem }>> {
  if (!/^[a-f\d]{24}$/i.test(restaurantId) || !/^[a-f\d]{24}$/i.test(menuItemId)) return { ok: false, reason: "not-found" };
  const result = await requestJson(`/api/public/seo/dishes/${restaurantId}/${menuItemId}`);
  if (!result.ok) return result;
  if (!isRecord(result.data) || !isRecord(result.data.restaurant)) {
    console.error("Marketplace data service returned invalid menu item details.");
    return { ok: false, reason: "unavailable" };
  }
  const restaurant = toPublicRestaurant(result.data.restaurant);
  const item = toPublicMenuItem(result.data.item);
  if (!restaurant || !item) return { ok: false, reason: "not-found" };
  return { ok: true, data: { restaurant, item } };
}

export async function getMarketplaceStats(): Promise<DataResult<MarketplaceStats>> {
  const result = await requestJson("/api/public/marketplace/stats");
  if (!result.ok) return result;
  if (!isRecord(result.data)
    || typeof result.data.restaurantCount !== "number"
    || !Number.isInteger(result.data.restaurantCount)
    || result.data.restaurantCount < 0
    || typeof result.data.dishCount !== "number"
    || !Number.isInteger(result.data.dishCount)
    || result.data.dishCount < 0
    || typeof result.data.reviewCount !== "number"
    || !Number.isInteger(result.data.reviewCount)
    || result.data.reviewCount < 0
    || !(result.data.averageRating === null
      || (typeof result.data.averageRating === "number" && Number.isFinite(result.data.averageRating) && result.data.averageRating >= 0 && result.data.averageRating <= 5))) {
    console.error("Marketplace data service returned invalid marketplace statistics.");
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true, data: result.data as MarketplaceStats };
}

export async function getSeoIndexPage(type: SeoIndexType, after?: string): Promise<DataResult<{ items: SeoIndexEntry[]; nextCursor: string | null }>> {
  const params = new URLSearchParams({ type });
  if (after) params.set("after", after);
  const result = await requestJson(`/api/public/seo/index?${params.toString()}`);
  if (!result.ok) return result;
  if (!isRecord(result.data)
    || !Array.isArray(result.data.items)
    || !(result.data.nextCursor === null || (typeof result.data.nextCursor === "string" && /^[a-f\d]{24}$/i.test(result.data.nextCursor)))) {
    console.error("Marketplace SEO index returned an invalid page.");
    return { ok: false, reason: "unavailable" };
  }
  const nextCursor = result.data.nextCursor;
  const items = result.data.items.flatMap((entry): SeoIndexEntry[] => {
    if (!isRecord(entry)
      || typeof entry.id !== "string"
      || !/^[a-f\d]{24}$/i.test(entry.id)
      || typeof entry.name !== "string"
      || !(entry.updatedAt === null || typeof entry.updatedAt === "string")) return [];
    if (type === "dishes") {
      if (typeof entry.restaurantId !== "string" || !/^[a-f\d]{24}$/i.test(entry.restaurantId) || typeof entry.restaurantName !== "string") return [];
      return [{ id: entry.id, name: entry.name, updatedAt: entry.updatedAt, restaurantId: entry.restaurantId, restaurantName: entry.restaurantName }];
    }
    return [{ id: entry.id, name: entry.name, updatedAt: entry.updatedAt }];
  });
  return { ok: true, data: { items, nextCursor } };
}

export function restaurantSlug(restaurant: Pick<PublicRestaurant, "id" | "name">): string {
  const name = restaurant.name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "restaurant";
  return `${name}-${restaurant.id}`;
}

export function dishSlug(dish: Pick<PublicMenuItem, "id" | "name">, restaurant: Pick<PublicRestaurant, "id">): string {
  const name = dish.name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "dish";
  return `${name}-${restaurant.id}-${dish.id}`;
}

export function dishIdsFromSlug(slug: string): { restaurantId: string; menuItemId: string } | null {
  const match = slug.match(/-([a-f\d]{24})-([a-f\d]{24})$/i);
  return match ? { restaurantId: match[1], menuItemId: match[2] } : null;
}

export function restaurantIdFromSlug(slug: string): string | null {
  const match = slug.match(/([a-f\d]{24})$/i);
  return match?.[1] || null;
}
