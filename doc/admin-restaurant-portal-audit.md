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
