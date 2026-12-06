const { AiServiceError } = require("./ai-service");
const { normalizeFoodText, buildMongoTextSearch, resolveRestaurantEntity } = require("./food-search");
const { validateRestaurantSearchArguments } = require("./assistant-search");
const { isMenuItemWithinAvailability } = require("./bulk-menu");

function createRestaurantSearchTool({ RestaurantModel, MenuItemModel }) {
  return async function search_restaurants(rawArguments) {
    const searchArguments = validateRestaurantSearchArguments(rawArguments);
    if (!searchArguments) {
      throw new AiServiceError("The AI service returned invalid restaurant-search arguments.", 502, "INVALID_TOOL_ARGUMENTS");
    }
    const restaurantNameOnly = searchArguments.restaurant &&
      !searchArguments.food_item && !searchArguments.cuisine && !searchArguments.location;
    const projection = "name hotelName searchAliases searchKeywords cuisine description address latitude longitude serviceRadiusKm category preparationMinutes minOrder maxOrder status availability ratingAverage ratingCount partnerRegistrationId";
    let candidates = await RestaurantModel.find({
      status: "APPROVED",
      ...(!restaurantNameOnly || searchArguments.open_now ? { availability: "OPEN" } : {})
    })
      .select(projection)
      .sort({ ratingAverage: -1, ratingCount: -1, name: 1 })
      .limit(500)
      .lean();

    if (searchArguments.restaurant) {
      const matches = resolveRestaurantEntity(candidates, searchArguments.restaurant, candidates.length)
        .filter((match) => match.confidenceScore >= 50);
      const matchedIds = new Set(matches.map((match) => String(match.restaurant._id)));
      candidates = candidates.filter((restaurant) => matchedIds.has(String(restaurant._id)));
    }
    if (searchArguments.cuisine) {
      const cuisine = normalizeFoodText(searchArguments.cuisine);
      candidates = candidates.filter((restaurant) => (restaurant.cuisine || []).some((value) => {
        const normalized = normalizeFoodText(value);
        return normalized.includes(cuisine) || cuisine.includes(normalized);
      }));
    }
    if (searchArguments.location) {
      const location = normalizeFoodText(searchArguments.location);
      candidates = candidates.filter((restaurant) =>
        normalizeFoodText(`${restaurant.name} ${restaurant.address}`).includes(location)
      );
    }
    if (searchArguments.food_item && candidates.length) {
      const textSearch = buildMongoTextSearch([searchArguments.food_item]);
      if (textSearch) {
        const matchingItems = await MenuItemModel.find({
          restaurantId: { $in: candidates.map((restaurant) => restaurant._id) },
          active: true,
          availability: "AVAILABLE",
          $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }],
          $text: { $search: textSearch }
        })
          .select("restaurantId availabilityWindows availabilityStart availabilityEnd")
          .limit(2000)
          .lean();
        const availableMatches = matchingItems.filter((item) => isMenuItemWithinAvailability(item));
        if (availableMatches.length) {
          const matchingRestaurantIds = new Set(availableMatches.map((item) => String(item.restaurantId)));
          candidates = candidates.filter((restaurant) => matchingRestaurantIds.has(String(restaurant._id)));
        }
      }
    }
    return candidates.slice(0, searchArguments.limit);
  };
}

module.exports = { createRestaurantSearchTool };
