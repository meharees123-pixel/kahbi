import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MarketplaceSeoService } from '../marketplace/seo.service';
import { PublicFooterComponent, PublicHeaderComponent } from '../marketplace/public-site.components';
import { MarketplaceApiService, PublicRestaurant } from '../marketplace/marketplace-api.service';
import { blogArticles } from '../marketplace/public-content';
import { PointerGlowDirective, ScrollRevealDirective } from '../shared/premium-motion.directive';

@Component({
  selector: 'kahbi-blog-page',
  standalone: true,
  imports: [NgIcon, RouterLink, PointerGlowDirective, ScrollRevealDirective, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './blog-page.component.html',
  styleUrl: './blog-page.component.css'
})
export class BlogPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(MarketplaceSeoService);
  private readonly api = inject(MarketplaceApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly articles = blogArticles;
  article = blogArticles[0];
  relatedRestaurants: PublicRestaurant[] = [];
  relatedRestaurantsLoading = false;
  relatedRestaurantsError = false;
  isIndex = true;
  notFound = false;

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug');
    this.isIndex = !slug;
    if (slug) {
      const article = blogArticles.find((item) => item.slug === slug);
      if (!article) {
        this.notFound = true;
        this.seo.update({ title: 'Article not found | KABHI Journal', description: 'This KABHI Journal article could not be found.', path: `blog/${slug}` });
        return;
      }
      this.article = article;
      this.loadRelatedRestaurants(article.relatedRestaurantQuery);
      this.seo.update({
        title: `${article.title} | KABHI Journal`,
        description: article.description,
        keywords: [article.category, 'Qatar food', 'KABHI'],
        path: `blog/${article.slug}`,
        schema: [
          { '@context': 'https://schema.org', '@type': 'Article', headline: article.title, description: article.description, author: { '@type': 'Organization', name: 'KABHI' }, publisher: this.seo.organizationSchema(), mainEntityOfPage: this.seo.canonicalUrl(`blog/${article.slug}`) },
          this.seo.breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Journal', path: '/blog' }, { name: article.title, path: `blog/${article.slug}` }])
        ]
      });
    } else {
      this.seo.update({
        title: 'KABHI Journal | Food, restaurants and AI in Qatar',
        description: 'Food guides, restaurant discovery advice, Qatar food culture, and ideas at the intersection of AI and food.',
        keywords: ['Qatar food guide', 'restaurant guide Qatar', 'AI food discovery'],
        path: 'blog',
        schema: this.seo.breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Journal', path: '/blog' }])
      });
    }
  }

  readingMinutes(article: typeof blogArticles[number]): number {
    const text = [
      article.intro,
      ...article.sections.flatMap((section) => [section.heading, ...(section.paragraphs || []), ...(section.bullets || [])])
    ].join(' ');
    return Math.max(1, Math.ceil(text.trim().split(/\s+/).length / 200));
  }

  setFallbackImage(event: Event): void {
    const image = event.currentTarget;
    if (!(image instanceof HTMLImageElement) || image.dataset['fallbackApplied']) return;
    image.dataset['fallbackApplied'] = 'true';
    image.src = '/assets/kabhi-ai-food-fallback.svg';
    image.alt = 'KABHI AI food discovery illustration.';
  }

  restaurantPath(restaurant: PublicRestaurant): string {
    const name = restaurant.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'restaurant';
    return `/restaurant/${name}-${restaurant._id}`;
  }

  private loadRelatedRestaurants(query: string): void {
    this.relatedRestaurantsLoading = true;
    this.relatedRestaurantsError = false;
    this.api.getRestaurants(query).subscribe({
      next: (result) => {
        this.relatedRestaurants = result.restaurants.slice(0, 3);
        this.relatedRestaurantsLoading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.relatedRestaurantsError = true;
        this.relatedRestaurantsLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }
}
