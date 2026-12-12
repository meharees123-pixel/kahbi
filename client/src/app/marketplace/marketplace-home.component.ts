import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { MarketplaceApiService, MarketplaceStats } from './marketplace-api.service';
import { MarketplaceSeoService } from './seo.service';
import { PublicFooterComponent, PublicHeaderComponent } from './public-site.components';
import { KabhiVisualizationComponent } from '../shared/kabhi-visualization.component';
import { CountUpDirective, MagneticCtaDirective, ScrollRevealDirective } from '../shared/premium-motion.directive';

@Component({
  selector: 'kahbi-marketplace-home',
  standalone: true,
  imports: [FormsModule, NgIcon, RouterLink, KabhiVisualizationComponent, CountUpDirective, MagneticCtaDirective, ScrollRevealDirective, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './marketplace-home.component.html',
  styleUrl: './marketplace-home.component.css'
})
export class MarketplaceHomeComponent implements OnInit {
  private readonly api = inject(MarketplaceApiService);
  private readonly seo = inject(MarketplaceSeoService);
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);

  searchText = '';
  stats: MarketplaceStats | null = null;
  statsUnavailable = false;
  readonly examples = ['Something spicy under QAR 25', 'Best biryani near me', 'Dinner for two, no fuss'];
  readonly capabilities = [
    { number: '01', icon: 'lucideSearch', title: 'Food-first AI search', text: 'Describe a craving, cuisine, dish, or budget in your own words.' },
    { number: '02', icon: 'lucideCompass', title: 'Restaurant discovery', text: 'Explore participating Qatar restaurants through the food they make.' },
    { number: '03', icon: 'lucideSparkles', title: 'Personal suggestions', text: 'Get a useful shortlist based on the meal you have in mind.' },
    { number: '04', icon: 'lucideUtensils', title: 'Made for restaurant growth', text: 'Help new customers discover your menu and what makes it yours.' }
  ];

  ngOnInit(): void {
    this.seo.update({
      title: "KABHI | Qatar's AI-Powered Food Marketplace",
      description: 'Discover restaurants, meals, and offers naturally with KABHI. Search by craving, cuisine, dish, or budget across Qatar.',
      keywords: ['food marketplace Qatar', 'AI food discovery', 'restaurants Qatar'],
      path: 'marketplace',
      schema: [this.seo.organizationSchema(), this.seo.websiteSchema(), this.seo.webApplicationSchema()]
    });
    this.api.getStats().subscribe({
      next: (stats) => {
        this.stats = stats;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.statsUnavailable = true;
        this.changeDetector.markForCheck();
      }
    });
  }

  search(query = this.searchText): void {
    const trimmed = query.trim();
    void this.router.navigate(['/restaurants'], trimmed ? { queryParams: { search: trimmed } } : undefined);
  }

  chooseExample(example: string): void {
    this.searchText = example;
    this.search(example);
  }
}
