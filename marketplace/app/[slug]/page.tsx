import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AnalyticsPreferenceButton } from "@/components/analytics-consent";
import Breadcrumbs from "@/components/breadcrumbs";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import { socialMetadata } from "@/lib/seo-metadata";

type LandingPage = {
  title: string;
  seoTitle?: string;
  keywords?: string[];
  heading: string;
  description: string;
  paragraphs: string[];
  sectionTitle: string;
  points: string[];
  cta: string;
  faqs?: [string, string][];
};

const pages: Record<string, LandingPage> = {
  "restaurants-in-qatar": {
    title: "Restaurants in Qatar",
    heading: "Local kitchens. Qatar-sized appetite.",
    description: "Discover restaurants across Qatar with KABHI's AI-powered marketplace, made to help you find your next local favourite.",
    paragraphs: [
      "From a quick bite to a meal worth sharing, Qatar's local restaurant scene has something for every craving. KABHI helps make those choices easier to explore with a food-first marketplace that understands natural language.",
      "Search for a cuisine, a specific dish, something spicy, or a meal within your budget. KABHI is being built to make independent restaurants easier to find and to help customers discover food beyond the familiar.",
      "Restaurant coverage and delivery options depend on what each participating restaurant offers in your area. Explore current listings in the marketplace for the most up-to-date information.",
    ],
    sectionTitle: "Discover Qatar, one craving at a time",
    points: ["Find restaurants through the dishes they serve.", "Explore Arabic, Indian, South Indian, and more.", "Use natural language to describe what sounds good.", "See restaurant-specific availability and delivery information."],
    cta: "Browse the marketplace",
  },
  "indian-food-qatar": {
    title: "Indian Food in Qatar",
    seoTitle: "Indian Food in Qatar | Restaurants & Dishes",
    keywords: ["Indian food Qatar", "Indian restaurants Qatar", "Indian dishes", "food marketplace Qatar"],
    heading: "Find Indian food in Qatar, your way.",
    description: "Explore Indian restaurant and meal listings in Qatar. Search naturally by regional cuisine, favourite dish, craving, or budget.",
    paragraphs: [
      "Looking for Indian food in Qatar? KABHI helps you discover marketplace listings by the food you have in mind—from a familiar favourite to something new on the menu.",
      "Search for a dish, cuisine, or craving in your own words. KABHI's AI-assisted discovery can help surface relevant restaurant options when listings and menu information are available.",
      "Restaurant menus, opening times, prices, and delivery availability change. Check each restaurant's current listing before ordering. Restaurants prepare and deliver orders themselves.",
    ],
    sectionTitle: "Find your kind of Indian food",
    points: ["Search for dishes by name or cuisine.", "Explore options across Qatar's participating restaurants.", "Use budget and craving details to guide discovery.", "Check restaurant listings for current menu and delivery information."],
    cta: "Explore restaurants",
    faqs: [
      ["How can I find Indian food in Qatar on KABHI?", "Search participating listings by Indian cuisine, a dish name, craving, or budget. Results depend on current restaurant and menu information."],
      ["Can I find vegetarian Indian meals?", "Search menu descriptions for vegetarian options, then confirm ingredients and dietary requirements with the restaurant before ordering."],
      ["Does KABHI deliver Indian food across Qatar?", "Service areas and delivery are managed by each restaurant and vary by location. Check the restaurant's current listing."],
    ],
  },
  "arabic-food-qatar": {
    title: "Arabic Food in Qatar",
    seoTitle: "Arabic Food in Qatar | Restaurants & Dishes",
    keywords: ["Arabic food Qatar", "Arabic restaurants Qatar", "Qatari food", "grill restaurants Qatar"],
    heading: "Discover Arabic food in Qatar.",
    description: "Discover Arabic restaurant and meal listings in Qatar with natural-language food search, from local favourites to a new craving.",
    paragraphs: [
      "Qatar's food scene brings together comforting Arabic dishes, local favourites, and flavours from across the region. KABHI helps you search marketplace listings for the food that sounds good to you.",
      "Describe what you're craving—perhaps something grilled, filling, or a favourite Arabic dish. AI-assisted discovery can help you explore relevant restaurant listings when menu information is available.",
      "Available restaurants, menu items, and delivery options depend on your location and the restaurants currently on the marketplace. Please check each listing for the latest details.",
    ],
    sectionTitle: "Explore Arabic food around Qatar",
    points: ["Search by dish, flavour, or cuisine.", "Explore participating local restaurant listings.", "Find ideas using your budget or craving.", "Restaurants are responsible for preparation and delivery."],
    cta: "Explore the marketplace",
    faqs: [
      ["What Arabic food can I search for in Qatar?", "Search by a dish or describe the flavours you want. Results depend on participating restaurants and the menu details currently listed."],
      ["Can I find Arabic grilled food on KABHI?", "You can search for grilled food and Arabic cuisine. Check each restaurant's current menu to confirm available dishes."],
      ["Do restaurants on KABHI deliver Arabic food?", "Restaurants decide their service areas and arrange delivery themselves. Availability can vary by neighbourhood and time."],
    ],
  },
  "south-indian-restaurants-qatar": {
    title: "South Indian Restaurants in Qatar",
    seoTitle: "South Indian Restaurants in Qatar",
    keywords: ["South Indian restaurants Qatar", "South Indian food Qatar", "dosa Qatar", "idli Qatar"],
    heading: "Explore South Indian restaurants in Qatar.",
    description: "Explore South Indian restaurant listings in Qatar. Search for familiar dishes or follow a craving to find participating local restaurants.",
    paragraphs: [
      "Searching for South Indian restaurants in Qatar? KABHI is a food marketplace that helps you explore local restaurant listings and search for the dishes and cuisines you have in mind.",
      "Try a natural-language search for a favourite dish or describe what you're craving. AI-assisted discovery uses the restaurant and menu information available on the marketplace to guide your exploration.",
      "Restaurant participation and menu availability vary. Check the current listing for hours, prices, delivery details, and the dishes offered by each restaurant.",
    ],
    sectionTitle: "Search for South Indian favourites",
    points: ["Explore participating restaurants in Qatar.", "Search by dish, cuisine, or craving.", "Review current menu and restaurant details.", "Food preparation and delivery are managed by restaurants."],
    cta: "Find local restaurants",
    faqs: [
      ["How do I find South Indian restaurants in Qatar?", "Browse KABHI's South Indian listings or search by cuisine and dish. Restaurant coverage depends on participating partners."],
      ["Can I search for dosa or idli?", "Yes. Search for a dish by name and review current menu listings. Availability is set by each restaurant."],
      ["Does KABHI confirm dietary ingredients?", "Menu information is provided by restaurants. Contact the restaurant directly about ingredients, allergens, or dietary needs."],
    ],
  },
  "restaurant-marketplace-qatar": {
    title: "Restaurant Marketplace in Qatar",
    seoTitle: "Restaurant Marketplace in Qatar",
    keywords: ["restaurant marketplace Qatar", "restaurants Qatar", "AI food discovery", "restaurant partners Qatar"],
    heading: "Qatar's restaurant marketplace, built for food discovery.",
    description: "KABHI is a Qatar restaurant marketplace designed for food-first discovery, helping customers explore local restaurants through natural-language search.",
    paragraphs: [
      "KABHI brings restaurants and customers together in a food marketplace built for Qatar. Customers can discover participating restaurant listings by searching for food, cuisine, cravings, and budgets.",
      "Restaurants interested in joining can learn about partner onboarding, how discovery works, and current commercial terms directly with the KABHI team.",
      "Restaurants manage their menus, prepare orders, and arrange delivery. Marketplace availability, service areas, and features can vary by partner.",
    ],
    sectionTitle: "A local marketplace with food at the centre",
    points: ["Help customers explore restaurants by what they serve.", "Search naturally by meal, cuisine, craving, or budget.", "Give restaurant partners a dedicated onboarding path.", "Keep fulfilment with the restaurant that prepares the food."],
    cta: "Learn about partnering",
    faqs: [
      ["What is KABHI's restaurant marketplace?", "KABHI is a Qatar-focused marketplace where customers can discover participating restaurants and explore their menus."],
      ["How do restaurants join the marketplace?", "Restaurant owners can contact KABHI or start the partner registration process. The team explains onboarding and current terms."],
      ["Who prepares and delivers marketplace orders?", "Restaurants prepare orders and arrange delivery directly. KABHI does not dispatch couriers."],
    ],
  },
  "ai-food-ordering-platform": {
    title: "AI Food Ordering Platform in Qatar",
    heading: "AI-powered food discovery, made for Qatar.",
    description: "Explore KABHI's AI-powered food marketplace. Search naturally, discover restaurants, and continue to the separate ordering experience.",
    paragraphs: [
      "KABHI is building an AI-powered food marketplace for Qatar. The AI food assistant helps customers explore dishes and restaurants using everyday language, from favourite cuisines to cravings and budgets.",
      "AI supports discovery and recommendations; the customer chooses whether to proceed through the separate ordering experience. This marketing website's chatbot only answers general KABHI questions and cannot modify carts, place orders, access order records, or change restaurant menus.",
      "Recommendations depend on restaurant and menu information available in the marketplace. Restaurants remain responsible for preparing orders and arranging delivery.",
    ],
    sectionTitle: "Food discovery with a clear human choice",
    points: ["Describe what you feel like eating.", "Explore relevant restaurant and menu options.", "Review the restaurant details and make your own choice.", "Ordering and fulfilment remain separate from this support chatbot."],
    cta: "Explore KABHI",
  },
  "food-delivery-qatar": {
    title: "Food Delivery in Qatar",
    seoTitle: "Food Delivery in Qatar | Find Restaurants",
    keywords: ["food delivery Qatar", "restaurants Qatar", "online food marketplace Qatar", "AI food search"],
    heading: "Find food delivery in Qatar, your way.",
    description: "Find local restaurants and meals in Qatar with AI-assisted food discovery. Search naturally, explore your options, and order from restaurants.",
    paragraphs: [
      "Looking for food delivery in Qatar? KABHI brings local restaurant discovery and AI-assisted search together in one marketplace. Describe what you are craving, tell us your budget, or search for the meal you already have in mind.",
      "KABHI helps connect customers to restaurant menus and ordering options. Menus, prices, operating hours, estimated delivery details, and service areas are set by each restaurant and may vary.",
      "Restaurants prepare orders and arrange delivery directly. KABHI is a marketplace, not a courier dispatch service. Please check the restaurant's listing for current delivery availability and terms.",
    ],
    sectionTitle: "From craving to restaurant",
    points: ["Discover participating restaurants in Qatar.", "Search by meal, cuisine, craving, or budget.", "Check restaurant listings for current options.", "Restaurants handle preparation and delivery."],
    cta: "Start exploring",
    faqs: [
      ["How does food delivery work on KABHI in Qatar?", "Explore participating restaurants, then follow the separate ordering experience. Each restaurant prepares orders and arranges its own delivery."],
      ["Is food delivery available everywhere in Qatar?", "Restaurant service areas vary. Check the restaurant listing and ordering details for your location."],
      ["Can KABHI guarantee delivery times or fees?", "No. Delivery estimates and fees are set by restaurants and may change with location and demand."],
    ],
  },
  "ai-food-search": {
    title: "AI Food Search in Qatar",
    seoTitle: "AI Food Search in Qatar",
    keywords: ["AI food search", "natural language food search", "AI restaurant search Qatar", "food discovery AI"],
    heading: "AI food search starts with your craving.",
    description: "Use AI food search to describe a dish, craving, cuisine, or budget in everyday language and explore matching KABHI marketplace listings.",
    paragraphs: [
      "A food search does not always start with a dish name. You might be in the mood for something spicy, want a filling meal under a set budget, or need inspiration for dinner. KABHI's AI-assisted food search is designed to interpret those natural-language requests.",
      "Try a phrase such as “something spicy under QAR 25” or “a biryani for dinner.” When current restaurant and menu data matches, discovery can bring relevant listings into view. Search results are suggestions to explore, not a guarantee of availability.",
      "Restaurant menus, prices, hours, and service areas can change. Review the current restaurant listing and separate ordering experience before making a choice; restaurants prepare orders and arrange delivery.",
    ],
    sectionTitle: "From a craving to a useful search",
    points: ["Describe the food, flavour, or occasion in your own words.", "Add cuisine, budget, or preference details to narrow the search.", "Explore restaurants and dishes based on available marketplace data.", "Check restaurant listings for current prices and availability."],
    cta: "Explore food search",
    faqs: [
      ["What is AI food search?", "AI food search interprets natural-language requests such as a cuisine, dish, craving, or budget to help explore relevant food listings."],
      ["Can I search food by price or dietary preference?", "You can include a budget or preference in your search. Confirm menu prices, ingredients, and allergens with the restaurant."],
      ["Does an AI search place an order?", "No. Search supports discovery. Customers review a restaurant listing and continue through the separate ordering experience if they choose."],
    ],
  },
  "ai-restaurant-discovery": {
    title: "AI Restaurant Discovery in Qatar",
    seoTitle: "AI Restaurant Discovery in Qatar",
    keywords: ["AI restaurant discovery", "restaurant search AI Qatar", "discover restaurants Qatar", "AI food marketplace"],
    heading: "AI restaurant discovery, guided by your food intent.",
    description: "KABHI's AI restaurant discovery helps turn food ideas into a way to explore participating restaurants and their current marketplace listings in Qatar.",
    paragraphs: [
      "Restaurant discovery often begins with a feeling rather than a business name: “somewhere with grilled food,” “a quick Indian lunch,” or “dinner that fits my budget.” KABHI is designed to help people start with that intent and explore participating restaurant listings.",
      "AI-assisted discovery can use available restaurant descriptions, cuisine labels, and menu information to make a search more natural. It does not replace checking a restaurant's listing, and it cannot guarantee that a dish or service is currently available.",
      "Restaurant participation and coverage vary by location. Each restaurant controls its menu, hours, prices, service area, preparation, and delivery arrangements.",
    ],
    sectionTitle: "A more food-first way to find restaurants",
    points: ["Start with a dish, cuisine, craving, or occasion.", "Use location and budget details to refine what you explore.", "Open restaurant listings to review current menu information.", "Choose independently whether to continue to ordering."],
    cta: "Discover restaurants",
    faqs: [
      ["How does AI restaurant discovery work?", "It helps interpret food-related requests and connects them with participating restaurant and menu information available on KABHI."],
      ["Can AI recommend a restaurant near me?", "Location-specific results depend on the location and service-area information available. Check restaurant details for current coverage."],
      ["Are restaurant recommendations sponsored or guaranteed?", "Recommendations depend on marketplace data and may change. Check each listing and make your own choice; availability is not guaranteed."],
    ],
  },
  "south-indian-food-qatar": {
    title: "South Indian Food in Qatar",
    seoTitle: "South Indian Food in Qatar | Restaurants & Dishes",
    keywords: ["South Indian food Qatar", "South Indian restaurants Qatar", "dosa Qatar", "idli Qatar"],
    heading: "Explore South Indian food in Qatar.",
    description: "Discover South Indian food listings in Qatar. Search KABHI by dish, cuisine, or craving and review current restaurant menu details.",
    paragraphs: [
      "South Indian food brings together a wide range of regional dishes and flavours. KABHI helps you search participating listings for familiar choices or use a food description to explore something different.",
      "Search for dosa, idli, uttapam, or another dish by name, then review the menu information provided by each restaurant. These are search ideas only; the live menu determines which dishes are currently listed.",
      "Restaurant selection, prices, ingredients, and service availability vary. For dietary questions or allergen information, contact the restaurant directly.",
    ],
    sectionTitle: "Search by dish, not just by category",
    points: ["Look for South Indian dishes by their menu names.", "Use natural language to describe a flavour or meal.", "Compare current restaurant listings and menu details.", "Confirm ingredients, prices, and availability with the restaurant."],
    cta: "Find South Indian food",
    faqs: [
      ["Where can I search for South Indian food in Qatar?", "Browse KABHI's South Indian cuisine listings or search for a particular dish. Listings reflect participating restaurants."],
      ["Can I find dosa and idli on KABHI?", "Search for these dishes and review current menus. A dish appears only when a restaurant has listed it."],
      ["How can I check if a dish is vegetarian?", "Review the restaurant's menu details and confirm preparation and ingredients with the restaurant, especially for dietary needs."],
    ],
  },
  "biryani-qatar": {
    title: "Biryani in Qatar",
    seoTitle: "Biryani in Qatar | Find Restaurant Menus",
    keywords: ["biryani Qatar", "biryani restaurants Qatar", "biryani delivery Qatar", "Indian food Qatar"],
    heading: "Find biryani in Qatar, one menu at a time.",
    description: "Search KABHI restaurant listings for biryani in Qatar, compare the menu details restaurants provide, and check current availability before ordering.",
    paragraphs: [
      "Biryani can mean many things—from a familiar chicken biryani to a regional recipe you have not tried before. KABHI lets you search participating restaurant listings by dish name and explore the menu details currently available.",
      "Use “biryani” as a starting point, then check each restaurant's description, listed price, portion details, and availability. KABHI does not guarantee that a particular style or ingredient is offered.",
      "If you are looking for biryani delivery, check the restaurant's service area and ordering details for your location. Restaurants prepare orders and arrange delivery themselves.",
    ],
    sectionTitle: "Compare the details that matter to you",
    points: ["Search for biryani in restaurant and menu listings.", "Review listed ingredients and descriptions where provided.", "Check restaurant-specific prices and availability.", "Confirm delivery coverage with the restaurant before ordering."],
    cta: "Search biryani menus",
    faqs: [
      ["Where can I find biryani in Qatar?", "Search KABHI's participating restaurant and menu listings for biryani, then review the current details provided by each restaurant."],
      ["Does KABHI list biryani prices?", "Menu prices are shown when restaurants provide them. Prices and availability can change, so confirm the current listing."],
      ["Can I get biryani delivered in my area?", "Delivery areas are decided by restaurants. Check the restaurant's listing and ordering information for your location."],
    ],
  },
  "grill-restaurants-qatar": {
    title: "Grill Restaurants in Qatar",
    seoTitle: "Grill Restaurants in Qatar",
    keywords: ["grill restaurants Qatar", "grilled food Qatar", "Arabic grills Qatar", "grill food delivery Qatar"],
    heading: "Explore grill restaurants across Qatar.",
    description: "Find grill restaurant listings in Qatar with KABHI. Search by grilled dish or cuisine and review the current menus and service details.",
    paragraphs: [
      "When grilled food is on your mind, start with the dish or flavour you want to find. KABHI's marketplace helps you explore participating grill restaurant listings and search menus where current data is available.",
      "Try a dish name or describe what sounds good, then compare the menu descriptions and prices provided by restaurants. Search results depend on the information available and do not guarantee a particular cooking style or ingredient.",
      "Restaurants manage their own hours, menu availability, service areas, preparation, and delivery. Contact a restaurant directly for ingredient, allergen, or preparation questions.",
    ],
    sectionTitle: "Choose a grill meal that fits your craving",
    points: ["Search by grilled dish, cuisine, or flavour.", "Review current restaurant menu listings.", "Check prices and availability with each restaurant.", "Confirm service-area and delivery details before ordering."],
    cta: "Browse grill listings",
    faqs: [
      ["How can I find grill restaurants in Qatar?", "Search KABHI listings for grill cuisine or a specific grilled dish and review participating restaurant details."],
      ["Are grill menu items available for delivery?", "Delivery depends on the restaurant, its service area, and current availability. Check its listing before ordering."],
      ["Can KABHI confirm ingredients or halal status?", "Restaurant-provided menu data may vary. Contact the restaurant directly to confirm ingredients, preparation, or dietary requirements."],
    ],
  },
  "food-delivery-doha": {
    title: "Food Delivery in Doha",
    seoTitle: "Food Delivery in Doha | Restaurants & Menus",
    keywords: ["food delivery Doha", "restaurants Doha", "Doha food marketplace", "food search Doha"],
    heading: "Food delivery in Doha, from a restaurant you choose.",
    description: "Search KABHI for restaurant listings and menus in Doha. Check each restaurant's current service area, delivery details, and availability.",
    paragraphs: [
      "Looking for food delivery in Doha? Start with the meal, cuisine, or restaurant you have in mind, then explore the KABHI listings that match your search. Natural-language discovery can also help when you know what you are craving but not where to find it.",
      "Doha is broad, and restaurant coverage is not the same at every address. Use the location and service information shown by each restaurant to check whether it serves your area.",
      "Restaurants prepare orders and arrange delivery directly. Menus, prices, delivery estimates, and operating hours are supplied by restaurants and may change.",
    ],
    sectionTitle: "Check your Doha area before choosing",
    points: ["Search by restaurant, dish, cuisine, or craving.", "Review current menu details and restaurant information.", "Confirm the restaurant serves your specific location.", "Check the separate ordering experience for current delivery terms."],
    cta: "Explore Doha restaurants",
    faqs: [
      ["Can I get food delivered anywhere in Doha?", "Restaurant service areas vary by address. Check the restaurant's current listing and ordering details for your location."],
      ["How do I find restaurants in Doha on KABHI?", "Search by restaurant name, dish, cuisine, or craving, then review listings that match your query."],
      ["Who delivers food ordered from a Doha restaurant?", "Restaurants prepare orders and arrange their delivery directly; KABHI does not dispatch couriers."],
    ],
  },
  "food-delivery-lusail": {
    title: "Food Delivery in Lusail",
    seoTitle: "Food Delivery in Lusail | Restaurants & Menus",
    keywords: ["food delivery Lusail", "restaurants Lusail", "Lusail food marketplace", "food search Lusail"],
    heading: "Food delivery in Lusail, based on local restaurant coverage.",
    description: "Explore KABHI food and restaurant listings for Lusail. Verify the restaurant's service area and current delivery availability for your address.",
    paragraphs: [
      "To explore food delivery in Lusail, search for the meal you want or browse restaurant listings that identify Lusail in their location details. KABHI's food-first search can help you start with a cuisine, dish, or craving.",
      "A listing does not mean every Lusail address is within a restaurant's delivery area. Check the restaurant's current service information and the separate ordering experience before placing an order.",
      "Each restaurant controls its menu, prices, operating hours, service coverage, and delivery arrangements. Availability and estimates can change over time.",
    ],
    sectionTitle: "Explore Lusail listings with local details",
    points: ["Search food and restaurant listings by cuisine or dish.", "Review location information supplied by each restaurant.", "Confirm coverage for your Lusail address.", "Restaurants arrange preparation and delivery directly."],
    cta: "Browse Lusail listings",
    faqs: [
      ["Is food delivery available throughout Lusail?", "Coverage depends on each restaurant's service area and your address. Confirm current details with the restaurant."],
      ["How can I search restaurants in Lusail?", "Search by cuisine, dish, craving, or restaurant name and review available KABHI listings."],
      ["Does KABHI provide live delivery tracking in Lusail?", "This public marketplace page provides restaurant discovery information. Check the separate ordering experience for any current order features."],
    ],
  },
  "partner-with-kabhi": {
    title: "Partner with KABHI",
    heading: "Bring your restaurant to the table.",
    description: "Partner with KABHI to help more people in Qatar discover your restaurant. Start a conversation about onboarding and marketplace fit.",
    paragraphs: [
      "KABHI is building a food marketplace around the independent restaurants and local favourites that make Qatar's food scene special. We want to help customers find restaurants through the food they are looking for.",
      "Restaurant partners can apply to join through our onboarding process. Share your business details and our team will be in touch to learn about your restaurant and guide you through the next steps.",
      "Partnership availability, onboarding requirements, fees, and commercial terms are discussed directly with each prospective partner. Submitting an inquiry is not a guarantee of acceptance or a binding partnership.",
    ],
    sectionTitle: "A thoughtful start to partnership",
    points: ["Introduce your restaurant and cuisine.", "Talk to our team about onboarding requirements.", "Review platform features and commercial terms together.", "Choose to proceed once the details are clear."],
    cta: "Apply to partner",
  },
  "ai-food-assistant": {
    title: "AI Food Assistant",
    seoTitle: "AI Food Assistant for Qatar",
    keywords: ["AI food assistant", "AI food search Qatar", "restaurant discovery AI", "natural language food search"],
    heading: "Meet your AI food assistant.",
    description: "Discover dishes and restaurants with KABHI's AI food assistant. Search by craving, cuisine, dish, or budget in natural language.",
    paragraphs: [
      "Sometimes you know exactly what you want. Sometimes you only know it should be comforting, spicy, or under QAR 30. KABHI's AI food assistant is designed to make those kinds of searches feel simple and natural.",
      "Describe what sounds good in your own words. KABHI can help interpret food preferences and point you toward relevant restaurant and dish options available in the marketplace. Recommendations depend on available restaurant and menu information.",
      "The AI assistant supports discovery, not ordering support. It does not access or modify carts, place orders, or retrieve order information through this marketing site.",
    ],
    sectionTitle: "Food discovery, with a little more understanding",
    points: ["Describe your craving in everyday language.", "Explore by food name, cuisine, preference, or budget.", "Get suggestions grounded in marketplace listings.", "Use the separate support chat for general KABHI questions."],
    cta: "Try the marketplace",
    faqs: [
      ["What can KABHI's AI food assistant do?", "It helps interpret natural-language food searches and suggests relevant restaurant or menu listings when marketplace data is available."],
      ["Can I search by budget or dietary preference?", "You can include a budget or preference in your search. Confirm ingredients and allergen information directly with the restaurant."],
      ["Can the marketing website chatbot place an order?", "No. The separate support chatbot answers general questions and cannot access carts, accounts, orders, or restaurant operations."],
    ],
  },
  "for-restaurants": {
    title: "KABHI for Restaurants",
    heading: "A marketplace that understands your menu.",
    description: "KABHI helps restaurants reach customers searching for the food they serve, while providing a considered partner onboarding experience.",
    paragraphs: [
      "Your best-known dish could be exactly what someone nearby is hoping to find. KABHI is a Qatar-focused marketplace designed to help customers discover restaurants based on what they're craving, not just what they already know.",
      "Restaurant partners can manage their presence through the existing restaurant portal, subject to onboarding and account access. KABHI is exploring AI-powered discovery and useful marketplace insights to make restaurants easier to find.",
      "Tools and availability may vary. We will explain what is currently available, how onboarding works, and any commercial terms before you decide whether to join.",
    ],
    sectionTitle: "Built around the food you make",
    points: ["Help customers find you through menu items and cuisine.", "Bring restaurant discovery into natural-language search.", "Get guidance through the partner onboarding process.", "Restaurants retain responsibility for food preparation and delivery."],
    cta: "Talk to our team",
  },
  pricing: {
    title: "KABHI Pricing and Commissions",
    heading: "Clear terms before the first order.",
    description: "Learn about KABHI partnership pricing. Commercial terms are shared directly with restaurant partners during onboarding.",
    paragraphs: [
      "KABHI does not publish a one-size-fits-all restaurant pricing or commission schedule on this website. The right conversation depends on your restaurant and the partnership options currently available.",
      "If you are considering joining, our team will explain applicable fees, commissions, payment arrangements, and service terms before you make a commitment. Please rely on the written terms provided for your specific partnership.",
      "There is no obligation to proceed by submitting an inquiry. Pricing information on this page is general and should not be taken as an offer or contract.",
    ],
    sectionTitle: "What to expect",
    points: ["Ask our partner team for current commission details.", "Review all fees and terms before onboarding.", "Commercial arrangements are confirmed in writing.", "No payment or partnership is created by this inquiry."],
    cta: "Ask about pricing",
  },
  "success-stories": {
    title: "Restaurant Stories and KABHI",
    heading: "The best food stories start locally.",
    description: "KABHI is being built with Qatar's restaurant community in mind. Read how the marketplace is designed to support local discovery.",
    paragraphs: [
      "Every restaurant has a story behind its menu: the family recipe, the dish that regulars come back for, the kitchen built around a neighbourhood. KABHI wants to help more people find those stories through food.",
      "We are at an early stage of building our partner community and do not yet publish partner case studies or performance statistics. We will not invent success metrics or attribute outcomes to restaurants without their permission.",
      "If you run a restaurant in Qatar and would like to explore working together, get in touch. We would love to hear what you are cooking.",
    ],
    sectionTitle: "A platform designed to help",
    points: ["Help people discover your restaurant by what you serve.", "Explore natural-language food search and recommendations.", "Get a clear conversation about onboarding and terms.", "Share your story with our team when you're ready."],
    cta: "Start a conversation",
  },
  contact: {
    title: "Contact KABHI",
    heading: "Say hello. We’re listening.",
    description: "Contact the KABHI team about restaurant partnerships, the food marketplace, AI features, or general questions.",
    paragraphs: [
      "Whether you are a restaurant owner exploring a partnership, a customer with a question, or someone curious about what we are building, we would be glad to hear from you.",
      "Use the contact form on our homepage to send a note. Please do not include passwords, payment details, private customer data, or sensitive order information.",
      "This website's contact channel is for general marketplace inquiries only. For questions about an active order, please contact the restaurant directly through the ordering channel.",
    ],
    sectionTitle: "The right place for your question",
    points: ["Restaurant partnership and onboarding inquiries.", "Questions about marketplace features and pricing.", "General feedback about KABHI.", "For order support, contact the restaurant handling your order."],
    cta: "Write to the KABHI team",
  },
  marketplace: {
    title: "KABHI Food Marketplace",
    heading: "Your next local favourite is out there.",
    description: "Explore Qatar's local restaurant marketplace with food discovery that understands what you are craving.",
    paragraphs: [
      "KABHI brings restaurant discovery and AI-assisted search together to help customers find food that sounds good. Search by dish, cuisine, craving, or budget and explore participating local restaurants.",
      "Each restaurant manages its menu, availability, pricing, and delivery arrangements. Browse current listings to see what is available in your area.",
      "The KABHI marketplace is separate from this website's support chat. Support can answer general questions about KABHI but cannot view or change a live order.",
    ],
    sectionTitle: "Food, found your way",
    points: ["Explore local restaurant listings.", "Search with natural language.", "Get discovery suggestions from KABHI AI.", "Restaurants prepare orders and arrange delivery."],
    cta: "Discover the marketplace",
  },
  privacy: {
    title: "Privacy Policy",
    heading: "Your privacy matters to us.",
    description: "Learn how the KABHI marketing website handles contact form submissions, support chat messages, and optional analytics.",
    paragraphs: [
      "This website collects information you choose to submit through the contact form, such as your name, email address, phone number, inquiry type, and message. The information is sent to KABHI's configured contact email provider so our team can respond.",
      "The marketplace support chatbot sends the messages you enter, including recent conversation context, to KABHI's separate OpenAI marketplace service. Semantic FAQ search also uses that service's embeddings API. This chatbot is not connected to customer accounts, ordering systems, carts, restaurant menus, or order records. Do not share sensitive information, passwords, or payment details in the chat.",
      "Optional Google Analytics, Microsoft Clarity, and Meta Pixel scripts are loaded only if you accept analytics consent and the corresponding service is configured. Your choice is stored in your browser. You can reopen analytics preferences below. Once enabled, the analytics providers process site usage under their own privacy terms.",
      "This marketing site does not use contact or chatbot information to access or change a live order. Information handling by email and AI service providers is also subject to their own terms and privacy practices. Contact KABHI if you have a question about information submitted through this site.",
    ],
    sectionTitle: "Information on this website",
    points: ["Only submit details needed for your inquiry.", "Do not include account credentials or payment details.", "The support chat is for general marketplace questions.", "Contact us to ask about information you have submitted."],
    cta: "Contact KABHI",
  },
  terms: {
    title: "Website Terms",
    heading: "A few things worth knowing.",
    description: "Terms for using the KABHI public marketing website, including the separate general-information support chatbot.",
    paragraphs: [
      "This website provides general information about KABHI, its marketplace, restaurant partnerships, and AI features. Information may change as the marketplace develops. Website content is not a guarantee of restaurant availability, pricing, delivery, or particular product features.",
      "Orders, menus, payment, and fulfilment are handled through the separate ordering experience and by participating restaurants. Restaurants prepare orders and arrange delivery. The website's support chatbot only answers general marketplace questions and cannot interact with ordering systems.",
      "Submitting a contact or partner inquiry is not an offer, an acceptance, or a binding partnership. Any commercial arrangement is subject to separate written terms agreed with KABHI. To the extent applicable law permits, KABHI provides this informational website as available and does not guarantee uninterrupted access.",
    ],
    sectionTitle: "Using this website",
    points: ["Use the website lawfully and provide accurate inquiry details.", "Do not submit passwords, payment information, or sensitive customer data.", "Verify current restaurant, delivery, and commercial terms separately.", "Contact KABHI if you have a question about these terms."],
    cta: "Contact KABHI",
  },
};

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = pages[slug];
  if (!page) return {};
  const title = page.seoTitle || page.title;
  const canonicalSlug = slug === "south-indian-restaurants-qatar" ? "south-indian-food-qatar" : slug;
  return {
    title,
    description: page.description,
    keywords: page.keywords,
    alternates: { canonical: `/${canonicalSlug}` },
    ...socialMetadata(title, page.description, `/${canonicalSlug}`),
  };
}

export default async function LandingPageRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = pages[slug];
  if (!page) notFound();

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://kabhi.qa";
  const canonicalSlug = slug === "south-indian-restaurants-qatar" ? "south-indian-food-qatar" : slug;
  const canonical = `${siteUrl.replace(/\/$/, "")}/${canonicalSlug}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        name: page.title,
        description: page.description,
        url: canonical,
        inLanguage: "en",
        isPartOf: { "@id": `${siteUrl.replace(/\/$/, "")}/#website` },
        about: { "@type": "Thing", name: "Food marketplace in Qatar" },
      },
      ...(page.faqs?.length ? [{
        "@type": "FAQPage",
        mainEntity: page.faqs.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      }] : []),
    ],
  };
  const orderUrl = process.env.NEXT_PUBLIC_ORDERING_URL || "http://localhost:4200";
  const actionHref = slug === "partner-with-kabhi" || slug === "for-restaurants"
    ? `${orderUrl.replace(/\/$/, "")}/partner/register`
    : slug === "contact" || slug === "pricing" || slug === "success-stories" || slug === "privacy" || slug === "terms"
      ? "/#contact"
      : orderUrl;

  return (
    <div className="seo-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <Header />
      <main className="seo-main">
        <section className="seo-hero">
          <div className="section-shell seo-hero-inner">
            <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: page.title, href: `/${canonicalSlug}` }]} />
            <div className="eyebrow"><span className="eyebrow-orb" /> KABHI · MADE FOR QATAR</div>
            <h1>{page.heading}</h1>
            <p>{page.description}</p>
            <a className="button button-dark button-large" href={actionHref}>{page.cta} <span>↗</span></a>
          </div>
        </section>
        <section className="section-shell seo-content">
          <article className="seo-article">
            <h2>{page.sectionTitle}</h2>
            {page.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            <ul className="seo-points">{page.points.map((point) => <li key={point}>{point}</li>)}</ul>
            {page.faqs && <section className="seo-faq"><h2>Frequently asked questions</h2><div className="faq-list">{page.faqs.map(([question, answer]) => <details className="faq-item" key={question}><summary><h3>{question}</h3><i>+</i></summary><p>{answer}</p></details>)}</div></section>}
            {slug === "privacy" && <AnalyticsPreferenceButton />}
            <h2>Continue exploring KABHI</h2>
            <p>Browse restaurant listings and cuisine guides, explore AI-assisted food discovery, or read how restaurant-managed ordering and delivery work.</p>
            <div className="seo-related">
              <Link href="/restaurants-in-qatar">Restaurants in Qatar</Link>
              <Link href="/indian-food-qatar">Indian food in Qatar</Link>
              <Link href="/arabic-food-qatar">Arabic food in Qatar</Link>
              <Link href="/south-indian-food-qatar">South Indian food in Qatar</Link>
              <Link href="/biryani-qatar">Biryani in Qatar</Link>
              <Link href="/grill-restaurants-qatar">Grill restaurants in Qatar</Link>
              <Link href="/food-delivery-qatar">Food delivery in Qatar</Link>
              <Link href="/food-delivery-doha">Food delivery in Doha</Link>
              <Link href="/food-delivery-lusail">Food delivery in Lusail</Link>
              <Link href="/ai-food-search">AI food search</Link>
              <Link href="/ai-restaurant-discovery">AI restaurant discovery</Link>
              <Link href="/ai-food-assistant">AI food assistant</Link>
              <Link href="/restaurant-marketplace-qatar">Restaurant marketplace in Qatar</Link>
              <Link href="/faq">Frequently asked questions</Link>
            </div>
          </article>
          <aside className="seo-aside">
            <span>GOOD FOOD STARTS HERE</span>
            <h3>Find your next favourite.</h3>
            <p>Discover local restaurants and meals that match your craving.</p>
            <a className="button button-dark" href={actionHref}>{page.cta} <span>↗</span></a>
          </aside>
        </section>
      </main>
      <Footer />
    </div>
  );
}
