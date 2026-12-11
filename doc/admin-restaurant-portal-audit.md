# Admin and Restaurant Portal Audit

## Audit status

This is the pre-remediation audit record for the policy, support-ticket, and menu-management flows identified in the request. The repository is a Node.js/Express API with an Angular SPA, rather than a NestJS backend. Existing MongoDB data must remain authoritative; changes below are additive and preserve legacy policy behavior.

The pass traced portal routes, API handlers, Mongoose models/indexes, Angular templates, API calls, authorization middleware, error handling, and the relevant tests. It did not exhaustively inspect every unrelated marketplace/customer/finance screen; findings about those areas are limited to the route and listing surfaces sampled here.

## Findings

### Policies

- `Policy` has version/status/content fields but no audience scope, restaurant IDs, or future-restaurant behavior. As a result, creation and editing cannot express global, single-restaurant, or multi-restaurant audiences.
- Publishing broadcasts in-app notifications and email to every approved restaurant. The restaurant list endpoint returns every published policy to every restaurant. This explains the missing assignment behavior and is also a visibility/notification overreach.
- The single-policy view, download, and acceptance handlers originally checked only `Published` status, not restaurant audience. Once targeting is introduced, those direct-ID endpoints must enforce the same audience rule as the list endpoint.
- Admin edit/versioning and restaurant view/acceptance endpoints exist and are role-gated. Admin routes require `ADMIN`/`SUPER_ADMIN`; restaurant routes require a restaurant role and use the authenticated user's `restaurantId`.
- Existing policy indexes cover status/category/update time and policy text search; acceptance and view indexes cover restaurant/policy history. No schema migration is necessary for additive targeting fields; legacy policies need to continue behaving as global.

### Support tickets

- Ticket create, edit, detail, reply, status/priority/assignment, reopen, internal-note, and attachment handlers exist. Restaurant access is constrained by `restaurantId`; internal notes are restricted to admins and omitted from restaurant message results.
- Admin UI sends `q`, `status`, `priority`, and `category`; the admin endpoint applies these filters. Restaurant UI can search/filter only if controls are added: its listing endpoint currently ignores these parameters.
- List handlers build a full thread per ticket, and each thread separately queries messages and attachments. A page/list of tickets therefore causes repeated database round trips instead of batched reads.
- Lists are capped (100 restaurant / 250 admin) without pagination metadata or a UI page control. Large datasets become inaccessible beyond the cap.
- Ticket indexes cover restaurant/update time, status/priority/update time, ticket text, and message/attachment ticket relationships. They support current lookup patterns, but the absence of pagination and batched thread reads is the primary observed scalability issue.

### Menu management

- The restaurant menu GET returns every active item; the admin restaurant-menu GET returns all items, including inactive items. Neither supports search, filters, sorting, or pagination.
- The admin restaurant editor loads the entire selected restaurant menu into an editable list. There is no global menu listing endpoint in the sampled admin routes.
- Menu schema has a compound restaurant/item-code index and a text index for name/category/description. These can support search, but they do not prevent unbounded responses.
- Restaurant menu writes are scoped to the authenticated restaurant; admin menu changes are role-gated and audited.

### Routing, permissions, and errors

- Angular portal paths are lazy-loaded, but the feature routes shown do not declare route guards. Authorization is enforced by API middleware; navigation/UI must not be treated as a security boundary.
- Portal feature requests attach the stored bearer token and display an API-provided error message or a generic fallback. Backend 5xx responses return a safe generic message and log the message, but logs have no correlation/request ID or structured error category.
- Public/customer routes and general admin CRUD paths are outside this feature-focused audit; no conclusion of full-system correctness is made for them.

## Remediation plan / verification targets

1. Add explicit policy audience fields, keeping pre-existing policies global by default/compatibility handling. Enforce audience filtering on restaurant reads and scope publication notifications to matching restaurants.
2. Provide validated global, selected-restaurant, and optional future-restaurant policy controls in the admin UI and preserve audience fields across policy versioning.
3. Apply supported query filters to restaurant ticket lists and paginate support/policy/menu lists where safely achievable without changing existing records.
4. Batch ticket-message and attachment reads for list responses rather than querying once per ticket.
5. Add focused regression tests for policy audience matching/validation and ticket filter behavior. Run the server test suite and Angular production build after implementation.

## Database/data preservation

No existing collection is dropped or rewritten. New policy audience fields are additive. Policies missing audience fields are treated as global so existing published policies retain their existing visibility and behavior. Existing ticket and menu documents are not migrated or rewritten.

## Remediation completed in this pass

- Policies now persist `GLOBAL` or `SELECTED` scope, selected restaurant IDs, an optional future-restaurant flag, and publication time. Existing records without audience fields remain global. Audience is validated against existing restaurants, retained when a published policy is versioned, and enforced on list, detail, download, acceptance, and acceptance-history queries.
- Publication notifications are restricted to approved restaurants in the selected audience (or all approved restaurants for global policies). Future targeting includes restaurants created after publication in policy visibility.
- Restaurant and admin ticket listings now support validated search/filter parameters and server-side pages with totals (10/25/50/100 page sizes). List threads load messages and attachments in batched queries instead of per-ticket reads.
- API responses now carry an `X-Request-ID`; server errors are logged as structured JSON with request ID, error category, path, method, and status.
- Focused tests cover audience defaults/validation/query construction, page bounds, and request-ID headers. Existing data remains untouched.

## Remaining work / audit limits

- The broad redesign and listing requirements are not fully complete in this pass. Menu listing APIs and UI still load unpaginated menu records; policy lists and other admin lists remain capped rather than consistently paginated. Popularity sorting and menu filters are not implemented.
- No complete audit was performed of every admin/restaurant page, all list endpoints, every guard/interceptor, all responsive breakpoints, or live Mongo query plans/indexes. No production database or real user session was used for end-to-end testing.
- The professional visual redesign of the full admin and restaurant portals, bulk actions across all applicable lists, and comprehensive responsive verification at the requested viewport widths remain separate work.

## Verification

- `npm test`: 179 tests passed, including new policy audience and pagination coverage.
- `npm run build`: Angular browser and server bundles completed successfully. The build reported pre-existing CSS budget warnings in the blog and SEO-page stylesheets.
- `git diff --check` and JavaScript syntax checks passed.

## UX audit addendum and focused remediation — 2026-12-11

### Scope and evidence

This follow-up inspected the live Angular portal shell and the shared admin/restaurant feature component (`client/src/app/app.component.ts`, `app.component.html`, `styles.css`, and `admin/portal-features.component.ts`). This is a source audit, not a production-browser audit: no authenticated production data, MongoDB query plans, assistive-technology session, or viewport-by-viewport screenshots were available. The project is Express, not NestJS; no API or database changes were made in this pass.

### Findings

- **Save feedback and errors:** the shared notes/policies/support component previously kept success messages as inline text, did not confirm every mutation (for example ticket replies and administrative ticket changes), and displayed `HttpErrorResponse.error.error` directly. This made feedback inconsistent and could expose backend wording.
- **Refresh and counters:** note and policy writes refreshed their lists; ticket replies/status changes refreshed ticket rows, and admin status changes refreshed support metrics. Ticket reopen did not refresh admin metrics, and policy publication did not refresh policy activity analytics.
- **Existing patterns:** ticket lists already have server-side search, status/priority/category filters, page size 10/25/50/100, total counts, and previous/next controls. Notes and policies have search/filter controls but no page controls. The app already has dashboard KPI cards and success notices for many restaurant/admin mutations; their presence does not establish consistent loading, error, or refresh behavior across every screen.
- **Unbounded lists / exports:** the earlier backend audit found menu lists unpaginated and policy/note listings not consistently paginated. Existing order export is limited to recent dashboard data and CSV; restaurant policy download remains plain text. These were not changed.
- **Responsive/accessibility:** the shared feature has single-column layouts at narrower breakpoints and basic live regions, but no verified 320–412px/landscape coverage, keyboard/dialog audit, skeleton loading, or comprehensive table/bulk-action audit was performed.
- **Dashboard redesign / system-wide design:** current KPI and workspace structures exist, but this pass did not redesign the entire admin or restaurant dashboard, add a global notification center, saved filters, bulk actions, or a cross-application component library.

### Changes made in this follow-up

- Added a dismissible, auto-expiring, accessible toast for the shared admin/restaurant notes, policies, and support screens, with success/error/warning/info presentation styles.
- Replaced raw API error display with user-facing messages based on HTTP status; backend response bodies are no longer rendered in these feature flows.
- Added success confirmation and disabled/busy states to note pin/delete, policy publish/archive/acceptance, and ticket reply/status/reopen flows, as well as existing create/edit forms.
- Kept successful lists refreshed; policy publication now refreshes activity analytics, and ticket reopen/reply refreshes admin ticket metrics.
- No routes, roles, APIs, or stored data were changed.

### Deliverable status against requested areas

1. **UX audit report:** this addendum records verified issues and limitations; the prior audit above remains the backend-focused evidence.
2. **Root causes:** inconsistent feedback state, raw API error propagation, incomplete mutation feedback, and missed metric refreshes in the inspected feature component.
3. **Pages improved:** shared Admin Notes, Policies, and Support Center; Restaurant Policies and Support Center.
4. **Search:** already present for notes, policies, and tickets in the inspected feature component; not added to every portal listing.
5. **Filters:** already present for note category, policy status/category, and ticket status/priority/category in the inspected feature component.
6. **Pagination:** ticket listing only in the inspected feature component; other large listings remain an outstanding concern.
7. **Save flow:** busy/disabled states and confirmation for inspected create/edit/update actions; no manual full-page reload is introduced.
8. **Toasts:** added to inspected feature flows only; a system-wide notification service is not yet implemented.
9. **Responsive:** existing breakpoints retained; requested viewport matrix not measured.
10. **Dashboard:** existing KPIs documented; complete visual redesign remains outstanding.
11. **PDF:** not implemented; policy download remains text.
12. **Performance:** previous backend ticket-query batching and pagination work is recorded above; menu pagination, broad request deduplication/caching, and cross-portal performance measurement remain outstanding.

This follow-up intentionally delivers the verified save-confidence fixes without suggesting the remaining multi-phase modernization is complete.

## Dashboard order reporting follow-up — 2026-12-11

- Added role-protected `GET /api/admin/reports/orders` and `GET /api/restaurant/reports/orders` endpoints. Restaurant reports derive their scope from the authenticated restaurant account, not a client-supplied restaurant ID.
- Reports aggregate persisted orders and billing transactions in `Asia/Qatar` time and support daily rows for a selected month, monthly rows for a selected year, or yearly rows over available history. Output includes total/completed/cancelled-or-rejected orders, order value, and settled revenue. Daily/monthly periods include zero-activity buckets; no existing data is rewritten.
- Added responsive report charts, summary cards, tabular detail, and CSV export to both admin and restaurant dashboards. The restaurant analytics page uses the same historical report rather than inferring totals from its latest-100 order/billing responses.
- Replaced the restaurant dashboard’s “today/7 days” estimates from its capped billing list with selected-report order and settled-revenue totals.
- Added order and billing date indexes to support the new aggregation filters, plus tests for Qatar date boundaries, range validation, restaurant scoping, aggregation, and totals.
- Tightened metric-card minimum widths/wrapping and changed restaurant overview cards to a two-column tablet layout to prevent narrow dashboard widgets and long counts from overflowing.
- Removed a duplicate admin restaurant-list request during dashboard refresh.

Validation: `npm test` passed (191 tests), `npm test --prefix client` passed (3 tests), Angular production build passed, and JavaScript syntax/`git diff --check` passed. The build still reports the existing blog and SEO stylesheet budget warnings.
