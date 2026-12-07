export type CuisinePage = {
  slug: string;
  name: string;
  title: string;
  seoTitle: string;
  description: string;
  search: string;
  intro: string;
  articleTitle: string;
  articleParagraphs: string[];
  popularDishes: string[];
  faqs: [string, string][];
};

export const cuisines: CuisinePage[] = [
  {
    slug: "arabic",
    name: "Arabic",
    title: "Arabic Food in Qatar",
    seoTitle: "Arabic Food in Qatar | Restaurants and Menus",
    description: "Explore Arabic restaurant listings across Qatar and search for the dishes and flavours you are craving.",
    search: "Arabic",
    intro: "Browse participating restaurants and search by dish, flavour, or budget. Listings and delivery options depend on each restaurant's current availability.",
    articleTitle: "Explore Arabic cuisine through local menus",
    articleParagraphs: ["Search for Arabic food by cuisine, dish, or the flavours you have in mind. KABHI brings together participating restaurant listings so you can explore current menus in one place.", "Use the menu descriptions and location details provided by each restaurant to compare options. Ingredients, prices, opening hours, and delivery availability may change."],
    popularDishes: ["Machboos", "Harees", "Shawarma", "Mixed grill"],
    faqs: [
      ["How can I search Arabic food in Qatar?", "Browse this Arabic cuisine page or search by dish and flavour. Restaurant results depend on participating listings."],
      ["Are menu prices and ingredients verified by KABHI?", "Restaurants provide their menu details. Confirm current prices, ingredients, and allergens directly with the restaurant."],
    ],
  },
  {
    slug: "indian",
    name: "Indian",
    title: "Indian Food in Qatar",
    seoTitle: "Indian Food in Qatar | Restaurants and Menus",
    description: "Discover Indian restaurants and meals in Qatar with natural-language search and current marketplace listings.",
    search: "Indian",
    intro: "Find restaurant listings by cuisine or a dish you have in mind. Check each listing for its current menu, hours, prices, and delivery information.",
    articleTitle: "Find Indian food by dish or regional cuisine",
    articleParagraphs: ["Indian cuisine includes a wide range of regional dishes and cooking traditions. Search KABHI listings by a specific meal, cuisine label, or craving to find participating restaurants.", "Menu availability is determined by each restaurant. Review its current listing and contact the restaurant with questions about ingredients, spice levels, or dietary needs."],
    popularDishes: ["Biryani", "Butter chicken", "Dosa", "Paneer curry"],
    faqs: [
      ["Where can I find Indian restaurants in Qatar?", "Explore the restaurant listings on this page or search KABHI by an Indian dish or cuisine."],
      ["Can I filter Indian meals by dietary preference?", "Search and review menu details, then confirm ingredients and dietary suitability with the restaurant."],
    ],
  },
  {
    slug: "south-indian",
    name: "South Indian",
    title: "South Indian Restaurants in Qatar",
    seoTitle: "South Indian Restaurants in Qatar | KABHI",
    description: "Explore South Indian restaurant listings across Qatar and find meals that match your craving.",
    search: "South Indian",
    intro: "Search participating restaurant listings for South Indian dishes. Availability can vary by area, restaurant hours, and menu updates.",
    articleTitle: "Search menus for South Indian favourites",
    articleParagraphs: ["South Indian food covers a diverse set of regional dishes. Use KABHI to search participating menus by a dish name or explore restaurants that list South Indian cuisine.", "Dish examples can help start a search, but they do not indicate that a specific restaurant currently serves them. Check the live menu and ask restaurants about ingredients or preparation."],
    popularDishes: ["Dosa", "Idli", "Uttapam", "Sambar"],
    faqs: [
      ["Can I search for dosa and idli in Qatar?", "Search the current restaurant and menu listings by dish name. Availability varies by restaurant."],
      ["How do I confirm a South Indian dish is available?", "Check the restaurant's current menu or contact the restaurant directly, as listings and availability can change."],
    ],
  },
  {
    slug: "biryani",
    name: "Biryani",
    title: "Biryani in Qatar",
    seoTitle: "Biryani in Qatar | Restaurant Listings and Menus",
    description: "Search KABHI marketplace listings for biryani dishes and restaurants in Qatar.",
    search: "biryani",
    intro: "Looking for biryani? Search current restaurant and menu listings, then compare the details and prices each restaurant provides.",
    articleTitle: "Compare biryani listings and restaurant details",
    articleParagraphs: ["Biryani menus can include different ingredients and preparation styles. Search participating restaurants and review the descriptions, prices, and portion details each one lists.", "KABHI shows marketplace information supplied by restaurants; it does not guarantee a particular biryani style or that a dish is currently available."],
    popularDishes: ["Chicken biryani", "Mutton biryani", "Vegetable biryani", "Prawn biryani"],
    faqs: [
      ["How do I find biryani restaurants in Qatar?", "Search KABHI listings for biryani and review current restaurant menus and location details."],
      ["Does every biryani listing include ingredients?", "Menu information varies. Contact the restaurant for ingredients, allergens, or preparation questions."],
    ],
  },
  {
    slug: "grill",
    name: "Grill",
    title: "Grill Restaurants in Qatar",
    seoTitle: "Grill Restaurants in Qatar | KABHI",
    description: "Explore grilled dishes and grill restaurant listings in Qatar through KABHI.",
    search: "grill",
    intro: "Find grill restaurant listings using food-first search. Menus and preparation details are provided by participating restaurants.",
    articleTitle: "Search for grilled dishes across Qatar",
    articleParagraphs: ["Start with the type of grilled meal you want, or search for a particular dish. KABHI helps explore restaurant listings using cuisine and menu information available in the marketplace.", "Cooking methods, ingredients, and service areas are set by each restaurant. Review the current menu and contact the restaurant when you need specific details."],
    popularDishes: ["Mixed grill", "Kebab", "Grilled chicken", "Shish tawook"],
    faqs: [
      ["How can I find grill restaurants in Qatar?", "Browse grill listings or search for a specific grilled dish, then review the restaurant's current information."],
      ["Can I order grilled food for delivery?", "Delivery depends on the restaurant's service area and current availability. Check its listing and ordering details."],
    ],
  },
  {
    slug: "pizza",
    name: "Pizza",
    title: "Pizza in Qatar",
    seoTitle: "Pizza in Qatar | Restaurant Listings and Menus",
    description: "Discover pizza restaurants and menu listings in Qatar with KABHI's food marketplace.",
    search: "pizza",
    intro: "Search for pizza by name or craving and review the current menu and delivery information from each restaurant.",
    articleTitle: "Explore pizza menus and restaurant options",
    articleParagraphs: ["Explore participating restaurant listings for pizza and compare the menu information each restaurant provides. Search by a named style, topping, or general craving.", "Toppings, sizes, prices, and delivery options vary by restaurant. Confirm details in the current listing before ordering."],
    popularDishes: ["Margherita pizza", "Pepperoni pizza", "Vegetarian pizza", "Chicken pizza"],
    faqs: [
      ["Where can I find pizza restaurants in Qatar?", "Search KABHI listings for pizza and check each restaurant's current menu and service information."],
      ["Can I confirm pizza toppings and allergens?", "Menu descriptions vary. Contact the restaurant directly to confirm toppings, ingredients, and allergen information."],
    ],
  },
  {
    slug: "burgers",
    name: "Burgers",
    title: "Burger Restaurants in Qatar",
    seoTitle: "Burger Restaurants in Qatar | KABHI",
    description: "Find burger restaurant listings in Qatar and explore menu options with KABHI.",
    search: "burger",
    intro: "Explore participating burger listings. Prices, ingredients, and availability are maintained by each restaurant.",
    articleTitle: "Find a burger by ingredients or craving",
    articleParagraphs: ["Browse restaurants that list burgers or search by the ingredients and flavours you prefer. Current menu details help you compare participating restaurant options.", "Restaurants control their recipes, prices, and availability. Contact a restaurant directly about substitutions, allergens, and dietary requirements."],
    popularDishes: ["Classic beef burger", "Chicken burger", "Cheeseburger", "Veggie burger"],
    faqs: [
      ["How do I find burger restaurants in Qatar?", "Search KABHI for burgers and review participating restaurant listings and current menus."],
      ["Can I ask about burger ingredients or substitutions?", "Contact the restaurant directly for ingredient, allergen, and customization information."],
    ],
  },
  {
    slug: "healthy-meals",
    name: "Healthy meals",
    title: "Healthy Meals in Qatar",
    seoTitle: "Healthy Meals in Qatar | Restaurant Listings",
    description: "Search restaurant listings for meals that fit your preferences and budget in Qatar.",
    search: "healthy",
    intro: "Search descriptions and menu details for meals that suit your preferences. For allergens or strict dietary needs, confirm ingredients directly with the restaurant.",
    articleTitle: "Search meals around your preferences",
    articleParagraphs: ["Use a dish, ingredient, or preference to explore menu listings that may fit what you are looking for. KABHI's search helps you navigate restaurant information available in the marketplace.", "The term “healthy” means different things to different people and is not a nutritional claim by KABHI. Review restaurant-provided ingredients and nutrition details, and contact the restaurant with questions."],
    popularDishes: ["Grilled chicken salad", "Lentil soup", "Vegetable bowl", "Grilled fish"],
    faqs: [
      ["Does KABHI verify that a dish is healthy?", "No. KABHI does not make nutritional claims. Review restaurant-provided information and consult the restaurant about ingredients."],
      ["Can I search meals by dietary preference?", "You can include ingredients or preferences in your search, but should confirm suitability and allergens with the restaurant."],
    ],
  },
];
