# KABHI

KABHI is a Qatar-focused food marketplace built as one Angular application backed by the existing Node.js API and MongoDB. Its server-rendered public marketplace lives at `/` and supports customer discovery, restaurant acquisition, SEO pages, and marketplace help. The existing ordering experience is under `/app`, restaurant tools under `/partner`, and administration under `/admin`. Restaurants remain responsible for preparation and delivery; the platform does not dispatch couriers.

## Run locally with Docker (one command)

Install and start Docker Desktop, then run this from the project directory:

```sh
npm run local
```

This seeds the demo data and launches the API and Angular SSR web application. The public marketplace homepage is [http://localhost:4200](http://localhost:4200); customer ordering is under `/app`, restaurant tools under `/partner`, and administration under `/admin`. The API health endpoint is [http://localhost:3000/api/health](http://localhost:3000/api/health). Stop the stack with `Ctrl+C`. This Compose setup is for local use; public deployments should use the production deployment workflow.

## Public marketplace website

The Angular SSR marketplace serves the homepage at `/`, discovery at `/marketplace` and `/restaurants`, public restaurant pages at `/restaurant/:slug`, cuisine and location discovery at `/cuisines`, `/cuisine/:slug`, `/locations`, and `/location/:slug`, and editorial content at `/blog` and `/blog/:slug`. AI information, partner onboarding, pricing, FAQs, and contact pages are also server-rendered. The Legal & Privacy Center is server-rendered at `/privacy-policy`, `/terms-and-conditions`, `/platform-policies`, `/cookie-policy`, `/data-deletion`, `/whatsapp-policy`, `/restaurant-partner-terms`, and `/refund-cancellation-policy`; legacy `/privacy` and `/terms` routes redirect to the current canonical pages. The site generates canonical URLs, Open Graph and Twitter metadata, JSON-LD, `robots.txt`, and a database-backed `sitemap.xml` from approved public restaurant records.

The existing HTTPS reverse proxy should continue to point at the Compose `web` service on port `4200`. The Angular SSR Node server serves public pages and proxies same-origin `/api` requests to the existing API; there is no separate marketplace frontend service, project, domain, or client API URL configuration.

The separate marketplace guide uses `POST /api/public/marketplace-chat` and FAQ retrieval at `/api/public/marketplace-chat/search`. Configure `OPENAI_MARKETPLACE_API_KEY`, `OPENAI_MARKETPLACE_MODEL`, and `OPENAI_MARKETPLACE_EMBEDDING_MODEL` in the ignored root `.env`; these are independent from the ordering assistant key. Its vector retrieval uses a curated marketplace knowledge base and it has no tools or access to carts, orders, customer accounts, payments, menus, or restaurant operations. Conversation context is limited to the recent turns sent by the browser. The contact form stores inquiries and queues an email notification to `MARKETPLACE_CONTACT_EMAIL` (or the admin notification address). The public privacy request form uses `POST /api/public/privacy-requests`, stores a dedicated MongoDB request record, and queues an admin notification; it does not delete an account automatically. Chat, contact, and privacy-request endpoints report configuration and delivery failures explicitly.

### Semantic food search (opt-in)

The ordering assistant and autocomplete can fall back to Atlas Vector Search when the normal catalog search has no matches. Results are still loaded from approved, active menu records and pass the existing availability, location, budget, cuisine, and dietary checks; embeddings never generate menu items or prices. The vector index stores embeddings for approved restaurant/menu content and current offers in the additive `AiFoodSearchEmbedding` collection. Changed content is re-embedded; stale records are marked inactive rather than deleted.

Configure `OPENAI_API_KEY`, then run `npm run ai:embeddings --prefix server` against the intended MongoDB database to create or update catalog vectors. This uses the OpenAI `text-embedding-3-small` model by default. In MongoDB Atlas, create a Vector Search index named `food_catalog_vector_v1` on `aifoodsearchembeddings` with this definition (the index is Atlas-managed and is not created by `npm run db:indexes`):

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 1536, "similarity": "cosine" },
    { "type": "filter", "path": "catalogType" },
    { "type": "filter", "path": "restaurantId" },
    { "type": "filter", "path": "active" },
    { "type": "filter", "path": "approved" }
  ]
}
```

### AI search intelligence platform

The server also provides catalog-grounded training dataset generation, intent/entity telemetry, cross-language translation, autocomplete, personalization, daily analytics, and scheduled pipeline jobs. Configure `GOOGLE_TRANSLATE_API_KEY` for arbitrary search-query translation; if it is absent, the original query remains available for deterministic and semantic search. Run `npm run ai:dataset --prefix server` to generate 100,000+ catalog-grounded prompts, or `npm run ai:embeddings --prefix server` to refresh vectors. The API starts a Qatar-midnight daily pipeline that aggregates the prior day, creates live no-result training records, refreshes autocomplete popularity, persists daily analytics, refreshes embeddings when `OPENAI_API_KEY` is configured, and records job/audit results.

New additive collections are `AiSearchTrainingRecord`, `AiSearchDailyAnalytics`, `AiSearchAutocomplete`, `AiSearchRecommendationProfile`, `AiSearchJobRun`, and `AiSearchContent`. Public APIs are `GET /api/ai/search/autocomplete`, `GET /api/ai/recommendations`, and `GET /api/admin/ai/search-intelligence`; admins can upsert blog or marketplace-listing content with `POST /api/admin/ai/search-content`. Existing search and analytics APIs remain unchanged. Run `npm run db:indexes --prefix server` after deployment to create the additive indexes.

Keep `AI_FOOD_VECTOR_SEARCH_ENABLED=false` until Atlas reports that the index is ready and the collection has been indexed. Then enable the flag for the API (on Cloud Run, set the GitHub Actions repository variable `AI_FOOD_VECTOR_SEARCH_ENABLED=true` and deploy). The default minimum vector score is `0.55`; deployments can adjust it with `AI_FOOD_VECTOR_MIN_SCORE`. If vector search or OpenAI is unavailable after explicitly enabling the feature, the API reports an error instead of silently presenting an empty semantic result. To roll back, disable the flag and redeploy; the conventional catalog search remains available.

The homepage displays restaurant, menu, and rating statistics from the API without substituting invented counts or delivery estimates when data is unavailable. Restaurants prepare orders and arrange delivery directly; KABHI does not dispatch couriers.

## Homepage campaign banners

The homepage combines its headline, location picker, search, and campaign carousel in one full-width hero. It shows six bundled food-photography slides until the first managed banner is created. Admins can open **Banners** in the Admin dashboard to upload, preview, schedule, reorder, activate, edit, or delete campaign slides. Once a managed banner exists, the fallback set is replaced; if managed banners are all inactive or outside their schedule, the carousel stays hidden.

Up to 20 banners can be managed. Each banner supports separate desktop (1920 × 720), tablet (1280 × 600), and mobile (1080 × 1350) crops. The browser center-crops and compresses each selected JPEG, PNG, or WebP to a JPEG of at most 256 KB before upload. Homepage metadata is kept small; image variants are served separately so inactive slides can load lazily. Schedule dates are evaluated in `Asia/Qatar`, with the expiry date inclusive through that day.

`GET /api/banners` returns scheduled, active banners for the homepage. Admin-only management uses `GET` and `POST /api/admin/banners`, `PATCH /api/admin/banners/:id`, `PATCH /api/admin/banners/order`, and `DELETE /api/admin/banners/:id`. Banner changes are written to the audit log.

Order status changes and in-app notification alerts are pushed over an authenticated Server-Sent Events connection instead of polling. The customer and restaurant notification inbox is stored in MongoDB, so unread notifications remain available after logout or a disconnect. An embedded order outbox records notification work atomically with order creation or a successful status transition; a retry worker materializes unique inbox entries and then sends a small notification ID over SSE. The authenticated notification APIs return only the current customer's or assigned restaurant's records. Redis Pub/Sub distributes events between API instances; Docker Compose defaults `REDIS_URL` to its Redis service. Production deployments outside this Compose stack must configure `REDIS_URL` to a shared Redis service, and startup fails if production Redis is missing. Each instance holds open client connections, routes events only to the affected user or restaurant, reconciles after Redis reconnects, and closes browser streams when the page is hidden. Plan and load-test API, Redis, reverse-proxy connection limits, and file-descriptor capacity for the expected number of concurrent connections; the application change alone is not a 10,000-connection capacity guarantee.

Authenticated customers and restaurant users can list paginated notifications at `/api/notifications`, get their unread count at `/api/notifications/unread-count`, and mark one or all as read with `PATCH /api/notifications/:id/read` or `PATCH /api/notifications/read-all`. The customer/restaurant notification bell displays unread items and links back to the scoped order details. No new environment variable or Docker service is required.

## Languages, restaurant policies, and support

The customer ordering portal includes English, Arabic, Hindi, Malayalam, Tamil, Urdu, Filipino, and Nepali language choices. The selection is saved for guests in browser storage and, for signed-in customers, in their profile. Arabic and Urdu set right-to-left document direction. Translation is performed on the server through Google Cloud Translation and only for the application's approved static UI phrases; restaurant, menu, and other owner-entered content is excluded. To enable non-English translations, enable the Google Cloud Translation API and set `GOOGLE_TRANSLATE_API_KEY` as a private API-service environment variable. English works without a provider key; other languages return a clear service-unavailable error when the key is not configured. Do not put the key in client configuration or commit it.

Admins can manage internal notes, publish and version restaurant policies, review policy views and acceptance history, and manage restaurant support tickets from the Admin portal. Note search uses local keyword and synonym relevance; note content is not sent to an AI provider. Restaurant accounts can view published policies, download them, respond to required acceptance requests, and create or follow tickets for their assigned restaurant. Ticket replies, status changes, assignments, and policy actions are audited; internal admin ticket notes are not visible to restaurants. Feature notifications are scoped to their recipient, and support attachments are stored in MongoDB with per-file and per-message limits. These additions use new collections and additive user preferences; they do not migrate or delete existing users, restaurants, orders, or other records.

By default the API and seeder use the local MongoDB container and the `kabhi` database. `.env.example` is only a template; Compose reads the ignored root `.env` file. To use MongoDB Atlas locally, set `MONGODB_URI` in root `.env` to your Atlas connection string; Compose passes the same value to both the API and seeder. Include the intended database path in the URI (this project uses `/kabhi`) so you do not accidentally use MongoDB's default database. Keep `.env` private and never commit it. Ensure the Atlas database user has read/write access, the machine's IP is permitted by the Atlas network access list, and any special characters in the password are percent-encoded. The Compose MongoDB container may still appear as running, but when root `.env` points to Atlas, neither the API nor seeder uses that local database.

The restaurant location picker needs a Google Maps JavaScript API key. Set `GOOGLE_MAPS_API_KEY` in the ignored **root** `.env` file (not `client/.env` or `server/.env`), enable the Maps JavaScript API for that key, and restart the API so it reloads the environment. Both `npm run dev` and Docker Compose read the root `.env`; after changing it, restart `npm run dev` or stop and rerun `npm run local`. The API returns this key to the browser for the map picker, so restrict it to your frontend's HTTP referrers and the required Maps API.

For a deployed server, configure `MONGODB_URI` and `REDIS_URL` as private server-side environment variables on the API service; do not put them in the frontend or source code. Use the same Atlas database path and confirm the deployed server's IP/network access is allowed in Atlas. All API instances must use the same Redis service so status events reach clients connected to any instance.

Customer sign-in, checkout verification, and restaurant Login ID/password recovery use Firebase Phone Authentication and SMS; customer passwords are not used. Customer OTP is enabled by default with `CUSTOMER_OTP_ENABLED=true`. For isolated development, test, or staging only, set `CUSTOMER_OTP_ENABLED=false` and the matching `NODE_ENV` to `development`, `test`, or `staging` to enable a rate-limited phone-only login for existing customer accounts. The bypass applies only to the customer `LOGIN` purpose; the unauthenticated checkout `ORDER` verification endpoint remains Firebase-backed. A phone-only session can access the normal customer features, including order APIs, so use only test customer data. Phone-only login does not prove phone ownership and permits account takeover by anyone who knows an existing customer's number. The API refuses to start with this mode enabled in production or an unspecified environment; the client cannot enable the bypass by itself. Re-enable OTP with `CUSTOMER_OTP_ENABLED=true`; existing test-bypass JWTs are then rejected. Never use phone-only login with production customer data. Restaurant and Admin authentication are unchanged. Optional Meta WhatsApp OTP is a separate server-side verification method and is disabled by default; it does not replace Firebase SMS. Restaurant recovery codes are verified by Firebase, expire after five minutes by default, can be configured with `RECOVERY_OTP_TTL_MINUTES` (1–15 minutes), and are limited to five requests per phone per hour. Password reset requires a 10–200 character password containing a letter and a number, stores it using the existing bcrypt password hasher, and invalidates previously issued sessions. Recovery requests and successful/failed recovery events are written to the audit log. Recovery responses do not disclose account details. Pending, inactive, or suspended partners are directed to Contact KABHI; when a registered phone is inaccessible, Support must verify the partner's identity using independently verified business records before helping update the registered contact method. Admins cannot read password hashes or retrieve passwords.

## Firebase Console setup

Do this once per Firebase project. Firebase's web configuration (including its API key) is public client configuration. The API uses Firebase Admin SDK to verify Firebase ID token signatures against Google's public signing certificates; it needs the Firebase project ID, but does not need a service-account key or Firebase Authentication Admin IAM role for token verification.

1. Open the [Firebase Console](https://console.firebase.google.com/), create a project (or select the project you want KABHI to use), and note its **Project ID**.
2. In **Project settings → General → Your apps**, register a **Web app**. Copy its Firebase configuration values (`apiKey`, `authDomain`, `projectId`, and `appId`) into `client/src/app/firebase-config.ts`. This file is used by the browser app; do not put a service-account key or other private credential here.
3. In **Build → Authentication → Sign-in method**, enable **Phone** and save. In **Authentication → Settings → Authorized domains**, make sure `localhost` and your deployed frontend hostname are listed. Review the SMS region policy and allow the countries where your customers and restaurant partners receive codes (for example, Qatar).
4. For local development, use **Authentication → Sign-in method → Phone numbers for testing** to add test numbers and fixed verification codes. Otherwise Firebase sends real SMS messages and project SMS quotas/billing rules apply. Never use a production user's number as a test account.
5. Configure the API with the same **Project ID** in the ignored root `.env`:

   ```env
   FIREBASE_PROJECT_ID=kabhiofficial
   CUSTOMER_OTP_ENABLED=true
   ```

   The local Docker Compose configuration defaults to `kabhiofficial`; set `FIREBASE_PROJECT_ID` explicitly if your Firebase project has a different ID. No downloaded service-account key or extra IAM permission is required for Firebase token verification.
6. Keep `RECOVERY_OTP_TTL_MINUTES=5` (or choose a whole number from 1 to 15). For the local MongoDB container, `MONGODB_URI` must be `mongodb://mongodb:27017/kabhi`, not `localhost`.
7. Save the `.env` values, enter the web configuration in `firebase-config.ts`, then run `npm run local` (Docker rebuilds both services). For non-Docker development, install dependencies with `npm run install:all`, then run `npm run dev`.
8. Open [Customer sign-in](http://localhost:4200/login/customer), select the phone country code (Qatar `+974` is selected by default), enter the national number without the calling code, request an SMS code, and sign in. Verify a new customer can also request a code during checkout. For a test customer already present in the database, set `NODE_ENV=development` and `CUSTOMER_OTP_ENABLED=false` in the ignored root `.env`, restart the API/web stack, and select **Continue with phone number**; the phone must belong to an existing active customer. Restore `CUSTOMER_OTP_ENABLED=true` to require Firebase OTP again. Test **Forgot Login ID** and **Forgot Password** from the restaurant portal; both now require the registered phone number. Firebase verifies the ID token on the API before it creates a customer session or grants account recovery.

For production, add the deployed frontend hostname to Firebase's Authorized domains, configure `FIREBASE_PROJECT_ID` in the API environment, and rebuild/redeploy the frontend after updating `firebase-config.ts`. The API verifies ID token signatures and claims but does not call Firebase to check immediate token revocation; customer and recovery flows separately require a recent phone authentication. Meta WhatsApp access tokens are server-only secrets. Rotate any token that was ever placed in a client, source file, or non-secret deployment variable.

The first startup seeds a clearly labeled demo restaurant, menu, promotion, and accounts. Seeding is safe to repeat. Restaurant and admin demo passwords are `Demo123!`; for the demo customer number `+97450000002`, add a Firebase test phone number or use a number that can receive Firebase SMS:

| Portal | Sign-in URL | Demo identity |
| --- | --- | --- |
| Customer | [http://localhost:4200/login/customer](http://localhost:4200/login/customer) | Phone `+97450000002` |
| Restaurant owner — KABHI Demo Hotel | [http://localhost:4200/login/restaurant](http://localhost:4200/login/restaurant) | `restaurant@kahbi.demo` |
| Restaurant owner — Pearl Garden Kitchen | [http://localhost:4200/login/restaurant](http://localhost:4200/login/restaurant) | `owner.pearl@kahbi.demo` |
| Restaurant owner — Souq Flame Grill | [http://localhost:4200/login/restaurant](http://localhost:4200/login/restaurant) | `owner.souq@kahbi.demo` |
| Restaurant owner — Corniche Breakfast Club | [http://localhost:4200/login/restaurant](http://localhost:4200/login/restaurant) | `owner.corniche@kahbi.demo` |
| Restaurant owner — Lusail Spice House | [http://localhost:4200/login/restaurant](http://localhost:4200/login/restaurant) | `owner.lusail@kahbi.demo` |
| Admin | [http://localhost:4200/login/admin](http://localhost:4200/login/admin) | `admin@kahbi.demo` |

Use `Demo123!` for all demo accounts. Each restaurant-owner account is scoped to its own restaurant; the admin account can manage all restaurants. Restaurant and admin sign-in use separate API endpoints (`/api/auth/restaurant/login` and `/api/auth/admin/login`) that enforce the matching account role. Their sign-in pages remain directly available at `/login/restaurant` and `/login/admin`; these links are not shown in the public home navigation. Customer accounts are created after Firebase phone verification. Restaurant partners apply publicly and can create a login only after Admin approval; admin signup is disabled.

## Run without Docker

Requirements: Node.js 22.22.3+ (or 24.15.0+) and a MongoDB Atlas connection string.

1. Copy `.env.example` to `.env` (the server and seeder load this root file), set a private, random `JWT_SECRET` of at least 32 bytes, and set `MONGODB_URI` to your MongoDB Atlas connection string. The API refuses to start if the JWT secret is missing or too short.
2. Run `npm run install:all` to install the root, API, and Angular dependencies.
3. Run `npm run seed` once to create demo data.
4. Run `npm run dev`; the Angular UI is at `http://localhost:4200` and API at `http://localhost:3000`.

Production API: `npm start`. Production Angular SSR build: `npm run build`, then `npm run serve:ssr:kahbi --prefix client`.

## Google Cloud deployment

`.github/workflows/google-cloud-deploy.yml` tests and builds on pull requests to `main`, then builds and deploys the API and production Angular/Nginx frontend to Cloud Run after changes reach `main`. Deployment is intentionally gated until `KAHBI_GCP_DEPLOY_ENABLED=true` is added as a GitHub Actions repository variable and the Google Cloud settings are configured. The frontend serves the Angular production bundle and proxies `/api` requests to the API service; local development continues to use `localhost:3000`.

See [Google Cloud deployment setup](.github/DEPLOYMENT.md) for required GitHub variables, the `GCP_SA_KEY` GitHub Actions secret, Artifact Registry, Cloud Run and Secret Manager setup. No service-account key or database credential belongs in Git. Production secrets are injected from Secret Manager. The release workflow does not seed demo accounts or reset passwords.

## Free-delivery locations and OpenStreetMap

The customer home page lets customers choose a delivery pin or use browser geolocation. KABHI then shows approved restaurants whose configured delivery radius covers that point, nearest first. Checkout requires the pin and the customer's full building/street address; the API checks coverage again before creating an order. Restaurant partners provide a location and a 0.5–100 km standard delivery radius in the public registration. Admins can set or update the restaurant's operational delivery area in restaurant management.

The map uses OpenStreetMap tiles through Leaflet and reverse-geocodes selected pins with the OpenStreetMap Nominatim service. No API key or billing setup is required. The map displays the required OpenStreetMap attribution. An internet connection is needed to load map tiles and look up a nearby address; if lookup is unavailable, the selected coordinates still work and the address can be entered manually.

The public OpenStreetMap tile and Nominatim services have usage policies and are intended for modest development use, not unrestricted high-volume production traffic. For production, review their current policies and choose an appropriately hosted tile/geocoding service if needed.

## Working MVP flow

- Browse approved restaurants and menus as a guest, search and filter by cuisine/status, and add menu items to a single-restaurant cart.
- Customer sign-in is passwordless and normally requires Firebase phone verification every time. Before the first checkout order on a new customer session, verify the phone number; this creates the customer account and links that order to it. The API verifies Firebase ID tokens and validates restaurant and item availability, quantities, service radius, promotion and all amounts before creating an order. An idempotency key prevents duplicate submissions. The non-production phone-only testing mode is described above and must not be used with production data.
- Track a guest order by its order reference and phone number; signed-in customers have private order history and may rate completed orders.
- Sign in as the restaurant owner to view only that restaurant's orders and advance valid order states through accept, prepare, ready, delivery, and completion. Menu availability can be changed from the restaurant view.
- Sign in as admin to view live database metrics, manage restaurants from a searchable card directory with a separate profile/menu editor, approve/reject/suspend restaurants, and accept/reject or advance orders through their valid lifecycle. Billing snapshots and audit events are recorded for completed orders and administrative decisions.
- Admins can manage customer account status, promotions and sponsored home banners. Served banner impressions are recorded; click/conversion analytics are not enabled.
- Restaurant partners can apply at `/partner/register`; submitted applications remain separate from the Restaurant Master until an Admin approves them. Approval creates a closed, pending-review restaurant record, and customer visibility still requires Admin restaurant approval, an approved menu item, and the restaurant being open.

## Operations workspaces

Admin and restaurant portals use responsive side navigation and section views instead of a single combined dashboard. Admin sections are available at `/admin/dashboard`, `/admin/restaurants`, `/admin/customers`, `/admin/orders`, `/admin/marketing`, `/admin/banners`, `/admin/ai-menu-studio`, `/admin/ai-center`, `/admin/communications`, `/admin/finance`, `/admin/analytics`, `/admin/reports`, `/admin/audit`, `/admin/audit-logs`, `/admin/error-logs`, `/admin/email-history`, `/admin/ai-history`, `/admin/security-logs`, `/admin/user-activity`, `/admin/monitoring`, and `/admin/settings`. Restaurant sections are available at `/restaurant/dashboard`, `/restaurant/orders`, `/restaurant/menu`, `/restaurant/ai-menu`, `/restaurant/ai-center`, `/restaurant/analytics`, `/restaurant/finance`, and `/restaurant/settings`. Server authorization remains the source of truth for access. Analytics currently use the metrics and records returned by existing APIs; historical conversion, banner click-through, and AI-provider confidence metrics are not reported when the backend does not provide them.

## Centralized audit, history, and monitoring

The API is currently Express/Mongoose (not NestJS); observability is added to that existing runtime without changing frameworks or migrating existing records. Existing audit events continue to use the current `auditlogs` collection and retain their legacy fields. New `ErrorLogs`, `EmailHistory`, `AIChatHistory`, `SecurityLogs`, and `UserActivityHistory` collections are created lazily by MongoDB when their first records are written. Email delivery continues through its existing idempotent outbox; history follows queued, sent, and failed/retry transitions. Order and support-ticket audit events retain before/after snapshots where the underlying operation provides them.

An API-wide response observer records errors, authenticated/guest write activity, security denials, and interactions from the food assistant, search suggestions, and marketplace help. Passwords, bearer tokens, OTPs, cookies, and other secret-like request fields are redacted; authorization and cookie headers are not retained. Observability writes are asynchronous and do not delay the API response. If MongoDB is unavailable, the write is skipped and a throttled server error is emitted instead of buffering unbounded writes.

Admins can open `/admin/audit-logs`, `/admin/error-logs`, `/admin/email-history`, `/admin/ai-history`, `/admin/security-logs`, `/admin/user-activity`, and `/admin/monitoring`. History APIs support search, inclusive date ranges, status/module/severity/recipient filters where applicable, server-side pagination and sorting, and CSV/XLSX exports (maximum 10,000 rows per export). The monitoring view reports daily totals, error modules, email/AI/activity trends, and AI question/no-result summaries. Support ticket detail views include the available audited ticket timeline.

Retention is controlled by `AUDIT_LOG_RETENTION_DAYS` (365), `ERROR_LOG_RETENTION_DAYS` (180), `EMAIL_HISTORY_RETENTION_DAYS` (365), `AI_CHAT_HISTORY_RETENTION_DAYS` (180), `SECURITY_LOG_RETENTION_DAYS` (365), and `USER_ACTIVITY_RETENTION_DAYS` (365). MongoDB TTL indexes perform cleanup asynchronously; ensure indexes are applied in production with `npm run db:indexes --prefix server`. Audit retention uses a new `timestamp` field for new events so legacy audit records without that field remain untouched. The legacy audit collection name is intentionally unchanged so existing audit records remain visible.

## AI features and operational boundaries

The website's **KABHI Food Assistant** and all submitted homepage searches use `POST /api/ai/food-assistant`. A deterministic intent classifier runs before any AI call and routes restaurant, menu-item, cuisine, meal, promotion, location, fuzzy, and general-discovery requests. Restaurant-name and unresolved fuzzy searches are matched only against approved restaurant records (name, hotel/brand name, admin-managed search aliases, and keywords); they never fall through to generic menu ranking. Partial and close typo matches are labeled as suggestions, and misses return no unrelated menu results. Admins can maintain up to 30 comma-separated search aliases and keywords per restaurant in the restaurant editor (also supported by `PATCH /api/admin/restaurants/:id`). Cuisine and location discovery returns restaurant listings; dish and meal searches use available menu records.

The floating assistant uses a server-managed, compact conversation context for intent, search filters, recent result IDs, exclusions, and selected restaurant. It does not persist raw prompts or transcript messages. Authenticated conversations are scoped to their customer; guests receive an unguessable session identifier. Context expires after 30 days by default (MongoDB TTL cleanup is asynchronous); set `AI_CONVERSATION_TTL_DAYS` to a value from 1 to 90 to change retention. The chat sends the optional `conversationId` and `conversationMode` fields to `POST /api/ai/food-assistant`; existing callers that omit them remain stateless. Restaurant alternatives exclude previously shown results while retaining cuisine/area context, “Which is best?” compares the previous restaurant set using catalog ratings, and contextual menu/offer follow-ups use the selected restaurant. Ambiguous menu references prompt for a restaurant instead of guessing. A **New** chat action clears the active conversation ID. Assistant result cards continue to use existing add-to-cart, Buy Now, and restaurant navigation flows.

OpenAI is used only to clarify unresolved structured food filters; it cannot provide result entities or override deterministic filters. This integration does not use model tool/function calling: the existing Express search path performs every catalog query and applies the same restaurant approval, menu availability, promotion validity, location, cart, and checkout rules. MongoDB remains the source of truth for approved restaurants, currently available menu items, and active promotions. Dish searches use the `menuitem_food_text` index and require requested dish terms to match a returned catalog item. Meal periods, explicit budgets, cuisine, named area, and supported dietary labels are compatibility filters; results are ranked using catalog text, item category, best-seller/chef-recommended flags, price, rating, and distance when a delivery pin is supplied. The search derives a food taxonomy from menu-item and restaurant evidence at request time; it does not persist guessed attributes or invent dishes, restaurants, promotions, or combos. The selected delivery pin is used for service-area filtering, while a named area is matched against the restaurant address. For an authenticated customer, an unresolved query may include a small context of their five most recent restaurant/dish orders; addresses, phone numbers, and raw prompts are not stored in search analytics. Typeahead uses `GET /api/ai/search/suggestions` against available database menu items and does not call OpenAI. If AI search is unavailable, the standard restaurant search applies the same intent guard and does not use menu matches for restaurant-name or fuzzy searches. Nutrition, spice level, allergens, portion size, and family/kids suitability are shown as limitations unless the catalog explicitly supports them.

Search responses include the detected intent and heuristic confidence; restaurant searches also report exact/partial/fuzzy match type and catalog-backed alternatives. Menu responses include ranked catalog match counts, explainable relevance scores and reasons, semantic tags derived from menu/restaurant evidence, confidence bands (90+ exact, 70-89 strong, 50-69 possible, below 50 no match), and limitations where catalog evidence is missing. The response summary includes the understood intent, result counts, top matches, and recommendation reasons. The admin search dashboard reports no-result/weak-match signals, heuristic relevance, average response time, average intent confidence, intent distribution, extracted query facets, click-through, and (when enabled) attributed search orders; these remain diagnostic rather than labeled relevance accuracy.

The quality extension is backward-compatible and opt-in. Set `KABHI_SEARCH_QUALITY_V2=true` to apply weighted restaurant entity resolution (name 100, hotel name 95, alias 90, keyword 80) and stricter meal-category exclusions; it defaults off to preserve current ranking behavior. Set `KABHI_SEARCH_ORDER_ATTRIBUTION=true` to associate an order with a search when a customer adds a recommended dish and completes checkout; the event must belong to that customer and include the ordered restaurant. Both flags default to `false`. Raw customer prompts and precise coordinates are not stored. Ensure MongoDB search and conversation indexes (including conversation TTL cleanup) exist in an existing deployment with `npm run db:indexes --prefix server` (requires the private `MONGODB_URI`). The backend test suite includes the search-intent matrix, weighted entity-resolution checks, semantic taxonomy checks, and lunch false-positive regressions.

Search response caching is not enabled: Redis is currently used for order-status pub/sub, and caching menu availability or delivery-area-filtered results without catalog invalidation could return stale ordering data. Existing restaurant/menu text indexes and menu compound lookup indexes are defined in the model and `server/src/create-performance-indexes.js`; deployments should verify them with the index script before comparing query performance.

The automated quality matrix exercises restaurant, menu-item, cuisine, meal, location, budget, dietary, fuzzy, promotion, and discovery routing using catalog fixtures, including explicit cases for Paradise/KFC/McDonalds/Demo Hotel/Lusail Spice House and unsupported nonsense queries. It validates relevance and taxonomy behavior, not live MongoDB execution plans; documents scanned, index utilization, and before/after latency require measurements against the deployment database.

The audit traced the original lunch issue to meal time being treated as a weak ranking hint instead of a candidate filter, compounded by inconsistent legacy menu categories. Meal compatibility is now derived from item evidence and enforced before ranking (including common category typos); the search does not silently rewrite source menu data. Current menu records may not identify kids' options, explicit spice levels, desserts, or late-night availability, so those searches can correctly return no matches until restaurants provide that catalog data. Do not weaken the filters to make an unsupported result count look better.

The reusable structured-generation endpoint is `POST /api/ai/content`. Restaurant owners/managers can draft menu descriptions and English/Arabic/Hindi/Malayalam translations; Admins can draft promotion and banner copy. Generated content is not saved, published, scheduled, or sent to customers. The existing AI Menu Studio continues to extract menu items for human review. Review all AI-generated content against restaurant-provided facts before use.

`/admin/ai-center` and `/restaurant/ai-center` show tracked AI requests, token counts, success/failure counts, recent logs, and food-discovery analytics. Search events retain only catalog-matched terms, result counts, and query keys reconstructed from matched menu/cuisine data—not raw queries or precise coordinates—and expire after 180 days. Click-through measures restaurant-card visits, not completed orders. Cost remains unreported unless current model-specific rates are configured with `OPENAI_INPUT_COST_PER_MILLION_USD` and `OPENAI_OUTPUT_COST_PER_MILLION_USD` in the private root `.env` / server environment. Set these to the current USD per-million-token rates for the chosen model; they are not automatically synchronized with provider pricing. `docker-compose.yml` passes these optional values to the API. AI endpoints are rate-limited and use structured outputs, bounded inputs, and `store: false`.

The Admin `/admin/analytics` dashboard combines the existing 30-day AI search/usage records with a separate first-party event stream for page views, restaurant/menu discovery, cart and checkout activity, and restaurant leads. Set `GTM_CONTAINER_ID=GTM-P97QK9JL` and `GA_MEASUREMENT_ID` (the KABHI GA4 measurement ID) in the root `.env` or API deployment environment; optionally set `CLARITY_PROJECT_ID`. These public identifiers are returned by `/api/config`. When configured, the app loads the GTM container asynchronously, initializes the GTM data layer, and queues existing page and interaction events; the container must have a Google tag/GA4 configuration that targets the intended measurement ID. If GTM is not configured, the app falls back to loading Google Analytics directly using `GA_MEASUREMENT_ID`. Restart/redeploy the API after changing these values. Browser Do Not Track disables client analytics. The event API batches and retries independently of ordering requests, accepts only an event allowlist and bounded metadata, records server timestamps and coarse user-agent categories, and retains events for 180 days. Authenticated account IDs are HMAC-pseudonymized; IP addresses, precise locations, raw chat prompts, message contents, names, contact details, and payment data are not stored by this event pipeline. Clarity text on chat, checkout, contact forms, and partner/admin workspaces is masked. Visitor counts are session-based; country/city breakdowns, anonymous cross-session identity, and actions that do not exist in the current product are intentionally not inferred.

The current WhatsApp integration supports its existing setup and outbound/test flows; it does **not** yet process inbound AI conversations or place WhatsApp orders. Payment-link creation is not available in the existing payment APIs. Voice ordering, automated support actions/refunds, AI review analysis, validated dietary/allergen detection, and AI analytics beyond the dashboard's 30-day reporting window are not implemented. No AI action bypasses the existing order quote, customer confirmation, idempotency, or server-side pricing rules.

## Restaurant partner registration

The public registration page captures restaurant, representative, Qatar address/map, operating, delivery, commercial, and declaration details. It previews the information before submission, validates fields in both the browser and API, and records the accepted partner-terms version (`2026-10-v1`) and timestamp. An application receives a `KBR-<year>-<id>` Registration ID and a private browser session access token; applicants can refresh their status from the same browser. Admins review applications in the Admin dashboard, can start review, approve, reject with a reason, request corrections, or suspend an approved registration. Corrections are only accepted after an Admin request.

Approving an application creates the existing Restaurant Master record in `PENDING_REVIEW` and `CLOSED` states; it does not approve customer visibility or menu items. The Admin receives a seven-day, one-use activation link in the dashboard. The partner creates a password and login email with that link. Menu items submitted by an activated partner remain pending Admin review and are excluded from customer menus and order creation until approved. The Admin must then approve the Restaurant Master record (which requires an approved menu item) and separately open it when operations are ready. Registration actions, terms acceptance, menu review, logo updates, and Admin decisions use the existing audit log.

The public KABHI logo is controlled by an Admin-managed image setting. Admins can upload a JPEG, PNG, or WebP logo (optimized to 256 KB); clearing it restores the KABHI text mark. Partner registration status is protected by a random per-application access token retained in the browser session; Admin-only endpoints protect review data and activation-link creation.

Partner approval activation links use `CLIENT_ORIGIN` to build the frontend URL. Set it to the deployed HTTPS origin in production. Email notifications use the MongoDB outbox and configured SMTP transport; activation tokens are never included in notification email. The legal information pages in this MVP summarize the stated onboarding flow and must be replaced or approved by KABHI's legal owner before production use.

Administrative email notifications are sent to `ADMIN_NOTIFICATION_EMAIL` (default: `kabhioffical92@gmail.com`). Set `NOTIFY_RESTAURANT_EVENTS`, `NOTIFY_MENU_EVENTS`, `NOTIFY_POLICY_EVENTS`, `NOTIFY_SUPPORT_EVENTS`, `NOTIFY_USER_EVENTS`, or `NOTIFY_SECURITY_EVENTS` to `false` to disable that category; each defaults to `true`. Other audited operations, including orders and billing records, remain enabled. Notifications are queued asynchronously, deduplicated by event key, and retried up to six times. SMTP must be configured with `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and optionally `EMAIL_FROM`/`EMAIL_FROM_NAME`. Customer address alerts include the action and address record ID only, never the address contents. Do not put live credentials in `.env.example`.

## Restaurant bulk menu upload

After signing in, restaurant owners and managers can use **AI Menu Studio** or **Import Menu** in the menu area. Both accept JPG, PNG, WebP, PDF files (including scanned PDFs), `.docx` Word files, `.xlsx` Excel files, and CSV files. Each file may be up to 10 MB; upload up to 10 files at once with a 20 MB combined limit. Office documents are converted to bounded text on the API server, while images and PDFs are sent to OpenAI using the Responses API. The API server requires `OPENAI_API_KEY`; set it in the ignored local `.env` or as a deployment secret. `OPENAI_MODEL` defaults to `gpt-4.1-mini` and can be overridden with a model enabled for that API key. Set the key from your OpenAI API account and ensure its project has API billing/access; a ChatGPT subscription by itself does not include API usage. Uploaded file contents are sent to OpenAI for extraction; review OpenAI's applicable data terms before enabling this for real restaurant menus. OpenAI results are validated and shown as editable item drafts; numeric list prefixes are removed from item names, printed category headings are retained only when identified, and text or missing prices must be corrected to a numeric QAR amount before publishing. The provider does not return calibrated confidence or allergen data; review every field against the uploaded source. Review each draft before using **Publish item** or **Publish all ready items**. Nothing is written to the menu until the owner publishes it, and new items continue through the existing Admin approval process.

Admins can open `/admin/ai-menu-studio`, choose a restaurant, and use the same source review workflow. Admin extraction is role-protected and rate-limited; publishing uses the existing audited Admin menu-creation endpoint.

The preview validates required fields, QAR prices, time ranges, image URLs, duplicate rows, and matches against the existing menu. Rows can be corrected in the preview before importing. The template supports multiple daily windows in its **Availability Windows** column, separated by semicolons (for example `08:00-13:00; 16:00-22:00`); the older start/end columns remain supported. Leave schedule fields blank for all-day availability. Choose **Add New Items**, **Update Existing Items and add new**, or **Replace Entire Menu**. Replacement requires an explicit confirmation and all rows must be valid; unmatched existing items are deactivated rather than deleted. New/changed items for approved partners remain hidden from customers until Admin menu approval. Scheduled items are shown as unavailable outside their configured Qatar-time hours, and the API rechecks those hours when quoting and placing an order.

Menu photos can still be uploaded individually or in a ZIP archive. ZIP image filenames should match the menu Item ID, generated menu item ID, or item name; supported JPEG, PNG, and WebP images are limited to 256 KB each and the archive to 10 MB. Upload results include row/file errors and can be downloaded as a CSV report. The API derives the target restaurant from the authenticated account and records each bulk import or image upload in the audit log.

## Integrations and operating assumptions

- Currency is QAR and tax is 0 for the MVP. Fees, commission, SLA, cancellation window, service radius and currency are environment-configurable; historical order prices and commission are stored as snapshots.
- Payment method is cash/direct payment to the restaurant. No order is marked paid without a payment provider confirmation.
- The manual WhatsApp Cloud API test tool is administrator-only and is separate from authentication and order creation. Provider credentials belong only in server environment variables. Order notifications in the in-app inbox are persisted and pushed in real time. Twilio WhatsApp order messages are optional and sent to the customer and restaurant when enabled. Email notifications for audited operational events use the SMTP outbox; payment-provider, refund, database-health, and process-crash alerts are not available without those corresponding integrations/monitors.
- Customer location is selected on OpenStreetMap (or with browser geolocation), and restaurant free-delivery radius is checked both when browsing and when placing an order.
- This MVP does not yet include saved customer addresses, password reset, granular Admin permission management, or an online payment gateway. Partner self-service profile editing is not enabled; operational rates and rules remain Admin-managed or server-configured.
- Demo accounts are for local development only. Change the JWT secret and replace/remove demo accounts before deployment. Use HTTPS, a managed MongoDB, secret storage, backups, and an appropriate operational review before production use.

## Meta WhatsApp Cloud API

Meta is the primary provider for production order notifications and optional customer WhatsApp OTP. Twilio remains available through `WHATSAPP_PROVIDER=TWILIO` for compatibility. Notifications are queued in the existing order outbox and processed asynchronously; WhatsApp failures never block checkout or status transitions.

1. Copy the WhatsApp settings into the ignored root `.env` (or your deployment's private API environment). Keep the access token out of the client and source control:

   ```dotenv
   WHATSAPP_PROVIDER=META
   WHATSAPP_ENABLED=true
   WHATSAPP_NOTIFICATIONS_ENABLED=true
   WHATSAPP_GRAPH_API_VERSION=v23.0
   WHATSAPP_WABA_ID=1053506627676876
   WHATSAPP_PHONE_NUMBER_ID=
   WHATSAPP_BUSINESS_PHONE_NUMBER=97431278062
   WHATSAPP_ACCESS_TOKEN=
   WHATSAPP_APP_SECRET=
   WHATSAPP_WEBHOOK_VERIFY_TOKEN=
   WHATSAPP_OTP_ENABLED=false
   WHATSAPP_OTP_TEMPLATE=kabhi_customer_login_otp
   WHATSAPP_OTP_HMAC_SECRET=
   ```

   Set `WHATSAPP_ACCESS_TOKEN` to the System User token with `whatsapp_business_management` and `whatsapp_business_messaging` permissions. The phone number ID can initially be blank. Compose defaults the feature flags to `false` unless they are set in `.env`.
2. Sign in as an Admin. The popup checks `GET /{WABA_ID}/phone_numbers`, matches the configured Qatar business number, retrieves its status and platform type, and saves the discovered ID to the backend's `PlatformSetting` store. It also sets `WHATSAPP_PHONE_NUMBER_ID` for the running API process. To make the ID an explicit environment value across deployments, copy the displayed ID into `WHATSAPP_PHONE_NUMBER_ID` in the private backend environment and recreate the API container.
3. If status is `CONNECTED`, registration is complete and no registration request is made. Otherwise, enter the administrator-held six-digit two-step PIN in the password field and select **Register business number**. The PIN is sent only in the protected backend request body; it is not logged or persisted. The API returns Meta's registration response and re-reads the number status. Registration is never automatic and is not repeated for a connected number.
4. Enter a recipient in international format (the editable default prefix is `+974`) and choose either free-form text or the approved `hello_world` template. Free-form text is accepted by WhatsApp only while that recipient has an open 24-hour customer service window; use the approved template outside that window. The API limits this test endpoint to five requests per 15 minutes.
5. Configure the Meta webhook URL as `https://your-api-host/api/whatsapp/webhook`, use `WHATSAPP_WEBHOOK_VERIFY_TOKEN` for verification, subscribe to message status events, and set `WHATSAPP_APP_SECRET` for signature validation. `SENT` means Meta accepted the request; `DELIVERED`, `READ`, and `FAILED` are updated only from verified webhook events.

Restart/rebuild the local stack after environment changes with `docker compose up --build -d api web`. To disable the test popup after testing, set `WHATSAPP_TEST_POPUP_ENABLED=false`; to disable test sends too, also set `WHATSAPP_TEST_MODE=false` (or disable WhatsApp entirely with `WHATSAPP_ENABLED=false`).

## Twilio compatibility

Set `WHATSAPP_PROVIDER=TWILIO` to preserve the existing Twilio-compatible order notification path. The API queues the customer and restaurant jobs in the existing order outbox and processes them asynchronously. Each template must exist in Twilio and be approved for WhatsApp. For Sandbox use, each recipient must also have joined the Sandbox.

The official Twilio Node.js SDK is included in `server/package.json`. To install project dependencies, run `npm install --prefix server`. Add the following to the ignored root `.env` or the API deployment's private environment. Never put the Auth Token in source code or commit it:

```dotenv
TWILIO_WHATSAPP_ENABLED=true
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_rotated_twilio_auth_token
TWILIO_WHATSAPP_FROM=whatsapp:+97451444302
TWILIO_WHATSAPP_CUSTOMER_CONTENT_SID=your_customer_content_sid
TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID=your_restaurant_content_sid
```

Create two WhatsApp Content Templates in Twilio Content Template Builder, submit/approve them for WhatsApp, and copy their Content SIDs (they start with `HX`) into the matching variables above. For example, the customer template body can be `Order {{1}} placed at {{2}}. Items: {{3}}. Total: {{4}}.`; the restaurant template body can be `New order {{1}} from {{2}} ({{3}}). Items: {{4}}. Delivery address: {{5}}. Total: {{6}}.`. The API sends `contentSid` and `contentVariables` as JSON (not `body`): customer variables `1`–`4` are order reference, restaurant name, item list, and total; restaurant variables `1`–`6` are order reference, customer name, customer phone, item list, delivery address, and total. The variable numbering must match each approved template exactly.

Set `TWILIO_WHATSAPP_FROM` to the sender shown in your Twilio Sandbox configuration. Phone numbers are normalized to international E.164 format; use one leading `+` (for example `whatsapp:+974...`) and do not enter `++`. Customer numbers come from their verified profile; restaurant numbers come from the restaurant's saved WhatsApp/phone setting. A `SENT` log means Twilio accepted the request, not that WhatsApp delivered the message. Rebuild or restart the API after changing the environment. Twilio credentials and Content SIDs are not required when `TWILIO_WHATSAPP_ENABLED=false`.

## Security and data boundaries

Restaurant/admin passwords are hashed, customer OTP challenges are stored as HMAC hashes with expiry and attempt/rate limits, API access uses expiring signed tokens, and role checks are enforced on the server. CORS allows browser requests from any origin; this does not bypass authentication or role checks, and credentialed cookie requests are not enabled. Restaurant scope is derived from the authenticated restaurant account, and signed-in customer order access is derived from the authenticated customer. Guest tracking requires both order reference and phone number. The API validates inputs and uses server-calculated prices; frontend-supplied totals/ownership are ignored.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run local` | Start the Docker development stack and seed demo data |
| `npm run dev` | Start API and Angular development server |
| `npm run seed` | Insert/update safe demo data |
| `npm test` | Run backend business-rule tests |
| `npm run build` | Build the Angular app |
| `docker compose down` | Stop services; Mongo data remains in its named volume |
