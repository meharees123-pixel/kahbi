const crypto = require("crypto");
const { SEARCH_LANGUAGES, normalizeSearchQuery } = require("./ai-search-intelligence");

const LANGUAGE_TEMPLATES = {
  en: {
    prefixes: ["", "show me", "find", "I want", "please recommend", "can I get", "looking for", "what about"],
    descriptors: ["", "best", "top", "cheap", "budget", "spicy", "healthy", "family"],
    locations: ["", "near me", "in Doha", "in Lusail", "in West Bay", "in The Pearl", "in Al Wakrah", "in Al Rayyan", "in Msheireb", "in Al Sadd", "in Old Airport", "in Katara"],
    budgets: ["", "under 10 QAR", "under 15 QAR", "under 20 QAR", "under 25 QAR", "under 30 QAR", "under 40 QAR", "under 50 QAR", "under 100 QAR"],
    meals: ["", "for breakfast", "for lunch", "for dinner", "for a snack", "for late night"]
  },
  ar: {
    prefixes: ["", "أريد", "اعرض لي", "ابحث عن", "اقترح لي", "هل يوجد", "من فضلك اعرض", "ماذا عن"],
    descriptors: ["", "أفضل", "مميز", "رخيص", "بسعر مناسب", "حار", "صحي", "عائلي"],
    locations: ["", "بالقرب مني", "في الدوحة", "في لوسيل", "في الخليج الغربي", "في اللؤلؤة", "في الوكرة", "في الريان", "في مشيرب", "في السد", "في المطار القديم", "في كتارا"],
    budgets: ["", "أقل من 10 ريال", "أقل من 15 ريال", "أقل من 20 ريال", "أقل من 25 ريال", "أقل من 30 ريال", "أقل من 40 ريال", "أقل من 50 ريال", "أقل من 100 ريال"],
    meals: ["", "للفطور", "للغداء", "للعشاء", "لوجبة خفيفة", "لوقت متأخر"]
  },
  hi: {
    prefixes: ["", "मुझे चाहिए", "दिखाएं", "खोजें", "सुझाव दें", "क्या मिलेगा", "कृपया दिखाएं", "इसके बारे में बताएं"],
    descriptors: ["", "सबसे अच्छा", "लोकप्रिय", "सस्ता", "बजट में", "मसालेदार", "स्वस्थ", "परिवार के लिए"],
    locations: ["", "मेरे पास", "दोहा में", "लुसैल में", "वेस्ट बे में", "द पर्ल में", "अल वकरा में", "अल रेयान में", "मशेरेब में", "अल सद्द में", "ओल्ड एयरपोर्ट में", "कटारा में"],
    budgets: ["", "10 QAR से कम", "15 QAR से कम", "20 QAR से कम", "25 QAR से कम", "30 QAR से कम", "40 QAR से कम", "50 QAR से कम", "100 QAR से कम"],
    meals: ["", "नाश्ते के लिए", "दोपहर के भोजन के लिए", "रात के खाने के लिए", "स्नैक के लिए", "देर रात के लिए"]
  },
  ml: {
    prefixes: ["", "എനിക്ക് വേണം", "കാണിക്കൂ", "കണ്ടെത്തൂ", "നിർദേശിക്കൂ", "ലഭ്യമാണോ", "ദയവായി കാണിക്കൂ", "ഇതിനെക്കുറിച്ച് പറയൂ"],
    descriptors: ["", "മികച്ച", "ജനപ്രിയ", "വിലകുറഞ്ഞ", "ബജറ്റിൽ", "എരിവുള്ള", "ആരോഗ്യകരമായ", "കുടുംബത്തിന്"],
    locations: ["", "എന്റെ അടുത്ത്", "ദോഹയിൽ", "ലുസൈലിൽ", "വെസ്റ്റ് ബേയിൽ", "ദ പേൾയിൽ", "അൽ വക്രയിൽ", "അൽ റയ്യാനിൽ", "മഷൈറബിൽ", "അൽ സദ്ദിൽ", "ഓൾഡ് എയർപോർട്ടിൽ", "കത്താറയിൽ"],
    budgets: ["", "10 QAR-ൽ താഴെ", "15 QAR-ൽ താഴെ", "20 QAR-ൽ താഴെ", "25 QAR-ൽ താഴെ", "30 QAR-ൽ താഴെ", "40 QAR-ൽ താഴെ", "50 QAR-ൽ താഴെ", "100 QAR-ൽ താഴെ"],
    meals: ["", "പ്രഭാതഭക്ഷണത്തിന്", "ഉച്ചഭക്ഷണത്തിന്", "അത്താഴത്തിന്", "ലഘുഭക്ഷണത്തിന്", "രാത്രി വൈകി"]
  },
  ta: {
    prefixes: ["", "எனக்கு வேண்டும்", "காட்டுங்கள்", "தேடுங்கள்", "பரிந்துரையுங்கள்", "கிடைக்குமா", "தயவுசெய்து காட்டுங்கள்", "இதைப் பற்றி சொல்லுங்கள்"],
    descriptors: ["", "சிறந்த", "பிரபலமான", "மலிவான", "பட்ஜெட்டில்", "காரமான", "ஆரோக்கியமான", "குடும்பத்திற்கு"],
    locations: ["", "என் அருகில்", "தோஹாவில்", "லுசைலில்", "வெஸ்ட் பேயில்", "தி பேர்லில்", "அல் வக்ராவில்", "அல் ரய்யானில்", "மஷைரெப்பில்", "அல் சாத்தில்", "ஓல்ட் ஏர்போர்ட்டில்", "கத்தாராவில்"],
    budgets: ["", "10 QAR-க்கு கீழ்", "15 QAR-க்கு கீழ்", "20 QAR-க்கு கீழ்", "25 QAR-க்கு கீழ்", "30 QAR-க்கு கீழ்", "40 QAR-க்கு கீழ்", "50 QAR-க்கு கீழ்", "100 QAR-க்கு கீழ்"],
    meals: ["", "காலை உணவுக்கு", "மதிய உணவுக்கு", "இரவு உணவுக்கு", "சிற்றுண்டிக்கு", "இரவு நேரத்திற்கு"]
  },
  ur: {
    prefixes: ["", "مجھے چاہیے", "دکھائیں", "تلاش کریں", "تجویز کریں", "کیا ملے گا", "براہ کرم دکھائیں", "اس کے بارے میں بتائیں"],
    descriptors: ["", "بہترین", "مقبول", "سستا", "بجٹ میں", "مصالحے دار", "صحت مند", "خاندان کے لیے"],
    locations: ["", "میرے قریب", "دوحہ میں", "لوسیل میں", "ویسٹ بے میں", "دی پرل میں", "الوکرة میں", "الریان میں", "مشيرب میں", "السد میں", "اولڈ ایئرپورٹ میں", "کتارا میں"],
    budgets: ["", "10 QAR سے کم", "15 QAR سے کم", "20 QAR سے کم", "25 QAR سے کم", "30 QAR سے کم", "40 QAR سے کم", "50 QAR سے کم", "100 QAR سے کم"],
    meals: ["", "ناشتے کے لیے", "دوپہر کے کھانے کے لیے", "رات کے کھانے کے لیے", "ہلکے کھانے کے لیے", "رات دیر سے"]
  },
  ne: {
    prefixes: ["", "मलाई चाहिन्छ", "देखाउनुहोस्", "खोज्नुहोस्", "सुझाव दिनुहोस्", "पाइन्छ", "कृपया देखाउनुहोस्", "यसको बारेमा भन्नुहोस्"],
    descriptors: ["", "सबैभन्दा राम्रो", "लोकप्रिय", "सस्तो", "बजेटमा", "मसलेदार", "स्वस्थ", "परिवारका लागि"],
    locations: ["", "मेरो नजिक", "दोहामा", "लुसेलमा", "वेस्ट बेमा", "द पर्लमा", "अल वकरामा", "अल रेयानमा", "मशेरेबमा", "अल सद्दमा", "ओल्ड एयरपोर्टमा", "कतारामा"],
    budgets: ["", "10 QAR भन्दा कम", "15 QAR भन्दा कम", "20 QAR भन्दा कम", "25 QAR भन्दा कम", "30 QAR भन्दा कम", "40 QAR भन्दा कम", "50 QAR भन्दा कम", "100 QAR भन्दा कम"],
    meals: ["", "बिहानको खानाका लागि", "दिउँसोको खानाका लागि", "बेलुकाको खानाका लागि", "खाजाका लागि", "राति ढिलो"]
  },
  fil: {
    prefixes: ["", "gusto ko ng", "ipakita ang", "hanapin ang", "irekomenda ang", "mayroon bang", "pakiusap ipakita ang", "ano naman ang"],
    descriptors: ["", "pinakamahusay na", "sikat na", "murang", "pasok sa budget na", "maanghang na", "masustansyang", "para sa pamilya na"],
    locations: ["", "malapit sa akin", "sa Doha", "sa Lusail", "sa West Bay", "sa The Pearl", "sa Al Wakrah", "sa Al Rayyan", "sa Msheireb", "sa Al Sadd", "sa Old Airport", "sa Katara"],
    budgets: ["", "mas mababa sa 10 QAR", "mas mababa sa 15 QAR", "mas mababa sa 20 QAR", "mas mababa sa 25 QAR", "mas mababa sa 30 QAR", "mas mababa sa 40 QAR", "mas mababa sa 50 QAR", "mas mababa sa 100 QAR"],
    meals: ["", "para sa almusal", "para sa tanghalian", "para sa hapunan", "para sa meryenda", "sa gabi"]
  }
};

const INTENT_PHRASES = {
  en: { food: "find food", restaurant: "find restaurant", cuisine: "show", location: "restaurants", delivery: "food for delivery", offers: "current offers at", recommendation: "what should I eat", catering: "catering from", marketplace: "how does KABHI work", registration: "register my restaurant", support: "contact KABHI support", tracking: "track my order", refund: "refund my order", voice: "hey KABHI, show me" },
  ar: { food: "أريد طعام", restaurant: "ابحث عن مطعم", cuisine: "اعرض مطاعم", location: "مطاعم", delivery: "طعام للتوصيل", offers: "العروض الحالية في", recommendation: "ماذا أتناول", catering: "تموين من", marketplace: "كيف يعمل كابهي", registration: "سجل مطعمي", support: "تواصل مع دعم كابهي", tracking: "تتبع طلبي", refund: "استرداد طلبي", voice: "يا كابهي اعرض" },
  hi: { food: "मुझे खाना चाहिए", restaurant: "रेस्टोरेंट खोजें", cuisine: "दिखाएं", location: "रेस्टोरेंट", delivery: "डिलीवरी के लिए खाना", offers: "मौजूदा ऑफर", recommendation: "आज क्या खाऊं", catering: "कैटरिंग", marketplace: "KABHI कैसे काम करता है", registration: "मेरा रेस्टोरेंट रजिस्टर करें", support: "KABHI सहायता से संपर्क करें", tracking: "मेरा ऑर्डर ट्रैक करें", refund: "मेरा रिफंड", voice: "अरे KABHI दिखाओ" },
  ml: { food: "ഭക്ഷണം കണ്ടെത്തൂ", restaurant: "റെസ്റ്റോറന്റ് കണ്ടെത്തൂ", cuisine: "കാണിക്കൂ", location: "റെസ്റ്റോറന്റുകൾ", delivery: "ഡെലിവറിക്ക് ഭക്ഷണം", offers: "നിലവിലെ ഓഫറുകൾ", recommendation: "ഇന്ന് എന്ത് കഴിക്കണം", catering: "കാറ്ററിംഗ്", marketplace: "KABHI എങ്ങനെ പ്രവർത്തിക്കുന്നു", registration: "എന്റെ റെസ്റ്റോറന്റ് രജിസ്റ്റർ ചെയ്യുക", support: "KABHI പിന്തുണയുമായി ബന്ധപ്പെടുക", tracking: "എന്റെ ഓർഡർ ട്രാക്ക് ചെയ്യുക", refund: "എന്റെ പണം തിരികെ വേണം", voice: "ഹേയ് KABHI കാണിക്കൂ" },
  ta: { food: "உணவைத் தேடுங்கள்", restaurant: "உணவகத்தைத் தேடுங்கள்", cuisine: "காட்டுங்கள்", location: "உணவகங்கள்", delivery: "டெலிவரிக்கான உணவு", offers: "இப்போதைய சலுகைகள்", recommendation: "இன்று என்ன சாப்பிடலாம்", catering: "கேட்டரிங்", marketplace: "KABHI எப்படி செயல்படுகிறது", registration: "என் உணவகத்தைப் பதிவு செய்யுங்கள்", support: "KABHI ஆதரவைத் தொடர்புகொள்ளுங்கள்", tracking: "என் ஆர்டரைக் கண்காணிக்கவும்", refund: "என் பணத்தைத் திருப்பித் தரவும்", voice: "ஹே KABHI காட்டுங்கள்" },
  ur: { food: "کھانا تلاش کریں", restaurant: "ریستوراں تلاش کریں", cuisine: "دکھائیں", location: "ریستوراں", delivery: "ڈیلیوری کے لیے کھانا", offers: "موجودہ پیشکشیں", recommendation: "آج کیا کھاؤں", catering: "کیٹرنگ", marketplace: "KABHI کیسے کام کرتا ہے", registration: "میرا ریستوراں رجسٹر کریں", support: "KABHI سپورٹ سے رابطہ کریں", tracking: "میرا آرڈر ٹریک کریں", refund: "میرے پیسے واپس کریں", voice: "ارے KABHI دکھائیں" },
  ne: { food: "खाना खोज्नुहोस्", restaurant: "रेस्टुरेन्ट खोज्नुहोस्", cuisine: "देखाउनुहोस्", location: "रेस्टुरेन्टहरू", delivery: "डेलिभरीका लागि खाना", offers: "अहिलेका अफरहरू", recommendation: "आज के खाऊँ", catering: "क्याटरिङ", marketplace: "KABHI कसरी काम गर्छ", registration: "मेरो रेस्टुरेन्ट दर्ता गर्नुहोस्", support: "KABHI सहयोगमा सम्पर्क गर्नुहोस्", tracking: "मेरो अर्डर ट्र्याक गर्नुहोस्", refund: "मेरो पैसा फिर्ता गर्नुहोस्", voice: "ए KABHI देखाउनुहोस्" },
  fil: { food: "hanapin ang pagkain", restaurant: "maghanap ng restaurant", cuisine: "ipakita ang", location: "mga restaurant", delivery: "pagkain para sa delivery", offers: "kasalukuyang alok sa", recommendation: "ano ang masarap kainin", catering: "catering mula sa", marketplace: "paano gumagana ang KABHI", registration: "irehistro ang restaurant ko", support: "kontakin ang KABHI support", tracking: "subaybayan ang order ko", refund: "ibalik ang bayad ko", voice: "hey KABHI ipakita ang" }
};

function hashRecord(language, query, intent) {
  const canonicalQuery = String(query)
    .normalize("NFKC")
    .toLocaleLowerCase(language)
    .replace(/\s+/g, " ")
    .trim();
  return crypto.createHash("sha256")
    .update(`${language}\0${canonicalQuery}\0${intent}`)
    .digest("hex");
}

function generateQueryVariants(query, language, queryStyle = "TEXT") {
  const base = String(query || "").replace(/\s+/g, " ").trim();
  if (!base) return [];
  const variants = [{ query: base, queryStyle }];
  if (language !== "en") return variants;
  const typo = base
    .replace(/\bbiryani\b/i, "biriyani")
    .replace(/\bshawarma\b/i, "shawerma")
    .replace(/\brestaurant\b/i, "resturant")
    .replace(/\bnear me\b/i, "near")
    .replace(/\bplease\b/i, "pls");
  if (typo !== base) variants.push({ query: typo, queryStyle });
  variants.push({ query: `hey KABHI, ${base}`, queryStyle: "VOICE" });
  return variants;
}

function deriveIntent(descriptorIndex, budget, location, meal) {
  if (descriptorIndex === 6) return "HEALTHY_SEARCH";
  if (descriptorIndex === 7) return "FAMILY_DINING";
  if (budget || descriptorIndex === 3 || descriptorIndex === 4) return "BUDGET_SEARCH";
  if (location) return "LOCATION_SEARCH";
  if (meal) return "RECOMMENDATION";
  if (descriptorIndex === 1 || descriptorIndex === 2) return "RECOMMENDATION";
  return "DISH_SEARCH";
}

function templateEntities({ item, restaurant, descriptorIndex, location, budget, mealIndex }) {
  const budgetValue = budget ? Number(budget.match(/\d+(?:\.\d+)?/)?.[0]) : null;
  const mealTimes = [null, "BREAKFAST", "LUNCH", "DINNER", "SNACK", "LATE_NIGHT"];
  return {
    foods: [item.name],
    dishes: [item.name],
    restaurants: restaurant.name ? [restaurant.name] : [],
    cuisines: Array.isArray(restaurant.cuisine) ? restaurant.cuisine : [],
    locations: location ? [location] : [],
    budget: budgetValue === null ? null : { minQar: null, maxQar: budgetValue },
    timeReferences: mealTimes[mealIndex] ? [mealTimes[mealIndex]] : [],
    deliveryPreferences: [],
    ratingPreference: null,
    groupType: descriptorIndex === 7 ? "FAMILY" : null
  };
}

function buildIntentScenarios(language, item, restaurant, templates) {
  const phrases = INTENT_PHRASES[language];
  if (!phrases) throw new Error(`Missing synthetic search phrases for language ${language}.`);
  const cuisine = restaurant.cuisine?.find((value) => typeof value === "string" && value.trim()) || "";
  const location = templates.locations[1] || "";
  const budget = templates.budgets.find((value) => /\d/.test(value)) || "";
  return [
    { intent: "FOOD_SEARCH", query: `${phrases.food} ${item.name}`, item, restaurant },
    { intent: "DISH_SEARCH", query: item.name, item, restaurant },
    { intent: "RESTAURANT_SEARCH", query: `${phrases.restaurant} ${restaurant.name || ""}`.trim(), restaurant },
    ...(cuisine ? [{ intent: "CUISINE_SEARCH", query: `${phrases.cuisine} ${cuisine}`, cuisine, restaurant }] : []),
    { intent: "LOCATION_SEARCH", query: `${phrases.location} ${location}`.trim(), location, restaurant },
    { intent: "BUDGET_SEARCH", query: `${templates.descriptors[4]} ${item.name} ${budget}`.trim(), item, restaurant, budget },
    { intent: "HEALTHY_SEARCH", query: `${templates.descriptors[6]} ${item.name}`.trim(), item, restaurant },
    { intent: "DELIVERY_SEARCH", query: `${phrases.delivery} ${item.name}`, item, restaurant, delivery: true },
    { intent: "OFFERS_SEARCH", query: `${phrases.offers} ${restaurant.name || item.name}`.trim(), item, restaurant },
    { intent: "RECOMMENDATION", query: `${phrases.recommendation} ${item.name}`, item, restaurant },
    { intent: "FAMILY_DINING", query: `${templates.descriptors[7]} ${item.name}`.trim(), item, restaurant, family: true },
    { intent: "CATERING", query: `${phrases.catering} ${restaurant.name || ""}`.trim(), restaurant },
    { intent: "MARKETPLACE", query: phrases.marketplace },
    { intent: "RESTAURANT_REGISTRATION", query: phrases.registration },
    { intent: "SUPPORT", query: phrases.support },
    { intent: "ORDER_TRACKING", query: phrases.tracking },
    { intent: "REFUND", query: phrases.refund },
    { intent: "VOICE_SEARCH", query: `${phrases.voice} ${item.name}`, item, restaurant, queryStyle: "VOICE" }
  ];
}

function scenarioEntities(scenario) {
  const budgetValue = scenario.budget ? Number(scenario.budget.match(/\d+(?:\.\d+)?/)?.[0]) : null;
  return {
    foods: scenario.item ? [scenario.item.name] : [],
    dishes: scenario.item ? [scenario.item.name] : [],
    restaurants: scenario.restaurant?.name ? [scenario.restaurant.name] : [],
    cuisines: scenario.cuisine
      ? [scenario.cuisine]
      : Array.isArray(scenario.restaurant?.cuisine) ? scenario.restaurant.cuisine : [],
    locations: scenario.location ? [scenario.location] : [],
    budget: Number.isFinite(budgetValue) ? { minQar: null, maxQar: budgetValue } : null,
    timeReferences: [],
    deliveryPreferences: scenario.delivery ? ["DELIVERY"] : [],
    ratingPreference: null,
    groupType: scenario.family ? "FAMILY" : null
  };
}

function trainingRecord({ language, query, intent, item, restaurant, entities, queryStyle = "TEXT", datasetVersion }) {
  const catalogRefs = [];
  if (item?._id) {
    catalogRefs.push({
      type: "MENU_ITEM",
      id: String(item._id),
      restaurantId: String(item.restaurantId || "")
    });
  } else if (restaurant?._id) {
    catalogRefs.push({ type: "RESTAURANT", id: String(restaurant._id), restaurantId: String(restaurant._id) });
  }
  const recordHash = hashRecord(language, query, intent);
  return {
    recordHash,
    datasetVersion,
    query: query.slice(0, 500),
    normalizedQuery: normalizeSearchQuery(query).slice(0, 500),
    intent,
    confidence: 0.9,
    language,
    source: catalogRefs.length ? "CATALOG_SYNTHETIC" : "DOMAIN_SYNTHETIC",
    queryStyle,
    reviewStatus: "NEEDS_REVIEW",
    entities,
    catalogRefs
  };
}

function* generateSyntheticSearchRecords({ menuItems, restaurants = [], targetCount = 100000, datasetVersion = "v1" }) {
  if (!Number.isInteger(targetCount) || targetCount < 1 || targetCount > 1_000_000) {
    throw new RangeError("Dataset targetCount must be a whole number from 1 to 1,000,000.");
  }
  const items = (Array.isArray(menuItems) ? menuItems : [])
    .filter((item) => typeof item?.name === "string" && item.name.trim())
    .map((item) => ({ ...item, name: item.name.trim() }));
  if (!items.length) throw new Error("Cannot generate search data without real menu-item names.");

  const restaurantById = new Map((Array.isArray(restaurants) ? restaurants : [])
    .map((restaurant) => [String(restaurant._id), restaurant]));
  const seen = new Set();
  const perLanguageTarget = Math.ceil(targetCount / SEARCH_LANGUAGES.size);
  for (const language of SEARCH_LANGUAGES) {
    let languageCount = 0;
    const templates = LANGUAGE_TEMPLATES[language];
    for (const item of items) {
      const restaurant = restaurantById.get(String(item.restaurantId)) || {};
      for (const scenario of buildIntentScenarios(language, item, restaurant, templates)) {
        const query = scenario.query.replace(/\s+/g, " ").trim();
        if (!query || query.length > 500) continue;
        for (const variant of generateQueryVariants(query, language, scenario.queryStyle || "TEXT")) {
          const recordHash = hashRecord(language, variant.query, scenario.intent);
          if (seen.has(recordHash)) continue;
          seen.add(recordHash);
          yield trainingRecord({
            language,
            query: variant.query,
            intent: scenario.intent,
            item: scenario.item,
            restaurant: scenario.restaurant,
            entities: scenarioEntities(scenario),
            queryStyle: variant.queryStyle,
            datasetVersion
          });
          languageCount += 1;
          if (seen.size >= targetCount) return;
          if (languageCount >= perLanguageTarget) break;
        }
        if (languageCount >= perLanguageTarget) break;
      }
      if (languageCount >= perLanguageTarget) break;
    }
    if (languageCount >= perLanguageTarget) continue;
    languageLoop:
    for (const item of items) {
      const restaurant = restaurantById.get(String(item.restaurantId)) || {};
      for (const prefix of templates.prefixes) {
        for (let descriptorIndex = 0; descriptorIndex < templates.descriptors.length; descriptorIndex += 1) {
            const descriptorText = templates.descriptors[descriptorIndex];
          for (const location of templates.locations) {
            for (const budget of templates.budgets) {
              for (let mealIndex = 0; mealIndex < templates.meals.length; mealIndex += 1) {
                const meal = templates.meals[mealIndex];
                if (!prefix && !descriptorText && !location && !budget && !meal) continue;
                const query = [prefix, descriptorText, item.name, location, budget, meal]
                  .filter(Boolean)
                  .join(" ")
                  .replace(/\s+/g, " ")
                  .trim();
                if (!query) continue;
                const intent = deriveIntent(descriptorIndex, budget, location, meal);
                const recordHash = hashRecord(language, query, intent);
                if (seen.has(recordHash)) continue;
                seen.add(recordHash);
                yield trainingRecord({
                  language,
                  query,
                  intent,
                  item,
                  restaurant,
                  entities: templateEntities({ item, restaurant, descriptorIndex, location, budget, mealIndex }),
                  datasetVersion
                });
                if (seen.size >= targetCount) return;
                languageCount += 1;
                if (languageCount >= perLanguageTarget) break languageLoop;
              }
            }
          }
        }
      }
    }
  }
  if (seen.size < targetCount) {
    throw new Error(`Catalog produced ${seen.size} unique prompts; ${targetCount} were requested.`);
  }
}

module.exports = {
  LANGUAGE_TEMPLATES,
  generateSyntheticSearchRecords,
  generateQueryVariants,
  hashRecord
};
