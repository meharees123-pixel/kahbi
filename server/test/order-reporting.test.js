const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildOrderReportOptions,
  orderReportBuckets,
  aggregateOrderReport,
  OrderReportValidationError
} = require("../src/order-reporting");

const now = new Date("2026-12-11T15:00:00.000Z");

test("daily reports use Qatar month boundaries and include every day", () => {
  const report = buildOrderReportOptions({ period: "day", year: "2026", month: "12" }, now);
  assert.equal(report.format, "%Y-%m-%d");
  assert.equal(report.startAt.toISOString(), "2026-11-30T21:00:00.000Z");
  assert.equal(report.endAt.toISOString(), "2026-12-31T21:00:00.000Z");
  assert.equal(orderReportBuckets(report).length, 31);
  assert.equal(orderReportBuckets(report)[0], "2026-12-01");
  assert.equal(orderReportBuckets(report)[30], "2026-12-31");
});

test("monthly reports cover the selected year and yearly reports cover history", () => {
  const monthly = buildOrderReportOptions({ period: "month", year: "2025" }, now);
  assert.equal(monthly.format, "%Y-%m");
  assert.equal(monthly.startAt.toISOString(), "2024-12-31T21:00:00.000Z");
  assert.equal(monthly.endAt.toISOString(), "2025-12-31T21:00:00.000Z");
  assert.equal(orderReportBuckets(monthly).length, 12);

  const currentYear = buildOrderReportOptions({ period: "month" }, now);
  assert.equal(orderReportBuckets(currentYear).length, 12);
  const yearly = buildOrderReportOptions({ period: "year" }, now);
  assert.equal(yearly.format, "%Y");
  assert.equal(yearly.startAt.getTime(), 0);
  assert.equal(yearly.endAt.toISOString(), "2026-12-31T21:00:00.000Z");
});

test("order report filters reject unsupported periods, invalid dates, and future months", () => {
  assert.throws(() => buildOrderReportOptions({ period: "week" }, now), OrderReportValidationError);
  assert.throws(() => buildOrderReportOptions({ period: "day", year: "2026", month: "13" }, now), /valid report month/);
  assert.throws(() => buildOrderReportOptions({ period: "day", year: "2026", month: "12" }, new Date("2026-07-11T15:00:00.000Z")), /current or past month/);
  assert.throws(() => buildOrderReportOptions({ period: "month", year: "2027" }, now), /between 2000 and 2026/);
});

test("order summaries scope both collections and combine order and settled revenue totals", async () => {
  const pipelines = [];
  const restaurantId = { _id: "restaurant-id" };
  const reportOptions = buildOrderReportOptions({ period: "day", year: "2026", month: "12" }, now);
  const report = await aggregateOrderReport({
    OrderModel: {
      aggregate: async (pipeline) => {
        pipelines.push(pipeline);
        return [
          { _id: "2026-12-01", orderCount: 2, completedOrders: 1, cancelledOrRejectedOrders: 1, orderValue: 45.555 },
          { _id: "2026-12-03", orderCount: 1, completedOrders: 1, cancelledOrRejectedOrders: 0, orderValue: 20 }
        ];
      }
    },
    BillingTransactionModel: {
      aggregate: async (pipeline) => {
        pipelines.push(pipeline);
        return [{ _id: "2026-12-01", settledRevenue: 22.222 }];
      }
    },
    options: reportOptions,
    restaurantId
  });

  assert.equal(pipelines.length, 2);
  assert.equal(pipelines[0][0].$match.restaurantId, restaurantId);
  assert.equal(pipelines[1][0].$match.restaurantId, restaurantId);
  assert.equal(report.rows.length, 31);
  assert.deepEqual(report.rows[0], {
    bucket: "2026-12-01",
    orderCount: 2,
    completedOrders: 1,
    cancelledOrRejectedOrders: 1,
    orderValue: 45.56,
    settledRevenue: 22.22
  });
  assert.equal(report.rows[1].orderCount, 0);
  assert.equal(report.rows[2].orderCount, 1);
  assert.deepEqual(report.totals, {
    orderCount: 3,
    completedOrders: 2,
    cancelledOrRejectedOrders: 1,
    orderValue: 65.56,
    settledRevenue: 22.22
  });
});
