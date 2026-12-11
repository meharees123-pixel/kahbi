# Centralized Observability Implementation Report

## Architecture and compatibility

The inspected application uses an Express/Mongoose API, not NestJS. The observability implementation follows the running application architecture and does not migrate frameworks, rewrite existing collections, or modify existing business records. The existing Mongoose `AuditLog` model remains bound to its legacy `auditlogs` collection and retains the original `role`, `action`, `entity`, `entityId`, and `details` fields; additive fields enrich new events. Audit TTL cleanup keys off a new `timestamp` field, so older records without that field are not deleted by the new retention index.

## Modules audited

- API composition, middleware, authentication/authorization, and error handling in `server/src/app.js`
- Existing schemas and audit/AI models in `server/src/models.js`
- Audit and order status services in `server/src/services.js`
- SMTP queue, retry worker, and templates in `server/src/email-notifications.js` and `server/src/email-templates.js`
- Admin policy and support operations in `server/src/admin-operations.js`
- AI assistant, marketplace help, AI search, and existing AI usage/search records
- API startup and background workers in `server/src/index.js`
- Admin routing, support-ticket detail view, and Angular API integration

## Coverage

- **API response/error observer:** 100% of requests under `/api/` pass the global observer, including normal responses, Express errors, parser/upload errors, and API 404 responses.
- **Write activity observer:** 100% of API `POST`, `PUT`, `PATCH`, and `DELETE` responses are scheduled for activity history; records include outcome and bounded, redacted request details.
- **Security events:** failed login responses, JWT/401/403 denials, rate-limit responses, OTP verification, and restaurant recovery requests are instrumented. Existing explicit login/security audits are preserved.
- **Domain audit:** existing audited workflows remain intact. Order status transitions now store before/after snapshots; restaurant profile/menu changes, policy edits, and support-ticket actions add snapshots where available. Ticket detail responses expose an access-scoped timeline.
- These are instrumentation-coverage figures, not a guarantee of persistence during a MongoDB outage. Writes are asynchronous, and database unavailability is surfaced through throttled server logging rather than unbounded buffering.

## APIs and frontend

Every existing `/api/*` route passes the global observer. New admin-only, role-checked APIs are:

- `GET /api/admin/history/:type` for `audit`, `errors`, `emails`, `ai`, `security`, and `activity`
- `GET /api/admin/monitoring` for dashboard cards, daily error/email/AI/activity/support-ticket trends, and AI question summaries
- `POST /api/auth/logout` for auditable sign-out; the current Angular logout flow calls it best-effort
- Support-ticket details return the scoped event history with the existing ticket/messages payload

New Angular pages are `/admin/audit-logs`, `/admin/error-logs`, `/admin/email-history`, `/admin/ai-history`, `/admin/security-logs`, `/admin/user-activity`, and `/admin/monitoring`. History pages use Angular Material tables and include server-side pagination/sorting, date/search and applicable status/module/recipient/severity filters, plus CSV and XLSX export capped at 10,000 rows.

## Collections

- **Existing:** `auditlogs` (extended additively), `EmailNotification` outbox, `AiUsageLog`, `AiSearchEvent`, `AiConversation`
- **New:** `ErrorLogs`, `EmailHistory`, `AIChatHistory`, `SecurityLogs`, `UserActivityHistory`
- Order and support-ticket before/after snapshots are stored in the existing audit collection; no parallel order/ticket history collection is needed for those events.

## Services and retention

- Extended `auditService` helpers: create, update, delete, view, export, login, logout, access-denied, and failed-action.
- Added `history-logging.js` for request observation, redaction, asynchronous persistence, and background error capture.
- Added `admin-history.js` for safe admin filtering, pagination, CSV/XLSX exports, and monitoring aggregates.
- Extended the existing SMTP outbox service to record queue, delivery, and failure/retry history.
- MongoDB TTL retention settings are configurable via the six `*_RETENTION_DAYS` environment variables documented in `README.md`; TTL cleanup is asynchronous. Apply/verify indexes with `npm run db:indexes --prefix server`.

## Missing areas and recommendations

- The project is Express rather than NestJS; NestJS providers, decorators, and exception filters were not introduced. A framework migration should be a separately planned project.
- Account-lock events do not exist because the current authentication flow has no account-lock mechanism. Rate-limit responses are recorded as suspicious activity.
- “Active users” is currently the count of active accounts, not concurrent live sessions. Session heartbeat tracking would be required for a live-user metric.
- Request-level activity is exhaustive for write verbs but does not persist every successful read as a user activity event, avoiding high-volume read logging. Explicit audit methods are available for sensitive view/export call sites.
- Snapshots can include customer/order or policy content. Keep history APIs admin-only, review retention values for local privacy requirements, and restrict database backups and exports.
- The ErrorLogs `fixed` field is initialized but does not yet have a remediation workflow or “mark fixed” action.
- Export is intentionally capped at 10,000 records. Larger analytics exports should use an asynchronous, access-controlled job rather than unbounded HTTP requests.
- On a MongoDB outage, observability writes cannot be persisted; configure durable stdout/stderr collection and alerting in the deployment platform.

## Validation

- Backend test suite: **197 passing**.
- Angular production build: successful; SEO and blog CSS budget warnings remain.
- Focused history tests cover redaction, asynchronous request/error/security/AI capture, date filtering, audit helper behavior, and preservation of the legacy audit collection name.
- Installing the requested Angular Material/CDK dependencies reported 18 npm audit advisories (2 low, 5 moderate, 10 high, 1 critical); no broad or potentially breaking audit fixes were applied.

The tracked environment template's SMTP password field is now blank; the ignored runtime `.env` was not changed. Rotate any credential that may have been used from the tracked template.
