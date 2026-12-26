import { HttpClient, HttpParams } from '@angular/common/http';
import { Inject, Injectable, InjectionToken, inject, isDevMode } from '@angular/core';
import { Observable, shareReplay, timeout } from 'rxjs';

export const MARKETPLACE_API_BASE_URL = new InjectionToken<string>('MARKETPLACE_API_BASE_URL', {
  factory: () => {
    if (typeof window === 'undefined' || !isDevMode()) return '/api';
    const hostname = window.location.hostname;
    return hostname === 'localhost' || hostname === '127.0.0.1'
      ? `http://${hostname}:3000/api`
      : '/api';
  }
});

export interface PublicRestaurant {
  _id: string;
  name: string;
  hotelName?: string;
  cuisine: string[];
  description: string;
  address: string;
  availability: string;
  category: string;
  preparationMinutes?: number;
  minOrder?: number;
  ratingAverage: number;
  ratingCount: number;
}

export interface PublicMenuItem {
  _id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  discountPrice?: number | null;
  currency?: string;
  availability: string;
}

export interface MarketplaceStats {
  restaurantCount: number;
  dishCount: number;
  reviewCount: number;
  averageRating: number | null;
}

export interface RestaurantDetail {
  restaurant: PublicRestaurant;
  items: PublicMenuItem[];
}

export interface PublicDishDetail {
  restaurant: PublicRestaurant;
  item: PublicMenuItem;
}

export interface MarketplaceChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface MarketplaceChatSource {
  title: string;
  href: string;
}

@Injectable({ providedIn: 'root' })
export class MarketplaceApiService {
  private readonly http = inject(HttpClient);
  private brandLogoRequest: Observable<{ logoData: string }> | null = null;

  constructor(@Inject(MARKETPLACE_API_BASE_URL) private readonly apiBaseUrl: string) {}

  getRestaurants(search = ''): Observable<{ restaurants: PublicRestaurant[] }> {
    let params = new HttpParams().set('source', 'marketing');
    const query = search.trim().slice(0, 80);
    if (query) params = params.set('search', query);
    return this.http.get<{ restaurants: PublicRestaurant[] }>(`${this.apiBaseUrl}/restaurants`, { params })
      .pipe(timeout({ first: 5000 }));
  }

  getStats(): Observable<MarketplaceStats> {
    return this.http.get<MarketplaceStats>(`${this.apiBaseUrl}/public/marketplace/stats`)
      .pipe(timeout({ first: 5000 }));
  }

  getBrandLogo(): Observable<{ logoData: string }> {
    if (!this.brandLogoRequest) {
      this.brandLogoRequest = this.http.get<{ logoData: string }>(`${this.apiBaseUrl}/brand`)
        .pipe(timeout({ first: 5000 }), shareReplay({ bufferSize: 1, refCount: false }));
    }
    return this.brandLogoRequest;
  }

  getRestaurant(id: string): Observable<RestaurantDetail> {
    return this.http.get<RestaurantDetail>(`${this.apiBaseUrl}/public/seo/restaurants/${encodeURIComponent(id)}`)
      .pipe(timeout({ first: 5000 }));
  }

  getDish(restaurantId: string, itemId: string): Observable<PublicDishDetail> {
    return this.http.get<PublicDishDetail>(
      `${this.apiBaseUrl}/public/seo/dishes/${encodeURIComponent(restaurantId)}/${encodeURIComponent(itemId)}`
    ).pipe(timeout({ first: 5000 }));
  }

  sendMarketplaceChat(messages: MarketplaceChatMessage[]): Observable<{ reply: string; sources: MarketplaceChatSource[] }> {
    return this.http.post<{ reply: string; sources: MarketplaceChatSource[] }>(
      `${this.apiBaseUrl}/public/marketplace-chat`,
      { messages }
    );
  }

  searchMarketplaceFaq(query: string): Observable<{ results: { title: string; href: string; excerpt: string }[] }> {
    const params = new HttpParams().set('q', query.trim());
    return this.http.get<{ results: { title: string; href: string; excerpt: string }[] }>(
      `${this.apiBaseUrl}/public/marketplace-chat/search`,
      { params }
    );
  }

  submitLead(data: Record<string, string>): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>(`${this.apiBaseUrl}/public/marketplace-leads`, data);
  }

  submitPrivacyRequest(data: {
    requestType: string;
    name: string;
    email: string;
    phone: string;
    accountPhone: string;
    details: string;
    verificationAcknowledged: boolean;
  }): Observable<{ ok: boolean; requestId: string }> {
    return this.http.post<{ ok: boolean; requestId: string }>(`${this.apiBaseUrl}/public/privacy-requests`, data);
  }
}
