# Smart Ordering Audit Report

Last updated: 2026-12-28

Statuses: NOT_STARTED, IN_PROGRESS, FIXED, VERIFIED, BLOCKED

## Architecture findings

- Express routes are centralized in `server/src/app.js`.
- Scheduled orders are additive metadata on `Order`.
- Scheduling validation is implemented in `server/src/scheduled-order.js`.
- Durable worker processing is implemented in `server/src/scheduled-order-worker.js`.
- Existing notification outbox, WhatsApp, webhook, and MessageLog infrastructure are reused.
- The progress document overstates readiness: it says scheduled-order worker and notifications are complete, but issue detection and scheduled WhatsApp alerts are missing.

## Confirmed working features

- Scheduled quote and submit APIs calculate server-side prices.
- Scheduled slot validation uses Qatar local time, lead time, advance period, windows, and blackouts.
- Scheduled menu validation uses the requested future time.
- Delivery coverage is revalidated.
- Capacity reservations use an atomic MongoDB update.
- Idempotency prevents duplicate scheduled order submission.
- Restaurant accept/reject and customer cancel APIs exist.
- Existing immediate order lifecycle remains separate.
- WhatsApp provider response IDs and webhook status reconciliation exist.

## Critical findings

### CRITICAL — Scheduled availability failure cannot enter preparation

Status: IN_PROGRESS

- The worker changes `schedulingStatus` to `AT_RISK` when a future menu validation fails.
- Existing restaurant status actions only check `order.status`.
- A restaurant can still transition an `ACCEPTED` scheduled order to `PREPARING` while `schedulingStatus` is `AT_RISK`.
- Root cause: scheduling status is not guarded by the existing order state transition service.

### CRITICAL — Scheduled item availability changes are not detected at mutation time

Status: IN_PROGRESS

- Menu availability and approval changes do not identify affected future scheduled orders.
- Detection depends only on the worker's scheduled preparation check.
- This can delay issue detection until the worker's next attempt.
- No structured issue record is persisted.

### HIGH — No scheduled-order issue mechanism

Status: NOT_STARTED

- `AT_RISK` is a single status with no issue category, affected item, resolution status, or audit reference.
- Customer and restaurant issue-resolution experiences are not supported.

### HIGH — Scheduled WhatsApp issue alert is absent

Status: NOT_STARTED

- The scheduling notification helper only creates in-app notification entries.
- `whatsapp-templates.js` has no scheduled issue template/event.
- The worker emits only an in-app `AT_RISK` notification.
- The requested customer WhatsApp issue alert cannot currently be sent.

### HIGH — Scheduled accept/reject notification recipients are incorrect

Status: FIXED

- The restaurant accept route previously appended a customer confirmation entry with the wrong status.
- The restaurant reject route previously appended a customer rejection entry with the wrong recipient.
- These were corrected to customer `CONFIRMED` and customer `REJECTED`.

### HIGH — Scheduled cancellation notification status was wrong

Status: FIXED

- The cancellation route previously appended `CONFIRMED`.
- It now appends `CANCELLED`.

### MEDIUM — Worker attempts are counted twice

Status: IN_PROGRESS

- `findOneAndUpdate` increments `scheduleWorkerAttempts`, then catch logic adds one again.
- Retry classification and backoff therefore use an inflated attempt count.

### MEDIUM — Worker does not acquire a processing lease for the whole batch

Status: IN_PROGRESS

- `processScheduledOrders` accepts `limit` but does not use it.
- The batch worker invokes the single-order function repeatedly.
- This is functional but not a bounded query/claim design.

### MEDIUM — Notification failure state is not terminally visible

Status: IN_PROGRESS

- WhatsApp outbox entries remain `processedAt: null` after retries are exhausted.
- MessageLog records terminal failure, but Admin has no dedicated scheduled notification failure view.

### MEDIUM — Customer and restaurant issue UI is missing

Status: NOT_STARTED

- Customer order details show only scheduling status.
- Restaurant dashboard shows schedule status but no affected item or resolution actions.
- No issue category or resolution workflow exists.

## Files requiring changes

- `server/src/services.js`
- `server/src/app.js`
- `server/src/models.js`
- `server/src/scheduled-order-worker.js`
- `server/src/scheduled-order.js`
- `server/src/notifications.js`
- `server/src/whatsapp-notifications.js`
- `server/src/whatsapp-templates.js`
- `client/src/app/app.component.ts`
- `client/src/app/app.component.html`
- `server/test/scheduled-order.test.js`
- `server/test/whatsapp-notifications.test.js`
- `docs/SMART_ORDERING_AUDIT_REPORT.md`

## Test coverage gaps

- No test for `AT_RISK` preventing `PREPARING`.
- No test for menu mutation detecting affected future scheduled orders.
- No test for scheduled WhatsApp issue template selection.
- No test for duplicate scheduled issue notifications.
- No test for worker retry attempt count.
- No test for customer/restaurant access isolation on scheduled orders.

## Production readiness assessment

NOT READY.

The scheduling foundation is present, but critical issue detection, preparation guards, and scheduled customer WhatsApp issue alerts are incomplete.
