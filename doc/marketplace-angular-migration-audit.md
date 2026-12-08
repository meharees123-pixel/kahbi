# Marketplace React to Angular Migration Audit

**Audit date:** 2026-12-07  
**Decision:** **Do not delete `marketplace/` or its dependencies.** The Angular build now succeeds, but migration parity is not proven. The gaps below include lost analytics-consent behavior, a changed chatbot UX, incomplete editorial/marketing parity, missing legacy-path handling, and unverified production sitemap/API behavior.

This audit covers the current worktree. There are extensive pre-existing edits in both applications; this work did not revert or remove them. In particular, `marketplace/app/marketplace/page.tsx` is already marked deleted in the worktree and was not deleted as part of this audit.

## 1. React Marketplace inventory

### Routes and pages

The Next.js app has `basePath: "/marketplace"`; its old public URLs were therefore prefixed with `/marketplace`. Source route handlers and their page purpose:

- [app/page.tsx](../marketplace/app/page.tsx) — marketing homepage.
- [app/explore/page.tsx](../marketplace/app/explore/page.tsx) — searchable marketplace directory.
- [app/restaurants/page.tsx](../marketplace/app/restaurants/page.tsx) — restaurant directory.
- [app/restaurant/[slug]/page.tsx](../marketplace/app/restaurant/[slug]/page.tsx) — live restaurant detail/menu.
- [app/dish/[slug]/page.tsx](../marketplace/app/dish/[slug]/page.tsx) — live dish detail.
- [app/cuisines/page.tsx](../marketplace/app/cuisines/page.tsx) and [app/cuisine/[slug]/page.tsx](../marketplace/app/cuisine/[slug]/page.tsx) — cuisine index and dynamic cuisine landing pages.
- [app/locations/page.tsx](../marketplace/app/locations/page.tsx) and [app/location/[slug]/page.tsx](../marketplace/app/location/[slug]/page.tsx) — location index and dynamic location landing pages.
- [app/blog/page.tsx](../marketplace/app/blog/page.tsx) and [app/blog/[slug]/page.tsx](../marketplace/app/blog/[slug]/page.tsx) — journal index and article pages.
- [app/faq/page.tsx](../marketplace/app/faq/page.tsx) — searchable categorized FAQ.
- [app/[slug]/page.tsx](../marketplace/app/[slug]/page.tsx) — generic marketing/SEO landing pages, including AI search/discovery, Qatar cuisine/delivery, restaurant partnership, pricing, success stories, contact, privacy, and terms.
- [app/robots.ts](../marketplace/app/robots.ts) and [app/sitemap.ts](../marketplace/app/sitemap.ts) — crawler rules and static/dynamic sitemap.
- API routes: `/api/leads`, `/api/support-chat`, and `/api/support-chat/search` in `app/api/`.

The generic landing-page data includes routes such as `/ai-food-search`, `/ai-restaurant-discovery`, `/ai-food-assistant`, `/ai-food-ordering-platform`, `/food-delivery-qatar`, `/food-delivery-doha`, `/food-delivery-lusail`, `/arabic-food-qatar`, `/indian-food-qatar`, `/south-indian-food-qatar`, `/biryani-qatar`, `/grill-restaurants-qatar`, `/restaurant-marketplace-qatar`, `/restaurants-in-qatar`, `/for-restaurants`, `/partner-with-kabhi`, `/pricing`, `/success-stories`, `/contact`, `/faq`, `/privacy`, and `/terms`. Cuisine, location, restaurant, dish, and blog article routes are data-backed.

### Layouts, components, hooks, and utilities

- Shared layout: [app/layout.tsx](../marketplace/app/layout.tsx), global styling in [app/globals.css](../marketplace/app/globals.css).
- Components: `analytics-consent` (also exports the analytics-preferences button), `breadcrumbs`, `faq-search`, `home-experience`, `restaurant-directory`, `site-footer`, `site-header`, and `support-chat` in `components/`.
- `home-experience` contains the homepage sections and local UI functions for reveal transitions, animated counters, header/menu, hero, rotating AI demo, customer/restaurant benefits, image showcase, FAQ, and contact form.
- React hooks/lifecycle used: `useState`, `useEffect`, `useRef`, and Framer Motion `useInView`; route analytics uses Next `usePathname`. Motion uses `AnimatePresence`, `motion`, and `MotionConfig`.
- Data and utility modules: `lib/blog.ts`, `lib/cuisines.ts`, `lib/locations.ts`, `lib/marketplace-data.ts`, `lib/seo-metadata.ts`, `lib/site-config.ts`, `lib/support-knowledge.ts`, and `lib/support-retrieval.ts`. They provide API validation/mapping, slugs, canonical URL construction, SEO metadata, knowledge retrieval, cuisine/location/article data, and sitemap indexing.

### API, OpenAI, forms, and environment

- Marketplace API data calls: marketing restaurant search/listing, marketplace statistics, restaurant detail, dish detail, and paginated SEO index (`restaurants` and `dishes`).
- Contact form: `POST /api/leads`; sends validated inquiries through SMTP to `MARKETPLACE_CONTACT_EMAIL`.
- FAQ retrieval: `GET /api/support-chat/search?q=...`; OpenAI embeddings rank the support knowledge base, with source links.
- Marketplace support chat: `POST /api/support-chat`; sends recent chat context to the OpenAI Responses API using retrieved knowledge and a dedicated marketplace prompt.
- OpenAI configuration is isolated from ordering AI: `OPENAI_MARKETPLACE_API_KEY`, `OPENAI_MARKETPLACE_MODEL`, and `OPENAI_MARKETPLACE_EMBEDDING_MODEL`.
- Other Marketplace environment names found in source: `MARKETPLACE_API_URL`, `MARKETPLACE_CONTACT_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_GOOGLE_ANALYTICS_ID`, `NEXT_PUBLIC_CLARITY_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_LINKEDIN_URL`, `PORT`, and `MARKETPLACE_PORT`. The root `.env.example` contains the OpenAI/SMTP marketplace settings but does not document the `NEXT_PUBLIC_*` settings.

### SEO, schemas, metadata, assets, and animation

- Metadata includes titles, descriptions, keywords, canonical URLs, robots settings, Open Graph, Twitter cards, and optional Google site verification.
- Structured data in source includes Organization, WebSite/SearchAction, WebApplication, CollectionPage/ItemList, Restaurant/Menu/MenuItem/Offer/AggregateRating, FAQPage, BreadcrumbList, and Article.
- Metadata is static for editorial pages and generated from live data for restaurants and dishes. Unknown content is marked no-index or not-found in Next routes.
- Assets in Marketplace public source: five WebP images (`breakfast-dessert`, `direct-from-restaurants`, `fresh-breakfast`, `qatars-local-table`, `weekend-family-deals`) and `app/icon.svg`. No video, local font file, or separate animation asset was found. Styling uses CSS/system font stacks and text glyphs for many icons.
- Animation includes scroll reveals, count-up statistics, hero floating/orbit elements, rotating demo/carousel content, reduced-motion handling, and an animated floating support-chat panel.

## 2. Angular parity checklist

Legend: ✅ equivalent is present; ⚠ partial or behavior/content differs; ❌ missing or not verifiable.

| React artifact / feature | Angular validation |
|---|---|
| Homepage `/` | ⚠ Angular homepage and discovery/partner sections exist. Copy/design and behavior differ; React’s rotating showcase, animated counter, full FAQ/contact sections, social links, and interactions are not all represented. |
| `/marketplace`, `/explore`, `/restaurants` | ⚠ `/marketplace` now serves the Marketplace homepage; `/explore` and `/marketplace/restaurants` retain directory views, while `/restaurants` is the ordering-first listing. Original editorial/search behavior is still simplified. |
| `/restaurant/:slug`, `/dish/:slug` | ✅ Angular restaurant and dish detail components call the public Node API and build detail metadata/schema. Restaurant route currently resolves through the partner feature module. Live-data behavior still depends on the production API. |
| `/cuisines`, `/cuisine/:slug`, `/locations`, `/location/:slug` | ⚠ Routes and taxonomy data exist. Editorial copy, popularity links, filtering/sorting, and collection schemas are simplified relative to React. |
| Generic marketing/SEO pages | ⚠ The listed page slugs have Angular routes/content. Several pages use shorter/reworked copy; privacy and terms are especially abbreviated. |
| `/blog`, `/blog/:slug` | ⚠ Index and all six articles exist in Angular data. Article sections/bullets are now rendered rather than reading a nonexistent `body` field; metadata/schema exists. Cover imagery/design and full page behavior differ. |
| `/faq` and FAQ search | ✅ Categorized FAQ UI, FAQ schema, and search call to the Marketplace support endpoint exist. |
| `/contact` and restaurant lead form | ✅ Angular form and Node `POST /api/public/marketplace-leads` integration exist. No React homepage contact form placement or analytics conversion event is preserved. |
| Shared header/footer and breadcrumbs | ⚠ Angular equivalents and internal links exist. Mobile navigation is now horizontally accessible and ordering navigation is updated; social links and analytics preferences still differ. |
| Global floating Marketplace support chat | ⚠ Marketplace chat is isolated and works on `/marketplace-chat`, but React’s global floating chat widget has become a dedicated page. |
| OpenAI prompt, embeddings, knowledge base, context | ✅ Node `marketplace-support` owns the Marketplace prompt/retrieval and separate OpenAI settings; Angular calls dedicated Marketplace chat/search API routes. It is separate from ordering assistant routes/configuration. |
| Restaurant/dish/listing API data | ⚠ Required listing/detail/statistics endpoints are used. Promotions from the React listing data are not displayed in Angular; API SEO index is used by sitemap generation. |
| Dynamic title/description/canonical/social metadata | ⚠ Angular service sets these tags and schema. The social image now points to the copied Qatar dining image. Google site verification and complete page-specific `CollectionPage`/`ItemList` schemas are not implemented across directory pages. |
| Organization, Website, WebApplication, SearchAction schema | ✅ Organization, Website/SearchAction, and WebApplication schemas are now present on Angular homepage. |
| FAQ, breadcrumb, restaurant/menu, dish, article structured data | ✅ Angular equivalents are present; equivalence of all source fields and per-page output is not yet demonstrated. |
| `robots.txt` and `sitemap.xml` | ⚠ Angular SSR server has both endpoints and includes static plus API-indexed restaurant/dish URLs. Sitemap returned HTTP 502 in this audit because the configured API upstream was unavailable; production/API-backed completeness remains unverified. |
| Five Marketplace WebP images | ✅ All five exist under `client/src/assets/banners/`; SHA-256 comparison confirmed byte-identical copies of the five React public images. |
| Logo/icon assets | ⚠ Angular has `kabhi-logo.svg`; its header uses a styled text mark, and React’s `app/icon.svg` has not been verified as equivalent or installed as the Angular favicon. |
| Fonts, videos, icons, carousel/animation assets | ⚠ No local fonts/videos/external animation assets were present to copy. Angular uses glyphs/CSS. Some homepage/chat CSS animation and reduced-motion behavior exists, but Framer Motion reveal/count/carousel/global-chat behavior is not fully migrated. |
| Analytics consent and tracking | ❌ No Angular equivalent found for opt-in/opt-out storage, Google Analytics, Clarity, Meta Pixel, SPA page views, lead/outbound events, or manage-preferences control. |
| React environment configuration | ⚠ Marketplace OpenAI and SMTP settings are represented on the Node side. Analytics/social/search-verification variables are not wired/documented in Angular. |
| SSR-compatible browser behavior | ⚠ Angular SSR builds and route HTML renders. Full hydration/browser-console and dynamic API-backed SEO checks have not been completed. |
| Legacy `/marketplace/...` URLs | ⚠ Known directory/detail routes are retained, and explicit redirects cover blog, cuisine/location details, FAQ, contact, pricing, and selected SEO pages. There is no catch-all alias for every old generic SEO slug, so legacy URL parity is incomplete. |

### Requested route sample

| Route | Angular result |
|---|---|
| `/` | ✅ Ordering homepage |
| `/marketplace` | ✅ Marketplace homepage |
| `/restaurants` | ✅ Ordering-first restaurant listing |
| `/restaurant/:slug` | ✅ |
| `/cuisine/:slug` | ✅ |
| `/food-delivery-qatar` | ✅ |
| `/for-restaurants` | ✅ |
| `/ai-food-assistant` | ✅ |
| `/blog` and `/blog/:slug` | ✅ |
| `/contact` | ✅ |
| `/faq` | ✅ |

Other tested pages (`/explore`, `/location/doha`, `/food-delivery-qatar`, `/privacy`, `/terms`, and `/marketplace-chat`) also returned rendered Angular responses. A rendered response alone does not prove correct status codes, metadata parity, or live-data completeness.

### Ordering-first routing follow-up

- Customer routes now use `/`, `/search`, `/restaurants`, `/restaurant/:slug`, `/cart`, `/orders`, `/profile`, and `/chat`; the `/app/home`, `/app/search`, `/app/cart`, and `/app/orders` URLs redirect to their root equivalents.
- The ordering homepage has food-ordering metadata and Organization, WebSite/SearchAction, and WebApplication JSON-LD. Cart, orders, profile, and chat are marked `noindex`; Marketplace pages remain separately indexable.
- Browser smoke checks confirmed the ordering homepage, `/marketplace`, `/for-restaurants`, `/ai-food-assistant`, `/blog`, and legacy redirects. The Offers navigation updates the URL to `/search?search=Current%20offers` and the canonical to `/search`.
- Local browser interaction was limited by the unavailable API at `127.0.0.1:3000` (requests returned HTTP 500), leaving the global loading overlay active. This prevented normal pointer-based interaction checks; route verification used direct navigation and event dispatch instead.

## 3. Build and runtime validation

- Initial `npm run build` failed on an Angular blog template type mismatch, missing `RouterLink` import, an optional discount-price guard, and a missing sitemap helper return.
- Fixed those migration-coupled issues; the blog now renders its source sections and bullets.
- Angular production build: **passed** (`npm run build`).
- Backend tests: **167 passed, 0 failed** (`npm test`).
- Client tests: **3 passed, 0 failed** (`npm test --prefix client`).
- SSR route smoke checks: requested public routes rendered HTTP 200.
- SSR metadata spot check: canonical, description/social metadata, Qatar dining social image, and Organization/WebSite/WebApplication JSON-LD were present on `/`; `robots.txt` returned HTTP 200 and referenced the sitemap.
- Sitemap check: **not passed**; `/sitemap.xml` returned 502 because the API upstream was not available at `127.0.0.1:3000`. This is an environment limitation, not evidence that production sitemap generation works.
- Not performed: production API-backed detail/sitemap tests, interactive browser tests, analytics-consent tests, full broken-link crawl, and console-error validation.

## 4. Safe-delete decision

**React Marketplace deletion is blocked.** No React Marketplace files are safe to delete as a set, and no React dependencies/build scripts should be removed. The Angular app currently builds, but that is not sufficient proof of zero-loss migration.

Deletion may be reconsidered only after:

- implementing and testing analytics consent/tracking and social/config behavior;
- resolving the old `/marketplace/...` URL transition while preserving required routes;
- aligning the remaining homepage, chatbot, editorial, directory, and metadata/schema behavior;
- verifying live API-backed restaurant/dish pages and a successful generated sitemap;
- completing browser checks for mobile navigation, forms, links, hydration, console output, and missing assets.
