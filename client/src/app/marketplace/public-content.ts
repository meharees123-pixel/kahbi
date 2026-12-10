export interface PublicSeoPage {
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  intro: string;
  sections: { heading: string; text: string }[];
  faqs: [string, string][];
}

export const publicSeoPages: PublicSeoPage[] = [
  {
    slug: 'ai-food-search',
    title: 'AI Food Search in Qatar',
    description: 'Find restaurants and dishes in Qatar with natural-language AI food search from KABHI.',
    keywords: ['AI food search Qatar', 'restaurant search Qatar', 'food discovery AI'],
    intro: 'Describe a craving, cuisine, dish, or budget in your own words. KABHI helps turn that intent into a useful place to start exploring local food.',
    sections: [
      { heading: 'Search the way you think about food', text: 'Try requests such as “something spicy under QAR 25” or “a family grill dinner”. Natural-language discovery helps connect everyday phrases with restaurant and menu information.' },
      { heading: 'Current listings matter', text: 'Search results depend on participating restaurants and the menu details they provide. Confirm current prices, ingredients, opening hours, and delivery coverage with the restaurant.' }
    ],
    faqs: [['What can I search for?', 'Search by dish, cuisine, craving, budget, or other food preferences. Results depend on current marketplace data.']]
  },
  {
    slug: 'ai-restaurant-discovery',
    title: 'AI Restaurant Discovery in Qatar',
    description: 'Discover Qatar restaurants by the food they serve, your preferences, and the meal you have in mind.',
    keywords: ['AI restaurant discovery Qatar', 'restaurants Qatar', 'food marketplace'],
    intro: 'KABHI makes restaurant discovery food-first: start with what you want to eat, then explore relevant participating restaurant listings.',
    sections: [
      { heading: 'From a craving to a shortlist', text: 'Use cuisine, dish, neighbourhood, or budget cues to narrow your search. Restaurant profiles help you compare the information each business makes available.' },
      { heading: 'Restaurants remain in control', text: 'Restaurants manage their menus, prices, hours, and fulfilment. Discovery helps customers explore; it does not guarantee availability or delivery to a particular address.' }
    ],
    faqs: [['Does AI guarantee a restaurant is open?', 'No. Confirm current hours, menu availability, and delivery coverage in the restaurant listing and ordering experience.']]
  },
  {
    slug: 'ai-food-assistant',
    title: 'Meet the KABHI AI Food Assistant',
    description: 'Explore Qatar food by craving, cuisine, dietary preference, or budget with KABHI AI-powered discovery.',
    keywords: ['AI food assistant Qatar', 'food recommendations', 'natural language food search'],
    intro: 'Tell KABHI what sounds good. The food assistant helps explore relevant restaurants and menu options using the information available in the marketplace.',
    sections: [
      { heading: 'Describe your meal in plain language', text: 'Ask for Arabic food, a quick lunch, or dinner ideas within a budget. Search results are based on participating restaurants and their current menu details.' },
      { heading: 'A separate assistant for website questions', text: 'The marketplace help chatbot answers general questions about KABHI. It is separate from the ordering assistant and cannot access or change orders, carts, accounts, or restaurant operations.' }
    ],
    faqs: [['Can the marketplace chatbot place an order?', 'No. It answers general KABHI questions only and has no access to carts, checkout, orders, or restaurant operations.']]
  },
  {
    slug: 'food-delivery-qatar',
    title: 'Food Delivery in Qatar',
    description: 'Discover restaurants and food listings across Qatar. Delivery coverage and fulfilment are managed by each restaurant.',
    keywords: ['food delivery Qatar', 'online food Qatar', 'Qatar restaurants'],
    intro: 'Explore participating Qatar restaurants and search by dish, cuisine, or craving. Check each restaurant for current menus, service areas, and ordering details.',
    sections: [
      { heading: 'Explore local restaurants', text: 'KABHI brings restaurant discovery and food search together. Listings and delivery availability depend on current information supplied by each business.' },
      { heading: 'Restaurants handle delivery', text: 'Restaurants prepare orders and arrange delivery directly. KABHI does not dispatch couriers; service areas, fees, and estimates vary by restaurant.' }
    ],
    faqs: [['Who delivers KABHI orders?', 'Restaurants prepare orders and arrange delivery directly. KABHI does not operate a courier fleet.']]
  },
  {
    slug: 'food-delivery-doha',
    title: 'Food Delivery in Doha',
    description: 'Explore restaurant listings and food delivery options in Doha, Qatar, with KABHI.',
    keywords: ['food delivery Doha', 'restaurants in Doha', 'Doha food'],
    intro: 'Search Doha restaurant listings by dish, cuisine, or craving, then check whether the restaurant serves your address.',
    sections: [
      { heading: 'Search by food or neighbourhood', text: 'Start with a meal or cuisine and review the current restaurant listing. Service areas vary across Doha and are set by each restaurant.' },
      { heading: 'Confirm the latest details', text: 'Menus, prices, opening times, and delivery estimates can change. Check the restaurant’s current information before ordering.' }
    ],
    faqs: [['Do all Doha restaurants deliver everywhere?', 'No. Each restaurant sets its own service area. Confirm coverage for your address in the restaurant listing and ordering experience.']]
  },
  {
    slug: 'food-delivery-lusail',
    title: 'Food Delivery in Lusail',
    description: 'Discover participating restaurant listings in Lusail and check current service details on KABHI.',
    keywords: ['food delivery Lusail', 'Lusail restaurants', 'Lusail food'],
    intro: 'Browse participating restaurants in Lusail and search for the meal you want. Delivery coverage depends on the restaurant and your address.',
    sections: [
      { heading: 'Find food by craving', text: 'Search by cuisine or a specific dish, then review the restaurant details and menu information available on KABHI.' },
      { heading: 'Check address-level coverage', text: 'A restaurant listing does not mean every Lusail address is within its service area. Confirm availability and terms with the restaurant.' }
    ],
    faqs: [['Can every restaurant deliver across Lusail?', 'No. Delivery coverage is restaurant-specific and may vary by address.']]
  },
  {
    slug: 'arabic-food-qatar',
    title: 'Arabic Food in Qatar',
    description: 'Explore Arabic restaurant listings and discover local dishes across Qatar with KABHI.',
    keywords: ['Arabic food Qatar', 'Arabic restaurants Qatar', 'Qatar cuisine'],
    intro: 'Explore participating Arabic restaurants and search menus for the flavours and dishes you have in mind.',
    sections: [
      { heading: 'Start with a dish or flavour', text: 'Search by Arabic cuisine, a dish name, or a specific craving. Listings show participating restaurants and information they provide.' },
      { heading: 'Browse current menus', text: 'Menu items, ingredients, prices, and availability may change. Check restaurant details and contact the business about allergens or dietary needs.' }
    ],
    faqs: [['How do I find Arabic food in Qatar?', 'Browse restaurant listings or search by dish, cuisine, flavour, or budget.']]
  },
  {
    slug: 'indian-food-qatar',
    title: 'Indian Food in Qatar',
    description: 'Discover Indian restaurant listings and menu options in Qatar using KABHI food search.',
    keywords: ['Indian food Qatar', 'Indian restaurants Qatar', 'Indian cuisine Qatar'],
    intro: 'Find Indian food by cuisine, regional preference, or the dish you would like to eat.',
    sections: [
      { heading: 'Search by dish and preference', text: 'Try familiar dishes, a regional cuisine, or a budget. KABHI helps explore participating restaurant listings.' },
      { heading: 'Review restaurant information', text: 'Restaurants supply their menus and prices. Confirm ingredients, spice levels, availability, and delivery options directly with the restaurant.' }
    ],
    faqs: [['Can I filter Indian meals by dietary preference?', 'Include preferences in your search and confirm ingredients and suitability with the restaurant.']]
  },
  {
    slug: 'south-indian-food-qatar',
    title: 'South Indian Food in Qatar',
    description: 'Search Qatar restaurant listings for South Indian dishes and cuisine with KABHI.',
    keywords: ['South Indian food Qatar', 'South Indian restaurants Qatar', 'dosa Qatar'],
    intro: 'Search participating menus for South Indian dishes and explore restaurants that list the cuisine.',
    sections: [
      { heading: 'Search by dish', text: 'Try a dish name or cuisine term, then review current menu details and restaurant information.' },
      { heading: 'Check availability directly', text: 'Cuisine pages are discovery guides, not a promise that a specific dish is currently served. Availability varies by restaurant.' }
    ],
    faqs: [['Can I find dosa in Qatar?', 'Search current restaurant and menu listings by dish name; availability varies by restaurant.']]
  },
  {
    slug: 'biryani-qatar',
    title: 'Biryani in Qatar',
    description: 'Explore biryani restaurant and menu listings in Qatar with KABHI.',
    keywords: ['biryani Qatar', 'biryani restaurants Qatar', 'biryani delivery'],
    intro: 'Search participating restaurant menus for biryani and compare the details each restaurant provides.',
    sections: [
      { heading: 'Compare menu details', text: 'Biryani styles, ingredients, portions, and prices differ. Review each restaurant’s current menu before choosing.' },
      { heading: 'Confirm dietary needs', text: 'Menu information is supplied by restaurants. Contact the restaurant directly about ingredients, allergens, or preparation.' }
    ],
    faqs: [['How do I find biryani in Qatar?', 'Search KABHI listings for biryani and review current restaurant menus and service details.']]
  },
  {
    slug: 'grill-restaurants-qatar',
    title: 'Grill Restaurants in Qatar',
    description: 'Find grill restaurant listings and grilled food in Qatar through KABHI.',
    keywords: ['grill restaurants Qatar', 'grilled food Qatar', 'mixed grill Qatar'],
    intro: 'Explore participating grill restaurants and search by the grilled dishes and flavours you are craving.',
    sections: [
      { heading: 'Search for a specific meal', text: 'Try a dish name, cuisine, or a broader craving, then review restaurant listings and menus.' },
      { heading: 'Restaurant details can change', text: 'Preparation methods, menu items, and delivery areas are managed by each restaurant. Confirm the latest details directly.' }
    ],
    faqs: [['Can I order grill food for delivery?', 'Delivery depends on the restaurant’s service area and current availability.']]
  },
  {
    slug: 'restaurant-marketplace-qatar',
    title: 'Restaurant Marketplace in Qatar',
    description: 'KABHI connects customers with restaurant listings and helps businesses get discovered through food-first search.',
    keywords: ['restaurant marketplace Qatar', 'restaurant discovery Qatar', 'food marketplace'],
    intro: 'KABHI is a food marketplace for Qatar, bringing restaurant discovery, AI-assisted search, and customer ordering together.',
    sections: [
      { heading: 'For customers', text: 'Discover restaurants by dish, cuisine, craving, or budget and review current menu information before ordering.' },
      { heading: 'For restaurants', text: 'Restaurant partners can apply to join and use marketplace tools to help customers discover their menus. Commercial terms are discussed directly.' }
    ],
    faqs: [['Does KABHI deliver orders?', 'Restaurants prepare orders and arrange delivery directly. KABHI does not dispatch couriers.']]
  },
  {
    slug: 'restaurants-in-qatar',
    title: 'Restaurants in Qatar',
    description: 'Discover participating restaurants in Qatar and search menus by cuisine, dish, or craving.',
    keywords: ['restaurants in Qatar', 'Qatar restaurant listings', 'food discovery Qatar'],
    intro: 'Explore participating restaurants across Qatar and use food-first search to find a meal that fits your plans.',
    sections: [
      { heading: 'Explore current listings', text: 'Browse restaurant profiles and menu information supplied by each business. Availability and service areas can change.' },
      { heading: 'Find a restaurant by food', text: 'Search by cuisine, dish, craving, or budget to discover local options.' }
    ],
    faqs: [['Are all restaurants in Qatar listed?', 'No. KABHI shows participating restaurants whose listings are currently available.']]
  },
  {
    slug: 'for-restaurants',
    title: 'Grow Your Restaurant with KABHI',
    description: 'Learn how KABHI helps restaurants in Qatar improve food discovery and reach new customers.',
    keywords: ['restaurant partnership Qatar', 'restaurant marketing Qatar', 'restaurant growth'],
    intro: 'Help customers discover your restaurant through the dishes, cuisines, and experiences you offer.',
    sections: [
      { heading: 'Get discovered for your menu', text: 'Food-first search can connect customer intent with restaurant listings and menu information.' },
      { heading: 'A clearer view of your business', text: 'Partner tools and analytics depend on the current service offering. Our team will explain onboarding and commercial terms directly.' }
    ],
    faqs: [['How can my restaurant join?', 'Use the partner registration form or contact KABHI to discuss onboarding and next steps.']]
  },
  {
    slug: 'pricing',
    title: 'KABHI Pricing for Restaurant Partners',
    description: 'Talk with KABHI about restaurant partnership pricing, commissions, and commercial terms in Qatar.',
    keywords: ['KABHI pricing', 'restaurant commission Qatar', 'restaurant marketplace fees'],
    intro: 'Commercial terms vary by partnership. KABHI shares applicable fees, commissions, and payment arrangements directly with prospective restaurant partners.',
    sections: [
      { heading: 'Clear terms before onboarding', text: 'Our team discusses the relevant terms for your business and confirms agreed terms in writing before onboarding.' },
      { heading: 'No one-size-fits-all promise', text: 'This page does not publish or imply a universal commission rate. Contact KABHI for current details.' }
    ],
    faqs: [['What commission does KABHI charge?', 'Applicable commissions and fees are discussed directly with each prospective partner and confirmed in the written agreement.']]
  },
  {
    slug: 'success-stories',
    title: 'KABHI Restaurant Community',
    description: 'Learn about the KABHI marketplace and how restaurants can join its growing Qatar community.',
    keywords: ['KABHI restaurants', 'restaurant partners Qatar', 'food marketplace stories'],
    intro: 'KABHI is building a more natural way for customers to discover the restaurants and dishes they love.',
    sections: [
      { heading: 'Built around real restaurant information', text: 'Marketplace listings reflect participating restaurant data. We do not publish unverified performance claims or invented growth results.' },
      { heading: 'Become a partner', text: 'Contact our team to learn about onboarding, tools, and current commercial terms.' }
    ],
    faqs: [['Does KABHI guarantee more orders?', 'No. Results vary by restaurant and customer demand; KABHI does not guarantee sales or visibility outcomes.']]
  },
  {
    slug: 'contact',
    title: 'Contact KABHI',
    description: 'Contact KABHI about restaurant partnerships, marketplace questions, or customer support in Qatar.',
    keywords: ['contact KABHI', 'KABHI restaurant partnerships', 'KABHI support'],
    intro: 'Have a question about the marketplace or want to explore a restaurant partnership? Send us a note and our team will follow up.',
    sections: [{ heading: 'Restaurant partners and customers', text: 'Use the form to tell us what you are looking for. For order-specific help, use the customer ordering experience.' }],
    faqs: [['How do I contact KABHI about a restaurant partnership?', 'Choose Restaurant in the inquiry form and share a few details. The KABHI team will follow up about onboarding.']]
  },
  {
    slug: 'faq',
    title: 'KABHI Frequently Asked Questions',
    description: 'Answers about KABHI food discovery, restaurant partnerships, AI features, payments, and delivery in Qatar.',
    keywords: ['KABHI FAQ', 'food delivery Qatar questions', 'restaurant partnership FAQ'],
    intro: 'Quick answers about discovering food, joining KABHI, and how the marketplace works.',
    sections: [{ heading: 'Still have a question?', text: 'Ask the KABHI marketplace guide for general information, or contact our team.' }],
    faqs: [
      ['How do I find food on KABHI?', 'Search by craving, dish, cuisine, or budget and explore participating restaurant listings.'],
      ['How can my restaurant join?', 'Submit a partner inquiry and the KABHI team will explain onboarding and next steps.'],
      ['Who delivers KABHI orders?', 'Restaurants prepare orders and arrange delivery directly. KABHI does not dispatch couriers.'],
      ['Can the marketplace chatbot place an order?', 'No. The website help chatbot answers general questions only and cannot access orders or carts.']
    ]
  },
  {
    slug: 'ai-food-ordering-platform',
    title: 'AI Food Ordering Platform in Qatar',
    description: 'Explore KABHI’s AI-powered food marketplace. Search naturally, discover restaurants, and continue to the separate ordering experience.',
    keywords: ['AI food ordering platform', 'AI food discovery Qatar', 'restaurant marketplace Qatar'],
    intro: 'KABHI is building an AI-powered food marketplace for Qatar. Search by craving, cuisine, dish, or budget, then choose whether to continue to the separate ordering experience.',
    sections: [
      { heading: 'AI supports food discovery', text: 'Describe a meal in everyday language and explore restaurant listings that match the available menu information. Recommendations are suggestions, not guarantees of price, availability, or delivery.' },
      { heading: 'Ordering remains separate', text: 'This marketplace website’s support guide answers general questions only. It cannot access carts, place orders, retrieve customer order records, or change restaurant menus. Restaurants prepare orders and arrange delivery directly.' }
    ],
    faqs: [
      ['Can KABHI AI place an order?', 'No. The marketplace support chatbot is separate from ordering and cannot access carts, checkout, orders, or restaurant operations.'],
      ['Who prepares and delivers orders?', 'Restaurants prepare orders and arrange delivery directly. Service areas and delivery details vary by restaurant.']
    ]
  },
  {
    slug: 'partner-with-kabhi',
    title: 'Partner with KABHI',
    description: 'Partner with KABHI to help more people in Qatar discover your restaurant. Start a conversation about onboarding and marketplace fit.',
    keywords: ['partner with KABHI', 'restaurant onboarding Qatar', 'restaurant marketplace Qatar'],
    intro: 'Introduce your restaurant and speak with the KABHI team about onboarding, marketplace features, and current commercial terms.',
    sections: [
      { heading: 'A thoughtful start to partnership', text: 'KABHI helps customers discover participating restaurants through dishes, cuisine, and food-first search. Restaurant participation, tools, and availability depend on current onboarding and product terms.' },
      { heading: 'Review the details together', text: 'Our team will explain onboarding requirements, fees, commissions, and service terms before you decide whether to proceed. Sending an inquiry is not a guarantee of acceptance or a binding partnership.' }
    ],
    faqs: [
      ['How can my restaurant join KABHI?', 'Submit a restaurant inquiry or use the partner registration flow. The KABHI team will explain onboarding and next steps.'],
      ['What commission does KABHI charge?', 'Current fees and commissions are discussed directly with prospective partners and confirmed in writing before onboarding.']
    ]
  },
  {
    slug: 'privacy',
    title: 'KABHI Privacy',
    description: 'Read about privacy and information handling on the KABHI public marketplace website.',
    keywords: ['KABHI privacy', 'marketplace privacy'],
    intro: 'KABHI uses the information you provide to respond to your inquiry and improve the public marketplace experience.',
    sections: [{ heading: 'Contact us about privacy', text: 'For privacy questions or requests, use the contact form and tell us how we can help.' }],
    faqs: []
  },
  {
    slug: 'terms',
    title: 'KABHI Terms',
    description: 'Terms for using the KABHI public marketplace and marketing website.',
    keywords: ['KABHI terms', 'marketplace website terms'],
    intro: 'Use this website lawfully and provide accurate information when contacting KABHI.',
    sections: [{ heading: 'Marketplace information', text: 'Restaurant listings and menu details are supplied by businesses and may change. Confirm prices, ingredients, availability, and service details with the restaurant.' }],
    faqs: []
  }
];

export const cuisinePages = [
  { slug: 'arabic', name: 'Arabic', description: 'Explore Arabic restaurant listings and local dishes across Qatar.', search: 'Arabic', dishes: ['Machboos', 'Harees', 'Shawarma', 'Mixed grill'] },
  { slug: 'indian', name: 'Indian', description: 'Discover Indian restaurants and meals in Qatar.', search: 'Indian', dishes: ['Biryani', 'Butter chicken', 'Dosa', 'Paneer curry'] },
  { slug: 'south-indian', name: 'South Indian', description: 'Search Qatar listings for South Indian food and restaurant menus.', search: 'South Indian', dishes: ['Dosa', 'Idli', 'Uttapam', 'Sambar'] },
  { slug: 'biryani', name: 'Biryani', description: 'Search restaurant menus for biryani dishes in Qatar.', search: 'biryani', dishes: ['Chicken biryani', 'Mutton biryani', 'Vegetable biryani'] },
  { slug: 'grill', name: 'Grill', description: 'Explore grilled dishes and grill restaurant listings in Qatar.', search: 'grill', dishes: ['Mixed grill', 'Kebab', 'Grilled chicken'] },
  { slug: 'pizza', name: 'Pizza', description: 'Explore pizza restaurants and menu listings in Qatar.', search: 'pizza', dishes: ['Margherita pizza', 'Pepperoni pizza', 'Vegetarian pizza'] },
  { slug: 'burgers', name: 'Burgers', description: 'Find burger restaurant listings in Qatar.', search: 'burger', dishes: ['Classic beef burger', 'Chicken burger', 'Cheeseburger'] },
  { slug: 'healthy-meals', name: 'Healthy meals', description: 'Search restaurant listings for meals that fit your preferences.', search: 'healthy', dishes: ['Grilled chicken salad', 'Lentil soup', 'Vegetable bowl'] }
];

export const locationPages = [
  { slug: 'doha', name: 'Doha', title: 'Food Delivery in Doha', description: 'Explore restaurant and food listings in Doha, Qatar.', search: 'Doha' },
  { slug: 'lusail', name: 'Lusail', title: 'Food Delivery in Lusail', description: 'Discover local restaurant listings in Lusail and check current delivery details.', search: 'Lusail' },
  { slug: 'wakrah', name: 'Al Wakrah', title: 'Food Delivery in Al Wakrah', description: 'Explore restaurant listings in Al Wakrah, Qatar.', search: 'Wakrah' }
];

export interface BlogArticle {
  slug: string;
  title: string;
  description: string;
  summary: string;
  category: string;
  image: string;
  imageAlt: string;
  keywords: string[];
  relatedRestaurantQuery: string;
  intro: string;
  sections: { heading: string; paragraphs?: string[]; bullets?: string[] }[];
}

export const blogArticles: BlogArticle[] = [
  {
    slug: 'finding-arabic-food-doha',
    title: 'Finding Arabic food in Doha: a practical guide',
    description: 'A useful way to explore Arabic food in Doha: search by dish or craving, review current menus, and confirm restaurant details before ordering.',
    summary: 'Start with a dish or craving, compare current restaurant menus, and confirm hours, prices, and delivery coverage directly. Restaurants manage preparation and delivery.',
    category: 'Food Guides',
    image: '/assets/banners/qatars-local-table.webp',
    imageAlt: 'A plated Qatar-inspired rice and chicken dish with fresh herbs.',
    keywords: ['Arabic food Doha', 'restaurants in Doha', 'food discovery'],
    relatedRestaurantQuery: 'Arabic',
    intro: 'A good food search can start with one clear idea—or with a feeling. If you’re looking for Arabic food in Doha, begin with what sounds good, then use restaurant listings to check what is currently available.',
    sections: [
      { heading: 'Start with the dish or craving', paragraphs: ['Search for a dish you already know, a cuisine, or a flavour you feel like. If you are undecided, a broad search can help you explore before narrowing it down.', 'KABHI supports natural-language food discovery, but results depend on the restaurant and menu information available in the marketplace.'] },
      { heading: 'Check the details that matter', paragraphs: ['Restaurant hours, prices, service areas, and menu items can change. Read the current listing and ordering details rather than relying on an old screenshot or a general search result.', 'If allergies or strict dietary needs are a concern, confirm ingredients and preparation directly with the restaurant.'] },
      { heading: 'Keep delivery expectations restaurant-specific', paragraphs: ['Restaurants prepare orders and arrange delivery themselves. Estimated times and service availability vary, so use the restaurant’s current information when deciding.'] }
    ]
  },
  {
    slug: 'exploring-indian-food-qatar',
    title: 'How to explore Indian food across Qatar',
    description: 'Search for Indian food across Qatar by dish, cuisine, or budget, and use current restaurant listings to compare your options.',
    summary: 'Explore Indian food by dish, cuisine, or budget. Treat marketplace listings as a starting point and verify menu details and service availability before ordering.',
    category: 'Restaurant Guides',
    image: '/assets/banners/fresh-breakfast.webp',
    imageAlt: 'A freshly prepared breakfast plate served in a restaurant.',
    keywords: ['Indian food Qatar', 'Indian restaurants Qatar', 'food search'],
    relatedRestaurantQuery: 'Indian',
    intro: 'A cuisine search is a starting point, not a complete menu. When exploring Indian food in Qatar, use dish names and preferences to find more specific options.',
    sections: [
      { heading: 'Search with the words you would use', paragraphs: ['Try a dish name, a region or cuisine, or a practical constraint such as a budget. Natural-language search can make it easier to describe what you want without knowing a restaurant’s name.'] },
      { heading: 'Compare current menus, not assumptions', paragraphs: ['Restaurant menus differ and may change. Check each restaurant’s listed ingredients, prices, portions, availability, and delivery options before placing an order.'] },
      { heading: 'Explore beyond the familiar', paragraphs: ['Use cuisine and dish searches to browse participating restaurants. KABHI only shows listings available in its marketplace; it does not guarantee a particular dish or restaurant is currently available.'] }
    ]
  },
  {
    slug: 'south-indian-food-search',
    title: 'A better way to search for South Indian food in Qatar',
    description: 'A practical guide to finding South Indian restaurant listings in Qatar using dish-first search and up-to-date menu details.',
    summary: 'Search with cuisine and dish names to find relevant South Indian listings. Confirm current menus, hours, prices, and delivery coverage with each restaurant.',
    category: 'Qatar Food Culture',
    image: '/assets/banners/weekend-family-deals.webp',
    imageAlt: 'A shareable restaurant meal presented with colorful fresh sides.',
    keywords: ['South Indian restaurants Qatar', 'South Indian food', 'Qatar food'],
    relatedRestaurantQuery: 'South Indian',
    intro: 'Finding a specific kind of meal is easier when search starts with the food itself. Use cuisine and dish terms to explore South Indian restaurant listings in Qatar.',
    sections: [
      { heading: 'Use cuisine and dish searches together', paragraphs: ['Begin with a cuisine term, then narrow your search with a dish or preference. If you’re unsure, describe the meal you have in mind in everyday language.'] },
      { heading: 'Look at the restaurant’s own details', paragraphs: ['The restaurant’s listing is the best place to confirm menu items, prices, operating hours, and service area. Availability depends on each restaurant.'] },
      { heading: 'Ask when details are important', paragraphs: ['Menu descriptions may not contain complete ingredient or allergy information. Contact the restaurant directly if you need confirmation before ordering.'] }
    ]
  },
  {
    slug: 'make-a-restaurant-menu-easier-to-find',
    title: 'How to make a restaurant menu easier to discover online',
    description: 'Practical menu-writing guidance for restaurants: use clear dish names, accurate descriptions, useful categories, and current prices.',
    summary: 'Make menus easier to discover with clear dish names, accurate descriptions, consistent categories, current prices, and representative photos.',
    category: 'Restaurant Marketing',
    image: '/assets/banners/direct-from-restaurants.webp',
    imageAlt: 'A modern restaurant dining room ready to welcome guests.',
    keywords: ['restaurant marketing', 'menu optimization', 'restaurant discovery'],
    relatedRestaurantQuery: 'restaurant',
    intro: 'A menu is more than a list of dishes. Clear, accurate menu information helps customers understand what you serve and helps food discovery tools connect relevant searches with your restaurant.',
    sections: [
      { heading: 'Use clear, recognizable dish names', paragraphs: ['Keep the dish name specific and easy to understand. If a dish has a local or house name, a concise description can provide helpful context without replacing the name customers search for.'] },
      { heading: 'Write descriptions that answer real questions', paragraphs: ['Mention the main ingredients or preparation details you are comfortable sharing. Avoid vague superlatives and make dietary or allergen information clear where it is verified.'] },
      { heading: 'Keep operational details current', bullets: ['Review prices and availability when the menu changes.', 'Use consistent categories and spelling.', 'Remove items that are no longer served.', 'Confirm that uploaded photos represent the current dish.'] }
    ]
  },
  {
    slug: 'ai-and-food-discovery',
    title: 'AI and food discovery: what the technology can—and cannot—do',
    description: 'How natural-language food search can connect a craving with restaurant listings, and why current menu data and customer choice still matter.',
    summary: 'AI can connect food preferences with restaurant listings, but recommendations depend on current data. Review details and keep customers in control.',
    category: 'Food Technology',
    image: '/assets/banners/qatars-local-table.webp',
    imageAlt: 'A close-up of a freshly prepared restaurant dish with herbs and spices.',
    keywords: ['AI food discovery', 'food technology', 'AI food search'],
    relatedRestaurantQuery: 'restaurants',
    intro: 'AI can help translate a phrase like “something spicy under QAR 30” into a more useful food search. It is most helpful when it works with accurate restaurant and menu information—and stays honest about what it does not know.',
    sections: [
      { heading: 'From intent to a useful search', paragraphs: ['Natural-language systems can interpret food, cuisine, and budget cues, then help customers explore matching listings. They should not manufacture dishes or availability that are absent from the marketplace.'] },
      { heading: 'The data still matters', paragraphs: ['Recommendations are only as current as the restaurant and menu information they use. Restaurants remain responsible for their menus, prices, availability, and fulfilment details.'] },
      { heading: 'Keep people in control', paragraphs: ['AI can support discovery without making the customer’s decision. Review the restaurant information and use the separate ordering experience if you decide to order.'] }
    ]
  },
  {
    slug: 'restaurant-growth-and-ai',
    title: 'Questions restaurants should ask before adopting AI tools',
    description: 'A restaurant-focused checklist for evaluating AI discovery, menu tools, customer insights, and commercial terms.',
    summary: 'Evaluate AI tools by checking data accuracy, recommendation controls, operational fit, and written commercial terms. Avoid relying on unverified growth claims.',
    category: 'AI in Food Industry',
    image: '/assets/banners/direct-from-restaurants.webp',
    imageAlt: 'A contemporary restaurant interior with tables set for service.',
    keywords: ['restaurant AI', 'restaurant growth', 'AI in food industry'],
    relatedRestaurantQuery: 'restaurant',
    intro: 'AI can be useful when it solves a real operating or discovery problem. Before choosing a tool, restaurant owners should understand what it does, what information it uses, and what it costs.',
    sections: [
      { heading: 'Ask what data the system uses', bullets: ['Does it use the restaurant’s current menu and prices?', 'Can the restaurant review and correct its information?', 'Are customer insights based on real activity or estimates?'] },
      { heading: 'Ask how recommendations are presented', paragraphs: ['A recommendation should help a customer find relevant options—not promise more orders or imply a restaurant is open when it is not. Ask how ranking works and what controls are available.'] },
      { heading: 'Get the commercial terms in writing', paragraphs: ['Confirm any commissions, fees, payment arrangements, and service terms before joining a platform. KABHI discusses applicable terms directly with prospective restaurant partners; this article does not set a rate or guarantee a result.'] }
    ]
  }
];
