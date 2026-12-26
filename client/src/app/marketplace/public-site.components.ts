import { AsyncPipe } from '@angular/common';
import { Component, EventEmitter, HostBinding, Input, Output, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarketplaceApiService } from './marketplace-api.service';
import { catchError, map, of } from 'rxjs';

@Component({
  selector: 'kahbi-brand',
  standalone: true,
  imports: [AsyncPipe, RouterLink],
  template: `
    <a class="kabhi-brand-link" [routerLink]="destination" aria-label="KABHI home">
      @if (logoSrc) {
        <img class="kabhi-brand-image" [src]="logoSrc" alt="KABHI">
      } @else if (sharedLogo$ | async; as sharedLogo) {
        <img class="kabhi-brand-image" [src]="sharedLogo" alt="KABHI">
      } @else {
        <img class="kabhi-brand-mark" src="/assets/kabhi-logo.svg" alt=""><b>KABHI</b>
      }
    </a>
  `,
  styles: [`
    :host { display: inline-flex; }
    .kabhi-brand-link {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: inherit;
      font: 700 15px var(--k-font, Inter, sans-serif);
      letter-spacing: .2em;
      text-decoration: none;
    }
    .kabhi-brand-symbol,
    .kabhi-brand-mark,
    .kabhi-brand-image {
      display: grid;
      width: 34px;
      height: 34px;
      flex: 0 0 34px;
      place-items: center;
      border-radius: 11px 11px 11px 3px;
      object-fit: cover;
    }
    .kabhi-brand-mark {
      border-radius: 8px;
    }
    .kabhi-brand-image {
      width: auto;
      max-width: 168px;
      height: auto;
      max-height: 43px;
      object-fit: contain;
      border-radius: 0;
    }
    .kabhi-brand-symbol {
      background: var(--k-plum, #111827);
      box-shadow: 0 6px 18px rgb(17 24 39 / 18%);
      color: var(--k-gold, #e9c56b);
      font: italic 22px Georgia, serif;
      letter-spacing: 0;
    }
  `]
})
export class KabhiBrandComponent {
  private readonly api = inject(MarketplaceApiService);

  @Input() logoSrc: string | null = null;
  @Input() destination = '/';

  readonly sharedLogo$ = this.api.getBrandLogo().pipe(
    map(({ logoData }) => logoData || null),
    catchError((error: unknown) => {
      console.error('KABHI brand logo could not be loaded; using the local logo.', error);
      return of(null);
    })
  );
}

@Component({
  selector: 'kahbi-public-header',
  standalone: true,
  imports: [KabhiBrandComponent, RouterLink],
  template: `
    <header class="public-header" [class.menu-open]="menuOpen">
      <kahbi-brand [logoSrc]="logoSrc"></kahbi-brand>
      <nav id="public-navigation" aria-label="Main navigation">
        <a routerLink="/restaurants" (click)="closeMenu()">Restaurants</a>
        <a routerLink="/search" [queryParams]="{ search: 'Current offers' }" (click)="closeMenu()">Offers</a>
        <a routerLink="/chat" (click)="closeMenu()">AI Search</a>
        <a routerLink="/for-restaurants" (click)="closeMenu()">Partner With KABHI</a>
        <a routerLink="/partner/register" (click)="closeMenu()">Register a restaurant</a>
        <a routerLink="/blog" (click)="closeMenu()">Blog</a>
        <a routerLink="/marketplace-chat" (click)="closeMenu()">Support</a>
        @if (signedIn) {
          <button type="button" (click)="signOut.emit(); closeMenu()">Sign out</button>
        } @else {
          <a routerLink="/login/customer" (click)="closeMenu()">Sign in</a>
        }
        <label class="language-picker">
          <span>Language</span>
          <select [value]="language" aria-label="Select language" (change)="languageChange.emit($any($event.target).value)">
            <option value="en">🇺🇸 English</option>
            <option value="ar">🇶🇦 Arabic</option>
            <option value="hi">🇮🇳 Hindi</option>
            <option value="ml">🇮🇳 Malayalam</option>
            <option value="ta">🇮🇳 Tamil</option>
            <option value="ur">🇵🇰 Urdu</option>
            <option value="fil">🇵🇭 Filipino</option>
            <option value="ne">🇳🇵 Nepali</option>
          </select>
        </label>
      </nav>
      <div class="header-actions">
        <ng-content select="[kahbi-header-actions]"></ng-content>
        <button class="mobile-menu-toggle" type="button" [attr.aria-expanded]="menuOpen" aria-controls="public-navigation" [attr.aria-label]="menuOpen ? 'Close navigation menu' : 'Open navigation menu'" (click)="menuOpen = !menuOpen"><span></span><span></span></button>
      </div>
    </header>
  `,
  styleUrl: './public-site.css'
})
export class PublicHeaderComponent {
  @HostBinding('class.public-header-host') readonly publicHeaderHost = true;
  @HostBinding('class.menu-open') get hostMenuOpen(): boolean {
    return this.menuOpen;
  }

  @Input() logoSrc: string | null = null;
  @Input() signedIn = false;
  @Input() language = 'en';
  @Output() signOut = new EventEmitter<void>();
  @Output() languageChange = new EventEmitter<string>();

  menuOpen = false;

  closeMenu(): void {
    this.menuOpen = false;
  }
}

@Component({
  selector: 'kahbi-public-footer',
  standalone: true,
  imports: [KabhiBrandComponent, RouterLink],
  template: `
    <footer class="public-footer">
      <kahbi-brand [logoSrc]="logoSrc"></kahbi-brand>
      <span class="footer-description">Good food, from Qatar's own kitchens.</span>
      <nav class="footer-links" aria-label="Footer navigation">
        <a routerLink="/about">About KABHI</a>
        <a routerLink="/contact">Contact Us</a>
        <a routerLink="/terms-and-conditions">Terms</a>
        <a routerLink="/privacy-policy">Privacy</a>
        <a routerLink="/platform-policies">Platform policies</a>
        <a routerLink="/cookie-policy">Cookies</a>
        <a routerLink="/data-deletion">Data deletion</a>
        <a routerLink="/whatsapp-policy">WhatsApp</a>
        <a routerLink="/restaurant-partner-terms">Partner terms</a>
        <a routerLink="/refund-cancellation-policy">Refunds & cancellation</a>
      </nav>
      <span class="footer-currency">QATAR · QAR</span>
    </footer>
  `,
  styleUrl: './public-site.css'
})
export class PublicFooterComponent {
  @Input() logoSrc: string | null = null;
  readonly year = new Date().getFullYear();
}
