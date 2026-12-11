const ExcelJS = require("exceljs");

const HISTORY_TYPES = {
  audit: {
    model: "AuditLog",
    search: ["action", "actionType", "module", "description", "userName", "userEmail", "entity", "entityId"],
    columns: ["createdAt", "userName", "userEmail", "userRole", "actionType", "module", "description", "status", "severity", "requestMethod", "requestUrl", "ipAddress"]
  },
  errors: {
    model: "ErrorLog",
    search: ["errorMessage", "module", "endpoint"],
    columns: ["timestamp", "errorMessage", "module", "endpoint", "statusCode", "severity", "fixed"]
  },
  emails: {
    model: "EmailHistory",
    search: ["recipient", "subject", "templateName", "module", "errorMessage"],
    columns: ["timestamp", "recipient", "subject", "templateName", "module", "status", "smtpResponse", "errorMessage"]
  },
  ai: {
    model: "AIChatHistory",
    search: ["userQuestion", "aiResponse", "feature", "intent"],
    columns: ["timestamp", "feature", "userQuestion", "aiResponse", "intent", "responseTime", "resultCount", "success", "tokensUsed"]
  },
  security: {
    model: "SecurityLog",
    search: ["eventType", "endpoint", "userRole", "ipAddress"],
    columns: ["timestamp", "eventType", "userRole", "endpoint", "ipAddress", "statusCode"]
  },
  activity: {
    model: "UserActivity",
    search: ["action", "module", "userName", "userRole", "requestUrl"],
    columns: ["timestamp", "userName", "userRole", "action", "module", "status", "requestMethod", "requestUrl", "ipAddress"]
  }
};

function route(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function escapedRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function boundedInteger(value, fallback, maximum) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.min(maximum, Math.max(1, parsed)) : fallback;
}

function dateBound(value, endOfDay) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    const calendarDate = new Date(Date.UTC(year, month - 1, day));
    if (calendarDate.getUTCFullYear() !== year || calendarDate.getUTCMonth() !== month - 1 ||
        calendarDate.getUTCDate() !== day) return new Date(Number.NaN);
    const utc = Date.UTC(year, month - 1, day) - 3 * 60 * 60 * 1000;
    return new Date(utc + (endOfDay ? 24 * 60 * 60 * 1000 - 1 : 0));
  }
  return value ? new Date(value) : null;
}

function buildHistoryFilter(query, config) {
  const filter = {};
  const from = dateBound(query.from, false);
  const to = dateBound(query.to, true);
  if (query.from && Number.isNaN(from.getTime())) return { error: "Provide a valid start date." };
  if (query.to && Number.isNaN(to.getTime())) return { error: "Provide a valid end date." };
  const dateField = query.type === "audit" ? "createdAt" : "timestamp";
  if (from || to) {
    if (from && to && from > to) return { error: "Start date must be on or before end date." };
    filter[dateField] = {};
    if (from) filter[dateField].$gte = from;
    if (to) filter[dateField].$lte = to;
  }
  for (const field of ["status", "severity", "module", "recipient", "subject"]) {
    if (typeof query[field] !== "string" || !query[field].trim()) continue;
    const value = query[field].trim().slice(0, field === "recipient" ? 100 : 120);
    if (field === "recipient" || field === "subject") {
      filter[field] = { $regex: escapedRegex(value), $options: "i" };
    } else if (field === "status" && ["errors", "security"].includes(query.type)) {
      const code = Number(value);
      if (!Number.isInteger(code) || code < 100 || code > 599) return { error: "Status code must be a valid HTTP status." };
      filter.statusCode = code;
    } else {
      filter[field] = value.slice(0, 80);
    }
  }
  if (query.type === "ai" && ["true", "false"].includes(query.success)) filter.success = query.success === "true";
  if (query.type === "errors" && ["true", "false"].includes(query.fixed)) filter.fixed = query.fixed === "true";
  const text = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  if (text) {
    const regex = { $regex: escapedRegex(text), $options: "i" };
    filter.$or = config.search.map((field) => ({ [field]: regex }));
  }
  return { filter };
}

function csvCell(value) {
  let text = value instanceof Date
    ? value.toISOString()
    : value && typeof value === "object"
      ? JSON.stringify(value)
      : String(value ?? "");
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function registerAdminHistory(app, { auth, roles, models, writeAudit }) {
  app.get("/api/admin/history/:type", auth(), roles("ADMIN", "SUPER_ADMIN"), route(async (req, res) => {
    const type = String(req.params.type || "");
    const config = HISTORY_TYPES[type];
    if (!config) return res.status(404).json({ error: "History type not found." });
    const { filter, error } = buildHistoryFilter({ ...req.query, type }, config);
    if (error) return res.status(400).json({ error });
    const model = models[config.model];
    const sortFields = new Set(config.columns);
    const sortBy = sortFields.has(String(req.query.sortBy)) ? String(req.query.sortBy) : type === "audit" ? "createdAt" : "timestamp";
    const sortDirection = req.query.sort === "asc" ? 1 : -1;
    const format = String(req.query.format || "").toLowerCase();
    const exportMode = format === "csv" || format === "xlsx";
    if (req.query.format && !exportMode) return res.status(400).json({ error: "Export format must be csv or xlsx." });
    const page = boundedInteger(req.query.page, 1, 1000000);
    const pageSize = boundedInteger(req.query.pageSize, 25, 100);
    const limit = exportMode ? 10000 : pageSize;
    const skip = exportMode ? 0 : (page - 1) * pageSize;
    const [total, rows] = await Promise.all([
      model.countDocuments(filter),
      model.find(filter).sort({ [sortBy]: sortDirection, _id: sortDirection }).skip(skip).limit(limit).lean()
    ]);

    await writeAudit({
      user: req.user,
      action: exportMode ? "HISTORY_EXPORTED" : "HISTORY_VIEWED",
      entity: config.model,
      entityId: type,
      details: { type, exported: exportMode, resultCount: rows.length }
    });

    if (exportMode) {
      if (format === "csv") {
        const content = [
          config.columns.map(csvCell).join(","),
          ...rows.map((row) => config.columns.map((field) => csvCell(row[field])).join(","))
        ].join("\r\n");
        res.setHeader("Content-Disposition", `attachment; filename="${type}-history.csv"`);
        return res.type("text/csv; charset=utf-8").send(`\uFEFF${content}`);
      }
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("History");
      sheet.columns = config.columns.map((key) => ({ header: key, key, width: Math.min(50, Math.max(14, key.length + 2)) }));
      for (const row of rows) sheet.addRow(Object.fromEntries(config.columns.map((key) => [key, row[key] ?? ""])));
      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader("Content-Disposition", `attachment; filename="${type}-history.xlsx"`);
      res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      return res.send(Buffer.from(buffer));
    }
    return res.json({ rows, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
  }));

  app.get("/api/admin/monitoring", auth(), roles("ADMIN", "SUPER_ADMIN"), route(async (_req, res) => {
    const start = qatarDayStart();
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    const until = new Date(Math.max(Date.now(), end.getTime()));
    const chartStart = new Date(start.getTime() - 13 * 86400000);
    const [
      errorsToday, emailsSentToday, emailFailuresToday, openAiRequestsToday,
      failedAiQueriesToday, activeUsers, auditEventsToday, securityEventsToday,
      errorsByModule, emailsByDay, aiQueriesByDay, activitiesByDay, supportTicketsByDay,
      aiSummary, topQuestions, failedQuestions, noResultQuestions, popularSearches
    ] = await Promise.all([
      models.ErrorLog.countDocuments({ timestamp: { $gte: start, $lt: until } }),
      models.EmailHistory.countDocuments({ status: "SENT", timestamp: { $gte: start, $lt: until } }),
      models.EmailHistory.countDocuments({ status: "FAILED", timestamp: { $gte: start, $lt: until } }),
      models.AiUsageLog.countDocuments({ createdAt: { $gte: start, $lt: until } }),
      models.AIChatHistory.countDocuments({ success: false, timestamp: { $gte: start, $lt: until } }),
      models.User.countDocuments({ status: "ACTIVE" }),
      models.AuditLog.countDocuments({ createdAt: { $gte: start, $lt: until } }),
      models.SecurityLog.countDocuments({ timestamp: { $gte: start, $lt: until } }),
      models.ErrorLog.aggregate([
        { $match: { timestamp: { $gte: start, $lt: until } } },
        { $group: { _id: "$module", count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      dailyCounts(models.EmailHistory, { timestamp: { $gte: chartStart, $lt: until } }),
      dailyCounts(models.AIChatHistory, { timestamp: { $gte: chartStart, $lt: until } }),
      dailyCounts(models.UserActivity, { timestamp: { $gte: chartStart, $lt: until } }),
      dailyCounts(models.SupportTicket, { createdAt: { $gte: chartStart, $lt: until } }, "createdAt"),
      models.AIChatHistory.aggregate([
        { $match: { timestamp: { $gte: start, $lt: until } } },
        { $group: { _id: null, tokens: { $sum: "$tokensUsed" }, averageResponseTime: { $avg: "$responseTime" } } }
      ]),
      questionCounts(models.AIChatHistory, { timestamp: { $gte: start, $lt: until }, success: true }),
      models.AIChatHistory.find({ timestamp: { $gte: start, $lt: until }, success: false })
        .select("userQuestion feature timestamp").sort({ timestamp: -1 }).limit(10).lean(),
      questionCounts(models.AIChatHistory, { timestamp: { $gte: start, $lt: until }, resultCount: 0 }),
      models.AiSearchEvent.aggregate([
        { $match: { createdAt: { $gte: start, $lt: until } } },
        { $group: { _id: "$queryKey", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ])
    ]);
    return res.json({
      cards: {
        errorsToday, emailsSentToday, emailFailuresToday, openAiRequestsToday,
        failedAiQueriesToday, activeUsers, auditEventsToday, securityEventsToday,
        tokensConsumed: aiSummary[0]?.tokens || 0,
        averageResponseTimeMs: Math.round(aiSummary[0]?.averageResponseTime || 0)
      },
      charts: { errorsByModule, emailsByDay, aiQueriesByDay, activitiesByDay, supportTicketsByDay },
      topQuestions,
      failedQuestions,
      noResultQuestions,
      popularSearches
    });
  }));
}

function questionCounts(model, match) {
  return model.aggregate([
    { $match: { ...match, userQuestion: { $ne: "" } } },
    { $group: { _id: "$userQuestion", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 10 }
  ]);
}

function dailyCounts(model, match, timestampField = "timestamp") {
  return model.aggregate([
    { $match: match },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: `$${timestampField}`, timezone: "Asia/Qatar" } }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);
}

function qatarDayStart(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Qatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) - 3 * 60 * 60 * 1000);
}

module.exports = { HISTORY_TYPES, buildHistoryFilter, qatarDayStart, registerAdminHistory };
