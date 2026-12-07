import type { Metadata, Viewport } from "next";
import AnalyticsConsent from "@/components/analytics-consent";
import SupportChat from "@/components/support-chat";
import { SITE_URL, sitePath } from "@/lib/site-config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "KABHI — Food, your way",
    template: "%s | KABHI",
  },
  description:
    "Discover Qatar's local restaurants in a smarter way. KABHI brings AI-powered food discovery and a better way for restaurants to grow.",
  applicationName: "KABHI",
  openGraph: {
    type: "website",
    locale: "en_QA",
    siteName: "KABHI",
    title: "KABHI — Food, your way",
    description:
      "Discover Qatar's local restaurants in a smarter way. KABHI brings AI-powered food discovery and a better way for restaurants to grow.",
    url: SITE_URL,
    images: [{ url: sitePath("/images/qatars-local-table.webp"), width: 1200, height: 630, alt: "A local Qatar dining table" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "KABHI — Food, your way",
    description: "AI-powered food discovery, made for Qatar.",
    images: [sitePath("/images/qatars-local-table.webp")],
  },
  robots: { index: true, follow: true },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  themeColor: "#f7f5f2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}<SupportChat /><AnalyticsConsent /></body>
    </html>
  );
}
