const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const mongoose = require("mongoose");
const {
  AiFoodSearchEmbedding,
  AiSearchContent,
  MenuItem,
  Promotion,
  Restaurant
} = require("./models");
const {
  EMBEDDING_BATCH_SIZE,
  catalogEmbeddingContent,
  createEmbeddingService,
  hashEmbeddingContent
} = require("./food-search-embeddings");

function buildCatalogEntries({ restaurants, menuItems, promotions, searchContents = [] }) {
  const restaurantById = new Map(restaurants.map((restaurant) => [String(restaurant._id), restaurant]));
  const entries = [];
  for (const restaurant of restaurants) {
    const catalogId = String(restaurant._id);
    const content = catalogEmbeddingContent({ catalogType: "RESTAURANT", restaurant });
    if (content) entries.push({ catalogType: "RESTAURANT", catalogId, restaurantId: restaurant._id, content });
  }
  for (const item of menuItems) {
    const restaurant = restaurantById.get(String(item.restaurantId));
    if (!restaurant) continue;
    const catalogId = String(item._id);
    const content = catalogEmbeddingContent({ catalogType: "MENU_ITEM", item, restaurant });
    if (content) entries.push({ catalogType: "MENU_ITEM", catalogId, restaurantId: item.restaurantId, content });
  }
  for (const promotion of promotions) {
    const restaurant = promotion.restaurantId
      ? restaurantById.get(String(promotion.restaurantId))
      : {};
    if (promotion.restaurantId && !restaurant) continue;
    const catalogId = String(promotion._id);
    const content = catalogEmbeddingContent({ catalogType: "PROMOTION", promotion, restaurant });
    if (content) entries.push({ catalogType: "PROMOTION", catalogId, restaurantId: promotion.restaurantId || null, content });
  }
  const categories = new Map();
  for (const item of menuItems) {
    const category = typeof item.category === "string" ? item.category.trim() : "";
    if (category && !categories.has(category.toLowerCase())) categories.set(category.toLowerCase(), category);
  }
  for (const category of categories.values()) {
    const catalogId = `category:${category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    const content = catalogEmbeddingContent({ catalogType: "CATEGORY", item: { name: category } });
    if (content) entries.push({ catalogType: "CATEGORY", catalogId, restaurantId: null, content });
  }
  for (const contentRecord of searchContents) {
    const catalogType = contentRecord.catalogType;
    if (!["BLOG", "MARKETPLACE_LISTING"].includes(catalogType)) continue;
    const catalogId = String(contentRecord._id || contentRecord.sourceKey || "");
    const content = catalogEmbeddingContent({ catalogType, item: contentRecord });
    if (catalogId && content) {
      entries.push({ catalogType, catalogId, restaurantId: null, content });
    }
  }
  return entries;
}

async function syncCatalogEmbeddings({
  embeddingModel = AiFoodSearchEmbedding,
  service = createEmbeddingService(),
  connect = true,
  disconnect = true
} = {}) {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI must be configured before indexing food search embeddings.");
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY must be configured before indexing food search embeddings.");
  if (connect && mongoose.connection.readyState !== 1) await mongoose.connect(process.env.MONGODB_URI);
  try {
    await embeddingModel.createIndexes();
    const restaurants = await Restaurant.find({ status: "APPROVED" })
      .select("_id name hotelName cuisine category description address")
      .sort({ _id: 1 })
      .lean();
    if (!restaurants.length) throw new Error("No approved restaurants are available for food search indexing.");
    const restaurantIds = restaurants.map((restaurant) => restaurant._id);
    const [menuItems, promotions, searchContents] = await Promise.all([
      MenuItem.find({
        restaurantId: { $in: restaurantIds },
        active: true,
        $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
      })
        .select("_id restaurantId name category subcategory description tags ingredients foodType")
        .sort({ _id: 1 })
        .lean(),
      Promotion.find({
        active: true,
        status: "APPROVED",
        startsAt: { $lte: new Date() },
        $or: [{ endsAt: null }, { endsAt: { $gt: new Date() } }]
      })
        .select("_id restaurantId title description promotionType discountValue")
        .sort({ _id: 1 })
        .lean(),
      AiSearchContent.find({ active: true })
        .select("_id sourceKey catalogType title description content category location")
        .sort({ _id: 1 })
        .lean()
    ]);
    const entries = buildCatalogEntries({ restaurants, menuItems, promotions, searchContents });
    if (!entries.length) throw new Error("No approved catalog or search content is available for food search indexing.");
    const currentEntries = await embeddingModel.find({})
      .select("catalogType catalogId contentHash active")
      .lean();
    const currentByKey = new Map(currentEntries.map((entry) => [
      `${entry.catalogType}:${entry.catalogId}`,
      { contentHash: entry.contentHash, active: entry.active }
    ]));
    const pending = entries.map((entry) => ({
      ...entry,
      contentHash: hashEmbeddingContent(entry.catalogType, entry.catalogId, entry.content, service.model, service.dimensions)
    })).filter((entry) => currentByKey.get(`${entry.catalogType}:${entry.catalogId}`)?.contentHash !== entry.contentHash);

    let updatedCount = 0;
    for (let offset = 0; offset < pending.length; offset += EMBEDDING_BATCH_SIZE) {
      const batch = pending.slice(offset, offset + EMBEDDING_BATCH_SIZE);
      const vectors = await service.embed(batch.map((entry) => entry.content));
      const operations = batch.map((entry, index) => ({
        updateOne: {
          filter: { catalogType: entry.catalogType, catalogId: entry.catalogId },
          update: {
            $set: {
              ...entry,
              model: service.model,
              dimensions: service.dimensions,
              embedding: vectors[index],
              active: true,
              approved: true
            }
          },
          upsert: true
        }
      }));
      await embeddingModel.bulkWrite(operations, { ordered: false });
      updatedCount += batch.length;
    }

    const inactiveUnchanged = entries.filter((entry) => {
      const current = currentByKey.get(`${entry.catalogType}:${entry.catalogId}`);
      return current?.contentHash === hashEmbeddingContent(entry.catalogType, entry.catalogId, entry.content, service.model, service.dimensions) &&
        current.active === false;
    });
    if (inactiveUnchanged.length) {
      await embeddingModel.bulkWrite(inactiveUnchanged.map((entry) => ({
        updateOne: {
          filter: { catalogType: entry.catalogType, catalogId: entry.catalogId },
          update: { $set: { active: true, approved: true, restaurantId: entry.restaurantId || null } }
        }
      })), { ordered: false });
    }

    for (const catalogType of ["MENU_ITEM", "RESTAURANT", "PROMOTION", "CATEGORY", "BLOG", "MARKETPLACE_LISTING"]) {
      const activeIds = entries.filter((entry) => entry.catalogType === catalogType).map((entry) => entry.catalogId);
      await embeddingModel.updateMany(
        { catalogType, catalogId: { $nin: activeIds }, active: true },
        { $set: { active: false } }
      );
    }
    return {
      catalogEntries: entries.length,
      updatedEmbeddings: updatedCount,
      unchangedEmbeddings: entries.length - pending.length,
      vectorIndex: service.indexName,
      model: service.model,
      dimensions: service.dimensions
    };
  } finally {
    if (disconnect) await mongoose.disconnect();
  }
}

if (require.main === module) {
  syncCatalogEmbeddings()
    .then((result) => {
      console.log(`Indexed ${result.updatedEmbeddings} catalog records; ${result.unchangedEmbeddings} embeddings were unchanged.`);
    })
    .catch((error) => {
      console.error(`Food search indexing failed (${error.name}): ${error.message}`);
      process.exitCode = 1;
    });
}

module.exports = { buildCatalogEntries, syncCatalogEmbeddings };
