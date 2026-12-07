"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, MotionConfig, useInView } from "framer-motion";
import { FormEvent, useEffect, useRef, useState } from "react";
import type { MarketplaceStats } from "@/lib/marketplace-data";
import { marketplacePath, ORDERING_URL } from "@/lib/site-config";

const restaurantSignupUrl = `${ORDERING_URL.replace(/\/$/, "")}/partner/register`;
const restaurantLoginUrl = `${ORDERING_URL.replace(/\/$/, "")}/login/restaurant`;
const instagramUrl = process.env.NEXT_PUBLIC_INSTAGRAM_URL;
const linkedinUrl = process.env.NEXT_PUBLIC_LINKEDIN_URL;

const navItems = [
  ["Restaurants", "/restaurants"],
  ["AI features", "/ai-food-assistant"],
  ["Marketplace", "#marketplace"],
  ["Pricing", "/pricing"],
  ["Stories", "/success-stories"],
  ["Contact", "/contact"],
] as const;

const demoPrompts = [
  {
    ask: "I want spicy Arabic food nearby.",
    answer: "Let’s explore current Arabic food listings and the menus restaurants provide.",
    tag: "CRAVING EXAMPLE",
    icon: "✳",
  },
  {
    ask: "Find me the cheapest biryani.",
    answer: "We can search current menus for biryani and compare the details listed by restaurants.",
    tag: "SEARCH EXAMPLE",
    icon: "↗",
  },
  {
    ask: "Suggest dinner within QAR 30.",
    answer: "Share your preferences and we can explore menu options around your budget.",
    tag: "BUDGET EXAMPLE",
    icon: "◉",
  },
];

const benefits = [
  ["⌕", "Search like you speak", "Describe the dish, mood, or budget on your mind."],
  ["✳", "Made for your taste", "Find new favourites with recommendations that feel personal."],
  ["↗", "Spend less time scrolling", "Go from craving to a great local meal, faster."],
  ["⌂", "Rooted in Qatar", "Discover independent neighbourhood spots and local favourites."],
  ["◉", "Filter for what matters", "Narrow down choices around your food preferences."],
  ["✦", "Discover with AI", "Explore relevant dishes and restaurants through a natural conversation."],
];

const restaurantBenefits = [
  ["01", "Be found for what you serve", "Help hungry people discover your menu by dish, craving, and cuisine."],
  ["02", "Turn discovery into orders", "Show up when recommendations connect customers to the food they love."],
  ["03", "Know your customers better", "See useful marketplace insights and make confident menu decisions."],
  ["04", "Help your menu get noticed", "Make your dishes easier to explore through food-first search."],
  ["05", "Reach new local customers", "Meet people searching for the cuisines and meals you serve."],
  ["06", "Grow at your own pace", "Learn about the marketplace and decide if the partnership fits your business."],
];

const faqs = [
  {
    q: "What is KABHI?",
    a: "KABHI is a Qatar-focused food marketplace that helps people discover local restaurants and gives restaurant partners a new way to reach customers.",
  },
  {
    q: "How does the AI food assistant work?",
    a: "Tell KABHI what you feel like eating, your cuisine, or your budget. The assistant uses that intent to help you discover relevant dishes and restaurants.",
  },
  {
    q: "How do restaurants join KABHI?",
    a: "Restaurant owners can register through our partner onboarding flow. Share your business details and our team will follow up about next steps.",
  },
  {
    q: "Who prepares and delivers the food?",
    a: "Restaurants prepare orders and arrange delivery directly. KABHI connects customers with restaurants; it does not dispatch couriers.",
  },
];

const showcaseSlides = [
  {
    image: marketplacePath("/images/direct-from-restaurants.webp"),
    alt: "A freshly prepared meal from a Qatar restaurant",
    label: "MADE FOR LOCAL KITCHENS",
    title: ["Your best dish", "deserves to be found."],
    description: "Help hungry people discover your restaurant through the food you make and the cravings they bring.",
  },
  {
    image: marketplacePath("/images/weekend-family-deals.webp"),
    alt: "A meal shared around a local family table",
    label: "GOOD FOOD BRINGS US TOGETHER",
    title: ["Make room for", "the next favourite."],
    description: "From regulars to first-timers, a little better discovery can make a new restaurant feel right around the corner.",
  },
  {
    image: marketplacePath("/images/fresh-breakfast.webp"),
    alt: "A colourful breakfast made with fresh ingredients",
    label: "A MARKETPLACE THAT GETS YOU",
    title: ["Get discovered", "for what you do best."],
    description: "KABHI is building a more natural way for customers to find restaurants through the dishes they love.",
  },
];

function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function Counter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - start) / 1150, 1);
      setCount(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [inView, value]);

  return <span ref={ref}>{count}{suffix}</span>;
}

function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link className={`brand${inverse ? " brand-inverse" : ""}`} href="/" aria-label="KABHI home">
      <span className="brand-symbol">k</span>
      <span>KABHI</span>
      <span className="brand-dot">.</span>
    </Link>
  );
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="nav-wrap">
        <Brand />
        <nav className={`nav-links${menuOpen ? " nav-open" : ""}`} aria-label="Main navigation">
          {navItems.map(([label, href]) => (
            <Link key={label} href={href} onClick={() => setMenuOpen(false)}>{label}</Link>
          ))}
          <div className="mobile-nav-ctas">
            <a className="button button-dark" href={restaurantSignupUrl}>Join KABHI <span aria-hidden="true">↗</span></a>
            <a className="button button-light" href={ORDERING_URL}>Order food</a>
          </div>
        </nav>
        <div className="nav-ctas">
          <a className="nav-order" href={ORDERING_URL}>Order food</a>
          <a className="button button-dark nav-join" href={restaurantSignupUrl}>Join KABHI <span aria-hidden="true">↗</span></a>
        </div>
        <button className="menu-toggle" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          <span /><span />
        </button>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero section-shell">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-orb" /> A smarter taste of Qatar</div>
        <h1>Food ordering,<br /><span>reimagined with AI.</span></h1>
        <p className="hero-subtitle">Tell us what you’re craving. Find your next local favourite. Grow your restaurant with a marketplace that gets it.</p>
        <div className="hero-actions">
          <a className="button button-dark button-large" href={ORDERING_URL}>Start exploring <span aria-hidden="true">↗</span></a>
          <a className="button button-outline button-large" href={restaurantSignupUrl}>Partner with KABHI</a>
        </div>
        <div className="hero-proof"><span className="proof-stars" aria-hidden="true">✳</span><span>Made for Qatar’s local food scene</span></div>
      </div>
      <div className="hero-art" aria-label="KABHI connects customers, AI, and local restaurants">
        <div className="hero-glow" />
        <div className="orbit orbit-one" /><div className="orbit orbit-two" />
        <motion.div className="floating-label label-top" animate={{ y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
          <span className="label-icon">✳</span><span><b>Made for your mood</b><small>AI understands the craving</small></span>
        </motion.div>
        <motion.div className="flow-card customer-card" animate={{ y: [0, 6, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
          <span className="flow-emoji">☺</span><span><small>YOU SAY</small><b>“Something spicy…”</b></span><i>01</i>
        </motion.div>
        <div className="flow-line"><span /></div>
        <motion.div className="ai-orb" animate={{ scale: [1, 1.035, 1], rotate: [0, 4, -4, 0] }} transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}>
          <span className="orb-core">k<span>✳</span></span><div className="orb-ring" /><div className="orb-ring orb-ring-two" />
        </motion.div>
        <div className="flow-line flow-line-bottom"><span /></div>
        <motion.div className="flow-card restaurant-card" animate={{ y: [0, -5, 0] }} transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}>
          <span className="restaurant-emoji">✺</span><span><small>LOCAL MATCH</small><b>Good food, found.</b></span><i>03</i>
        </motion.div>
        <motion.div className="floating-label label-bottom" animate={{ y: [0, 5, 0] }} transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}>
          <span className="delivery-icon">↗</span><span><b>From local kitchens</b><small>Delivered by restaurants</small></span>
        </motion.div>
        <div className="hero-caption">A little more <em>“just right.”</em></div>
      </div>
    </section>
  );
}

function LiveDemo() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => setActive((current) => (current + 1) % demoPrompts.length), 4600);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <section className="demo-section" id="marketplace">
      <div className="section-shell demo-layout">
        <Reveal className="demo-intro">
          <div className="eyebrow eyebrow-light"><span className="eyebrow-orb" /> A taste of what’s possible</div>
          <h2>Less searching.<br /><span>More “that’s the one.”</span></h2>
          <p>Chat about the food you’re in the mood for. KABHI helps make the next delicious decision feel easy.</p>
          <div className="demo-controls" role="group" aria-label="Choose an AI food discovery example">
            {demoPrompts.map((prompt, index) => (
              <button key={prompt.tag} className={`demo-dot${active === index ? " is-active" : ""}`} onClick={() => setActive(index)} aria-label={`Show example ${index + 1}`} aria-pressed={active === index}>
                <span>{String(index + 1).padStart(2, "0")}</span><i />
              </button>
            ))}
          </div>
        </Reveal>
        <div className="demo-stage">
          <AnimatePresence mode="wait">
            <motion.div className="chat-preview" key={active} initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -14, scale: 0.98 }} transition={{ duration: 0.45, ease: "easeOut" }}>
              <div className="preview-top"><div className="preview-brand"><span className="mini-k">k</span><span><b>KABHI AI</b><small>YOUR FOOD SIDEKICK</small></span></div><span className="live-pill">EXAMPLE</span></div>
              <div className="preview-date">A CONVERSATION, MADE FOR YOU</div>
              <div className="message-row user-message"><span className="message-avatar">Y</span><div><small>YOU</small><p>{demoPrompts[active].ask}</p></div></div>
              <div className="message-row ai-message"><span className="message-avatar ai-avatar">k</span><div><small>KABHI AI <span>· {demoPrompts[active].tag}</span></small><p>{demoPrompts[active].answer}</p><div className="suggestion-strip"><span>✦ MADE FOR YOUR CRAVING</span><span className="suggestion-arrow">↗</span></div></div></div>
              <div className="preview-input"><span>What are you craving?</span><i>↑</i></div>
              <div className="preview-foot"><span>✦</span> An idea of what ordering could feel like</div>
            </motion.div>
          </AnimatePresence>
          <div className="demo-orbit demo-orbit-a" /><div className="demo-orbit demo-orbit-b" />
          <div className="demo-tag"><span>✧</span> It just gets you.</div>
        </div>
      </div>
    </section>
  );
}

function Features() {
  const supportingFeatures = [
    ["05 / BUDGET", "Budget-aware discovery", "Search around a QAR target. Results depend on current menu prices; checkout shows the final order total."],
    ["06 / EXPLORE", "Cuisine and dish pages", "Browse cuisine and location guides, then check participating restaurant listings for current options."],
    ["07 / PREFERENCES", "Search with your preferences", "Add cuisine or dietary preferences when you search. Confirm ingredients and allergy needs with the restaurant."],
    ["08 / MATCHING", "Relevant restaurant matches", "KABHI matches your request against approved restaurant and menu information. Results depend on current listings."],
    ["09 / ORDERING APP", "Clear order updates", "The separate ordering experience shows status information provided by the restaurant. This website’s chatbot cannot access orders."],
    ["10 / PARTNERS", "Restaurant insights", "Partner tools and analytics depend on current access and product availability. Ask our team what is included."],
  ];

  return (
    <section className="features-section section-shell" id="ai-features">
      <Reveal className="section-heading centered">
        <div className="eyebrow"><span className="eyebrow-orb" /> Meet your food sidekick</div>
        <h2>Good food, meet <span>good AI.</span></h2>
        <p>A little intelligence goes a long way—from the first “hmm” to the last bite.</p>
      </Reveal>
      <div className="feature-grid">
        <Reveal className="feature-card feature-card-large" delay={0.05}>
          <div className="feature-copy"><span className="feature-index">01 / DISCOVERY</span><h3>Your food assistant,<br />with good taste.</h3><p>Natural conversation, thoughtful recommendations, and a feel for what sounds good right now.</p><div className="feature-points"><span>✳ Works with preferences you share</span><span>↗ Recommends with care</span></div></div>
          <div className="assistant-visual"><div className="assistant-glow" /><div className="assistant-card"><div className="assistant-card-head"><span className="mini-k">k</span><span>KABHI AI <i>●</i></span><span>•••</span></div><p>What sounds good today?</p><div className="assistant-chips"><span>Something spicy</span><span>Under QAR 30</span><span>Surprise me ↗</span></div><div className="assistant-spark">✳</div></div><span className="visual-float visual-float-one">Your kind of delicious ✦</span><span className="visual-float visual-float-two">made with AI</span></div>
        </Reveal>
        <Reveal className="feature-card feature-card-search" delay={0.12}>
          <span className="feature-index">02 / SEARCH</span><h3>Search by craving,<br />not just cuisine.</h3><p>Food names, moods, budgets—say it your way, and let the good stuff find you.</p>
          <div className="search-mock"><span>⌕</span><span className="search-text">Something spicy under QAR 25</span><span className="search-send">↗</span></div>
          <div className="search-tags"><span>YOUR CRAVING</span><span>SPICY</span><span>UNDER QAR 25</span></div>
        </Reveal>
        <Reveal className="feature-card feature-card-cart" delay={0.06}>
          <span className="feature-index">03 / YOUR ORDER</span><h3>A little help<br />with the details.</h3><p>Explore meal ideas, discover satisfying combinations, and make your choices feel simple.</p>
          <div className="cart-mock"><div className="cart-suggestion"><span className="dish-dot">✿</span><span><b>Make it a meal?</b><small>Try a side of hummus</small></span><span className="cart-add">+</span></div><div className="cart-caption">A THOUGHTFUL LITTLE SUGGESTION</div></div>
        </Reveal>
        <Reveal className="feature-card feature-card-tracking" delay={0.12}>
          <span className="feature-index">04 / ORDER UPDATES</span><h3>Stay in the know,<br />without the guesswork.</h3><p>Helpful order updates and clear next steps, all in one place.</p>
          <div className="tracking-mock"><span className="tracking-icon">✓</span><div><b>Example order update</b><small>Order updates appear in the separate ordering experience.</small></div><span className="tracking-wave">∿</span></div>
        </Reveal>
      </div>
      <div className="capability-section">
        <div className="capability-heading"><span className="feature-index">MORE WAYS TO DISCOVER</span><h3>From a craving to a clearer choice.</h3><p>Marketplace results and partner tools depend on the information and features currently available.</p></div>
        <div className="capability-grid">{supportingFeatures.map(([label, title, description]) => <article className="capability-card" key={label}><span>{label}</span><h4>{title}</h4><p>{description}</p></article>)}</div>
      </div>
    </section>
  );
}

function CustomerSection() {
  return (
    <section className="customer-section section-shell">
      <div className="customer-visual">
        <div className="image-shell"><Image src={marketplacePath("/images/qatars-local-table.webp")} alt="A table set with delicious food from Qatar's local restaurants" width={980} height={700} sizes="(max-width: 800px) 90vw, 46vw" /></div>
        <motion.div className="food-note" initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.25 }}><span>✦</span><span><b>Find your new favourite.</b><small>It might be just around the corner.</small></span></motion.div>
        <div className="image-stamp">QATAR<br /><b>✳</b><br />ON THE MENU</div>
      </div>
      <Reveal className="customer-copy">
        <div className="eyebrow"><span className="eyebrow-orb" /> For the curious eater</div>
        <h2>Discover food<br /><span>differently.</span></h2>
        <p>There’s always something good nearby. Find it with a marketplace that understands the way you actually talk about food.</p>
        <div className="benefit-list">{benefits.map(([icon, title, description]) => <div className="benefit-row" key={title}><span className="benefit-icon">{icon}</span><span><b>{title}</b><small>{description}</small></span><i>↗</i></div>)}</div>
        <a className="text-link" href={ORDERING_URL}>Explore the marketplace <span>↗</span></a>
      </Reveal>
    </section>
  );
}

function RestaurantSection() {
  return (
    <section className="restaurant-section" id="restaurants">
      <div className="section-shell restaurant-layout">
        <Reveal className="restaurant-copy">
          <div className="eyebrow"><span className="eyebrow-orb" /> For Qatar’s restaurant people</div>
          <h2>Let more people<br />find <span>your table.</span></h2>
          <p>Get discovered by customers searching in their own words. KABHI helps independent restaurants show up for the dishes they do best.</p>
          <div className="restaurant-benefits">{restaurantBenefits.map(([index, title, description]) => <div className="restaurant-benefit" key={index}><span>{index}</span><div><b>{title}</b><p>{description}</p></div></div>)}</div>
          <div className="restaurant-actions"><a className="button button-dark button-large" href={restaurantSignupUrl}>Become a partner <span>↗</span></a><a className="text-link" href={restaurantLoginUrl}>Restaurant login <span>↗</span></a></div>
        </Reveal>
        <div className="dashboard-visual">
          <div className="dash-glow" />
          <div className="dashboard-card">
            <div className="dash-top"><div><span className="dash-eyebrow">ILLUSTRATIVE DASHBOARD PREVIEW</span><h3>Your partner space <span>✳</span></h3></div><span className="dash-avatar">k</span></div>
            <div className="dash-summary"><div><small>DISCOVERY, THIS WEEK</small><b>Looking good <span>↗</span></b><em>Your dishes are finding new people.</em></div><div className="summary-mark">✦</div></div>
            <div className="dash-chart-head"><span>People are looking for</span><span>THIS WEEK⌄</span></div>
            <div className="dash-bars"><span style={{ height: "36%" }} /><span style={{ height: "54%" }} /><span style={{ height: "44%" }} /><span style={{ height: "73%" }} /><span style={{ height: "62%" }} /><span style={{ height: "92%" }} /><span style={{ height: "78%" }} /><span style={{ height: "100%" }} /></div>
            <div className="dash-chart-labels"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div>
            <div className="dash-insight"><span className="insight-star">✳</span><span><b>A little insight</b><small>People nearby are craving grilled favourites.</small></span><span className="insight-arrow">↗</span></div>
          </div>
          <div className="dashboard-float"><span>⌕</span><span><b>Found by food</b><small>Not just a restaurant name</small></span></div>
        </div>
      </div>
    </section>
  );
}

function SuccessSection({ stats }: { stats: MarketplaceStats | null }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => setActive((current) => (current + 1) % showcaseSlides.length), 5600);
    return () => window.clearInterval(interval);
  }, [paused]);

  return (
    <section className="success-section section-shell">
      <Reveal className="success-heading">
        <div className="eyebrow"><span className="eyebrow-orb" /> Good things happen together</div>
        <h2>Local love.<br /><span>Room to grow.</span></h2>
        <p>We’re building something special with the people who make Qatar taste like home.</p>
        <Link className="text-link" href="/success-stories">Meet the community <span>↗</span></Link>
      </Reveal>
      <div className="success-card">
        <AnimatePresence mode="wait">
          <motion.div className="success-card-slide" key={active} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="success-card-image"><Image src={showcaseSlides[active].image} alt={showcaseSlides[active].alt} width={1000} height={700} sizes="(max-width: 800px) 90vw, 40vw" /></div>
            <div className="success-card-content"><span className="success-label"><i /> {showcaseSlides[active].label}</span><h3>{showcaseSlides[active].title[0]}<br />{showcaseSlides[active].title[1]}</h3><p>{showcaseSlides[active].description}</p><a href={restaurantSignupUrl}>Your restaurant belongs here <span>↗</span></a><div className="showcase-controls" role="group" aria-label="Restaurant showcase slides">{showcaseSlides.map((slide, index) => <button key={slide.label} aria-label={`Show slide ${index + 1}`} aria-pressed={active === index} onClick={() => setActive(index)} />)}<button className="showcase-pause" aria-label={paused ? "Resume showcase" : "Pause showcase"} onClick={() => setPaused(!paused)}>{paused ? "▶" : "Ⅱ"}</button></div></div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="stats-row" aria-label="Verified KABHI marketplace statistics">
        <div><span className="stat-number">{stats ? <Counter value={stats.restaurantCount} /> : "—"}</span><small>Restaurants currently listed</small></div>
        <div><span className="stat-number">{stats ? <Counter value={stats.dishCount} /> : "—"}</span><small>Available dishes listed</small></div>
        <div><span className="stat-number">{stats ? <Counter value={stats.reviewCount} /> : "—"}</span><small>Verified customer reviews</small></div>
        <div><span className="stat-number">{stats?.averageRating !== null && stats?.averageRating !== undefined ? stats.averageRating.toFixed(1) : stats ? "No ratings yet" : "—"}</span><small>{stats ? "Average customer rating" : "Live statistics unavailable"}</small></div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    ["01", "You say what sounds good.", "A craving, a cuisine, or a budget. Start anywhere."],
    ["02", "KABHI gets the feeling.", "AI helps make sense of the food you have in mind."],
    ["03", "Find your kind of delicious.", "Explore dishes and local restaurants worth a look."],
    ["04", "The restaurant gets your order.", "Orders go directly to the restaurant to prepare."],
    ["05", "Dinner is on its way.", "The restaurant arranges delivery right to you."],
  ];
  return (
    <section className="how-section">
      <div className="section-shell">
        <Reveal className="section-heading centered">
          <div className="eyebrow"><span className="eyebrow-orb" /> From “hmm” to “mmm”</div>
          <h2>A good meal is <span>closer than you think.</span></h2>
          <p>Five little steps. One really good dinner.</p>
        </Reveal>
        <div className="timeline">
          {steps.map(([number, title, description], index) => (
            <Reveal className="timeline-step" key={number} delay={index * 0.07}>
              <div className="timeline-marker"><span>{number}</span><i /></div>
              <div className="timeline-copy"><h3>{title}</h3><p>{description}</p></div>
            </Reveal>
          ))}
        </div>
        <p className="delivery-note"><span>✳</span> Prepared and delivered by the restaurant. Always.</p>
      </div>
    </section>
  );
}

function FAQSection() {
  return (
    <section className="faq-section section-shell">
      <Reveal className="faq-intro">
        <div className="eyebrow"><span className="eyebrow-orb" /> A few good questions</div>
        <h2>Good to <span>know.</span></h2>
        <p>Curious about KABHI? Here are a few things people often ask.</p>
        <Link className="text-link" href="/faq">All the answers <span>↗</span></Link>
      </Reveal>
      <div className="faq-list">{faqs.map((item, index) => <details className="faq-item" key={item.q} open={index === 0}><summary><span>{item.q}</span><i>+</i></summary><p>{item.a}</p></details>)}</div>
    </section>
  );
}

function ContactSection() {
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("");
    setSending(true);
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch(marketplacePath("/api/leads"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We couldn’t send your message. Please try again.");
      form.reset();
      window.dispatchEvent(new CustomEvent("kabhi:marketplace-lead-submitted", { detail: { businessType: data.businessType } }));
      setStatus("Thanks for reaching out. Our team will be in touch soon.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "We couldn’t send your message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="contact-section" id="contact">
      <div className="section-shell contact-layout">
        <Reveal className="contact-copy"><div className="eyebrow eyebrow-light"><span className="eyebrow-orb" /> Let’s talk food</div><h2>Have a good<br /><span>feeling?</span></h2><p>Want to partner with us, explore KABHI, or just say hello? We’re listening.</p><div className="contact-detail"><span>✳</span> A real person from KABHI will get back to you.</div><Link href="/contact" className="contact-side-link">More ways to reach us ↗</Link></Reveal>
        <form className="contact-form" onSubmit={submit}>
          <div className="form-heading"><span>START A CONVERSATION</span><h3>Tell us a little about you.</h3></div>
          <div className="form-grid">
            <label>Your name<input name="name" autoComplete="name" placeholder="How should we call you?" required maxLength={100} /></label>
            <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} /></label>
            <label>Phone number <span className="optional">(optional)</span><input name="phone" type="tel" autoComplete="tel" placeholder="+974" maxLength={30} /></label>
            <label>I’m reaching out as<select name="businessType" defaultValue="" required><option value="" disabled>Choose one</option><option value="restaurant">A restaurant</option><option value="customer">A customer</option><option value="other">Something else</option></select></label>
            <label className="form-wide">A little more about it<textarea name="message" rows={3} placeholder="What’s on your mind?" required maxLength={2000} /></label>
            <div className="form-trap" aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          </div>
          <div className="form-submit-row"><p aria-live="polite" className="form-status">{status}</p><button className="button button-cream" type="submit" disabled={sending}>{sending ? "Sending…" : "Send a note"} <span>↗</span></button></div>
          <p className="privacy-note">By sending this note, you agree to our <Link href="/privacy">Privacy Policy</Link>.</p>
        </form>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="section-shell">
        <div className="footer-main">
          <div className="footer-brand"><Brand inverse /><p>Good food, found a better way.<br />Made with care in Qatar. <span>✳</span></p><div className="social-links">{instagramUrl && <a href={instagramUrl} aria-label="Instagram">ig</a>}{linkedinUrl && <a href={linkedinUrl} aria-label="LinkedIn">in</a>}</div></div>
          <div className="footer-column"><span>DISCOVER</span><Link href="/restaurants">Restaurants</Link><Link href="/food-delivery-qatar">Food in Qatar</Link><Link href="/cuisines">Cuisines</Link><Link href="/locations">Locations</Link><Link href="/blog">Journal</Link><Link href="/ai-food-assistant">AI food assistant</Link><a href={ORDERING_URL}>Explore the marketplace</a></div>
          <div className="footer-column"><span>PARTNER WITH US</span><Link href="/for-restaurants">For restaurants</Link><Link href="/partner-with-kabhi">Become a partner</Link><Link href="/pricing">Pricing</Link><Link href="/success-stories">Success stories</Link></div>
          <div className="footer-column"><span>HERE TO HELP</span><Link href="/faq">FAQs</Link><Link href="/contact">Contact us</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms of use</Link></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} KABHI. Made for Qatar.</span><span className="footer-location">Doha, Qatar <i>✳</i></span><span>Food, your way.</span></div>
      </div>
    </footer>
  );
}

export default function HomeExperience({ stats }: { stats: MarketplaceStats | null }) {
  return (
    <MotionConfig reducedMotion="user">
      <Header />
      <main>
        <Hero />
        <div className="trust-strip"><div className="section-shell trust-inner"><span>MADE FOR QATAR</span><i>✳</i><span>LOCAL RESTAURANTS FIRST</span><i>✳</i><span>A MORE HUMAN WAY TO DISCOVER</span><i>✳</i><span>AI, WITH GOOD TASTE</span></div></div>
        <LiveDemo />
        <Features />
        <CustomerSection />
        <RestaurantSection />
        <SuccessSection stats={stats} />
        <HowItWorks />
        <FAQSection />
        <ContactSection />
      </main>
      <Footer />
    </MotionConfig>
  );
}
