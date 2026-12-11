const crypto = require("crypto");
const mongoose = require("mongoose");
const multer = require("multer");

const POLICY_CATEGORIES = [
  "Restaurant Agreement", "Terms & Conditions", "Commission Policy", "Delivery Policy",
  "Food Safety Policy", "Advertising Policy", "Platform Rules", "Refund Policy",
  "Operational Guidelines"
];
const TICKET_CATEGORIES = [
  "Technical Issue", "Order Problem", "Payment Issue", "Account Issue", "Menu Issue",
  "Agreement Question", "Commission Issue", "General Inquiry", "Feature Request", "Complaint"
];
const TICKET_PRIORITIES = ["Low", "Medium", "High", "Critical"];
const TICKET_STATUSES = ["Open", "In Progress", "Waiting Response", "Resolved", "Closed"];
const RESTAURANT_ROLES = ["RESTAURANT_OWNER", "RESTAURANT_MANAGER", "RESTAURANT_STAFF"];
const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
const attachmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 }
});
const NOTE_SEARCH_STOP_WORDS = new Set(["a", "about", "all", "and", "for", "find", "me", "of", "related", "show", "the", "to", "with"]);
const NOTE_SEARCH_SYNONYMS = {
  payment: ["payment", "payments", "payout", "payouts", "billing", "settlement", "settlements"],
  complaint: ["complaint", "complaints", "issue", "issues", "feedback", "grievance"],
  commission: ["commission", "commissions", "fee", "fees", "rate", "rates"],
  policy: ["policy", "policies", "agreement", "agreements", "rules", "guidelines"]
};

function route(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  throw error;
}

function text(value, field, max, required = false) {
  if (typeof value !== "string") {
    if (required) fail(400, `${field} is required.`);
    return "";
  }
  const clean = value.trim();
  if (required && !clean) fail(400, `${field} is required.`);
  if (clean.length > max) fail(400, `${field} must be ${max} characters or fewer.`);
  return clean;
}

function tags(value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 20 ||
      value.some((tag) => typeof tag !== "string" || tag.trim().length > 40)) {
    fail(400, "Tags must contain up to 20 text values of 40 characters or fewer.");
  }
  return [...new Set(value.map((tag) => tag.trim()).filter(Boolean))];
}

function regex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function id(value, resource) {
  if (!mongoose.isValidObjectId(value)) fail(400, `The ${resource} identifier is invalid.`);
  return value;
}

function policyVersion(value) {
  const match = /^(\d{1,5})\.(\d{1,5})$/.exec(value || "1.0");
  if (!match) fail(400, "Policy version must use the format major.minor.");
  return value || "1.0";
}

function nextPolicyVersion(value) {
  const [major, minor] = policyVersion(value).split(".").map(Number);
  return `${major}.${minor + 1}`;
}

function noteSearchTerms(query) {
  const words = String(query || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const terms = new Set(words.filter((word) => !NOTE_SEARCH_STOP_WORDS.has(word)));
  for (const [canonical, synonyms] of Object.entries(NOTE_SEARCH_SYNONYMS)) {
    if (synonyms.some((word) => terms.has(word))) {
      synonyms.forEach((word) => terms.add(word));
      terms.add(canonical);
    }
  }
  return [...terms].slice(0, 20);
}

function validDate(value, field) {
  if (value === null || value === undefined || value === "") return null;
  const result = new Date(value);
  if (Number.isNaN(result.getTime())) fail(400, `${field} must be a valid date.`);
  return result;
}

function booleanValue(value, field, fallback = false) {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") fail(400, `${field} must be a boolean.`);
  return value;
}

function policyAudienceFilter(restaurantId, restaurantCreatedAt) {
  const futureRestaurant = restaurantCreatedAt ? {
    applyToFutureRestaurants: true,
    publishedAt: { $lt: restaurantCreatedAt }
  } : null;
  return {
    $or: [
      { targetScope: { $exists: false } },
      { targetScope: "GLOBAL" },
      { targetScope: "SELECTED", targetRestaurantIds: restaurantId },
      ...(futureRestaurant ? [futureRestaurant] : [])
    ]
  };
}

function pagination(query, defaultLimit = 25) {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? Math.min(parsedPage, 100000) : 1;
  const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

async function policyAudience(req, Restaurant, fallback = {}) {
  const targetScope = req.body.targetScope ?? fallback.targetScope ?? "GLOBAL";
  if (!["GLOBAL", "SELECTED"].includes(targetScope)) fail(400, "Select a valid policy audience.");
  const applyToFutureRestaurants = booleanValue(
    req.body.applyToFutureRestaurants,
    "Future restaurant targeting",
    fallback.applyToFutureRestaurants || false
  );
  if (targetScope === "GLOBAL") {
    return { targetScope, targetRestaurantIds: [], applyToFutureRestaurants: false };
  }
  const rawIds = req.body.targetRestaurantIds ?? fallback.targetRestaurantIds;
  if (!Array.isArray(rawIds) || rawIds.length === 0 || rawIds.length > 500) {
    fail(400, "Select at least one restaurant for this policy.");
  }
  if (rawIds.some((restaurantId) => !mongoose.isValidObjectId(restaurantId))) {
    fail(400, "A selected restaurant identifier is invalid.");
  }
  const targetRestaurantIds = [...new Set(rawIds.map(String))];
  const found = await Restaurant.countDocuments({ _id: { $in: targetRestaurantIds } });
  if (found !== targetRestaurantIds.length) fail(400, "One or more selected restaurants do not exist.");
  return { targetScope, targetRestaurantIds, applyToFutureRestaurants };
}

function validateAttachment(file) {
  const type = file.mimetype;
  const bytes = file.buffer;
  const signatures = {
    "application/pdf": bytes.subarray(0, 5).toString() === "%PDF-",
    "image/png": bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    "image/jpeg": bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    "text/plain": !bytes.includes(0),
    "text/csv": !bytes.includes(0)
  };
  if (!Object.hasOwn(signatures, type) || !signatures[type]) {
    fail(400, "Attachments must be valid PDF, JPEG, PNG, TXT, or CSV files.");
  }
}

function validateAttachments(files = []) {
  if (files.reduce((sum, file) => sum + file.size, 0) > 10 * 1024 * 1024) {
    fail(400, "Attachments must total 10 MB or less per message.");
  }
  for (const file of files) validateAttachment(file);
}

function safeFilename(value) {
  const result = String(value || "attachment")
    .replace(/[\r\n\x00-\x1f\x7f/\\]/g, "_")
    .trim()
    .slice(0, 160);
  return result || "attachment";
}

function registerAdminOperations(app, {
  auth,
  roles,
  models,
  writeAudit,
  emailNotifications,
  adminNotificationEmail = () => ""
}) {
  const {
    User, Restaurant, AdminNote, Policy, PolicyAcceptance, PolicyView, SupportTicket, AuditLog,
    SupportMessage, SupportAttachment, PortalNotification
  } = models;

  async function createPortalNotifications(recipients, eventKey, title, message, resourceType, resourceId) {
    const records = recipients.map((recipient) => ({
      eventKey: `${eventKey}:${recipient._id}`,
      recipientId: recipient._id,
      recipientRole: ADMIN_ROLES.includes(recipient.role) ? recipient.role : "RESTAURANT",
      title,
      message,
      resourceType,
      resourceId
    }));
    if (records.length) {
      await PortalNotification.bulkWrite(records.map((record) => ({
        updateOne: {
          filter: { eventKey: record.eventKey },
          update: { $setOnInsert: record },
          upsert: true
        }
      })), { ordered: false });
    }
  }

  async function notifyRestaurant(restaurantId, eventKey, title, message, resourceType, resourceId) {
    const recipients = await User.find({ restaurantId, role: { $in: RESTAURANT_ROLES }, status: "ACTIVE" })
      .select("_id role").lean();
    await createPortalNotifications(recipients, eventKey, title, message, resourceType, resourceId);
  }

  async function notifyAdmins(eventKey, title, message, resourceType, resourceId) {
    const recipients = await User.find({ role: { $in: ADMIN_ROLES }, status: "ACTIVE" })
      .select("_id role").lean();
    await createPortalNotifications(recipients, eventKey, title, message, resourceType, resourceId);
  }

  async function sendEmail(eventType, eventKey, recipient, restaurantId, data) {
    if (!recipient) return;
    await emailNotifications.enqueue({ eventType, eventKey, recipient, restaurantId, data });
  }

  async function addAttachments(ticket, message, files) {
    if (!files?.length) return [];
    validateAttachments(files);
    const created = await SupportAttachment.insertMany(files.map((file) => ({
      ticketId: ticket._id,
      messageId: message._id,
      restaurantId: ticket.restaurantId,
      filename: safeFilename(file.originalname),
      mimeType: file.mimetype,
      size: file.size,
      data: file.buffer
    })));
    return created.map((attachment) => ({
      id: String(attachment._id),
      filename: attachment.filename,
      mimeType: attachment.mimeType,
      size: attachment.size
    }));
  }

  async function ticketMessages(ticketId, includeInternal) {
    const query = { ticketId };
    if (!includeInternal) query.isInternal = false;
    const messages = await SupportMessage.find(query).sort({ createdAt: 1 }).lean();
    const attachments = await SupportAttachment.find({ ticketId })
      .select("_id messageId filename mimeType size createdAt").lean();
    const byMessage = new Map();
    for (const attachment of attachments) {
      const key = String(attachment.messageId);
      if (!byMessage.has(key)) byMessage.set(key, []);
      byMessage.get(key).push({
        id: String(attachment._id),
        filename: attachment.filename,
        mimeType: attachment.mimeType,
        size: attachment.size
      });
    }
    return messages.map((message) => ({
      ...message,
      id: String(message._id),
      attachments: byMessage.get(String(message._id)) || []
    }));
  }

  async function findTicket(ticketId, user, admin) {
    const filter = { _id: id(ticketId, "ticket") };
    if (!admin) filter.restaurantId = user.restaurantId;
    const ticket = await SupportTicket.findOne(filter).lean();
    if (!ticket) fail(404, "Support ticket not found.");
    return ticket;
  }

  async function restaurantPolicyAudience(user) {
    const restaurant = await Restaurant.findById(user.restaurantId).select("createdAt").lean();
    if (!restaurant) fail(403, "Your restaurant account is unavailable.");
    return policyAudienceFilter(user.restaurantId, restaurant.createdAt);
  }

  async function restaurantPolicyFilter(policyId, user) {
    return {
      _id: policyId,
      status: "Published",
      ...(await restaurantPolicyAudience(user))
    };
  }

  async function ticketPayload(ticket, admin) {
    return {
      ...ticket,
      id: String(ticket._id),
      messages: await ticketMessages(ticket._id, admin)
    };
  }

  async function ticketHistory(ticketId, admin) {
    const filter = { entity: "SupportTicket", entityId: String(ticketId) };
    if (!admin) filter.action = { $ne: "SUPPORT_TICKET_INTERNAL_NOTE_ADDED" };
    return AuditLog.find(filter)
      .select("action actionType createdAt userName userRole role details")
      .sort({ createdAt: 1 })
      .limit(500)
      .lean();
  }

  async function ticketPayloads(tickets, admin) {
    if (!tickets.length) return [];
    const ticketIds = tickets.map((ticket) => ticket._id);
    const messageFilter = { ticketId: { $in: ticketIds } };
    if (!admin) messageFilter.isInternal = false;
    const [messages, attachments] = await Promise.all([
      SupportMessage.find(messageFilter).sort({ createdAt: 1 }).lean(),
      SupportAttachment.find({ ticketId: { $in: ticketIds } })
        .select("_id ticketId messageId filename mimeType size createdAt").lean()
    ]);
    const attachmentsByMessage = new Map();
    for (const attachment of attachments) {
      const key = String(attachment.messageId);
      if (!attachmentsByMessage.has(key)) attachmentsByMessage.set(key, []);
      attachmentsByMessage.get(key).push({
        id: String(attachment._id),
        filename: attachment.filename,
        mimeType: attachment.mimeType,
        size: attachment.size
      });
    }
    const messagesByTicket = new Map();
    for (const message of messages) {
      const key = String(message.ticketId);
      if (!messagesByTicket.has(key)) messagesByTicket.set(key, []);
      messagesByTicket.get(key).push({
        ...message,
        id: String(message._id),
        attachments: attachmentsByMessage.get(String(message._id)) || []
      });
    }
    return tickets.map((ticket) => ({
      ...ticket,
      id: String(ticket._id),
      messages: messagesByTicket.get(String(ticket._id)) || []
    }));
  }

  async function appendTicketMessage({ req, ticket, content, internal = false, files = [] }) {
    const authorIsAdmin = ADMIN_ROLES.includes(req.user.role);
    if (internal && !authorIsAdmin) fail(403, "Only administrators can add internal notes.");
    if (ticket.status === "Closed" && !internal) fail(409, "Reopen this ticket before replying.");
    validateAttachments(files);
    const message = await SupportMessage.create({
      ticketId: ticket._id,
      authorId: req.user._id,
      authorRole: req.user.role,
      authorName: req.user.name,
      content,
      isInternal: internal
    });
    const attachments = await addAttachments(ticket, message, files);
    if (!internal) {
      const previousStatus = ticket.status;
      const nextStatus = authorIsAdmin ? "Waiting Response" : "In Progress";
      await SupportTicket.updateOne({ _id: ticket._id }, {
        $set: { status: nextStatus, resolvedAt: null, closedAt: null }
      });
      await writeAudit({
        user: req.user,
        action: "SUPPORT_TICKET_REPLIED",
        entity: "SupportTicket",
        entityId: ticket._id,
        details: { messageId: String(message._id), internal: false, attachmentCount: attachments.length, previousStatus, nextStatus },
        oldData: { status: previousStatus },
        newData: { status: nextStatus, messageId: String(message._id) }
      });
      if (authorIsAdmin) {
        await notifyRestaurant(ticket.restaurantId, `ticket-reply:${message._id}`, "Support replied",
          `KABHI replied to ticket ${ticket.ticketNumber}.`, "TICKET", ticket._id);
      } else {
        await notifyAdmins(`ticket-reply:${message._id}`, "Restaurant replied",
          `${ticket.restaurantName} replied to ticket ${ticket.ticketNumber}.`, "TICKET", ticket._id);
      }
      const restaurant = await Restaurant.findById(ticket.restaurantId).select("email").lean();
      const recipient = authorIsAdmin ? restaurant?.email : adminNotificationEmail();
      await sendEmail("SUPPORT_TICKET_REPLY", `support-reply:${message._id}`, recipient, ticket.restaurantId, {
        restaurantName: ticket.restaurantName,
        ticketNumber: ticket.ticketNumber,
        subject: ticket.subject,
        message: content
      });
    } else {
      await writeAudit({
        user: req.user,
        action: "SUPPORT_TICKET_INTERNAL_NOTE_ADDED",
        entity: "SupportTicket",
        entityId: ticket._id,
        details: { messageId: String(message._id) }
      });
    }
    return { ...message.toObject(), id: String(message._id), attachments };
  }

  app.get("/api/admin/notes", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const filter = {};
    if (req.query.category) filter.category = text(req.query.category, "Category", 80);
    let searchTerms = [];
    if (req.query.q) {
      const query = text(req.query.q, "Search", 120);
      searchTerms = noteSearchTerms(query);
      if (searchTerms.length) {
        filter.$or = ["title", "description", "category", "tags"].flatMap((field) =>
          searchTerms.map((term) => ({ [field]: { $regex: regex(term), $options: "i" } }))
        );
      }
    }
    let notes = await AdminNote.find(filter).sort({ isPinned: -1, updatedAt: -1 }).limit(200).lean();
    if (searchTerms.length) {
      const score = (note) => searchTerms.reduce((total, term) => {
        const title = note.title.toLowerCase();
        const category = note.category.toLowerCase();
        const tagsValue = (note.tags || []).join(" ").toLowerCase();
        const description = note.description.toLowerCase();
        return total + (title.includes(term) ? 5 : 0) + (category.includes(term) ? 4 : 0) +
          (tagsValue.includes(term) ? 3 : 0) + (description.includes(term) ? 1 : 0);
      }, 0);
      notes = notes.sort((a, b) => score(b) - score(a) || Number(b.isPinned) - Number(a.isPinned) ||
        new Date(b.updatedAt) - new Date(a.updatedAt));
    }
    res.json({ notes });
  }));

  app.post("/api/admin/notes", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const note = await AdminNote.create({
      title: text(req.body.title, "Title", 160, true),
      description: text(req.body.description || "", "Description", 12000),
      category: text(req.body.category, "Category", 80, true),
      createdBy: req.user._id,
      tags: tags(req.body.tags) || []
    });
    await writeAudit({ user: req.user, action: "ADMIN_NOTE_CREATED", entity: "AdminNote", entityId: note._id });
    res.status(201).json({ note });
  }));

  app.patch("/api/admin/notes/:id", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const note = await AdminNote.findById(id(req.params.id, "note"));
    if (!note) fail(404, "Admin note not found.");
    const updates = {};
    if (Object.hasOwn(req.body, "title")) updates.title = text(req.body.title, "Title", 160, true);
    if (Object.hasOwn(req.body, "description")) updates.description = text(req.body.description, "Description", 12000);
    if (Object.hasOwn(req.body, "category")) updates.category = text(req.body.category, "Category", 80, true);
    if (Object.hasOwn(req.body, "tags")) updates.tags = tags(req.body.tags);
    if (Object.hasOwn(req.body, "isPinned")) {
      if (typeof req.body.isPinned !== "boolean") fail(400, "Pin state must be a boolean.");
      updates.isPinned = req.body.isPinned;
    }
    Object.assign(note, updates);
    await note.save();
    await writeAudit({ user: req.user, action: "ADMIN_NOTE_UPDATED", entity: "AdminNote", entityId: note._id, details: { fields: Object.keys(updates) } });
    res.json({ note });
  }));

  app.delete("/api/admin/notes/:id", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const note = await AdminNote.findByIdAndDelete(id(req.params.id, "note"));
    if (!note) fail(404, "Admin note not found.");
    await writeAudit({ user: req.user, action: "ADMIN_NOTE_DELETED", entity: "AdminNote", entityId: note._id });
    res.json({ success: true });
  }));

  app.get("/api/admin/policies", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const filter = {};
    if (req.query.status && ["Draft", "Published", "Archived"].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.category && POLICY_CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    if (req.query.q) {
      const query = text(req.query.q, "Search", 120);
      filter.$or = ["title", "description", "content"].map((field) => ({
        [field]: { $regex: regex(query), $options: "i" }
      }));
    }
    const policies = await Policy.find(filter).sort({ updatedAt: -1 }).limit(200).lean();
    res.json({ policies, categories: POLICY_CATEGORIES });
  }));

  app.get("/api/admin/policy-targets", auth(), roles(...ADMIN_ROLES), route(async (_req, res) => {
    const restaurants = await Restaurant.find().select("_id name status").sort({ name: 1 }).lean();
    res.json({ restaurants });
  }));

  app.post("/api/admin/policies", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    if (!POLICY_CATEGORIES.includes(req.body.category)) fail(400, "Select a valid policy category.");
    const effectiveDate = validDate(req.body.effectiveDate, "Effective date");
    const expiresAt = validDate(req.body.expiresAt, "Expiration date");
    if (effectiveDate && expiresAt && expiresAt <= effectiveDate) fail(400, "Expiration date must be after the effective date.");
    const audience = await policyAudience(req, Restaurant);
    const policy = await Policy.create({
      title: text(req.body.title, "Title", 180, true),
      description: text(req.body.description || "", "Description", 1000),
      content: text(req.body.content, "Content", 100000, true),
      category: req.body.category,
      version: policyVersion(req.body.version || "1.0"),
      status: "Draft",
      createdBy: req.user._id,
      effectiveDate,
      expiresAt,
      mandatory: booleanValue(req.body.mandatory, "Mandatory"),
      requiresAcceptance: booleanValue(req.body.requiresAcceptance, "Acceptance requirement"),
      ...audience
    });
    policy.versionGroupId = policy._id;
    await policy.save();
    await writeAudit({
      user: req.user,
      action: "POLICY_CREATED",
      entity: "Policy",
      entityId: policy._id,
      details: { category: policy.category, version: policy.version },
      newData: policy.toObject()
    });
    res.status(201).json({ policy });
  }));

  app.patch("/api/admin/policies/:id", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const current = await Policy.findById(id(req.params.id, "policy"));
    if (!current) fail(404, "Policy not found.");
    const originalData = current.toObject();
    if (current.status === "Archived") fail(409, "Archived policies cannot be edited.");
    if (Object.hasOwn(req.body, "status")) fail(400, "Use the publish or archive action to change policy status.");
    const audienceFields = ["targetScope", "targetRestaurantIds", "applyToFutureRestaurants"];
    const contentFields = ["title", "description", "content", "category", "effectiveDate", "expiresAt", "mandatory", "requiresAcceptance", ...audienceFields];
    const changesContent = contentFields.some((field) => Object.hasOwn(req.body, field));
    if (current.status === "Published" && changesContent) {
      const copy = current.toObject();
      delete copy._id;
      delete copy.createdAt;
      delete copy.updatedAt;
      delete copy.__v;
      Object.assign(copy, {
        status: "Draft",
        publishedAt: null,
        version: nextPolicyVersion(current.version),
        versionGroupId: current.versionGroupId || current._id,
        supersedesPolicyId: current._id,
        createdBy: req.user._id,
        ...(Object.hasOwn(req.body, "title") ? { title: text(req.body.title, "Title", 180, true) } : {}),
        ...(Object.hasOwn(req.body, "description") ? { description: text(req.body.description, "Description", 1000) } : {}),
        ...(Object.hasOwn(req.body, "content") ? { content: text(req.body.content, "Content", 100000, true) } : {}),
        ...(Object.hasOwn(req.body, "category") ? { category: req.body.category } : {}),
        ...(Object.hasOwn(req.body, "effectiveDate") ? { effectiveDate: validDate(req.body.effectiveDate, "Effective date") } : {}),
        ...(Object.hasOwn(req.body, "expiresAt") ? { expiresAt: validDate(req.body.expiresAt, "Expiration date") } : {}),
        ...(Object.hasOwn(req.body, "mandatory") ? { mandatory: booleanValue(req.body.mandatory, "Mandatory") } : {}),
        ...(Object.hasOwn(req.body, "requiresAcceptance") ? { requiresAcceptance: booleanValue(req.body.requiresAcceptance, "Acceptance requirement") } : {})
      });
      if (audienceFields.some((field) => Object.hasOwn(req.body, field))) {
        Object.assign(copy, await policyAudience(req, Restaurant, current));
      }
      if (copy.effectiveDate && copy.expiresAt && copy.expiresAt <= copy.effectiveDate) fail(400, "Expiration date must be after the effective date.");
      if (!POLICY_CATEGORIES.includes(copy.category)) fail(400, "Select a valid policy category.");
      const policy = await Policy.create(copy);
      await writeAudit({
        user: req.user,
        action: "POLICY_VERSION_DRAFTED",
        entity: "Policy",
        entityId: policy._id,
        details: { previousPolicyId: String(current._id), version: policy.version },
        oldData: originalData,
        newData: policy.toObject()
      });
      return res.status(201).json({ policy, versionCreated: true });
    }
    if (Object.hasOwn(req.body, "title")) current.title = text(req.body.title, "Title", 180, true);
    if (Object.hasOwn(req.body, "description")) current.description = text(req.body.description, "Description", 1000);
    if (Object.hasOwn(req.body, "content")) current.content = text(req.body.content, "Content", 100000, true);
    if (Object.hasOwn(req.body, "category")) {
      if (!POLICY_CATEGORIES.includes(req.body.category)) fail(400, "Select a valid policy category.");
      current.category = req.body.category;
    }
    if (Object.hasOwn(req.body, "effectiveDate")) current.effectiveDate = validDate(req.body.effectiveDate, "Effective date");
    if (Object.hasOwn(req.body, "expiresAt")) current.expiresAt = validDate(req.body.expiresAt, "Expiration date");
    if (Object.hasOwn(req.body, "mandatory")) current.mandatory = booleanValue(req.body.mandatory, "Mandatory");
    if (Object.hasOwn(req.body, "requiresAcceptance")) current.requiresAcceptance = booleanValue(req.body.requiresAcceptance, "Acceptance requirement");
    if (audienceFields.some((field) => Object.hasOwn(req.body, field))) {
      Object.assign(current, await policyAudience(req, Restaurant, current));
    }
    if (current.effectiveDate && current.expiresAt && current.expiresAt <= current.effectiveDate) fail(400, "Expiration date must be after the effective date.");
    await current.save();
    await writeAudit({
      user: req.user,
      action: "POLICY_UPDATED",
      entity: "Policy",
      entityId: current._id,
      details: { fields: contentFields.filter((field) => Object.hasOwn(req.body, field)) },
      oldData: originalData,
      newData: current.toObject()
    });
    res.json({ policy: current, versionCreated: false });
  }));

  app.get("/api/admin/policies/:id/versions", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const current = await Policy.findById(id(req.params.id, "policy")).select("versionGroupId _id");
    if (!current) fail(404, "Policy not found.");
    const groupId = current.versionGroupId || current._id;
    const policies = await Policy.find({ $or: [{ versionGroupId: groupId }, { _id: groupId }] }).sort({ createdAt: -1 }).lean();
    res.json({ policies });
  }));

  app.post("/api/admin/policies/:id/publish", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const policy = await Policy.findById(id(req.params.id, "policy"));
    if (!policy) fail(404, "Policy not found.");
    const previousStatus = policy.status;
    if (policy.status === "Archived") fail(409, "Archived policies cannot be published.");
    if (policy.requiresAcceptance && !policy.effectiveDate) fail(400, "An effective date is required for policies requiring acceptance.");
    const groupId = policy.versionGroupId || policy._id;
    await Policy.updateMany({ $or: [{ versionGroupId: groupId }, { _id: groupId }], _id: { $ne: policy._id }, status: "Published" }, { $set: { status: "Archived" } });
    policy.status = "Published";
    policy.publishedAt = new Date();
    await policy.save();
    await writeAudit({
      user: req.user,
      action: "POLICY_PUBLISHED",
      entity: "Policy",
      entityId: policy._id,
      details: { version: policy.version },
      oldData: { status: previousStatus },
      newData: { status: policy.status, version: policy.version, publishedAt: policy.publishedAt }
    });
    const isUpdated = Boolean(policy.supersedesPolicyId);
    await notifyAdmins(`policy-published:${policy._id}`, isUpdated ? "Policy updated" : "Policy published",
      `${policy.title} (${policy.version}) is now published.`, "POLICY", policy._id);
    const restaurantFilter = policy.targetScope === "SELECTED"
      ? {
          status: "APPROVED",
          $or: [
            { _id: { $in: policy.targetRestaurantIds || [] } },
            ...(policy.applyToFutureRestaurants ? [{ createdAt: { $gt: policy.publishedAt } }] : [])
          ]
        }
      : { status: "APPROVED" };
    const restaurants = await Restaurant.find(restaurantFilter).select("_id email name").lean();
    for (const restaurant of restaurants) {
      await notifyRestaurant(restaurant._id, `policy-published:${policy._id}`, isUpdated ? "Policy updated" : "New policy published",
        `${policy.title} (${policy.version}) is available.`, "POLICY", policy._id);
      await sendEmail("POLICY_PUBLISHED", `policy-published:${policy._id}:${restaurant._id}`, restaurant.email, restaurant._id, {
        restaurantName: restaurant.name,
        policyTitle: policy.title,
        version: policy.version,
        effectiveDate: policy.effectiveDate
      });
    }
    res.json({ policy });
  }));

  app.post("/api/admin/policies/:id/archive", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const policy = await Policy.findById(id(req.params.id, "policy"));
    if (!policy) fail(404, "Policy not found.");
    policy.status = "Archived";
    await policy.save();
    await writeAudit({ user: req.user, action: "POLICY_ARCHIVED", entity: "Policy", entityId: policy._id, details: { version: policy.version } });
    res.json({ policy });
  }));

  app.get("/api/admin/policies/:id/acceptances", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const policy = await Policy.findById(id(req.params.id, "policy"))
      .select("versionGroupId _id targetScope targetRestaurantIds applyToFutureRestaurants publishedAt");
    if (!policy) fail(404, "Policy not found.");
    const acceptances = await PolicyAcceptance.find({ policyId: policy._id })
      .populate("restaurantId", "name").populate("acceptedBy", "name role")
      .sort({ createdAt: -1 }).limit(500).lean();
    const restaurantFilter = policy.targetScope === "SELECTED"
      ? {
          status: "APPROVED",
          $or: [
            { _id: { $in: policy.targetRestaurantIds || [] } },
            ...(policy.applyToFutureRestaurants && policy.publishedAt
              ? [{ createdAt: { $gt: policy.publishedAt } }]
              : [])
          ]
        }
      : { status: "APPROVED" };
    const restaurants = await Restaurant.find(restaurantFilter).select("_id name").lean();
    const latestByRestaurant = new Map();
    for (const acceptance of acceptances) {
      const restaurantId = String(acceptance.restaurantId?._id || acceptance.restaurantId);
      if (!latestByRestaurant.has(restaurantId)) latestByRestaurant.set(restaurantId, acceptance);
    }
    res.json({
      acceptances,
      restaurants: restaurants.map((restaurant) => ({
        restaurant,
        latest: latestByRestaurant.get(String(restaurant._id)) || null
      }))
    });
  }));

  app.get("/api/restaurant/policies", auth(), roles(...RESTAURANT_ROLES), route(async (req, res) => {
    const filter = { status: "Published", ...(await restaurantPolicyAudience(req.user)) };
    if (req.query.category && POLICY_CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    if (req.query.q) {
      const query = text(req.query.q, "Search", 120);
      filter.$or = ["title", "description", "content"].map((field) => ({
        [field]: { $regex: regex(query), $options: "i" }
      }));
    }
    const policies = await Policy.find(filter).sort({ updatedAt: -1 }).limit(200).lean();
    const acceptances = await PolicyAcceptance.find({ restaurantId: req.user.restaurantId, policyId: { $in: policies.map((policy) => policy._id) } }).sort({ createdAt: -1 }).lean();
    const latest = new Map();
    for (const acceptance of acceptances) {
      if (!latest.has(String(acceptance.policyId))) latest.set(String(acceptance.policyId), acceptance);
    }
    res.json({
      policies: policies.map((policy) => {
        const acceptance = latest.get(String(policy._id));
        const expired = policy.expiresAt && new Date(policy.expiresAt) < new Date();
        const status = expired ? "Expired" : acceptance?.policyVersion === policy.version
          ? acceptance.action === "REJECTED" ? "Pending" : "Accepted"
          : acceptance ? "Updated" : "Pending";
        return { ...policy, acceptanceStatus: status, acceptance: acceptance || null };
      }),
      categories: POLICY_CATEGORIES
    });
  }));

  app.get("/api/restaurant/policies/:id", auth(), roles(...RESTAURANT_ROLES), route(async (req, res) => {
    const policy = await Policy.findOne(await restaurantPolicyFilter(id(req.params.id, "policy"), req.user)).lean();
    if (!policy) fail(404, "Published policy not found.");
    await PolicyView.create({ policyId: policy._id, restaurantId: req.user.restaurantId, userId: req.user._id });
    const acceptance = await PolicyAcceptance.findOne({
      policyId: policy._id,
      restaurantId: req.user.restaurantId
    }).sort({ createdAt: -1 }).lean();
    res.json({ policy, acceptance });
  }));

  app.get("/api/restaurant/policies/:id/download", auth(), roles(...RESTAURANT_ROLES), route(async (req, res) => {
    const policy = await Policy.findOne(await restaurantPolicyFilter(id(req.params.id, "policy"), req.user)).lean();
    if (!policy) fail(404, "Published policy not found.");
    const body = `${policy.title}\n${policy.category} · Version ${policy.version}\nEffective: ${policy.effectiveDate ? new Date(policy.effectiveDate).toISOString().slice(0, 10) : "Upon publication"}\n\n${policy.content}`;
    res.set({
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename(`${policy.title}-v${policy.version}.txt`)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store"
    });
    res.send(body);
  }));

  app.post("/api/restaurant/policies/:id/acceptance", auth(), roles(...RESTAURANT_ROLES), route(async (req, res) => {
    const policy = await Policy.findOne(await restaurantPolicyFilter(id(req.params.id, "policy"), req.user));
    if (!policy) fail(404, "Published policy not found.");
    if (!policy.requiresAcceptance) fail(409, "This policy does not require acceptance.");
    if (policy.effectiveDate && policy.effectiveDate > new Date()) fail(409, "This policy is not yet effective.");
    if (policy.expiresAt && policy.expiresAt < new Date()) fail(409, "This policy has expired.");
    const actions = { ACCEPT: "ACCEPTED", REJECT: "REJECTED", ACKNOWLEDGE: "ACKNOWLEDGED" };
    const action = actions[req.body.action];
    if (!action) fail(400, "Choose accept, reject, or acknowledge.");
    const acceptance = await PolicyAcceptance.create({
      restaurantId: req.user.restaurantId,
      policyId: policy._id,
      policyVersion: policy.version,
      action,
      acceptedBy: req.user._id
    });
    await writeAudit({ user: req.user, action: `POLICY_${action}`, entity: "Policy", entityId: policy._id, details: { restaurantId: String(req.user.restaurantId), version: policy.version } });
    await notifyAdmins(`policy-acceptance:${acceptance._id}`, "Policy response received",
      `${req.user.name} responded ${action.toLowerCase()} to ${policy.title} (${policy.version}).`, "POLICY", policy._id);
    res.status(201).json({ acceptance });
  }));

  app.get("/api/admin/notes/dashboard", auth(), roles(...ADMIN_ROLES), route(async (_req, res) => {
    const notes = await AdminNote.find().sort({ isPinned: -1, updatedAt: -1 }).limit(6).lean();
    res.json({ notes });
  }));

  app.get("/api/portal-notifications", auth(), roles(...ADMIN_ROLES, ...RESTAURANT_ROLES), route(async (req, res) => {
    const page = Math.max(1, Math.min(1000, Number.parseInt(req.query.page, 10) || 1));
    const limit = Math.max(1, Math.min(50, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { recipientId: req.user._id };
    const [notifications, unreadCount] = await Promise.all([
      PortalNotification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      PortalNotification.countDocuments({ ...filter, isRead: false })
    ]);
    res.json({ notifications, unreadCount, page });
  }));

  app.patch("/api/portal-notifications/:id/read", auth(), roles(...ADMIN_ROLES, ...RESTAURANT_ROLES), route(async (req, res) => {
    const notification = await PortalNotification.findOneAndUpdate(
      { _id: id(req.params.id, "notification"), recipientId: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!notification) fail(404, "Notification not found.");
    const unreadCount = await PortalNotification.countDocuments({ recipientId: req.user._id, isRead: false });
    res.json({ success: true, unreadCount });
  }));

  app.get("/api/restaurant/tickets", auth(), roles(...RESTAURANT_ROLES), route(async (req, res) => {
    const filter = { restaurantId: req.user.restaurantId };
    for (const [field, values] of [["status", TICKET_STATUSES], ["priority", TICKET_PRIORITIES], ["category", TICKET_CATEGORIES]]) {
      if (req.query[field]) {
        if (!values.includes(req.query[field])) fail(400, `Select a valid ticket ${field}.`);
        filter[field] = req.query[field];
      }
    }
    if (req.query.q) {
      const query = text(req.query.q, "Search", 120);
      filter.$or = ["ticketNumber", "subject", "description"].map((field) => ({
        [field]: { $regex: regex(query), $options: "i" }
      }));
    }
    const { page, limit, skip } = pagination(req.query);
    const [total, tickets] = await Promise.all([
      SupportTicket.countDocuments(filter),
      SupportTicket.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean()
    ]);
    res.json({
      tickets: await ticketPayloads(tickets, false),
      page,
      pageSize: limit,
      total,
      totalPages: Math.ceil(total / limit)
    });
  }));

  app.post("/api/restaurant/tickets", auth(), roles(...RESTAURANT_ROLES), attachmentUpload.array("attachments", 5), route(async (req, res) => {
    const restaurant = await Restaurant.findById(req.user.restaurantId).select("name email").lean();
    if (!restaurant) fail(403, "Your restaurant account is unavailable.");
    const now = new Date();
    const ticketNumber = `KBR-S-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    if (!TICKET_CATEGORIES.includes(req.body.category)) fail(400, "Select a valid support category.");
    const priority = req.body.priority || "Medium";
    if (!TICKET_PRIORITIES.includes(priority)) fail(400, "Select a valid priority.");
    validateAttachments(req.files);
    const ticket = await SupportTicket.create({
      ticketNumber,
      restaurantId: restaurant._id,
      restaurantName: restaurant.name,
      subject: text(req.body.subject, "Subject", 180, true),
      description: text(req.body.description, "Description", 12000, true),
      category: req.body.category,
      priority
    });
    const initialMessage = await SupportMessage.create({
      ticketId: ticket._id,
      authorId: req.user._id,
      authorRole: req.user.role,
      authorName: req.user.name,
      content: ticket.description
    });
    await addAttachments(ticket, initialMessage, req.files);
    await writeAudit({
      user: req.user,
      action: "SUPPORT_TICKET_CREATED",
      entity: "SupportTicket",
      entityId: ticket._id,
      details: { ticketNumber, category: ticket.category, priority },
      newData: { ticketNumber, subject: ticket.subject, description: ticket.description, category: ticket.category, priority, status: ticket.status }
    });
    await notifyAdmins(`ticket-created:${ticket._id}`, priority === "Critical" ? "Critical support ticket" : "New support ticket",
      `${restaurant.name} opened ${ticket.ticketNumber}.`, "TICKET", ticket._id);
    await sendEmail("SUPPORT_TICKET_CREATED", `support-created:${ticket._id}`, adminNotificationEmail(), restaurant._id, {
      restaurantName: restaurant.name,
      ticketNumber,
      subject: ticket.subject,
      category: ticket.category,
      priority
    });
    res.status(201).json({ ticket: await ticketPayload(ticket.toObject(), false) });
  }));

  app.patch("/api/restaurant/tickets/:id", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"), route(async (req, res) => {
    const ticket = await SupportTicket.findOne({ _id: id(req.params.id, "ticket"), restaurantId: req.user.restaurantId });
    if (!ticket) fail(404, "Support ticket not found.");
    if (ticket.status !== "Open") fail(409, "Only open tickets can be edited.");
    const oldData = ticket.toObject();
    const fields = [];
    if (Object.hasOwn(req.body, "subject")) { ticket.subject = text(req.body.subject, "Subject", 180, true); fields.push("subject"); }
    if (Object.hasOwn(req.body, "description")) { ticket.description = text(req.body.description, "Description", 12000, true); fields.push("description"); }
    if (Object.hasOwn(req.body, "category")) {
      if (!TICKET_CATEGORIES.includes(req.body.category)) fail(400, "Select a valid support category.");
      ticket.category = req.body.category;
      fields.push("category");
    }
    if (Object.hasOwn(req.body, "priority")) {
      if (!TICKET_PRIORITIES.includes(req.body.priority)) fail(400, "Select a valid priority.");
      ticket.priority = req.body.priority;
      fields.push("priority");
    }
    await ticket.save();
    await writeAudit({ user: req.user, action: "SUPPORT_TICKET_UPDATED", entity: "SupportTicket", entityId: ticket._id, details: { fields }, oldData, newData: ticket.toObject() });
    res.json({ ticket: await ticketPayload(ticket.toObject(), false) });
  }));

  app.post("/api/restaurant/tickets/:id/reopen", auth(), roles(...RESTAURANT_ROLES), route(async (req, res) => {
    const ticket = await SupportTicket.findOneAndUpdate(
      { _id: id(req.params.id, "ticket"), restaurantId: req.user.restaurantId, status: { $in: ["Resolved", "Closed"] } },
      { $set: { status: "Open", resolvedAt: null, closedAt: null } },
      { new: true }
    );
    if (!ticket) fail(409, "This ticket cannot be reopened.");
    await writeAudit({ user: req.user, action: "SUPPORT_TICKET_REOPENED", entity: "SupportTicket", entityId: ticket._id });
    await notifyAdmins(`ticket-reopened:${ticket._id}:${ticket.updatedAt.getTime()}`, "Support ticket reopened", `${ticket.restaurantName} reopened ${ticket.ticketNumber}.`, "TICKET", ticket._id);
    res.json({ ticket: await ticketPayload(ticket.toObject(), false) });
  }));

  app.get("/api/restaurant/tickets/:id", auth(), roles(...RESTAURANT_ROLES), route(async (req, res) => {
    const ticket = await findTicket(req.params.id, req.user, false);
    res.json({ ticket: await ticketPayload(ticket, false), history: await ticketHistory(ticket._id, false) });
  }));

  app.post("/api/restaurant/tickets/:id/messages", auth(), roles(...RESTAURANT_ROLES), attachmentUpload.array("attachments", 5), route(async (req, res) => {
    const ticket = await findTicket(req.params.id, req.user, false);
    const content = text(req.body.content, "Reply", 12000, true);
    const message = await appendTicketMessage({ req, ticket, content, files: req.files });
    res.status(201).json({ message });
  }));

  app.get("/api/support/attachments/:id", auth(), roles(...ADMIN_ROLES, ...RESTAURANT_ROLES), route(async (req, res) => {
    const attachment = await SupportAttachment.findById(id(req.params.id, "attachment")).select("+data").lean();
    if (!attachment) fail(404, "Attachment not found.");
    if (!ADMIN_ROLES.includes(req.user.role) && String(attachment.restaurantId) !== String(req.user.restaurantId)) {
      fail(404, "Attachment not found.");
    }
    res.set({
      "Content-Type": attachment.mimeType,
      "Content-Length": String(attachment.size),
      "Content-Disposition": `attachment; filename="${safeFilename(attachment.filename)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store"
    });
    res.send(attachment.data);
  }));

  app.get("/api/admin/support/tickets", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const filter = {};
    for (const [field, values] of [["status", TICKET_STATUSES], ["priority", TICKET_PRIORITIES], ["category", TICKET_CATEGORIES]]) {
      if (req.query[field]) {
        if (!values.includes(req.query[field])) fail(400, `Select a valid ticket ${field}.`);
        filter[field] = req.query[field];
      }
    }
    if (req.query.restaurantId) filter.restaurantId = id(req.query.restaurantId, "restaurant");
    if (req.query.q) {
      const query = text(req.query.q, "Search", 120);
      filter.$or = ["ticketNumber", "restaurantName", "subject", "description"].map((field) => ({
        [field]: { $regex: regex(query), $options: "i" }
      }));
    }
    const { page, limit, skip } = pagination(req.query);
    const [total, tickets, assigned] = await Promise.all([
      SupportTicket.countDocuments(filter),
      SupportTicket.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      User.find({ role: { $in: ADMIN_ROLES }, status: "ACTIVE" }).select("_id name role").lean()
    ]);
    res.json({
      tickets: await ticketPayloads(tickets, true),
      assignedAdmins: assigned,
      page,
      pageSize: limit,
      total,
      totalPages: Math.ceil(total / limit)
    });
  }));

  app.get("/api/admin/support/tickets/:id", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const ticket = await findTicket(req.params.id, req.user, true);
    res.json({ ticket: await ticketPayload(ticket, true), history: await ticketHistory(ticket._id, true) });
  }));

  app.get("/api/admin/support/metrics", auth(), roles(...ADMIN_ROLES), route(async (_req, res) => {
    const qatarMidnight = new Date(Date.now() + 3 * 60 * 60 * 1000);
    qatarMidnight.setUTCHours(0, 0, 0, 0);
    const startOfQatarDay = new Date(qatarMidnight.getTime() - 3 * 60 * 60 * 1000);
    const [open, critical, today, resolved, categories, recent] = await Promise.all([
      SupportTicket.countDocuments({ status: { $in: ["Open", "In Progress", "Waiting Response"] } }),
      SupportTicket.countDocuments({ priority: "Critical", status: { $nin: ["Resolved", "Closed"] } }),
      SupportTicket.countDocuments({ createdAt: { $gte: startOfQatarDay } }),
      SupportTicket.countDocuments({ status: { $in: ["Resolved", "Closed"] } }),
      SupportTicket.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      SupportTicket.find({ status: { $in: ["Resolved", "Closed"] }, resolvedAt: { $ne: null } }).select("createdAt resolvedAt").sort({ resolvedAt: -1 }).limit(500).lean()
    ]);
    const averageResolutionMs = recent.length
      ? recent.reduce((sum, ticket) => sum + Math.max(0, new Date(ticket.resolvedAt) - new Date(ticket.createdAt)), 0) / recent.length
      : null;
    const responses = await SupportMessage.aggregate([
      { $match: { isInternal: false } },
      { $sort: { ticketId: 1, createdAt: 1 } },
      { $group: { _id: "$ticketId", messages: { $push: { role: "$authorRole", createdAt: "$createdAt" } } } },
      { $limit: 1000 }
    ]);
    const responseTimes = [];
    for (const entry of responses) {
      const messages = entry.messages;
      for (let index = 1; index < messages.length; index += 1) {
        if (ADMIN_ROLES.includes(messages[index].role) && messages[index - 1].role.startsWith("RESTAURANT_")) {
          responseTimes.push(Math.max(0, new Date(messages[index].createdAt) - new Date(messages[index - 1].createdAt)));
        }
      }
    }
    res.json({
      open,
      critical,
      today,
      resolved,
      averageResolutionMs,
      averageResponseMs: responseTimes.length ? responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length : null,
      categories
    });
  }));

  app.patch("/api/admin/support/tickets/:id", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const ticket = await SupportTicket.findById(id(req.params.id, "ticket"));
    if (!ticket) fail(404, "Support ticket not found.");
    const oldData = ticket.toObject();
    const fields = [];
    const previousPriority = ticket.priority;
    if (Object.hasOwn(req.body, "status")) {
      if (!TICKET_STATUSES.includes(req.body.status)) fail(400, "Select a valid ticket status.");
      ticket.status = req.body.status;
      ticket.resolvedAt = ["Resolved", "Closed"].includes(ticket.status) ? new Date() : null;
      ticket.closedAt = ticket.status === "Closed" ? new Date() : null;
      fields.push("status");
    }
    if (Object.hasOwn(req.body, "priority")) {
      if (!TICKET_PRIORITIES.includes(req.body.priority)) fail(400, "Select a valid priority.");
      ticket.priority = req.body.priority;
      fields.push("priority");
    }
    if (Object.hasOwn(req.body, "assignedAdminId")) {
      const assignedId = req.body.assignedAdminId ? id(req.body.assignedAdminId, "administrator") : null;
      if (assignedId && !await User.exists({ _id: assignedId, role: { $in: ADMIN_ROLES }, status: "ACTIVE" })) {
        fail(400, "Select an active administrator.");
      }
      ticket.assignedAdminId = assignedId;
      fields.push("assignedAdminId");
    }
    await ticket.save();
    if (fields.includes("status")) {
      await writeAudit({
        user: req.user,
        action: `SUPPORT_TICKET_${ticket.status.toUpperCase().replace(/ /g, "_")}`,
        entity: "SupportTicket",
        entityId: ticket._id,
        details: { status: ticket.status, fields, previousStatus: oldData.status },
        oldData,
        newData: ticket.toObject()
      });
      await notifyRestaurant(ticket.restaurantId, `ticket-status:${ticket._id}:${ticket.updatedAt.getTime()}`, "Support ticket updated",
        `${ticket.ticketNumber} is now ${ticket.status}.`, "TICKET", ticket._id);
      if (ticket.status === "Closed" || ticket.status === "Resolved") {
        const restaurant = await Restaurant.findById(ticket.restaurantId).select("email").lean();
        await sendEmail("SUPPORT_TICKET_STATUS", `support-status:${ticket._id}:${ticket.updatedAt.getTime()}`, restaurant?.email, ticket.restaurantId, {
          restaurantName: ticket.restaurantName,
          ticketNumber: ticket.ticketNumber,
          subject: ticket.subject,
          status: ticket.status
        });
      }
    } else {
      await writeAudit({
        user: req.user,
        action: "SUPPORT_TICKET_ASSIGNED",
        entity: "SupportTicket",
        entityId: ticket._id,
        details: { fields },
        oldData,
        newData: ticket.toObject()
      });
    }
    if (fields.includes("priority") && previousPriority !== "Critical" && ticket.priority === "Critical") {
      await notifyAdmins(`ticket-critical:${ticket._id}:${ticket.updatedAt.getTime()}`, "Critical support ticket",
        `${ticket.restaurantName} ticket ${ticket.ticketNumber} was marked critical.`, "TICKET", ticket._id);
    }
    res.json({ ticket: await ticketPayload(ticket.toObject(), true) });
  }));

  app.post("/api/admin/support/tickets/:id/messages", auth(), roles(...ADMIN_ROLES), attachmentUpload.array("attachments", 5), route(async (req, res) => {
    const ticket = await findTicket(req.params.id, req.user, true);
    const content = text(req.body.content, "Reply", 12000, true);
    const internal = req.body.internal === "true";
    const message = await appendTicketMessage({ req, ticket, content, internal, files: req.files });
    res.status(201).json({ message });
  }));

  app.post("/api/admin/support/tickets/:id/reopen", auth(), roles(...ADMIN_ROLES), route(async (req, res) => {
    const ticket = await SupportTicket.findOneAndUpdate(
      { _id: id(req.params.id, "ticket"), status: { $in: ["Resolved", "Closed"] } },
      { $set: { status: "Open", resolvedAt: null, closedAt: null } },
      { new: true }
    );
    if (!ticket) fail(409, "This ticket cannot be reopened.");
    await writeAudit({ user: req.user, action: "SUPPORT_TICKET_REOPENED", entity: "SupportTicket", entityId: ticket._id });
    await notifyRestaurant(ticket.restaurantId, `ticket-reopened:${ticket._id}:${ticket.updatedAt.getTime()}`, "Support ticket reopened",
      `${ticket.ticketNumber} has been reopened by KABHI Support.`, "TICKET", ticket._id);
    res.json({ ticket: await ticketPayload(ticket.toObject(), true) });
  }));

  app.get("/api/admin/analytics/operations", auth(), roles(...ADMIN_ROLES), route(async (_req, res) => {
    const [policyViews, acceptances, tickets, resolutions, policies] = await Promise.all([
      PolicyView.aggregate([{ $group: { _id: "$policyId", views: { $sum: 1 } } }, { $sort: { views: -1 } }, { $limit: 10 }]),
      PolicyAcceptance.aggregate([{ $group: { _id: "$action", count: { $sum: 1 } } }]),
      SupportTicket.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      SupportTicket.find({ resolvedAt: { $ne: null } }).select("createdAt resolvedAt updatedAt").sort({ resolvedAt: -1 }).limit(500).lean(),
    ]);
    const viewedPolicies = policyViews.length
      ? await Policy.find({ _id: { $in: policyViews.map((item) => item._id) } }).select("title version").lean()
      : [];
    const policyById = new Map(viewedPolicies.map((policy) => [String(policy._id), policy]));
    res.json({
      policyViews: policyViews.map((item) => ({ policy: policyById.get(String(item._id)) || null, views: item.views })),
      acceptances,
      ticketCategories: tickets,
      averageResolutionMs: resolutions.length
        ? resolutions.reduce((sum, ticket) => sum + Math.max(0, new Date(ticket.resolvedAt) - new Date(ticket.createdAt)), 0) / resolutions.length
        : null,
      resolvedTickets: resolutions.length
    });
  }));
}

module.exports = {
  ADMIN_ROLES,
  POLICY_CATEGORIES,
  RESTAURANT_ROLES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  pagination,
  policyAudience,
  policyAudienceFilter,
  nextPolicyVersion,
  noteSearchTerms,
  registerAdminOperations,
  validateAttachment,
  validateAttachments
};
