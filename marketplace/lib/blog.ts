export type BlogArticle = {
  slug: string;
  title: string;
  description: string;
  category: string;
  intro: string;
  sections: Array<{ heading: string; paragraphs?: string[]; bullets?: string[] }>;
  keywords: string[];
};

export const blogArticles: BlogArticle[] = [
  {
    slug: "finding-arabic-food-doha",
    title: "Finding Arabic food in Doha: a practical guide",
    description: "A useful way to explore Arabic food in Doha: search by dish or craving, review current menus, and confirm restaurant details before ordering.",
    category: "Food Guides",
    intro: "A good food search can start with one clear idea—or with a feeling. If you're looking for Arabic food in Doha, begin with what sounds good, then use restaurant listings to check what's actually available.",
    keywords: ["Arabic food Doha", "restaurants in Doha", "food discovery"],
    sections: [
      { heading: "Start with the dish or craving", paragraphs: ["Search for a dish you already know, a cuisine, or a flavour you feel like. If you are undecided, a broad search can help you explore before narrowing it down.", "KABHI supports natural-language food discovery, but results depend on the restaurant and menu information available in the marketplace."] },
      { heading: "Check the details that matter", paragraphs: ["Restaurant hours, prices, service areas, and menu items can change. Read the current listing and checkout details rather than relying on an old screenshot or a general search result.", "If allergies or strict dietary needs are a concern, confirm ingredients and preparation directly with the restaurant."] },
      { heading: "Keep delivery expectations restaurant-specific", paragraphs: ["Restaurants prepare orders and arrange delivery themselves. Estimated times and service availability vary, so use the restaurant's current information when deciding."] },
    ],
  },
  {
    slug: "exploring-indian-food-qatar",
    title: "How to explore Indian food across Qatar",
    description: "Search for Indian food across Qatar by dish, cuisine, or budget, and use current restaurant listings to compare your options.",
    category: "Restaurant Guides",
    intro: "A cuisine search is a starting point, not a complete menu. When exploring Indian food in Qatar, use dish names and preferences to find more specific options.",
    keywords: ["Indian food Qatar", "Indian restaurants Qatar", "food search"],
    sections: [
      { heading: "Search with the words you would use", paragraphs: ["Try a dish name, a region or cuisine, or a practical constraint such as a budget. Natural-language search can make it easier to describe what you want without knowing a restaurant's name."] },
      { heading: "Compare current menus, not assumptions", paragraphs: ["Restaurant menus differ and may change. Check each restaurant's listed ingredients, prices, portions, availability, and delivery options before placing an order."] },
      { heading: "Explore beyond the familiar", paragraphs: ["Use cuisine and dish searches to browse participating restaurants. KABHI only shows listings available in its marketplace; it does not guarantee a particular dish or restaurant is currently available."] },
    ],
  },
  {
    slug: "south-indian-food-search",
    title: "A better way to search for South Indian food in Qatar",
    description: "A practical guide to finding South Indian restaurant listings in Qatar using dish-first search and up-to-date menu details.",
    category: "Qatar Food Culture",
    intro: "Finding a specific kind of meal is easier when search starts with the food itself. Use cuisine and dish terms to explore South Indian restaurant listings in Qatar.",
    keywords: ["South Indian restaurants Qatar", "South Indian food", "Qatar food"],
    sections: [
      { heading: "Use cuisine and dish searches together", paragraphs: ["Begin with a cuisine term, then narrow your search with a dish or preference. If you're unsure, describe the meal you have in mind in everyday language."] },
      { heading: "Look at the restaurant's own details", paragraphs: ["The restaurant's listing is the best place to confirm menu items, prices, operating hours, and service area. Availability depends on each restaurant."] },
      { heading: "Ask when details are important", paragraphs: ["Menu descriptions may not contain complete ingredient or allergy information. Contact the restaurant directly if you need confirmation before ordering."] },
    ],
  },
  {
    slug: "make-a-restaurant-menu-easier-to-find",
    title: "How to make a restaurant menu easier to discover online",
    description: "Practical menu-writing guidance for restaurants: use clear dish names, accurate descriptions, useful categories, and current prices.",
    category: "Restaurant Marketing",
    intro: "A menu is more than a list of dishes. Clear, accurate menu information helps customers understand what you serve and helps food discovery tools connect relevant searches with your restaurant.",
    keywords: ["restaurant marketing", "menu optimization", "restaurant discovery"],
    sections: [
      { heading: "Use clear, recognizable dish names", paragraphs: ["Keep the dish name specific and easy to understand. If a dish has a local or house name, a concise description can provide helpful context without replacing the name customers search for."] },
      { heading: "Write descriptions that answer real questions", paragraphs: ["Mention the main ingredients or preparation details you are comfortable sharing. Avoid vague superlatives and make dietary or allergen information clear where it is verified."] },
      { heading: "Keep operational details current", bullets: ["Review prices and availability when the menu changes.", "Use consistent categories and spelling.", "Remove items that are no longer served.", "Confirm that uploaded photos represent the current dish."] },
    ],
  },
  {
    slug: "ai-and-food-discovery",
    title: "AI and food discovery: what the technology can—and cannot—do",
    description: "How natural-language food search can connect a craving with restaurant listings, and why current menu data and customer choice still matter.",
    category: "Food Technology",
    intro: "AI can help translate a phrase like “something spicy under QAR 30” into a more useful food search. It is most helpful when it works with accurate restaurant and menu information—and stays honest about what it does not know.",
    keywords: ["AI food discovery", "food technology", "AI food search"],
    sections: [
      { heading: "From intent to a useful search", paragraphs: ["Natural-language systems can interpret food, cuisine, and budget cues, then help customers explore matching listings. They should not manufacture dishes or availability that are absent from the marketplace."] },
      { heading: "The data still matters", paragraphs: ["Recommendations are only as current as the restaurant and menu information they use. Restaurants remain responsible for their menus, prices, availability, and fulfilment details."] },
      { heading: "Keep people in control", paragraphs: ["AI can support discovery without making the customer's decision. Review the restaurant information and use the separate ordering experience if you decide to order."] },
    ],
  },
  {
    slug: "restaurant-growth-and-ai",
    title: "Questions restaurants should ask before adopting AI tools",
    description: "A restaurant-focused checklist for evaluating AI discovery, menu tools, customer insights, and commercial terms.",
    category: "AI in Food Industry",
    intro: "AI can be useful when it solves a real operating or discovery problem. Before choosing a tool, restaurant owners should understand what it does, what information it uses, and what it costs.",
    keywords: ["restaurant AI", "restaurant growth", "AI in food industry"],
    sections: [
      { heading: "Ask what data the system uses", bullets: ["Does it use the restaurant's current menu and prices?", "Can the restaurant review and correct its information?", "Are customer insights based on real activity or estimates?"] },
      { heading: "Ask how recommendations are presented", paragraphs: ["A recommendation should help a customer find relevant options—not promise more orders or imply a restaurant is open when it is not. Ask how ranking works and what controls are available."] },
      { heading: "Get the commercial terms in writing", paragraphs: ["Confirm any commissions, fees, payment arrangements, and service terms before joining a platform. KABHI discusses applicable terms directly with prospective restaurant partners; this article does not set a rate or guarantee a result."] },
    ],
  },
];
