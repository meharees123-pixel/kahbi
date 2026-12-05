const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const performanceIndexes = [
  {
    collection: "restaurants",
    name: "restaurant_homepage_demo_name",
    key: { demo: -1, name: 1 }
  },
  {
    collection: "menuitems",
    name: "menuitem_restaurant_approval_active_availability",
    key: { restaurantId: 1, approvalStatus: 1, active: 1, availability: 1 }
  },
  {
    collection: "ratings",
    name: "rating_restaurant",
    key: { restaurantId: 1 }
  },
  {
    collection: "users",
    name: "user_phone",
    key: { phone: 1 }
  },
  {
    collection: "promotions",
    name: "promotion_active_restaurant_dates",
    key: { active: 1, restaurantId: 1, startsAt: 1, endsAt: 1 }
  }
];

async function createPerformanceIndexes() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI must be configured before creating performance indexes.");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    for (const index of performanceIndexes) {
      await mongoose.connection.db.collection(index.collection).createIndex(index.key, { name: index.name });
      console.log(`Ensured ${index.collection}.${index.name}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  createPerformanceIndexes().catch((error) => {
    console.error(`Performance index creation failed (${error.name}).`);
    process.exitCode = 1;
  });
}

module.exports = { createPerformanceIndexes, performanceIndexes };
