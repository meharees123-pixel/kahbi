import { Component } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'kahbi-public-header',
  standalone: true,
  imports: [NgIcon, RouterLink],
  template: `
    <header class="public-header">
      <a class="brand-mark" routerLink="/" aria-label="KABHI home"><span>k</span><b>KABHI</b></a>
      <nav aria-label="Main navigation">
        <a routerLink="/restaurants">Restaurants</a>
        <a routerLink="/search" [queryParams]="{ search: 'Current offers' }">Offers</a>
        <a routerLink="/chat">AI Search</a>
        <a routerLink="/marketplace">For Restaurants</a>
        <a routerLink="/blog">Blog</a>
        <a routerLink="/contact">Support</a>
        <a routerLink="/login/customer">Sign In</a>
      </nav>
      <div class="header-actions">
        <a class="button button-brand" routerLink="/">Order Food <ng-icon name="lucideArrowUpRight" aria-hidden="true" /></a>
      </div>
    </header>
  `,
  styleUrl: './public-site.css'
})
export class PublicHeaderComponent {}

@Component({
  selector: 'kahbi-public-footer',
  standalone: true,
  imports: [RouterLink],
  template: `
    <footer class="public-footer">
      <div class="footer-main">
        <div class="footer-brand">
          <a class="brand-mark" routerLink="/"><span>k</span><b>KABHI</b></a>
          <p>Food, your way.<br>AI-powered discovery for Qatar.</p>
        </div>
        <div><h2>Explore</h2><a routerLink="/restaurants">Restaurants</a><a routerLink="/cuisines">Cuisines</a><a routerLink="/locations">Locations</a><a routerLink="/blog">Journal</a></div>
        <div><h2>For partners</h2><a routerLink="/for-restaurants">Join KABHI</a><a routerLink="/pricing">Pricing</a><a routerLink="/partner">Restaurant login</a><a routerLink="/contact">Book a conversation</a></div>
        <div><h2>Help</h2><a routerLink="/marketplace-chat">KABHI guide</a><a routerLink="/faq">FAQs</a><a routerLink="/contact">Contact</a></div>
      </div>
      <div class="footer-bottom"><span>© {{ year }} KABHI. Made for Qatar.</span><span><a routerLink="/privacy">Privacy</a><a routerLink="/terms">Terms</a></span></div>
    </footer>
  `,
  styleUrl: './public-site.css'
})
export class PublicFooterComponent {
  readonly year = new Date().getFullYear();
}
