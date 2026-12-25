const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const mongoose = require("mongoose");
const { MenuItem, Restaurant, AiSearchTrainingRecord } = require("./models");
const { generateSyntheticSearchRecords } = require("./ai-search-dataset");

const BATCH_SIZE = 500;

async function writeBatch(records) {
  if (!records.length) return 0;
  const operations = records.map((record) => ({
    updateOne: {
      filter: { recordHash: record.recordHash },
      update: { $setOnInsert: record },
      upsert: true
    }
  }));
  const result = await AiSearchTrainingRecord.bulkWrite(operations, { ordered: false });
  return result.upsertedCount || 0;
}

async function generateDataset({
  targetCount = Number(process.env.AI_SEARCH_DATASET_TARGET || 100000),
  datasetVersion = process.env.AI_SEARCH_DATASET_VERSION || "v1"
} = {}) {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI must be configured before generating search data.");
  if (!Number.isInteger(targetCount) || targetCount < 1 || targetCount > 1_000_000) {
    throw new RangeError("AI_SEARCH_DATASET_TARGET must be a whole number from 1 to 1,000,000.");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const restaurants = await Restaurant.find({ status: "APPROVED" })
      .select("_id name cuisine")
      .sort({ _id: 1 })
      .lean();
    if (!restaurants.length) throw new Error("No approved restaurants are available for catalog-grounded dataset generation.");
    const menuItems = await MenuItem.find({
      restaurantId: { $in: restaurants.map((restaurant) => restaurant._id) },
      active: true,
      $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
    })
      .select("_id restaurantId name")
      .sort({ _id: 1 })
      .lean();
    if (!menuItems.length) throw new Error("No approved active menu items are available for dataset generation.");

    await AiSearchTrainingRecord.createIndexes();
    const pending = [];
    let generatedCount = 0;
    let upsertedCount = 0;
    for (const record of generateSyntheticSearchRecords({
      menuItems,
      restaurants,
      targetCount,
      datasetVersion
    })) {
      pending.push(record);
      generatedCount += 1;
      if (pending.length >= BATCH_SIZE) {
        upsertedCount += await writeBatch(pending.splice(0, pending.length));
      }
    }
    upsertedCount += await writeBatch(pending);
    return { generatedCount, upsertedCount, datasetVersion };
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  generateDataset()
    .then((result) => {
      console.log(`Generated ${result.generatedCount} catalog-grounded prompts (${result.upsertedCount} new records) for ${result.datasetVersion}.`);
    })
    .catch((error) => {
      console.error(`Search dataset generation failed (${error.name}): ${error.message}`);
      process.exitCode = 1;
    });
}

module.exports = { generateDataset, writeBatch, BATCH_SIZE };
