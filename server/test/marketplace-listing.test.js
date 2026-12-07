const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const models = require("../src/models");

function emptyQuery(results) {
  return {
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => results
  };
}

test("marketing restaurant listings exclude demo data without counting ad impressions", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const originals = {
    restaurantFind: models.Restaurant.find,
    promotionFind: models.Promotion.find,
    advertisementFind: models.Advertisement.find,
    insertImpressions: models.AdvertisementEvent.insertMany
  };
  t.after(() => {
    models.Restaurant.find = originals.restaurantFind;
    models.Promotion.find = originals.promotionFind;
    models.Advertisement.find = originals.advertisementFind;
    models.AdvertisementEvent.insertMany = originals.insertImpressions;
  });

  const restaurantQueries = [];
  let impressions = 0;
  models.Restaurant.find = (query) => {
    restaurantQueries.push(query);
    return emptyQuery([]);
  };
  models.Promotion.find = () => emptyQuery([]);
  models.Advertisement.find = () => emptyQuery([{ _id: "active-ad" }]);
  models.AdvertisementEvent.insertMany = async () => { impressions += 1; };

  const url = `http://127.0.0.1:${server.address().port}/api/restaurants`;
  const marketingResponse = await fetch(`${url}?source=marketing`);
  assert.equal(marketingResponse.status, 200);
  assert.deepEqual(restaurantQueries[0].demo, { $ne: true });
  assert.equal(impressions, 0);

  const orderingResponse = await fetch(url);
  assert.equal(orderingResponse.status, 200);
  assert.equal(Object.hasOwn(restaurantQueries[1], "demo"), false);
  assert.equal(impressions, 1);
});

test("public SEO index paginates eligible restaurants and menu items without exposing restaurant data", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const originals = {
    restaurantFind: models.Restaurant.find,
    menuItemFind: models.MenuItem.find
  };
  t.after(() => {
    models.Restaurant.find = originals.restaurantFind;
    models.MenuItem.find = originals.menuItemFind;
  });

  const restaurantId = "64a000000000000000000001";
  const dishId = "64a000000000000000000002";
  const restaurantQueries = [];
  let menuQuery;
  models.Restaurant.find = (query) => {
    restaurantQueries.push(query);
    if (query._id && query._id.$in) return emptyQuery([{ _id: restaurantId, name: "Doha Kitchen" }]);
    return emptyQuery([{ _id: restaurantId, name: "Doha Kitchen", updatedAt: new Date("2026-01-02T00:00:00.000Z") }]);
  };
  models.MenuItem.find = (query) => {
    menuQuery = query;
    return emptyQuery([{ _id: dishId, name: "Chicken Biryani", restaurantId, updatedAt: new Date("2026-01-03T00:00:00.000Z") }]);
  };

  const origin = `http://127.0.0.1:${server.address().port}/api/public/seo/index`;
  const restaurantResponse = await fetch(`${origin}?type=restaurants`);
  assert.equal(restaurantResponse.status, 200);
  assert.deepEqual(await restaurantResponse.json(), {
    items: [{ id: restaurantId, name: "Doha Kitchen", updatedAt: "2026-01-02T00:00:00.000Z" }],
    nextCursor: null
  });
  assert.deepEqual(restaurantQueries[0].demo, { $ne: true });

  const dishResponse = await fetch(`${origin}?type=dishes`);
  assert.equal(dishResponse.status, 200);
  assert.deepEqual(await dishResponse.json(), {
    items: [{ id: dishId, name: "Chicken Biryani", restaurantId, restaurantName: "Doha Kitchen", updatedAt: "2026-01-03T00:00:00.000Z" }],
    nextCursor: null
  });
  assert.equal(menuQuery.active, true);
  assert.deepEqual(restaurantQueries[1].demo, { $ne: true });

  const invalidType = await fetch(`${origin}?type=orders`);
  assert.equal(invalidType.status, 400);
  const invalidCursor = await fetch(`${origin}?type=restaurants&after=not-an-id`);
  assert.equal(invalidCursor.status, 400);
});

test("public SEO detail endpoints return bounded menu data without image payloads", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const originals = {
    restaurantFindOne: models.Restaurant.findOne,
    menuItemFind: models.MenuItem.find,
    menuItemFindOne: models.MenuItem.findOne
  };
  t.after(() => {
    models.Restaurant.findOne = originals.restaurantFindOne;
    models.MenuItem.find = originals.menuItemFind;
    models.MenuItem.findOne = originals.menuItemFindOne;
  });

  const restaurantId = "64a000000000000000000003";
  const menuItemId = "64a000000000000000000004";
  const restaurant = { _id: restaurantId, name: "Doha Kitchen", cuisine: ["Indian"], demo: false };
  const menuItem = {
    _id: menuItemId,
    restaurantId,
    name: "Chicken Biryani",
    category: "Rice",
    description: "Listed menu item",
    price: 30,
    currency: "QAR",
    availability: "AVAILABLE"
  };
  let restaurantQuery;
  let menuQuery;
  models.Restaurant.findOne = (query) => {
    restaurantQuery = query;
    return {
      select(fields) {
        assert.equal(fields.includes("phone"), false);
        return this;
      },
      lean: async () => restaurant
    };
  };
  models.MenuItem.find = (query) => {
    menuQuery = query;
    return {
      select(fields) {
        assert.equal(fields.includes("imageData"), false);
        return this;
      },
      sort() { return this; },
      limit(value) {
        assert.equal(value, 100);
        return this;
      },
      lean: async () => [menuItem]
    };
  };
  models.MenuItem.findOne = (query) => {
    menuQuery = query;
    return {
      select(fields) {
        assert.equal(fields.includes("imageData"), false);
        return this;
      },
      lean: async () => menuItem
    };
  };

  const origin = `http://127.0.0.1:${server.address().port}/api/public/seo`;
  const restaurantResponse = await fetch(`${origin}/restaurants/${restaurantId}`);
  assert.equal(restaurantResponse.status, 200);
  const restaurantData = await restaurantResponse.json();
  assert.equal(restaurantQuery.status, "APPROVED");
  assert.deepEqual(restaurantQuery.demo, { $ne: true });
  assert.equal(restaurantData.items[0].imageData, undefined);
  assert.equal(restaurantData.items[0].name, menuItem.name);

  const dishResponse = await fetch(`${origin}/dishes/${restaurantId}/${menuItemId}`);
  assert.equal(dishResponse.status, 200);
  const dishData = await dishResponse.json();
  assert.equal(menuQuery._id, menuItemId);
  assert.equal(menuQuery.restaurantId, restaurantId);
  assert.equal(dishData.item.imageData, undefined);
  assert.equal(dishData.item.name, menuItem.name);

  const invalidDish = await fetch(`${origin}/dishes/not-an-id/${menuItemId}`);
  assert.equal(invalidDish.status, 404);
});
