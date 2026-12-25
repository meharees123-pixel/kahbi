const test = require("node:test");
const assert = require("node:assert/strict");
const { createRestaurantSearchTool } = require("../src/restaurant-search-tool");

function modelReturning(rows, capture) {
  return {
    find(query) {
      capture.push(query);
      return {
        select() { return this; },
        sort() { return this; },
        limit(count) {
          this.maxRows = count;
          return this;
        },
        async lean() { return rows.slice(0, this.maxRows); }
      };
    }
  };
}

const restaurants = [
  { _id: "restaurant-a", name: "Souq Flame Grill", cuisine: ["Arabic"], address: "Doha, Qatar" },
  { _id: "restaurant-b", name: "Spice House", cuisine: ["Indian"], address: "Lusail, Qatar" }
];

test("restaurant search queries approved restaurants and available matching menu items", async () => {
  const restaurantQueries = [];
  const menuQueries = [];
  const searchRestaurants = createRestaurantSearchTool({
    RestaurantModel: modelReturning(restaurants, restaurantQueries),
    MenuItemModel: modelReturning([{ restaurantId: "restaurant-a" }], menuQueries)
  });

  const result = await searchRestaurants({
    food_item: "mixed grill",
    cuisine: "Arabic",
    location: "Doha",
    restaurant: null,
    open_now: true,
    currency: "QAR",
    limit: 50
  });

  assert.deepEqual(result.map((restaurant) => restaurant._id), ["restaurant-a"]);
  assert.equal(restaurantQueries[0].status, "APPROVED");
  assert.equal(restaurantQueries[0].availability, "OPEN");
  assert.deepEqual(menuQueries[0].restaurantId.$in, ["restaurant-a"]);
  assert.equal(menuQueries[0].active, true);
  assert.equal(menuQueries[0].availability, "AVAILABLE");
  assert.equal(menuQueries[0].$text.$search.includes("mixed"), true);
});

test("empty first-pass menu lookup preserves candidates for the existing semantic fallback", async () => {
  const restaurantQueries = [];
  const searchRestaurants = createRestaurantSearchTool({
    RestaurantModel: modelReturning(restaurants, restaurantQueries),
    MenuItemModel: modelReturning([], [])
  });

  const result = await searchRestaurants({
    food_item: "mixed grill",
    cuisine: "Arabic",
    location: "Doha",
    restaurant: null,
    open_now: false,
    currency: "QAR",
    limit: 50
  });

  assert.deepEqual(result.map((restaurant) => restaurant._id), ["restaurant-a"]);
  assert.equal(Object.hasOwn(restaurantQueries[0], "availability"), false);
});

test("restaurant listing can include closed restaurants when open-now is not requested", async () => {
  const restaurantQueries = [];
  const searchRestaurants = createRestaurantSearchTool({
    RestaurantModel: modelReturning([
      ...restaurants,
      { _id: "restaurant-closed", name: "Closed Kitchen", cuisine: ["Arabic"], address: "Doha, Qatar", availability: "CLOSED" }
    ], restaurantQueries),
    MenuItemModel: modelReturning([], [])
  });

  const result = await searchRestaurants({
    food_item: null,
    cuisine: null,
    location: null,
    restaurant: null,
    open_now: false,
    currency: "QAR",
    limit: 50
  });

  assert.deepEqual(result.map((restaurant) => restaurant._id), ["restaurant-a", "restaurant-b", "restaurant-closed"]);
  assert.equal(Object.hasOwn(restaurantQueries[0], "availability"), false);
});

test("open-now restaurant listings only query open restaurants", async () => {
  const restaurantQueries = [];
  const searchRestaurants = createRestaurantSearchTool({
    RestaurantModel: modelReturning(restaurants, restaurantQueries),
    MenuItemModel: modelReturning([], [])
  });

  await searchRestaurants({
    food_item: null,
    cuisine: null,
    location: null,
    restaurant: null,
    open_now: true,
    currency: "QAR",
    limit: 50
  });

  assert.equal(restaurantQueries[0].availability, "OPEN");
});
