"use client";

import Script from "next/script";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MARKETPLACE_BASE_PATH, ORDERING_URL } from "@/lib/site-config";

type Consent = "accepted" | "declined";
type TrackingWindow = Window & {
  dataLayer?: Array<Record<string, unknown>>;
  gtag?: (command: string, eventName: string, parameters?: Record<string, unknown>) => void;
  clarity?: (command: string, eventName: string, parameters?: Record<string, unknown>) => void;
  fbq?: (command: string, eventName: string, parameters?: Record<string, unknown>) => void;
};

const analyticsId = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID?.match(/^G-[A-Z0-9]+$/i)?.[0];
const clarityId = process.env.NEXT_PUBLIC_CLARITY_ID?.match(/^[A-Z0-9_-]+$/i)?.[0];
const metaPixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.match(/^\d{5,20}$/)?.[0];
export default function AnalyticsConsent() {
  const [consent, setConsent] = useState<Consent | null>(null);
  const pathname = usePathname();
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("kabhi-analytics-consent");
    if (saved === "accepted" || saved === "declined") setConsent(saved);
    const openPreferences = () => {
      window.localStorage.removeItem("kabhi-analytics-consent");
      setConsent(null);
    };
    window.addEventListener("kabhi:open-analytics-preferences", openPreferences);
    return () => window.removeEventListener("kabhi:open-analytics-preferences", openPreferences);
  }, []);

  useEffect(() => {
    if (consent !== "accepted") return;
    const track = (eventName: string, parameters: Record<string, unknown>) => {
      const trackingWindow = window as TrackingWindow;
      trackingWindow.gtag?.("event", eventName, parameters);
      trackingWindow.clarity?.("event", eventName, parameters);
      trackingWindow.fbq?.("trackCustom", eventName, parameters);
    };
    const onLead = (event: Event) => {
      const detail = (event as CustomEvent<{ businessType?: string }>).detail;
      track("marketplace_lead_submitted", { lead_type: detail?.businessType || "unknown" });
    };
    const onOutboundClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      let destination: URL;
      try {
        destination = new URL(anchor.href);
      } catch {
        return;
      }

      const ordering = new URL(ORDERING_URL, window.location.origin);
      if (destination.origin !== ordering.origin) return;
      if (destination.pathname === MARKETPLACE_BASE_PATH || destination.pathname.startsWith(`${MARKETPLACE_BASE_PATH}/`)) return;
      const eventName = destination.pathname.includes("/partner/")
        ? "restaurant_signup_click"
        : "ordering_marketplace_click";
      track(eventName, { link_url: destination.href });
    };
    window.addEventListener("kabhi:marketplace-lead-submitted", onLead);
    document.addEventListener("click", onOutboundClick, true);
    return () => {
      window.removeEventListener("kabhi:marketplace-lead-submitted", onLead);
      document.removeEventListener("click", onOutboundClick, true);
    };
  }, [consent]);

  useEffect(() => {
    if (consent !== "accepted") return;
    const trackingWindow = window as TrackingWindow;
    if (previousPath.current !== null) {
      trackingWindow.gtag?.("event", "page_view", { page_path: pathname });
      trackingWindow.clarity?.("event", "page_view");
      trackingWindow.fbq?.("track", "PageView", { page_path: pathname });
    }
    previousPath.current = pathname;
  }, [consent, pathname]);

  function chooseConsent(choice: Consent) {
    window.localStorage.setItem("kabhi-analytics-consent", choice);
    setConsent(choice);
  }

  return (
    <>
      {consent === "accepted" && analyticsId && <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analyticsId)}`} strategy="afterInteractive" />
        <Script id="kabhi-google-analytics" strategy="afterInteractive">{`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} window.gtag = gtag; gtag('js', new Date()); gtag('config', '${analyticsId}');`}</Script>
      </>}
      {consent === "accepted" && clarityId && <Script id="kabhi-clarity" strategy="afterInteractive">{`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,"clarity","script","${clarityId}");`}</Script>}
      {consent === "accepted" && metaPixelId && <Script id="kabhi-meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${metaPixelId}');fbq('track','PageView');`}</Script>}
      {consent === null && (analyticsId || clarityId || metaPixelId) && <aside className="analytics-consent" aria-label="Analytics preferences">
        <div><strong>Your privacy, your choice.</strong><p>Optional analytics help us understand site usage. They stay off unless you opt in. <Link href="/privacy">Privacy policy</Link></p></div>
        <div className="analytics-consent-actions"><button className="button button-outline" onClick={() => chooseConsent("declined")}>Decline</button><button className="button button-dark" onClick={() => chooseConsent("accepted")}>Accept analytics</button></div>
      </aside>}
    </>
  );
}

export function AnalyticsPreferenceButton() {
  return <button className="analytics-preference-button" onClick={() => window.dispatchEvent(new Event("kabhi:open-analytics-preferences"))}>Manage optional analytics preferences</button>;
}
