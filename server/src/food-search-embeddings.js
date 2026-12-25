const crypto = require("crypto");

const EMBEDDING_ENDPOINT = "https://api.openai.com/v1/embeddings";
const DEFAULT_EMBEDDING_MODEL = "text-embedding-3-small";
const DEFAULT_DIMENSIONS = 1536;
const DEFAULT_VECTOR_INDEX = "food_catalog_vector_v1";
const EMBEDDING_BATCH_SIZE = 100;

function canonicalContent(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 8000);
}

function stringList(value) {
  return Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [];
}

function hashEmbeddingContent(catalogType, catalogId, content, model, dimensions = DEFAULT_DIMENSIONS) {
  return crypto.createHash("sha256")
    .update(`${catalogType}\0${catalogId}\0${model}\0${dimensions}\0${content}`)
    .digest("hex");
}

function catalogEmbeddingContent({ catalogType, item = {}, restaurant = {}, promotion = {} }) {
  const fields = catalogType === "MENU_ITEM"
    ? [
      "Food item",
      item.name,
      item.category,
      item.subcategory,
      item.description,
      ...stringList(item.tags),
      ...stringList(item.ingredients),
      item.foodType,
      restaurant.name,
      ...stringList(restaurant.cuisine),
      restaurant.address
    ]
    : catalogType === "RESTAURANT"
      ? ["Restaurant", restaurant.name, restaurant.hotelName, ...stringList(restaurant.cuisine), restaurant.category, restaurant.description, restaurant.address]
      : catalogType === "PROMOTION"
        ? ["Offer", promotion.title, promotion.description, promotion.promotionType, promotion.discountValue, restaurant.name, ...stringList(restaurant.cuisine)]
        : catalogType === "CATEGORY"
          ? ["Category", item.name, item.description]
          : catalogType === "BLOG"
            ? ["Blog", item.title, item.description, item.content, item.category]
            : catalogType === "MARKETPLACE_LISTING"
              ? ["Marketplace listing", item.title, item.description, item.content, item.category, item.location]
        : [];
  return canonicalContent(fields.filter((field) => field !== null && field !== undefined && String(field).trim()).join(". "));
}

function createEmbeddingService({
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_FOOD_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL,
  dimensions = Number(process.env.OPENAI_FOOD_EMBEDDING_DIMENSIONS || DEFAULT_DIMENSIONS),
  indexName = process.env.MONGODB_ATLAS_FOOD_VECTOR_INDEX || DEFAULT_VECTOR_INDEX,
  fetchImpl = globalThis.fetch,
  embeddingModel
} = {}) {
  if (!Number.isInteger(dimensions) || dimensions < 1 || dimensions > 3072) {
    throw new RangeError("Food embedding dimensions must be a whole number from 1 to 3072.");
  }
  async function embed(input) {
    if (!apiKey || apiKey === "YOUR_OPENAI_API_KEY") {
      const error = new Error("Food search embeddings require OPENAI_API_KEY on the API server.");
      error.status = 503;
      error.code = "AI_EMBEDDINGS_NOT_CONFIGURED";
      throw error;
    }
    if (!Array.isArray(input) || !input.length || input.length > EMBEDDING_BATCH_SIZE ||
      input.some((text) => typeof text !== "string" || !text.trim() || text.length > 8000)) {
      throw new TypeError(`Embedding input must contain 1 to ${EMBEDDING_BATCH_SIZE} non-empty strings of at most 8000 characters.`);
    }
    let response;
    try {
      response = await fetchImpl(EMBEDDING_ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, input, dimensions }),
        signal: AbortSignal.timeout(20000)
      });
    } catch (cause) {
      const error = new Error("Food search embedding provider request failed.");
      error.status = 502;
      error.code = "AI_EMBEDDINGS_PROVIDER_FAILED";
      error.cause = cause;
      throw error;
    }
    if (!response.ok) {
      const error = new Error("Food search embedding provider rejected the request.");
      error.status = response.status === 429 ? 503 : 502;
      error.code = response.status === 429 ? "AI_EMBEDDINGS_RATE_LIMITED" : "AI_EMBEDDINGS_PROVIDER_FAILED";
      throw error;
    }
    let payload;
    try {
      payload = await response.json();
    } catch (cause) {
      const error = new Error("Food search embedding provider returned invalid JSON.");
      error.status = 502;
      error.code = "AI_EMBEDDINGS_INVALID_RESPONSE";
      error.cause = cause;
      throw error;
    }
    if (!Array.isArray(payload.data) || payload.data.length !== input.length) {
      const error = new Error("Food search embedding provider returned an incomplete response.");
      error.status = 502;
      error.code = "AI_EMBEDDINGS_INVALID_RESPONSE";
      throw error;
    }
    const ordered = [...payload.data].sort((left, right) => left.index - right.index);
    if (ordered.some((entry, index) => entry.index !== index || !Array.isArray(entry.embedding) ||
      entry.embedding.length !== dimensions || !entry.embedding.every(Number.isFinite))) {
      const error = new Error("Food search embedding provider returned invalid vectors.");
      error.status = 502;
      error.code = "AI_EMBEDDINGS_INVALID_RESPONSE";
      throw error;
    }
    return ordered.map((entry) => entry.embedding);
  }

  async function search(query, { restaurantIds = [], limit = 20, catalogTypes = ["MENU_ITEM"] } = {}) {
    if (typeof query !== "string" || query.trim().length < 2 || query.length > 500) {
      throw new TypeError("Semantic food search query must contain 2 to 500 characters.");
    }
    if (!embeddingModel || typeof embeddingModel.aggregate !== "function") {
      throw new Error("Food search embedding model is not configured.");
    }
    if (!Array.isArray(catalogTypes) || !catalogTypes.length ||
      catalogTypes.some((type) => !["MENU_ITEM", "RESTAURANT", "PROMOTION", "CATEGORY", "BLOG", "MARKETPLACE_LISTING"].includes(type))) {
      throw new TypeError("Embedding catalogTypes contains an unsupported catalog type.");
    }
    if (!Array.isArray(restaurantIds) || restaurantIds.length === 0) return [];
    const boundedLimit = Number.isInteger(limit) ? Math.max(1, Math.min(50, limit)) : 20;
    const [queryVector] = await embed([query.trim()]);
    const results = await embeddingModel.aggregate([
      {
        $vectorSearch: {
          index: indexName,
          path: "embedding",
          queryVector,
          numCandidates: Math.max(boundedLimit * 20, 100),
          limit: boundedLimit,
          filter: {
            catalogType: catalogTypes.length === 1 ? catalogTypes[0] : { $in: catalogTypes },
            active: true,
            approved: true,
            restaurantId: { $in: restaurantIds }
          }
        }
      },
      {
        $project: {
          _id: 0,
          catalogId: 1,
          restaurantId: 1,
          score: { $meta: "vectorSearchScore" }
        }
      }
    ]);
    return results.filter((result) =>
      typeof result.catalogId === "string" &&
      Number.isFinite(result.score) &&
      result.score >= 0
    );
  }

  return { embed, search, model, dimensions, indexName };
}

module.exports = {
  DEFAULT_DIMENSIONS,
  DEFAULT_EMBEDDING_MODEL,
  DEFAULT_VECTOR_INDEX,
  EMBEDDING_BATCH_SIZE,
  catalogEmbeddingContent,
  createEmbeddingService,
  hashEmbeddingContent
};
