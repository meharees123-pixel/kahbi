import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

export const runtime = "nodejs";

const maxLength = 2000;

function cleanText(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, limit) : "";
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ error: "Send a JSON request." }, { status: 415 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 8000) {
    return NextResponse.json({ error: "Your message is too long. Please shorten it and try again." }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "We couldn’t read your message. Please try again." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Please check your form and try again." }, { status: 400 });
  }

  const form = payload as Record<string, unknown>;
  const name = cleanText(form.name, 100);
  const email = cleanText(form.email, 254);
  const phone = cleanText(form.phone, 30);
  const businessType = cleanText(form.businessType, 30);
  const message = cleanText(form.message, maxLength);
  const honeypot = cleanText(form.website, 200);

  if (honeypot) return NextResponse.json({ error: "Please check your form and try again." }, { status: 400 });
  if (!name || !email || !message || !["restaurant", "customer", "other"].includes(businessType)) {
    return NextResponse.json({ error: "Please complete your name, email, inquiry type, and message." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (message.length > maxLength || JSON.stringify(payload).length > 6000) {
    return NextResponse.json({ error: "Your message is too long. Please shorten it and try again." }, { status: 413 });
  }

  const host = process.env.SMTP_HOST;
  const recipient = process.env.MARKETPLACE_CONTACT_EMAIL;
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
  if (!host || !recipient || !from) {
    return NextResponse.json({ error: "The contact form is not configured yet. Please try again later." }, { status: 503 });
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || "" } : undefined,
  });

  try {
    await transporter.sendMail({
      from,
      to: recipient,
      replyTo: email,
      subject: `KABHI website inquiry — ${name}`,
      text: [
        "New message from the KABHI marketing website",
        "",
        `Name: ${name}`,
        `Email: ${email}`,
        `Phone: ${phone || "Not provided"}`,
        `Inquiry type: ${businessType}`,
        "",
        message,
      ].join("\n"),
    });
  } catch {
    return NextResponse.json({ error: "We couldn’t send your message just now. Please try again later." }, { status: 502 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
