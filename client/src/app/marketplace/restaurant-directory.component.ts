import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { PublicRestaurant, MarketplaceApiService } from './marketplace-api.service';
import { MarketplaceSeoService } from './seo.service';
import { PublicFooterComponent, PublicHeaderComponent } from './public-site.components';
import { cuisinePages, locationPages } from './public-content';
import { KabhiVisualizationComponent } from '../shared/kabhi-visualization.component';
import { ScrollRevealDirective } from '../shared/premium-motion.directive';

@Component({
  selector: 'kahbi-restaurant-directory',
  standalone: true,
  imports: [DecimalPipe, FormsModule, NgIcon, RouterLink, KabhiVisualizationComponent, ScrollRevealDirective, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './restaurant-directory.component.html',
  styleUrl: './restaurant-directory.component.css'
})
export class RestaurantDirectoryComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MarketplaceApiService);
  private readonly seo = inject(MarketplaceSeoService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  restaurants: PublicRestaurant[] = [];
  loading = true;
  failed = false;
  search = '';
  title = 'Explore restaurants in Qatar';
  intro = 'Discover participating restaurants by cuisine, dish, or craving.';
  pageType: 'restaurants' | 'cuisines' | 'locations' = 'restaurants';
  readonly cuisinePages = cuisinePages;
  readonly locationPages = locationPages;

  ngOnInit(): void {
    const path = this.route.snapshot.url.map((segment) => segment.path).join('/');
    this.pageType = path === 'cuisines' ? 'cuisines' : path === 'locations' ? 'locations' : 'restaurants';
    this.title = path === 'explore' ? 'Explore the KABHI marketplace' :
      path === 'marketplace' ? 'Find food that feels just right' :
      this.pageType === 'cuisines' ? 'Find a cuisine to love' :
      this.pageType === 'locations' ? 'Explore food across Qatar' : 'Restaurants in Qatar, discovered differently';
    this.intro = path === 'explore' || path === 'marketplace' ? 'Search participating restaurant listings in Qatar by restaurant, dish, cuisine, or craving.' :
      this.pageType === 'cuisines' ? 'From local favourites to global flavours, start with the food you love.' :
      this.pageType === 'locations' ? 'Explore participating restaurant listings and check service details for your area.' :
        'Search by craving, dish, cuisine, or budget. Browse participating restaurants across Qatar.';
    this.seo.update({
      title: `${this.title} | KABHI`,
      description: this.intro,
      keywords: ['restaurants Qatar', 'food discovery Qatar', 'KABHI marketplace'],
      path: path || 'restaurants',
      schema: [this.seo.breadcrumbSchema([{ name: 'Home', path: '/' }, { name: this.title, path }])]
    });
    this.route.queryParamMap.subscribe((params) => {
      this.search = (params.get('q') || params.get('search') || '').slice(0, 80);
      this.changeDetector.markForCheck();
      this.load();
    });
  }

  submitSearch(): void {
    const query = this.search.trim().slice(0, 80);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: query || null, search: null }
    });
  }

  load(): void {
    this.loading = true;
    this.failed = false;
    this.api.getRestaurants(this.search).subscribe({
      next: (result) => {
        this.restaurants = result.restaurants;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.failed = true;
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  restaurantPath(restaurant: PublicRestaurant): string {
    const slug = restaurant.name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'restaurant';
    return `/restaurant/${slug}-${restaurant._id}`;
  }
}
