# Smart Ordering Implementation Progress

Last updated: 2026-12-28

Statuses: NOT_STARTED, IN_PROGRESS, COMPLETED, BLOCKED

## Architecture findings

- Express routes live in `server/src/app.js`.
- Orders are stored in the `Order` Mongoose collection.
- Existing order lifecycle uses `RESTAURANT_PENDING -> ACCEPTED -> PREPARING -> READY -> OUT_FOR_DELIVERY -> DELIVERED -> CLOSED`.
- Existing order status transitions are enforced by `canTransition()` and `changeOrderStatus()`.
- Existing order creation and quote APIs calculate prices server-side.
- Restaurant availability and menu availability are validated in the order creation API.
- Delivery coverage uses `isWithinServiceArea()` and restaurant `serviceRadiusKm`.
- Customer Order Again preparation already exists at `POST /api/orders/:id/reorder/prepare`.
- Customer and restaurant notifications use MongoDB outbox entries and existing worker infrastructure.
- No durable scheduled-order model, scheduling settings, or scheduling worker currently exists.

## Implementation phases

| Phase | Status | Notes |
| --- | --- | --- |
| Inspect repository and document architecture | COMPLETED | Existing order, restaurant, menu, pricing, delivery, cancellation, notification, and worker paths reviewed. |
| Implement One-Tap Reordering backend | COMPLETED | Existing server-side prepare endpoint validates current restaurant, menu, prices, promotions, and delivery coverage. |
| Implement One-Tap Reordering UI | COMPLETED | Existing Angular Order Again flow uses server preparation and requires review. |
| Implement restaurant scheduling settings | COMPLETED | Additive owner/manager scheduling settings API and Angular settings UI added. |
| Implement scheduled-order validation | COMPLETED | Qatar-time slot, future menu availability, delivery radius, pricing, promotion, and capacity checks added. |
| Implement scheduled-order persistence | COMPLETED | Additive order scheduling metadata and atomic capacity reservation collection added. |
| Implement customer scheduling UI | COMPLETED | Checkout supports Order Now / Schedule for Later, future time validation, and scheduled quote. |
| Implement restaurant schedule management | COMPLETED | Restaurant dashboard accepts/rejects schedules and displays requested delivery time/status. |
| Implement scheduled-order processing worker | COMPLETED | Durable MongoDB lease worker with bounded retries and duplicate prevention added. |
| Integrate notifications | COMPLETED | Scheduling notification outbox entries are created for request, confirmation, rejection, cancellation, ready, and at-risk states. |
| Extend Admin order management | COMPLETED | Admin order rows display schedule delivery time and scheduling status. |
| Add comprehensive tests | COMPLETED | Focused scheduling settings, slot, menu, delivery, capacity, schema, and worker lease tests added. |
| Validate existing order lifecycle | IN_PROGRESS | Full server tests and Angular build are being run after final changes. |
| Update documentation and deployment settings | IN_PROGRESS | This file tracks changes and deployment notes. |

## Files modified

- `server/src/models.js`
- `server/src/app.js`
- `server/src/index.js`
- `server/src/customer-experience.js`
- `server/src/scheduled-order.js`
- `server/src/scheduled-order-worker.js`
- `server/src/promotion-engine.js`
- `server/src/notifications.js`
- `server/src/create-performance-indexes.js`
- `server/test/customer-experience.test.js`
- `server/test/scheduled-order.test.js`
- `client/src/app/app.component.ts`
- `client/src/app/app.component.html`
- `docs/SMART_ORDERING_IMPLEMENTATION_PROGRESS.md`

## Database changes

- Add additive restaurant scheduling settings.
- Add additive order scheduling metadata.
- Add a scheduling capacity collection with atomic reserved-unit updates.
- Add scheduling settings to `Restaurant`.
- Add scheduling metadata and worker lease fields to `Order`.
- Preserve existing order item snapshots and historical prices.

## Tests added

- `server/test/scheduled-order.test.js`

## Tests executed

- `node --test server/test/scheduled-order.test.js`
- `npm.cmd test`
- `npm.cmd run build`

## Completed tasks

- Reviewed existing order lifecycle and status transition service.
- Reviewed existing order creation, quote, cancellation, and reorder validation.
- Reviewed existing restaurant/menu settings and notification worker infrastructure.
- Confirmed no existing scheduled-order implementation is present.
- Added reusable Qatar-time scheduling validation and capacity helpers.
- Added scheduled quote and submit APIs.
- Added restaurant accept/reject and customer cancel/change APIs.
- Added durable worker processing and notification outbox integration.
- Added customer, restaurant, and Admin scheduling UI surfaces.

## Pending tasks

- Run final full server tests and Angular build after documentation updates.
- Verify live MongoDB index creation in deployment.

## Known limitations

- Scheduled ordering will use restaurant-confirmed schedule metadata, separate from the existing food preparation lifecycle.
- No online payment gateway is introduced.
- The initial worker will process schedule confirmation/reminders and future availability checks; it will not dispatch couriers.

## Test results

- Focused smart ordering tests: PASS — 6 tests.
- Full server suite: PASS — 255 tests, 0 failures.
- Angular SSR build: PASS — browser and server bundles generated.
- Angular build warnings: existing CSS budget warnings for blog and SEO page styles.

## Deployment checklist

1. Deploy additive `Restaurant` and `Order` schema fields.
2. Create `scheduledordercapacities` collection/indexes using the existing performance-index script.
3. Restart Express API instances to start the scheduled-order worker timer.
4. Deploy Angular browser/SSR bundles.
5. Verify a restaurant enables scheduling, a customer submits a future order, and the restaurant confirms/rejects it.
