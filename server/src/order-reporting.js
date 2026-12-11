const REPORT_TIME_ZONE = "Asia/Qatar";
const MIN_REPORT_YEAR = 2000;

class OrderReportValidationError extends Error {}

function qatarDateParts(date) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: REPORT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const value = (type) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

function parseYear(value, fallback, currentYear) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d{4}$/.test(value)) {
    throw new OrderReportValidationError("Choose a valid report year.");
  }
  const year = Number(value);
  if (year < MIN_REPORT_YEAR || year > currentYear) {
    throw new OrderReportValidationError(`Report year must be between ${MIN_REPORT_YEAR} and ${currentYear}.`);
  }
  return year;
}

function parseMonth(value, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^(?:0?[1-9]|1[0-2])$/.test(value)) {
    throw new OrderReportValidationError("Choose a valid report month.");
  }
  return Number(value);
}

function qatarMonthStart(year, month) {
  return new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00+03:00`);
}

function buildOrderReportOptions(query, now = new Date()) {
  const current = qatarDateParts(now);
  const period = query.period === undefined ? "month" : query.period;
  if (!["day", "month", "year"].includes(period)) {
    throw new OrderReportValidationError("Choose day, month, or year for the report interval.");
  }

  const year = parseYear(query.year, current.year, current.year);
  const month = parseMonth(query.month, current.month);
  if (period === "day" && (year > current.year || (year === current.year && month > current.month))) {
    throw new OrderReportValidationError("Choose a current or past month for the daily report.");
  }

  const startAt = period === "day"
    ? qatarMonthStart(year, month)
    : period === "month"
      ? qatarMonthStart(year, 1)
      : new Date(0);
  const endAt = period === "day"
    ? qatarMonthStart(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1)
    : qatarMonthStart(year + 1, 1);
  const format = period === "day" ? "%Y-%m-%d" : period === "month" ? "%Y-%m" : "%Y";

  return { period, year, month, startAt, endAt, format, timeZone: REPORT_TIME_ZONE, current };
}

function orderReportBuckets(options) {
  if (options.period === "year") return [];
  if (options.period === "month") {
    const months = options.year === options.current.year ? options.current.month : 12;
    return Array.from({ length: months }, (_, index) => `${options.year}-${String(index + 1).padStart(2, "0")}`);
  }
  const daysInMonth = new Date(Date.UTC(options.year, options.month, 0)).getUTCDate();
  return Array.from({ length: daysInMonth }, (_, index) =>
    `${options.year}-${String(options.month).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`
  );
}

function reportRow(bucket) {
  return {
    bucket,
    orderCount: 0,
    completedOrders: 0,
    cancelledOrRejectedOrders: 0,
    orderValue: 0,
    settledRevenue: 0
  };
}

function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

async function aggregateOrderReport({ OrderModel, BillingTransactionModel, options, restaurantId }) {
  const match = { createdAt: { $gte: options.startAt, $lt: options.endAt } };
  if (restaurantId) match.restaurantId = restaurantId;
  const groupKey = { $dateToString: { format: options.format, date: "$createdAt", timezone: options.timeZone } };
  const [orders, billing] = await Promise.all([
    OrderModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: groupKey,
          orderCount: { $sum: 1 },
          completedOrders: { $sum: { $cond: [{ $eq: ["$status", "CLOSED"] }, 1, 0] } },
          cancelledOrRejectedOrders: {
            $sum: { $cond: [{ $in: ["$status", ["CANCELLED", "REJECTED", "AUTO_REJECTED"]] }, 1, 0] }
          },
          orderValue: { $sum: { $ifNull: ["$total", 0] } }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    BillingTransactionModel.aggregate([
      { $match: match },
      { $group: { _id: groupKey, settledRevenue: { $sum: { $ifNull: ["$grossAmount", 0] } } } },
      { $sort: { _id: 1 } }
    ])
  ]);
  const reportRows = new Map();
  for (const bucket of orderReportBuckets(options)) reportRows.set(bucket, reportRow(bucket));
  for (const entry of orders) {
    const row = reportRows.get(entry._id) || reportRow(entry._id);
    Object.assign(row, entry, { bucket: entry._id });
    delete row._id;
    reportRows.set(entry._id, row);
  }
  for (const entry of billing) {
    const row = reportRows.get(entry._id) || reportRow(entry._id);
    row.settledRevenue = roundMoney(entry.settledRevenue);
    reportRows.set(entry._id, row);
  }
  const rows = [...reportRows.values()].sort((left, right) => left.bucket.localeCompare(right.bucket)).map((row) => ({
    ...row,
    orderValue: roundMoney(row.orderValue),
    settledRevenue: roundMoney(row.settledRevenue)
  }));
  const totals = rows.reduce((summary, row) => ({
    orderCount: summary.orderCount + row.orderCount,
    completedOrders: summary.completedOrders + row.completedOrders,
    cancelledOrRejectedOrders: summary.cancelledOrRejectedOrders + row.cancelledOrRejectedOrders,
    orderValue: roundMoney(summary.orderValue + row.orderValue),
    settledRevenue: roundMoney(summary.settledRevenue + row.settledRevenue)
  }), {
    orderCount: 0,
    completedOrders: 0,
    cancelledOrRejectedOrders: 0,
    orderValue: 0,
    settledRevenue: 0
  });
  return { rows, totals };
}

module.exports = {
  aggregateOrderReport,
  buildOrderReportOptions,
  orderReportBuckets,
  OrderReportValidationError
};
