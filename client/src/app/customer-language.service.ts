import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Inject, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MARKETPLACE_API_BASE_URL } from './marketplace/marketplace-api.service';

const UI_TEXTS = [
  'Home', 'Restaurants', 'Offers', 'AI Search', 'Partner With KABHI', 'Blog', 'Support', 'Sign in', 'Sign out',
  'Search', 'Search restaurants and dishes', 'Categories', 'Popular near you', 'View menu', 'View all',
  'Add to cart', 'Cart', 'Your cart', 'Continue shopping', 'Proceed to checkout', 'Checkout', 'Place order',
  'Delivery address', 'Payment method', 'Order summary', 'Subtotal', 'Delivery fee', 'Total', 'QAR',
  'Orders', 'Track order', 'Order history', 'Order status', 'Profile', 'Your Profile', 'Settings',
  'Save changes', 'Cancel', 'Close', 'Back', 'Next', 'Continue', 'Loading…', 'Please wait',
  'No results found', 'Try another search', 'Something went wrong. Please try again.', 'Required',
  'Notifications', 'Mark all as read', 'View all notifications', "You're all caught up.",
  'Ask KABHI', 'What are you craving?', 'Find food', 'Browse restaurants', 'Popular categories',
  'Breakfast', 'Lunch', 'Dinner', 'Dessert', 'Drinks', 'Vegetarian', 'Vegan',
  'Delivery', 'Pickup', 'Enter your address', 'Choose a delivery location', 'Confirm order',
  'Order placed', 'Restaurant is preparing your order', 'Your order is on its way', 'Delivered',
  'Terms', 'Privacy', 'Platform policies', 'About KABHI', 'Contact Us',
  'Language', 'English', 'Arabic', 'Hindi', 'Malayalam', 'Tamil', 'Urdu', 'Filipino', 'Nepali',
  'English (United States)', 'Arabic (Qatar)', 'Hindi (India)', 'Malayalam (India)', 'Tamil (India)',
  'Urdu (Pakistan)', 'Filipino (Philippines)', 'Nepali (Nepal)'
];
const UI_TEXT_SET = new Set(UI_TEXTS);

@Injectable({ providedIn: 'root' })
export class CustomerLanguageService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(MARKETPLACE_API_BASE_URL);
  private readonly originals = new WeakMap<Text, string>();
  private readonly browser: boolean;
  private readonly observer: MutationObserver | null;
  private translations = new Map<string, string>();
  private root: HTMLElement | null = null;
  private applying = false;
  private requestId = 0;

  constructor(@Inject(DOCUMENT) private readonly document: Document, @Inject(PLATFORM_ID) platformId: object) {
    this.browser = isPlatformBrowser(platformId);
    this.observer = this.browser && typeof MutationObserver !== 'undefined'
      ? new MutationObserver((records) => {
        if (this.applying) return;
        for (const record of records) {
          if (record.type === 'characterData' && record.target instanceof Text) this.translateNode(record.target);
          for (const node of Array.from(record.addedNodes)) this.translateTree(node);
        }
      })
      : null;
  }

  async apply(language: string): Promise<void> {
    if (!this.browser) return;
    const requestId = ++this.requestId;
    if (language === 'en') {
      this.translations.clear();
      this.setDocumentLanguage(language);
      this.translateTree(this.root);
      return;
    }
    try {
      const response = await firstValueFrom(this.http.post<{ translations: Record<string, string> }>(
        `${this.api}/translations`,
        { language, texts: UI_TEXTS }
      ));
      if (requestId !== this.requestId) return;
      this.translations = new Map(Object.entries(response.translations));
      this.setDocumentLanguage(language);
      this.translateTree(this.root);
    } catch (error) {
      if (requestId !== this.requestId) return;
      throw error;
    }
  }

  observeCustomerPortal(root: HTMLElement | null): void {
    if (!this.browser || !root) return;
    if (this.root !== root) {
      this.observer?.disconnect();
      this.root = root;
      this.observer?.observe(root, { subtree: true, childList: true, characterData: true });
    }
    this.translateTree(root);
  }

  private setDocumentLanguage(language: string): void {
    this.document.documentElement.lang = language;
    this.document.documentElement.dir = language === 'ar' || language === 'ur' ? 'rtl' : 'ltr';
  }

  private translateTree(root: Node | null): void {
    if (!root || !this.browser) return;
    if (root instanceof Text) {
      this.translateNode(root);
      return;
    }
    const walker = this.document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      this.translateNode(node as Text);
      node = walker.nextNode();
    }
  }

  private translateNode(node: Text): void {
    const parent = node.parentElement;
    if (!parent || parent.closest('[translate="no"],[data-translate="no"],.restaurant-name-row,.restaurant-card,.featured-restaurant-card,.search-suggestion,.menu-item,.food-card,app-food-card,.detail-identity,.menu-item-copy,.assistant-restaurant-card,.ai-search-restaurant-card,.notification-order-dialog')) return;
    const current = node.data;
    const trimmed = current.trim();
    const source = this.originals.get(node) || trimmed;
    if (!UI_TEXT_SET.has(source)) {
      this.originals.set(node, current);
      return;
    }
    this.originals.set(node, source);
    const replacement = this.translations.get(source) || source;
    if (replacement === source || current.trim() === replacement) return;
    const leading = current.match(/^\s*/)?.[0] || '';
    const trailing = current.match(/\s*$/)?.[0] || '';
    node.data = `${leading}${replacement}${trailing}`;
  }
}
