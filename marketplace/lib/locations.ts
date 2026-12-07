export type LocationPage = {
  slug: string;
  name: string;
  title: string;
  description: string;
  matchTerms: string[];
  articleTitle: string;
  articleParagraphs: string[];
  faqs: [string, string][];
};

export const locations: LocationPage[] = [
  {
    slug: "doha",
    name: "Doha",
    title: "Food Delivery in Doha",
    description: "Explore KABHI restaurant and food listings in Doha. Search naturally and check current restaurant service availability.",
    matchTerms: ["doha"],
    articleTitle: "Check restaurant coverage for your Doha address",
    articleParagraphs: ["Search for a dish, cuisine, or restaurant to explore KABHI listings associated with Doha. Restaurant location and service details are supplied by each participating business.", "Doha service coverage can vary from one restaurant and address to another. Verify the current delivery area and ordering details before choosing."],
    faqs: [
      ["Which Doha areas can restaurants serve?", "Each restaurant sets its own service area. Check the listing and current ordering details for your exact address."],
      ["Can I search food by cuisine in Doha?", "Yes. Search by restaurant, dish, cuisine, or craving and review matching listings."],
    ],
  },
  {
    slug: "lusail",
    name: "Lusail",
    title: "Food Delivery in Lusail",
    description: "Discover local restaurant listings in Lusail with KABHI. Menus, service areas, and delivery details are maintained by restaurants.",
    matchTerms: ["lusail"],
    articleTitle: "Explore restaurant listings for Lusail",
    articleParagraphs: ["Use KABHI to look for restaurants and menus associated with Lusail. Search can start with a cuisine or dish, then continue with the local information provided on each listing.", "A restaurant listing does not mean every Lusail address is within its delivery area. Confirm current coverage, pricing, and delivery details with the restaurant."],
    faqs: [
      ["Does every restaurant deliver across Lusail?", "No. Service areas vary by restaurant and address. Review current restaurant information before ordering."],
      ["How can I find Lusail restaurants on KABHI?", "Search the restaurant directory by Lusail, cuisine, dish, or craving and check each result's location details."],
    ],
  },
  {
    slug: "wakrah",
    name: "Al Wakrah",
    title: "Food Delivery in Wakrah",
    description: "Explore restaurant listings and food options in Al Wakrah, Qatar. Check each restaurant for current delivery availability.",
    matchTerms: ["wakrah", "al wakra", "al-wakra"],
    articleTitle: "Find restaurant information for Al Wakrah",
    articleParagraphs: ["Explore KABHI restaurant listings associated with Al Wakrah and search menus by dish or cuisine. Restaurant data is provided by participating businesses and can change.", "Before choosing, confirm that a restaurant serves your location and check its latest menu and ordering details."],
    faqs: [
      ["Can I find restaurants in Al Wakrah on KABHI?", "Browse current listings or search by restaurant and cuisine. Coverage depends on participating restaurant data."],
      ["How do I know if delivery is available at my address?", "Check the restaurant's service-area details and verify coverage in the separate ordering experience."],
    ],
  },
];
