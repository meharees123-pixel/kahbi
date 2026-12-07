export type KnowledgeEntry = {
  id: string;
  title: string;
  href: string;
  content: string;
};

export const supportKnowledge: KnowledgeEntry[] = [
  {
    id: "about-kabhi",
    title: "About KABHI",
    href: "/faq",
    content: "KABHI is a Qatar-focused food marketplace that helps customers discover local restaurants and helps restaurant partners reach people looking for the food they serve. Food, your way. KABHI is a marketplace, not a courier dispatch company.",
  },
  {
    id: "customer-discovery",
    title: "Finding food on KABHI",
    href: "/ai-food-assistant",
    content: "Customers can explore by food name, craving, cuisine, dietary preference, or budget using natural language. Search results and recommendations depend on the current participating restaurant and menu information available in the marketplace. Restaurant hours, menu items, prices, and availability may change.",
  },
  {
    id: "cuisine-availability",
    title: "Cuisine availability",
    href: "/cuisines",
    content: "Customers can explore Arabic, Indian, South Indian, and other cuisine pages. A cuisine page is an exploration guide, not a promise that a specific restaurant or dish is currently available. Check current marketplace listings for participating restaurants and menu details.",
  },
  {
    id: "place-an-order",
    title: "How customers order",
    href: "/marketplace",
    content: "To place an order, customers continue to the separate KABHI ordering experience, choose a restaurant and available menu items, and complete checkout there. This public marketing website and its support chatbot do not place, cancel, or change orders and cannot access customer accounts, carts, or order history.",
  },
  {
    id: "delivery-process",
    title: "Delivery process",
    href: "/food-delivery-qatar",
    content: "Restaurants prepare orders and arrange delivery directly. KABHI does not dispatch couriers. Service areas, delivery fees, delivery estimates, and availability vary by restaurant; consult the restaurant's current listing and checkout information.",
  },
  {
    id: "restaurant-partnership",
    title: "Restaurant partnership and onboarding",
    href: "/partner-with-kabhi",
    content: "Restaurant owners can apply through the KABHI partner registration flow or contact the KABHI team. Restaurant applications are reviewed and onboarding requirements are explained directly. Submitting an inquiry or application does not guarantee acceptance or create a partnership.",
  },
  {
    id: "restaurant-pricing",
    title: "Restaurant pricing and commission",
    href: "/pricing",
    content: "KABHI does not publish a universal commission rate or fee schedule on this website. Any applicable commission, fees, payment arrangements, and commercial terms are discussed with each prospective restaurant partner and confirmed in their written agreement. The chatbot must not invent or estimate a rate.",
  },
  {
    id: "restaurant-account",
    title: "Restaurant login",
    href: "/for-restaurants",
    content: "Restaurant partners use the separate restaurant portal to manage their business, subject to approved onboarding and account access. This marketing website's chatbot cannot sign in, reset passwords, change restaurant menus, or access restaurant operations.",
  },
  {
    id: "ai-food-assistant",
    title: "AI food assistant",
    href: "/ai-food-assistant",
    content: "KABHI AI helps interpret natural-language food requests, cuisine, cravings, dietary preferences, and budgets to support discovery and recommendations. Results depend on the restaurant and menu data available. The AI support chatbot on this marketing website is a separate general-information service and has no ordering tools.",
  },
  {
    id: "customer-benefits",
    title: "Customer benefits",
    href: "/",
    content: "KABHI helps customers explore local restaurants in Qatar, search by craving or budget, compare available options, and discover new meals. The ordering application is separate from this marketing website and handles customer ordering and account features.",
  },
  {
    id: "payments",
    title: "Payments",
    href: "/faq",
    content: "Payment methods and payment instructions can vary by restaurant. Customers should review the options presented in the separate ordering experience and at checkout. The support chatbot cannot see or process any payment or refund.",
  },
  {
    id: "offers",
    title: "Offers and promotions",
    href: "/marketplace",
    content: "Offers are shown only when they are provided by participating restaurants and are active in marketplace listings. Offer eligibility, minimum order requirements, discount amounts, and expiry are subject to the restaurant's current offer details and checkout.",
  },
  {
    id: "dietary-information",
    title: "Dietary preferences",
    href: "/cuisines",
    content: "Customers may search using dietary preferences where participating restaurant and menu listings provide relevant information. Menu descriptions are supplied by restaurants. Customers with allergies or strict dietary needs should confirm ingredients and preparation directly with the restaurant.",
  },
  {
    id: "locations",
    title: "Service locations",
    href: "/locations",
    content: "KABHI focuses on Qatar. Restaurant coverage, delivery areas, and ordering availability vary by location and participating restaurant. Doha, Lusail, and Al Wakrah pages provide location guides; current listings determine what can be ordered.",
  },
  {
    id: "restaurant-visibility",
    title: "Restaurant visibility and insights",
    href: "/for-restaurants",
    content: "KABHI is designed to help customers discover restaurants through the dishes and cuisines they search for. Partner tools and analytics depend on the current onboarding and product offering. Restaurant performance outcomes vary; KABHI does not promise a specific increase in visibility, orders, or revenue.",
  },
  {
    id: "verified-ratings",
    title: "Restaurant ratings and success stories",
    href: "/success-stories",
    content: "KABHI only displays restaurant ratings when they are supported by recorded customer feedback. The public website does not publish unverified partner testimonials or invented growth metrics. Contact the KABHI team for information about the current partner community.",
  },
  {
    id: "support-boundaries",
    title: "What this support chatbot can do",
    href: "/faq",
    content: "This chatbot can answer general questions about KABHI, marketplace features, restaurant onboarding, pricing, commissions, and delivery responsibilities. It cannot place or modify orders, access carts, accounts, order history, restaurant operations, payment details, or live delivery tracking. Do not share passwords or payment information in the chat.",
  },
];
