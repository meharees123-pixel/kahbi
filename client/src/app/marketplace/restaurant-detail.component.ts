import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { RestaurantDetail, MarketplaceApiService, PublicMenuItem, PublicRestaurant } from './marketplace-api.service';
import { MarketplaceSeoService } from './seo.service';
import { PublicFooterComponent, PublicHeaderComponent } from './public-site.components';
import { AnalyticsService } from '../analytics.service';

@Component({
  selector: 'kahbi-restaurant-detail',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe, NgIcon, RouterLink, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './restaurant-detail.component.html',
  styleUrl: './restaurant-detail.component.css'
})
export class RestaurantDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(MarketplaceApiService);
  private readonly seo = inject(MarketplaceSeoService);
  private readonly analytics = inject(AnalyticsService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  detail: RestaurantDetail | null = null;
  loading = true;
  failed = false;
  slug = '';

  get restaurant(): PublicRestaurant | null {
    return this.detail?.restaurant || null;
  }

  get items(): PublicMenuItem[] {
    return this.detail?.items || [];
  }

  ngOnInit(): void {
    this.slug = this.route.snapshot.paramMap.get('slug') || '';
    this.load();
  }

  load(): void {
    const id = this.slug.match(/([a-f\d]{24})$/i)?.[1];
    if (!id) {
      this.loading = false;
      this.failed = true;
      this.seo.update({ title: 'Restaurant listing | KABHI', description: 'Explore participating restaurant listings on KABHI.', path: `restaurant/${this.slug}` });
      return;
    }

    this.loading = true;
    this.failed = false;
    this.api.getRestaurant(id).subscribe({
      next: (detail) => {
        this.detail = detail;
        this.loading = false;
        this.changeDetector.markForCheck();
        this.analytics.trackEvent('restaurant_view', { restaurantId: detail.restaurant._id });
        this.analytics.trackEvent('restaurant_menu_open', { restaurantId: detail.restaurant._id });
        for (const item of detail.items) {
          this.analytics.trackEvent('menu_item_view', { restaurantId: detail.restaurant._id, menuItemId: item._id });
        }
        this.updateSeo(detail);
      },
      error: () => {
        this.failed = true;
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private updateSeo(detail: RestaurantDetail): void {
    const restaurant = detail.restaurant;
    const restaurantSlug = `${restaurant.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'restaurant'}-${restaurant._id}`;
    const path = `restaurant/${restaurantSlug}`;
    const title = `${restaurant.name} Restaurant in Qatar | KABHI`;
    const description = `Explore ${restaurant.name} on KABHI. Browse ${restaurant.cuisine.join(', ') || 'restaurant'} food and current menu listings in Qatar. Confirm prices and availability with the restaurant.`.slice(0, 160);
    const faqs = [
      { question: `What food does ${restaurant.name} serve?`, answer: restaurant.cuisine.length ? `${restaurant.name} is listed with ${restaurant.cuisine.join(', ')} cuisine. Restaurant listings and menu details may change.` : `Review ${restaurant.name}'s current menu listing for cuisine and dish details.` },
      { question: `Does ${restaurant.name} deliver to my location?`, answer: `${restaurant.name} manages its own service area and delivery. Check its current listing and ordering details for your address.` },
      { question: `What can I find on ${restaurant.name}'s menu?`, answer: detail.items.length ? `Current listing examples include ${detail.items.slice(0, 6).map((item) => item.name).join(', ')}. Menu items and availability can change.` : `No menu items are listed on this page right now. Check back later for updates from ${restaurant.name}.` }
    ];
    const schema = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Restaurant',
          '@id': `${this.seo.canonicalUrl(path)}#restaurant`,
          name: restaurant.name,
          url: this.seo.canonicalUrl(path),
          description: restaurant.description || undefined,
          servesCuisine: restaurant.cuisine.length ? restaurant.cuisine : undefined,
          address: restaurant.address ? { '@type': 'PostalAddress', streetAddress: restaurant.address, addressCountry: 'QA' } : undefined,
          hasMenu: detail.items.length ? {
            '@type': 'Menu',
            hasMenuItem: detail.items.slice(0, 12).map((item) => ({
              '@type': 'MenuItem',
              name: item.name,
              description: item.description || undefined,
              offers: { '@type': 'Offer', price: item.price, priceCurrency: item.currency || 'QAR' }
            }))
          } : undefined
        },
        this.seo.breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Restaurants', path: '/restaurants' }, { name: restaurant.name, path }]),
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((faq) => ({ '@type': 'Question', name: faq.question, acceptedAnswer: { '@type': 'Answer', text: faq.answer } }))
        }
      ]
    };
    this.seo.update({ title, description, keywords: [restaurant.name, `${restaurant.name} restaurant Qatar`, ...restaurant.cuisine.map((cuisine) => `${cuisine} food Qatar`), ...detail.items.slice(0, 8).map((item) => `${item.name} Qatar`)], path, schema });
  }
}
