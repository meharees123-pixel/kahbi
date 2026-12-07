import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/site-footer";
import Header from "@/components/site-header";
import FAQSearch from "@/components/faq-search";
import { sitePath } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers about KABHI, restaurant partnerships, AI food discovery, payments, and delivery in Qatar.",
  alternates: { canonical: sitePath("/faq") },
};

const categories = [
  {
    name: "About KABHI",
    questions: [
      ["What is KABHI?", "KABHI is a Qatar-focused food marketplace that helps customers discover local restaurants and gives restaurant partners a way to reach more people."],
      ["Where is KABHI available?", "KABHI is focused on Qatar. Restaurant listings, service areas, and availability depend on participating restaurants."],
    ],
  },
  {
    name: "For customers",
    questions: [
      ["How do I find food on KABHI?", "Search for a dish, cuisine, craving, or budget. KABHI's AI-powered discovery can help you explore relevant restaurant and menu options."],
      ["How do I place an order?", "Open the ordering marketplace, choose from participating restaurants, and follow the ordering steps there. This marketing website and support chat do not place orders."],
      ["Can the support chatbot track my order?", "No. This separate marketplace support chatbot has no access to live orders, carts, or customer accounts. Contact the restaurant handling your order for help."],
    ],
  },
  {
    name: "For restaurants",
    questions: [
      ["How can my restaurant join KABHI?", "Start with the partner registration flow or send us a note. Our team will explain onboarding requirements and next steps."],
      ["What commission does KABHI charge?", "Commercial terms, including any applicable commissions and fees, are shared directly during partner discussions. Ask our team for current written terms before onboarding."],
      ["Does KABHI deliver orders?", "Restaurants prepare orders and arrange delivery directly. KABHI connects customers with restaurants; it does not dispatch couriers."],
    ],
  },
  {
    name: "AI and marketplace",
    questions: [
      ["What can KABHI AI help me find?", "Try searching by food name, cuisine, craving, or budget—for example, something spicy under QAR 25. Suggestions depend on marketplace listings and restaurant information."],
      ["Can the support chatbot change menus or orders?", "No. The support chatbot answers general questions using KABHI marketplace information. It cannot change menus, modify carts, place orders, or access customer order records."],
    ],
  },
  {
    name: "Payments and delivery",
    questions: [
      ["Which payment methods are available?", "Payment methods can vary. Check the ordering experience and the restaurant's current checkout details for the options available to you."],
      ["How long does delivery take?", "Delivery estimates and service areas are managed by each restaurant and may vary by location and demand. Check the restaurant's listing for current information."],
    ],
  },
];

export default function FAQPage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: categories.flatMap((category) => category.questions.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    }))),
  };

  return (
    <div className="seo-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <Header />
      <main className="seo-main">
        <section className="seo-hero"><div className="section-shell seo-hero-inner"><div className="eyebrow"><span className="eyebrow-orb" /> GOOD TO KNOW</div><h1>A few good questions.</h1><p>From finding dinner to joining as a restaurant, here's a little more about how KABHI works.</p></div></section>
        <div className="section-shell faq-page-content">
          <FAQSearch />
          {categories.map((category) => <section key={category.name} className="faq-category"><h2>{category.name}</h2><div className="faq-list">{category.questions.map(([question, answer], index) => <details className="faq-item" key={question} open={index === 0}><summary><span>{question}</span><i>+</i></summary><p>{answer}</p></details>)}</div></section>)}
          <p className="faq-contact">Still curious? <Link href="/contact">Get in touch with the KABHI team ↗</Link></p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
