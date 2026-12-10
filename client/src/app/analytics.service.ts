import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Inject, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { MARKETPLACE_API_BASE_URL } from './marketplace/marketplace-api.service';

interface AnalyticsConfig {
  gtmContainerId?: string;
  gaMeasurementId?: string;
  clarityProjectId?: string;
}

interface QueuedAnalyticsEvent {
  eventType: string;
  sessionId: string;
  page: string;
  metadata: Record<string, string | number | boolean>;
}

interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
}

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly apiBaseUrl = inject(MARKETPLACE_API_BASE_URL);
  private readonly browser: boolean;
  private readonly queue: QueuedAnalyticsEvent[] = [];
  private readonly pendingGoogleEvents: { name: string; parameters: Record<string, string | number | boolean> }[] = [];
  private sessionId = '';
  private lastPage = '';
  private initialized = false;
  private sending = false;
  private retryDelayMs = 2000;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private reportedFailure = false;

  constructor(
    @Inject(PLATFORM_ID) platformId: object,
    @Inject(DOCUMENT) private readonly document: Document,
    router: Router
  ) {
    this.browser = isPlatformBrowser(platformId);
    if (this.browser) {
      router.events.subscribe((event) => {
        if (event instanceof NavigationEnd) this.trackPageView(event.urlAfterRedirects);
      });
      window.addEventListener('pagehide', () => this.flushBeacon());
    }
  }

  initialize(): void {
    if (!this.browser || this.initialized || window.navigator.doNotTrack === '1') return;
    this.initialized = true;
    this.sessionId = this.getSessionId();
    void fetch(`${this.apiBaseUrl}/config`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Analytics configuration returned ${response.status}.`);
        return response.json() as Promise<AnalyticsConfig>;
      })
      .then((config) => {
        if (config.gtmContainerId) this.loadGoogleTagManager(config.gtmContainerId, config.gaMeasurementId);
        else if (config.gaMeasurementId) this.loadGoogleAnalytics(config.gaMeasurementId);
        else this.pendingGoogleEvents.length = 0;
        if (config.clarityProjectId) this.loadClarity(config.clarityProjectId);
      })
      .catch((error: unknown) => console.warn('Analytics configuration could not be loaded.', error));
  }

  trackPageView(path: string): void {
    if (!this.browser || window.navigator.doNotTrack === '1') return;
    const page = path.split(/[?#]/, 1)[0].replace(/\/{2,}/g, '/').slice(0, 200) || '/';
    if (page === this.lastPage) return;
    this.lastPage = page;
    this.trackEvent('page_view', {}, page);
    const routeEvents: Record<string, string> = {
      '/marketplace': 'marketplace_visited',
      '/for-restaurants': 'for_restaurants_visited',
      '/pricing': 'pricing_viewed',
      '/partner/register': 'restaurant_registration_started'
    };
    const routeEvent = routeEvents[page];
    if (routeEvent) this.trackEvent(routeEvent, {}, page);
  }

  trackEvent(
    eventType: string,
    metadata: Record<string, string | number | boolean> = {},
    page = this.browser ? window.location.pathname : '/'
  ): void {
    if (!this.browser || window.navigator.doNotTrack === '1') return;
    if (!this.sessionId) this.sessionId = this.getSessionId();
    const safePage = page.split(/[?#]/, 1)[0].replace(/\/{2,}/g, '/').slice(0, 200) || '/';
    const event = { eventType, sessionId: this.sessionId, page: safePage, metadata };
    this.queue.push(event);
    if (this.queue.length > 500) this.queue.shift();
    this.pendingGoogleEvents.push({ name: eventType, parameters: { page_path: safePage, ...metadata } });
    if (this.pendingGoogleEvents.length > 100) this.pendingGoogleEvents.shift();
    this.flushGoogleEvents();
    if (this.queue.length >= 20) void this.flush();
    else if (!this.flushTimer) this.flushTimer = setTimeout(() => void this.flush(), 2500);
  }

  private getSessionId(): string {
    try {
      const key = 'kahbi.analytics-session';
      const stored = sessionStorage.getItem(key);
      if (stored && /^[a-f\d-]{32,36}$/i.test(stored)) return stored;
      const generated = crypto.randomUUID();
      sessionStorage.setItem(key, generated);
      return generated;
    } catch {
      return crypto.randomUUID();
    }
  }

  private loadGoogleAnalytics(measurementId: string): void {
    const target = this.initializeGtagQueue();
    const script = this.document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.onerror = () => console.warn('Google Analytics could not be loaded.');
    this.document.head.appendChild(script);
    target.gtag?.('js', new Date());
    target.gtag?.('config', measurementId, { send_page_view: false });
    this.flushGoogleEvents();
  }

  private loadGoogleTagManager(containerId: string, measurementId?: string): void {
    const target = this.initializeGtagQueue();

    if (!this.document.getElementById('kabhi-google-tag-manager')) {
      target.dataLayer?.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const script = this.document.createElement('script');
      script.id = 'kabhi-google-tag-manager';
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
      script.onerror = () => console.warn('Google Tag Manager could not be loaded.');
      this.document.head.appendChild(script);
    }

    target.gtag?.('js', new Date());
    if (measurementId) target.gtag?.('config', measurementId, { send_page_view: false });
    this.flushGoogleEvents();
  }

  private initializeGtagQueue(): AnalyticsWindow {
    const target = window as AnalyticsWindow;
    target.dataLayer = target.dataLayer || [];
    target.gtag = target.gtag || function () { target.dataLayer?.push(arguments); };
    return target;
  }

  private loadClarity(projectId: string): void {
    const target = window as AnalyticsWindow;
    target.clarity = target.clarity || Object.assign(
      (...args: unknown[]) => target.clarity?.q?.push(args),
      { q: [] as unknown[][] }
    );
    const script = this.document.createElement('script');
    script.async = true;
    script.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
    script.onerror = () => console.warn('Microsoft Clarity could not be loaded.');
    this.document.head.appendChild(script);
  }

  private flushGoogleEvents(): void {
    const target = window as AnalyticsWindow;
    if (!target.gtag) return;
    while (this.pendingGoogleEvents.length) {
      const event = this.pendingGoogleEvents.shift();
      if (event) target.gtag('event', event.name, event.parameters);
    }
  }

  private async flush(): Promise<void> {
    if (this.sending || !this.queue.length) return;
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = null;
    this.sending = true;
    const batch = this.queue.splice(0, 20);
    try {
      let token: string | null = null;
      try {
        token = localStorage.getItem('kahbi.session');
      } catch {
        token = null;
      }
      const response = await fetch(`${this.apiBaseUrl}/analytics/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ events: batch }),
        keepalive: true
      });
      if (!response.ok) throw new Error(`Analytics request returned ${response.status}.`);
      this.retryDelayMs = 2000;
      this.reportedFailure = false;
    } catch (error) {
      this.queue.unshift(...batch);
      if (!this.reportedFailure) {
        console.warn('Analytics events will be retried.', error);
        this.reportedFailure = true;
      }
      this.retryDelayMs = Math.min(this.retryDelayMs * 2, 60_000);
    } finally {
      this.sending = false;
      if (this.queue.length) this.flushTimer = setTimeout(() => void this.flush(), this.retryDelayMs);
    }
  }

  private flushBeacon(): void {
    if (!navigator.sendBeacon || !this.queue.length) return;
    while (this.queue.length) {
      const batch = this.queue.slice(0, 20);
      const body = new Blob([JSON.stringify({ events: batch })], { type: 'text/plain;charset=UTF-8' });
      if (!navigator.sendBeacon(`${this.apiBaseUrl}/analytics/events`, body)) return;
      this.queue.splice(0, batch.length);
    }
  }
}
