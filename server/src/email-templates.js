function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function headerText(value) {
  return String(value || "")
    .replace(/[\r\n\x00-\x1f\x7f]/g, " ")
    .trim()
    .slice(0, 120);
}

function displayValue(value) {
  if (value === null || value === undefined || value === "") return "Not provided";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function dateText(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString("en-GB", { timeZone: "Asia/Qatar" });
}

function renderEmail(eventType, data = {}) {
  const restaurantName = headerText(data.restaurantName) || "Restaurant";
  let title;
  let subject;
  let lines;

  if (eventType === "ADMIN_AUDIT_EVENT") {
    const category = headerText(data.category) || "operational";
    const action = headerText(data.auditAction) || "Business event";
    title = `KABHI ${category} notification`;
    subject = `[KABHI] ${category}: ${action}`;
    lines = [
      `Event Type: ${displayValue(data.auditAction)}`,
      `Category: ${displayValue(category)}`,
      `User Name: ${displayValue(data.userName)}`,
      `User Email: ${displayValue(data.userEmail)}`,
      `User Phone: ${displayValue(data.userPhone)}`,
      `User Role: ${displayValue(data.actorRole)}`,
      `Restaurant Name: ${displayValue(data.restaurantName)}`,
      `Timestamp: ${dateText(data.timestamp)}`,
      `Environment: ${displayValue(data.environment)}`,
      `IP Address: ${displayValue(data.ipAddress)}`,
      `Entity: ${displayValue(data.entity)} (${displayValue(data.entityId)})`,
      `Request ID: ${displayValue(data.requestId)}`,
      "",
      "Action Details:",
      displayValue(data.actionDetails)
    ];
  } else if (eventType === "MARKETPLACE_LEAD_SUBMITTED") {
    const name = headerText(data.name) || "Website visitor";
    title = "New marketplace inquiry";
    subject = `[KABHI] Website inquiry: ${name}`;
    lines = [
      "A new inquiry was submitted through the KABHI marketplace website.",
      `Name: ${displayValue(data.name)}`,
      `Email: ${displayValue(data.email)}`,
      `Phone: ${displayValue(data.phone)}`,
      `Inquiry type: ${displayValue(data.leadType)}`,
      `Business type: ${displayValue(data.businessType)}`,
      "",
      displayValue(data.message)
    ];
  } else if (eventType === "PRIVACY_REQUEST_SUBMITTED") {
    const name = headerText(data.name) || "Privacy requester";
    title = "New privacy request";
    subject = `[KABHI] Privacy request: ${name}`;
    lines = [
      "A new privacy request was submitted through the KABHI website.",
      `Request ID: ${displayValue(data.requestId)}`,
      `Request type: ${displayValue(data.requestType)}`,
      `Name: ${displayValue(data.name)}`,
      `Email: ${displayValue(data.email)}`,
      `Contact phone: ${displayValue(data.phone)}`,
      `Account phone: ${displayValue(data.accountPhone)}`,
      "",
      displayValue(data.details)
    ];
  } else if (eventType === "PARTNER_REGISTRATION_SUBMITTED") {
    title = "New restaurant application";
    subject = `[KABHI] Restaurant application: ${restaurantName}`;
    lines = [
      "A new restaurant application requires review.",
      `Restaurant: ${restaurantName}`,
      `Owner: ${displayValue(data.ownerName)}`,
      `Registered email: ${displayValue(data.email)}`,
      `Registration date: ${dateText(data.date)}`,
      `Approval status: ${displayValue(data.status)}`,
      `Registration ID: ${displayValue(data.registrationId)}`
    ];
    if (data.dashboardUrl) lines.push(`Admin dashboard: ${data.dashboardUrl}`);
  } else if (eventType === "PARTNER_REGISTRATION_APPROVED") {
    title = "Restaurant application approved";
    subject = `[KABHI] ${restaurantName} application approved`;
    lines = [
      `The application for ${restaurantName} has been approved.`,
      `Application status: ${displayValue(data.status)}`,
      `Restaurant setup status: ${displayValue(data.restaurantStatus)}`,
      `Approval date: ${dateText(data.date)}`,
      "Next step: use the activation link shared by KABHI to create your restaurant account, then complete menu and restaurant setup."
    ];
  } else if (eventType === "PARTNER_REGISTRATION_REJECTED") {
    title = "Restaurant application update";
    subject = `[KABHI] ${restaurantName} application update`;
    lines = [
      `The application for ${restaurantName} has been rejected.`,
      `Application status: ${displayValue(data.status)}`,
      `Review date: ${dateText(data.date)}`
    ];
    if (data.reason) lines.push(`Reason: ${displayValue(data.reason)}`);
    lines.push(data.correctionAllowed
      ? "Corrections have been requested. Use your registration access link to update and resubmit the application."
      : "Contact KABHI support if you have questions about this decision.");
  } else if (eventType === "RESTAURANT_STATUS_CHANGED") {
    if (data.status === "APPROVED") {
      title = "Restaurant approved";
      subject = `[KABHI] ${restaurantName} approved`;
      lines = [
        `The restaurant ${restaurantName} has been approved.`,
        `Approval status: ${displayValue(data.status)}`,
        `Approval date: ${dateText(data.date)}`,
        "Next steps: You can now configure your menu, operational hours, and start accepting customer orders in the restaurant dashboard."
      ];
      if (data.reason) lines.push(`Note: ${displayValue(data.reason)}`);
    } else if (data.status === "REJECTED") {
      title = "Restaurant application rejected";
      subject = `[KABHI] ${restaurantName} rejected`;
      lines = [
        `The application for ${restaurantName} has been rejected.`,
        `Current status: ${displayValue(data.status)}`,
        `Review date: ${dateText(data.date)}`
      ];
      if (data.reason) lines.push(`Reason: ${displayValue(data.reason)}`);
      lines.push("Contact KABHI support if you have questions about this decision.");
    } else {
      title = "Restaurant status update";
      subject = `[KABHI] ${restaurantName} status update`;
      lines = [
        `The status of ${restaurantName} was updated.`,
        `Previous status: ${displayValue(data.previousStatus)}`,
        `Current status: ${displayValue(data.status)}`,
        `Change date: ${dateText(data.date)}`,
        ...changeLines(data.changes)
      ];
      if (data.reason) lines.push(`Reason: ${displayValue(data.reason)}`);
    }
  } else if (eventType === "DELIVERY_RADIUS_UPDATED") {
    title = "Restaurant delivery radius updated";
    subject = `[KABHI] ${restaurantName} delivery radius updated`;
    lines = [
      `The delivery radius for ${restaurantName} was updated by ${displayValue(data.actor)}.`,
      `Change date: ${dateText(data.date)}`,
      `Delivery radius: ${displayValue(data.previousRadius)} km → ${displayValue(data.radius)} km`
    ];
    if (data.reason) lines.push(`Reason: ${displayValue(data.reason)}`);
  } else if (eventType === "RESTAURANT_UPDATED") {
    const isRadiusOnly = data.changes?.length === 1 && /radius/i.test(data.changes[0].label);
    title = isRadiusOnly ? "Restaurant delivery radius updated" : "Restaurant settings updated";
    subject = isRadiusOnly ? `[KABHI] ${restaurantName} delivery radius updated` : `[KABHI] ${restaurantName} settings updated`;
    lines = [
      `Restaurant settings for ${restaurantName} were updated by ${displayValue(data.actor)}.`,
      `Change date: ${dateText(data.date)}`,
      ...changeLines(data.changes)
    ];
  } else if (eventType === "MENU_UPDATED") {
    title = "Restaurant menu updated";
    subject = `[KABHI] ${restaurantName} menu update`;
    lines = [
      `The menu for ${restaurantName} was updated by ${displayValue(data.actor)}.`,
      `Change date: ${dateText(data.date)}`,
      ...menuLines(data)
    ];
  } else if (eventType === "SUPPORT_TICKET_CREATED") {
    title = "New restaurant support ticket";
    subject = `[KABHI] Support ticket ${headerText(data.ticketNumber)}`;
    lines = [
      `Restaurant: ${restaurantName}`,
      `Ticket: ${displayValue(data.ticketNumber)}`,
      `Subject: ${displayValue(data.subject)}`,
      `Category: ${displayValue(data.category)}`,
      `Priority: ${displayValue(data.priority)}`,
      "Sign in to the KABHI admin portal to review and reply."
    ];
  } else if (eventType === "SUPPORT_TICKET_REPLY") {
    title = "Support ticket reply";
    subject = `[KABHI] Reply on ${headerText(data.ticketNumber)}`;
    lines = [
      `Restaurant: ${restaurantName}`,
      `Ticket: ${displayValue(data.ticketNumber)}`,
      `Subject: ${displayValue(data.subject)}`,
      "",
      displayValue(data.message),
      "",
      "Sign in to the KABHI portal to continue the conversation."
    ];
  } else if (eventType === "POLICY_PUBLISHED") {
    title = "A KABHI policy is available";
    subject = `[KABHI] Policy published: ${headerText(data.policyTitle)}`;
    lines = [
      `Restaurant: ${restaurantName}`,
      `Policy: ${displayValue(data.policyTitle)}`,
      `Version: ${displayValue(data.version)}`,
      `Effective date: ${data.effectiveDate ? dateText(data.effectiveDate) : "Upon publication"}`,
      "Sign in to the restaurant portal to read the policy and respond if acceptance is required."
    ];
  } else if (eventType === "SUPPORT_TICKET_STATUS") {
    title = "Support ticket status update";
    subject = `[KABHI] ${headerText(data.ticketNumber)} is ${headerText(data.status)}`;
    lines = [
      `Restaurant: ${restaurantName}`,
      `Ticket: ${displayValue(data.ticketNumber)}`,
      `Subject: ${displayValue(data.subject)}`,
      `Status: ${displayValue(data.status)}`,
      "Sign in to the restaurant portal to review the ticket."
    ];
  } else {
    throw new Error(`Unknown email notification type: ${eventType}`);
  }

  if (eventType !== "ADMIN_AUDIT_EVENT") {
    const actionDetails = lines.filter(Boolean).slice(0, 8).join("; ").slice(0, 1200);
    lines.push(
      "",
      `Event Type: ${displayValue(eventType)}`,
      `User Name: ${displayValue(data.userName)}`,
      `User Email: ${displayValue(data.userEmail)}`,
      `User Phone: ${displayValue(data.userPhone)}`,
      `Restaurant Name: ${displayValue(data.restaurantName)}`,
      `Timestamp: ${dateText(data.timestamp)}`,
      `Action Details: ${actionDetails || "Not provided"}`,
      `Environment: ${displayValue(data.environment)}`,
      `IP Address: ${displayValue(data.ipAddress)}`
    );
  }

  const html = eventType === "ADMIN_AUDIT_EVENT"
    ? [
      "<!doctype html><html><body style=\"margin:0;background:#f4f7f5;font-family:Arial,sans-serif;color:#202124;line-height:1.5\">",
      "<div style=\"max-width:680px;margin:24px auto;background:#fff;border:1px solid #dfe7e2;border-radius:12px;overflow:hidden\">",
      "<div style=\"background:#176b52;padding:20px 28px;color:#fff;font-size:20px;font-weight:700\">KABHI <span style=\"font-size:13px;font-weight:400\">ADMIN ALERT</span></div>",
      `<div style="padding:24px 28px"><h2 style="margin:0 0 16px;color:#176b52">${escapeHtml(title)}</h2>`,
      `<p style="margin:0 0 18px">${escapeHtml(lines[0])}</p>`,
      "<table role=\"presentation\" style=\"width:100%;border-collapse:collapse\">",
      ...lines.slice(1, -3).map((line) => {
        const separator = line.indexOf(":");
        const label = separator < 0 ? "" : line.slice(0, separator);
        const value = separator < 0 ? line : line.slice(separator + 1).trim();
        return `<tr><th align="left" style="width:160px;padding:9px 10px;border-top:1px solid #e8eee9;color:#52635a;font-size:13px">${escapeHtml(label)}</th><td style="padding:9px 10px;border-top:1px solid #e8eee9;overflow-wrap:anywhere">${escapeHtml(value)}</td></tr>`;
      }),
      "</table>",
      `<h3 style="margin:20px 0 6px;font-size:14px;color:#52635a">${escapeHtml(lines[lines.length - 2])}</h3>`,
      `<pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f7f5;padding:12px;border-radius:6px;font:13px Arial,sans-serif">${escapeHtml(lines[lines.length - 1])}</pre>`,
      "<p style=\"margin:20px 0 0;color:#52635a;font-size:12px\">Automated administrative notification · Asia/Qatar time</p></div></div></body></html>"
    ].join("")
    : [
      "<!doctype html><html><body style=\"margin:0;background:#f4f7f5;font-family:Arial,sans-serif;color:#202124;line-height:1.5\">",
      "<div style=\"max-width:680px;margin:24px auto;background:#fff;border:1px solid #dfe7e2;border-radius:12px;overflow:hidden\">",
      "<div style=\"background:#176b52;padding:20px 28px;color:#fff;font-size:20px;font-weight:700\">KABHI</div>",
      `<div style="padding:24px 28px"><h2 style="margin:0 0 16px;color:#176b52">${escapeHtml(title)}</h2>`,
      "<ul style=\"padding-left:20px\">",
      ...lines.map((line) => line ? `<li style="margin:0 0 6px">${escapeHtml(line)}</li>` : "<li style=\"list-style:none;height:8px\"></li>"),
      "</ul>",
      "<p style=\"margin:20px 0 0;color:#52635a;font-size:12px\">Automated KABHI notification · Asia/Qatar time</p></div></div></body></html>"
    ].join("");

  return { subject, text: lines.join("\n"), html };
}

function changeLines(changes = []) {
  return changes.map(({ label, previous, next }) =>
    `${label}: ${displayValue(previous)} → ${displayValue(next)}`
  );
}

function menuLines(data) {
  if (Array.isArray(data.items)) {
    const lines = [];
    if (data.summary) {
      lines.push(`Summary: ${data.summary.added || 0} added, ${data.summary.updated || 0} updated, ${data.summary.removed || 0} removed.`);
    }
    lines.push(...data.items.slice(0, 25).map((item) => {
      const details = item.changes?.length
        ? ` (${item.changes.map(({ label, previous, next }) =>
          `${label}: ${displayValue(previous)} → ${displayValue(next)}`
        ).join("; ")})`
        : "";
      return `${item.action}: ${displayValue(item.name)}${details}`;
    }));
    if (data.items.length > 25) lines.push(`And ${data.items.length - 25} more menu item changes.`);
    return lines.length ? lines : ["No menu item details were available."];
  }

  return [
    `Action: ${displayValue(data.action)}`,
    `Menu item: ${displayValue(data.itemName)}`,
    ...changeLines(data.changes)
  ];
}

module.exports = { renderEmail, escapeHtml };
