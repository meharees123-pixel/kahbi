import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MarketplaceApiService, PublicRestaurant } from '../marketplace/marketplace-api.service';
import { PublicFooterComponent, PublicHeaderComponent } from '../marketplace/public-site.components';
import { cuisinePages, locationPages, PublicSeoPage, publicSeoPages } from '../marketplace/public-content';
import { MarketplaceSeoService } from '../marketplace/seo.service';
import { KabhiVisualizationComponent } from '../shared/kabhi-visualization.component';
import { MagneticCtaDirective, ScrollRevealDirective } from '../shared/premium-motion.directive';
import { AnalyticsService } from '../analytics.service';

@Component({
  selector: 'kahbi-seo-page',
  standalone: true,
  imports: [FormsModule, NgIcon, RouterLink, KabhiVisualizationComponent, MagneticCtaDirective, ScrollRevealDirective, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './seo-page.component.html',
  styleUrl: './seo-page.component.css'
})
export class SeoPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(MarketplaceSeoService);
  private readonly api = inject(MarketplaceApiService);
  private readonly analytics = inject(AnalyticsService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  page: PublicSeoPage | null = null;
  path = '';
  notFound = false;
  relatedRestaurants: PublicRestaurant[] = [];
  readonly cuisinePages = cuisinePages;
  readonly locationPages = locationPages;
  readonly partnerFeatures = [
    {
      icon: 'lucideUtensils',
      kicker: 'AI MENU OPTIMIZATION',
      title: 'Make every dish easier to understand.',
      description: 'Clear names, useful descriptions, and well-organized categories help customers explore your menu with confidence.',
      points: ['Dish names and descriptions', 'Consistent menu categories'],
      image: '/assets/banners/qatars-local-table.webp',
      imageAlt: 'A richly prepared rice dish presented on a restaurant table.',
      visualLabels: ['DISH CLARITY', 'MENU SIGNALS', 'CATEGORY MATCH']
    },
    {
      icon: 'lucideUsers',
      kicker: 'AI CUSTOMER INSIGHTS',
      title: 'Understand what guests are looking for.',
      description: 'Explore the questions and food preferences that can help shape a more useful menu and a stronger restaurant story.',
      points: ['Customer discovery patterns', 'Ideas for menu refinement'],
      image: '/assets/banners/direct-from-restaurants.webp',
      imageAlt: 'A contemporary restaurant dining room, ready for guests.',
      visualLabels: ['GUEST INTEREST', 'FOOD PREFERENCES', 'LOCAL DISCOVERY']
    },
    {
      icon: 'lucideSearch',
      kicker: 'AI SEARCH VISIBILITY',
      title: 'Connect the right words to your food.',
      description: 'Accurate cuisine, dish, and menu details make it easier for food-first search to understand what your kitchen offers.',
      points: ['Cuisine and dish discovery', 'Accurate restaurant details'],
      image: '/assets/banners/weekend-family-deals.webp',
      imageAlt: 'A generous shared restaurant meal with colorful sides.',
      visualLabels: ['CUISINE', 'DISH', 'CRAVING']
    },
    {
      icon: 'lucideBrainCircuit',
      kicker: 'AI ORDERING INTELLIGENCE',
      title: 'Turn food intent into useful choices.',
      description: 'Help customers move from a craving to relevant restaurant options, while your team stays in control of preparation and delivery.',
      points: ['Relevant restaurant discovery', 'Restaurant-led fulfilment'],
      image: '/assets/banners/fresh-breakfast.webp',
      imageAlt: 'A freshly prepared breakfast served with toast and greens.',
      visualLabels: ['CUSTOMER INTENT', 'RELEVANT OPTIONS', 'YOUR RESTAURANT']
    },
    {
      icon: 'lucideChartNoAxesCombined',
      kicker: 'AI RESTAURANT ANALYTICS',
      title: 'See discovery as a starting point.',
      description: 'Bring menu quality and customer interest into view to support considered decisions about what to improve next.',
      points: ['Menu and discovery context', 'Practical optimization ideas'],
      image: '/assets/banners/direct-from-restaurants.webp',
      imageAlt: 'A warmly lit dining space with restaurant tables set for service.',
      visualLabels: ['MENU QUALITY', 'DISCOVERY CONTEXT', 'NEXT BEST STEP']
    }
  ];
  faqQuery = '';
  faqResults: { title: string; href: string; excerpt: string }[] = [];
  faqSearchStatus = '';
  faqSearching = false;
  readonly faqGroups = [
    { heading: 'About KABHI', items: [['What is KABHI?', 'KABHI is a Qatar-focused food marketplace that helps customers discover local restaurants and gives restaurant partners a way to reach more people.'], ['Where is KABHI available?', 'KABHI focuses on Qatar. Restaurant listings, service areas, and availability depend on participating restaurants.']] },
    { heading: 'For customers', items: [['How do I find food on KABHI?', 'Search for a dish, cuisine, craving, or budget. KABHI’s AI-assisted discovery can help you explore relevant restaurant and menu options.'], ['How do I place an order?', 'Open the separate ordering experience, choose from participating restaurants, and follow the ordering steps there. This website and support guide do not place orders.'], ['Can the support chatbot track my order?', 'No. This marketplace support guide cannot access live orders, carts, or customer accounts. Contact the restaurant handling your order.']] },
    { heading: 'For restaurants', items: [['How can my restaurant join KABHI?', 'Start a partner inquiry or registration and our team will explain onboarding requirements and next steps.'], ['What commission does KABHI charge?', 'Current commercial terms, including any commissions and fees, are shared directly during partner discussions. Ask for current written terms before onboarding.'], ['Does KABHI deliver orders?', 'Restaurants prepare orders and arrange delivery directly. KABHI connects customers with restaurants and does not dispatch couriers.']] },
    { heading: 'AI and marketplace', items: [['What can KABHI AI help me find?', 'Search by food name, cuisine, craving, or budget. Suggestions depend on current marketplace and restaurant information.'], ['Can the support chatbot change menus or orders?', 'No. It answers general KABHI questions and cannot change menus, modify carts, place orders, or access customer order records.']] },
    { heading: 'Payments and delivery', items: [['Which payment methods are available?', 'Payment methods can vary. Check the separate ordering experience and restaurant checkout details for the options available to you.'], ['How long does delivery take?', 'Delivery estimates and service areas are managed by each restaurant and may vary by location and demand.']]
    }
  ];

  lead = { name: '', email: '', phone: '', leadType: 'Restaurant', businessType: '', message: '', website: '' };
  leadState: 'idle' | 'sending' | 'sent' | 'error' = 'idle';

  ngOnInit(): void {
    const segments = this.route.snapshot.url.map((segment) => segment.path);
    this.path = segments.join('/');
    const routeSlug = this.route.snapshot.data['seoSlug'] as string | undefined;
    const slug = routeSlug || segments.at(-1) || '';
    this.page = publicSeoPages.find((candidate) => candidate.slug === slug) || this.dynamicPage(segments);
    if (!this.page) {
      this.notFound = true;
      this.seo.update({ title: 'Page not found | KABHI', description: 'This KABHI marketplace page could not be found.', path: this.path });
      return;
    }

    const schemaFaqs = this.path === 'faq'
      ? this.faqGroups.flatMap((group) => group.items)
      : this.page.faqs;
    const faqs = schemaFaqs.map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer }
    }));
    this.seo.update({
      title: `${this.page.title} | KABHI`,
      description: this.page.description,
      keywords: this.page.keywords,
      path: this.path,
      schema: [
        this.seo.breadcrumbSchema([{ name: 'Home', path: '/' }, { name: this.page.title, path: this.path }]),
        ...(faqs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs }] : [])
      ]
    });

    if (this.path.startsWith('cuisine/') || this.path.startsWith('location/')) {
      const filter = this.path.startsWith('cuisine/') ? this.page.title.split(' in ')[0] : this.page.title.replace('Food Delivery in ', '');
      this.api.getRestaurants(filter).subscribe({
        next: (result) => {
          this.relatedRestaurants = result.restaurants.slice(0, 6);
          this.changeDetector.markForCheck();
        },
        error: () => {
          this.relatedRestaurants = [];
          this.changeDetector.markForCheck();
        }
      });
    }
  }

  private dynamicPage(segments: string[]): PublicSeoPage | null {
    if (segments.length < 2) return null;
    const [type, slug] = segments;
    if (type === 'cuisine') {
      const cuisine = cuisinePages.find((item) => item.slug === slug);
      if (!cuisine) return null;
      return {
        slug: `cuisine/${slug}`,
        title: `${cuisine.name} Food in Qatar`,
        description: cuisine.description,
        keywords: [`${cuisine.name} food Qatar`, `${cuisine.name} restaurants Qatar`, 'KABHI food marketplace'],
        intro: `Explore ${cuisine.name.toLowerCase()} restaurants and menu listings across Qatar. Search by a favourite dish or browse participating restaurants to see what is currently available.`,
        sections: [
          { heading: `Discover ${cuisine.name.toLowerCase()} dishes`, text: `Search for ${cuisine.dishes.join(', ')} and other dishes in current restaurant listings. Menu details, prices, and availability are managed by each restaurant.` },
          { heading: 'Compare participating restaurants', text: 'Review restaurant profiles and current menus before choosing. Confirm ingredients, allergens, and delivery coverage directly with the restaurant.' }
        ],
        faqs: [
          [`How can I find ${cuisine.name.toLowerCase()} food in Qatar?`, `Search KABHI listings by cuisine or dish and review current restaurant menus.`],
          [`Are all ${cuisine.name.toLowerCase()} dishes available for delivery?`, 'No. Availability and delivery coverage depend on each restaurant and your address.']
        ]
      };
    }
    if (type === 'location') {
      const location = locationPages.find((item) => item.slug === slug);
      if (!location) return null;
      return {
        slug: `location/${slug}`,
        title: location.title,
        description: location.description,
        keywords: [`food delivery ${location.name}`, `restaurants ${location.name}`, 'food delivery Qatar'],
        intro: `${location.description} Search by dish, cuisine, or craving, then confirm service coverage for your address with the restaurant.`,
        sections: [
          { heading: `Explore restaurants in ${location.name}`, text: `Browse participating restaurant listings and search for the meal you want. Service areas vary between restaurants and may not cover every address in ${location.name}.` },
          { heading: 'Check current service details', text: 'Restaurants manage their own menus, prices, opening times, and delivery arrangements. Confirm the latest details before ordering.' }
        ],
        faqs: [
          [`Do restaurants deliver everywhere in ${location.name}?`, 'No. Each restaurant sets its own service area, which can vary by address.'],
          [`How do I find food in ${location.name}?`, 'Explore participating restaurant listings and search by cuisine, dish, craving, or budget.']
        ]
      };
    }
    return null;
  }

  restaurantPath(restaurant: PublicRestaurant): string {
    const name = restaurant.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'restaurant';
    return `/restaurant/${name}-${restaurant._id}`;
  }

  submitLead(): void {
    this.leadState = 'sending';
    this.api.submitLead(this.lead).subscribe({
      next: () => {
        this.leadState = 'sent';
        this.changeDetector.markForCheck();
        this.analytics.trackEvent('contact_sales_clicked', { source: this.path });
      },
      error: () => {
        this.leadState = 'error';
        this.changeDetector.markForCheck();
      }
    });
  }

  setFallbackImage(event: Event): void {
    const image = event.currentTarget;
    if (!(image instanceof HTMLImageElement) || image.dataset['fallbackApplied']) return;
    image.dataset['fallbackApplied'] = 'true';
    image.src = '/assets/kabhi-ai-food-fallback.svg';
    image.alt = 'KABHI AI food discovery illustration.';
  }

  searchFaq(): void {
    const query = this.faqQuery.trim();
    if (query.length < 2) {
      this.faqSearchStatus = 'Enter at least two characters to search.';
      this.faqResults = [];
      return;
    }

    this.faqSearching = true;
    this.faqSearchStatus = '';
    this.faqResults = [];
    this.api.searchMarketplaceFaq(query).subscribe({
      next: (response) => {
        this.faqResults = response.results;
        this.faqSearchStatus = response.results.length ? '' : 'No close matches yet. Try another question or contact our team.';
        this.faqSearching = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.faqSearchStatus = 'FAQ search is temporarily unavailable. Please try again or contact our team.';
        this.faqSearching = false;
        this.changeDetector.markForCheck();
      }
    });
  }
}
