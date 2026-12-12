import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MarketplaceApiService, PublicDishDetail } from './marketplace-api.service';
import { MarketplaceSeoService } from './seo.service';
import { PublicFooterComponent, PublicHeaderComponent } from './public-site.components';
import { AnalyticsService } from '../analytics.service';

@Component({
  selector: 'kahbi-dish-detail',
  standalone: true,
  imports: [DecimalPipe, RouterLink, PublicHeaderComponent, PublicFooterComponent],
  template: `
    <kahbi-public-header></kahbi-public-header>
    <main class="restaurant-detail">
      <section class="detail-hero">
        <p class="eyebrow">KABHI MENU LISTING</p>
        <h1>{{ detail?.item?.name || 'Menu item listing' }}</h1>
        <p>{{ detail ? detail.item.description || 'Review the restaurant listing for current menu and availability details.' : 'Menu item details are temporarily unavailable.' }}</p>
        @if (detail) {
          <a class="button button-brand" routerLink="/">Continue to ordering <span aria-hidden="true">↗</span></a>
        }
      </section>
      <section class="detail-content">
        @if (loading) {
          <p role="status">Loading menu details…</p>
        } @else if (failed || !detail) {
          <div class="detail-empty"><h2>Menu item details are temporarily unavailable.</h2><p>Please try again shortly, or browse <a routerLink="/restaurants">restaurant listings</a>.</p></div>
        } @else {
          <nav class="detail-breadcrumbs" aria-label="Breadcrumb">
            <a routerLink="/">Home</a><span>/</span><a routerLink="/restaurants">Restaurants</a><span>/</span>
            <a [routerLink]="restaurantPath()">{{ detail.restaurant.name }}</a><span>/</span><span aria-current="page">{{ detail.item.name }}</span>
          </nav>
          <div class="detail-meta">
            <span>{{ detail.restaurant.name }}</span><span>{{ detail.item.category }}</span>
            @for (cuisine of detail.restaurant.cuisine; track cuisine) { <span>{{ cuisine }}</span> }
            <span>{{ detail.item.availability === 'AVAILABLE' ? 'Listed available' : 'Availability varies' }}</span>
          </div>
          <article class="dish-copy">
            <h2>Menu details</h2>
            @if (detail.item.description) { <p>{{ detail.item.description }}</p> }
            <p>Listed price: <strong>{{ detail.item.currency || 'QAR' }} {{ listedPrice() | number:'1.2-2' }}</strong>. Prices and availability are managed by the restaurant and may change.</p>
            <p>For current menu details, visit <a [routerLink]="restaurantPath()">{{ detail.restaurant.name }}</a>. Restaurants handle preparation and delivery directly.</p>
            <a class="button button-brand" routerLink="/">Continue to ordering <span aria-hidden="true">↗</span></a>
          </article>
          <section class="dish-faq">
            <h2>Menu item FAQs</h2>
            <details><summary>Is {{ detail.item.name }} listed by {{ detail.restaurant.name }}?</summary><p>{{ detail.item.availability === 'AVAILABLE' ? 'It is currently marked as available in the restaurant menu listing. Availability can change; confirm the latest details before ordering.' : 'It appears in the restaurant menu listing, but is not currently marked available. Check with the restaurant for updates.' }}</p></details>
            <details><summary>Does {{ detail.restaurant.name }} deliver {{ detail.item.name }}?</summary><p>Delivery depends on the restaurant’s service area and current availability. Check its listing and ordering details for your address.</p></details>
            <details><summary>How can I ask about ingredients or allergens?</summary><p>Menu information is supplied by the restaurant. Contact the restaurant directly about ingredients, allergens, or dietary requirements.</p></details>
          </section>
          <p class="detail-disclaimer">Ordering, payment, food preparation, and delivery are handled through the separate ordering experience and by the restaurant.</p>
        }
      </section>
    </main>
    <kahbi-public-footer></kahbi-public-footer>
  `,
  styles: [`
    :host{display:block;background:#f7f6f3;color:#17171b}
    .detail-hero{padding:clamp(54px,9vw,110px) max(22px,calc((100% - 1120px)/2));background:linear-gradient(135deg,#17181d,#27202a);color:#fff}
    .detail-hero .eyebrow{color:#ffad84;font-size:10px;font-weight:800;letter-spacing:.16em}
    .detail-hero h1{max-width:820px;margin:18px 0;font-size:clamp(38px,6vw,68px);letter-spacing:-.06em;line-height:1.04}
    .detail-hero>p:not(.eyebrow){max-width:680px;color:#c3c0c8;line-height:1.7}
    .detail-content{max-width:1120px;margin:auto;padding:44px 22px 90px}
    .detail-breadcrumbs,.detail-meta{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:24px;color:#746f76;font-size:13px}
    .detail-breadcrumbs a,.dish-copy a{color:#8f2948;text-decoration:underline;text-underline-offset:3px}
    .detail-meta span{padding:7px 10px;border:1px solid #e8e3df;border-radius:20px;background:#fff}
    .dish-copy,.dish-faq,.detail-empty{max-width:780px;padding:24px;border:1px solid #e8e3df;border-radius:12px;background:#fff}
    .dish-copy h2,.dish-faq h2{font-size:25px;letter-spacing:-.03em}
    .dish-copy p,.dish-faq p,.detail-empty p,.detail-disclaimer{color:#6e6970;line-height:1.7}
    .dish-faq{margin-top:22px}
    .dish-faq details{padding:14px 0;border-top:1px solid #eeece8}
    .dish-faq summary{font-weight:650;cursor:pointer}
    .detail-disclaimer{margin-top:20px;font-size:13px}
    .button{display:inline-flex;min-height:44px;align-items:center;gap:8px;padding:0 16px;border-radius:9px;background:#8f2143;color:#fff;text-decoration:none}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;transition-duration:.01ms!important}}
  `]
})
export class DishDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(MarketplaceApiService);
  private readonly seo = inject(MarketplaceSeoService);
  private readonly analytics = inject(AnalyticsService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  detail: PublicDishDetail | null = null;
  loading = true;
  failed = false;
  private slug = '';

  ngOnInit(): void {
    this.slug = this.route.snapshot.paramMap.get('slug') || '';
    const ids = this.slug.match(/-([a-f\d]{24})-([a-f\d]{24})$/i);
    if (!ids) {
      this.loading = false;
      this.failed = true;
      this.seo.update({ title: 'Menu item listing | KABHI', description: 'Explore current restaurant menu listings on KABHI.', path: `dish/${this.slug}` });
      return;
    }

    this.api.getDish(ids[1], ids[2]).subscribe({
      next: (detail) => {
        this.detail = detail;
        this.loading = false;
        this.changeDetector.markForCheck();
        this.analytics.trackEvent('restaurant_view', { restaurantId: detail.restaurant._id });
        this.analytics.trackEvent('restaurant_menu_open', { restaurantId: detail.restaurant._id });
        this.analytics.trackEvent('menu_item_view', { restaurantId: detail.restaurant._id, menuItemId: detail.item._id });
        this.updateSeo(detail);
      },
      error: () => {
        this.failed = true;
        this.loading = false;
        this.changeDetector.markForCheck();
        this.seo.update({ title: 'Menu item listing | KABHI', description: 'Menu item details are temporarily unavailable.', path: `dish/${this.slug}` });
      }
    });
  }

  restaurantPath(): string {
    if (!this.detail) return '/restaurants';
    const slug = this.detail.restaurant.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'restaurant';
    return `/restaurant/${slug}-${this.detail.restaurant._id}`;
  }

  listedPrice(): number {
    if (!this.detail) return 0;
    const { item } = this.detail;
    return typeof item.discountPrice === 'number' && item.discountPrice < item.price ? item.discountPrice : item.price;
  }

  private updateSeo(detail: PublicDishDetail): void {
    const { item, restaurant } = detail;
    const path = `dish/${item.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'dish'}-${restaurant._id}-${item._id}`;
    const description = `Explore ${item.name} on ${restaurant.name}'s KABHI menu in Qatar. Check listed price, current availability, and restaurant details before ordering.`.slice(0, 160);
    const faqs = [
      { question: `Is ${item.name} listed by ${restaurant.name}?`, answer: `${item.name} is listed on ${restaurant.name}'s menu. Availability can change; confirm the latest details before ordering.` },
      { question: `Does ${restaurant.name} deliver ${item.name}?`, answer: `Delivery depends on ${restaurant.name}'s service area and current availability. Check its listing and ordering details for your address.` },
      { question: `How can I ask about ${item.name}'s ingredients?`, answer: `Menu information is supplied by ${restaurant.name}. Contact the restaurant directly about ingredients, allergens, or dietary requirements.` }
    ];
    this.seo.update({
      title: `${item.name} at ${restaurant.name} in Qatar | KABHI`,
      description,
      keywords: [item.name, `${item.name} Qatar`, `${item.name} ${restaurant.name}`, `${restaurant.name} menu`, ...restaurant.cuisine.map((cuisine) => `${item.name} ${cuisine}`)],
      path,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'MenuItem',
            name: item.name,
            description: item.description || undefined,
            offers: {
              '@type': 'Offer',
              price: this.listedPrice(),
              priceCurrency: item.currency || 'QAR',
              availability: item.availability === 'AVAILABLE' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
              seller: { '@type': 'Restaurant', name: restaurant.name, url: this.seo.canonicalUrl(this.restaurantPath()) }
            }
          },
          this.seo.breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Restaurants', path: '/restaurants' },
            { name: restaurant.name, path: this.restaurantPath() },
            { name: item.name, path }
          ]),
          {
            '@type': 'FAQPage',
            mainEntity: faqs.map((faq) => ({ '@type': 'Question', name: faq.question, acceptedAnswer: { '@type': 'Answer', text: faq.answer } }))
          }
        ]
      }
    });
  }
}
