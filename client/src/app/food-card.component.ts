import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnDestroy, Output } from '@angular/core';

export interface FoodCardItem {
  _id: string;
  name: string;
  category?: string;
  description?: string;
  imageData?: string;
  imageUrl?: string;
  price: number;
  currency?: string;
  discountPrice?: number | null;
  availability?: string;
  foodType?: string | null;
  bestSeller?: boolean;
  chefRecommended?: boolean;
}

@Component({
  selector: 'app-food-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <article class="food-card">
      <img *ngIf="imageSource && failedImageSource !== imageSource; else foodPlaceholder"
        class="food-card-image" [src]="imageSource" [alt]="item.name" loading="lazy" decoding="async"
        (error)="failedImageSource = imageSource">
      <ng-template #foodPlaceholder>
        <div class="food-card-image food-card-placeholder" role="img" [attr.aria-label]="item.name + ' food illustration'">
          <span class="food-card-placeholder-plate" aria-hidden="true">{{ placeholderIcon }}</span>
          <small aria-hidden="true">{{ placeholderLabel }}</small>
        </div>
      </ng-template>
      <div class="food-card-content">
        <div class="food-card-badges">
          <span class="food-card-badge food-card-offer" *ngIf="offerLabel || hasDiscount">{{ offerLabel || 'Offer' }}</span>
          <span class="food-card-badge" *ngIf="item.bestSeller">Popular</span>
          <span class="food-card-badge food-card-vegetarian" *ngIf="item.foodType === 'VEGETARIAN' || item.foodType === 'VEGAN'">Vegetarian</span>
        </div>
        <strong class="food-card-name">{{ item.name }}</strong>
        <span class="food-card-restaurant" *ngIf="restaurantName">{{ restaurantName }}</span>
        <span class="food-card-description" *ngIf="item.description">{{ item.description }}</span>
        <span class="food-card-cuisine" *ngIf="cuisine.length">{{ cuisine.join(' · ') }}</span>
        <div class="food-card-meta">
          <span *ngIf="ratingCount > 0">★ {{ ratingAverage | number:'1.1-1' }}</span>
          <span *ngIf="preparationMinutes !== null">{{ preparationMinutes }}–{{ preparationMinutes + 10 }} min</span>
        </div>
        <div class="food-card-footer">
          <strong class="food-card-price">{{ item.currency || 'QAR' }} {{ price | number:'1.2-2' }}</strong>
          <button *ngIf="showFavoriteButton" class="food-card-favorite" type="button"
            [disabled]="favoriteDisabled" [attr.aria-label]="favorite ? 'Remove ' + item.name + ' from favorites' : 'Add ' + item.name + ' to favorites'"
            (click)="favoriteToggle.emit()">{{ favorite ? '♥' : '♡' }}</button>
          <button *ngIf="quantity < 1" class="food-card-add" [class.is-adding]="adding" type="button" [disabled]="disabled || adding" (click)="addToCart()">
            <span class="food-card-spinner" *ngIf="adding" aria-hidden="true"></span>{{ adding ? 'Adding…' : 'Add' }}
          </button>
          <div *ngIf="quantity > 0" class="food-card-quantity" role="group" [attr.aria-label]="'Quantity of ' + item.name">
            <button type="button" [attr.aria-label]="'Remove one ' + item.name" (click)="quantityChange.emit(quantity - 1)">−</button>
            <span aria-live="polite">{{ quantity }}</span>
            <button type="button" [disabled]="disabled || quantity >= 20" [attr.aria-label]="'Add one ' + item.name" (click)="quantityChange.emit(quantity + 1)">+</button>
          </div>
        </div>
        <button *ngIf="showViewButton" class="food-card-view" type="button" [disabled]="openingItem" (click)="openItem()">{{ openingItem ? 'Opening…' : 'View item' }}</button>
      </div>
    </article>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .food-card { display: grid; grid-template-columns: minmax(88px, 132px) minmax(0, 1fr); min-width: 0; overflow: hidden; border: 1px solid var(--line); border-radius: 14px; background: var(--paper); box-shadow: 0 4px 14px rgb(17 24 39 / 4%); }
    .food-card-image { width: 100%; height: 100%; min-height: 132px; max-height: 180px; object-fit: cover; background: var(--cream); }
    .food-card-placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px; overflow: hidden; background: radial-gradient(circle at 50% 42%, #fff8e9 0 34%, transparent 35%), linear-gradient(145deg, #f8e4bd, #f2c985 55%, #e9b46b); color: #70491e; }
    .food-card-placeholder-plate { display: grid; width: 64px; height: 64px; place-items: center; border: 5px solid rgb(255 255 255 / 90%); border-radius: 50%; background: radial-gradient(circle, #fff 0 52%, #f8f3e8 53%); box-shadow: 0 5px 16px rgb(102 65 21 / 16%); font-size: 34px; line-height: 1; }
    .food-card-placeholder small { max-width: 90%; overflow: hidden; color: #70491e; font-size: 9px; font-weight: 750; letter-spacing: .06em; text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
    .food-card-content { display: grid; align-content: center; gap: 5px; min-width: 0; padding: 12px; }
    .food-card-badges { display: flex; flex-wrap: wrap; gap: 4px; }
    .food-card-badge { width: fit-content; padding: 3px 7px; border-radius: 999px; color: var(--premium-dark); background: var(--cream); font-size: 9px; font-weight: 700; }
    .food-card-offer { color: #694d05; background: #fff2c7; }
    .food-card-vegetarian { color: #23613f; background: #e8f5eb; }
    .food-card-name { overflow-wrap: anywhere; color: var(--ink); font-size: 14px; line-height: 1.25; }
    .food-card-restaurant { overflow: hidden; color: var(--ink); font-size: 11px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
    .food-card-description { display: -webkit-box; overflow: hidden; color: var(--muted); font-size: 10px; line-height: 1.35; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .food-card-cuisine { overflow: hidden; color: var(--muted); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
    .food-card-meta { display: flex; flex-wrap: wrap; gap: 9px; color: var(--muted); font-size: 10px; }
    .food-card-meta > span:first-child { color: #8a640c; }
    .food-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 3px; }
    .food-card-price { color: var(--premium-dark); font-size: 13px; white-space: nowrap; }
    .food-card-favorite { width: 34px; height: 34px; border: 1px solid var(--line); border-radius: 50%; color: var(--brand); background: white; font-size: 18px; cursor: pointer; }
    .food-card-favorite:disabled { opacity: .45; cursor: wait; }
    .food-card-add, .food-card-quantity { min-height: 36px; border: 1px solid var(--brand); border-radius: 9px; color: var(--brand); background: white; font: inherit; font-size: 12px; font-weight: 750; }
    .food-card-add { position: relative; display: inline-flex; min-width: 62px; align-items: center; justify-content: center; gap: 6px; overflow: hidden; padding: 0 12px; cursor: pointer; transition: transform .16s ease, box-shadow .16s ease, background-color .16s ease; }
    .food-card-add:hover:not(:disabled) { color: white; background: var(--brand); box-shadow: 0 0 0 3px rgb(135 40 66 / 12%); }
    .food-card-add:active:not(:disabled) { transform: scale(.95); }
    .food-card-add.is-adding { border-color: var(--brand); color: var(--brand); background: var(--brand-soft); }
    .food-card-add:disabled { opacity: .45; cursor: not-allowed; }
    .food-card-spinner { width: 12px; height: 12px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: food-card-spin .7s linear infinite; }
    @keyframes food-card-spin { to { transform: rotate(360deg); } }
    .food-card-quantity { display: flex; align-items: center; overflow: hidden; }
    .food-card-quantity > button { width: 34px; height: 34px; border: 0; color: inherit; background: transparent; font: inherit; font-size: 17px; cursor: pointer; }
    .food-card-quantity > button:disabled { opacity: .4; cursor: not-allowed; }
    .food-card-quantity > span { min-width: 22px; text-align: center; font-size: 12px; }
    .food-card-view { justify-self: start; padding: 3px 0; border: 0; color: var(--brand); background: transparent; font: inherit; font-size: 10px; font-weight: 650; cursor: pointer; }
    .food-card-view:active:not(:disabled) { transform: scale(.97); }
    .food-card-view:disabled { opacity: .65; cursor: wait; }
    @media (max-width: 420px) { .food-card { grid-template-columns: 88px minmax(0, 1fr); } .food-card-image { min-height: 118px; } .food-card-content { padding: 9px; } .food-card-name { font-size: 12px; } .food-card-restaurant, .food-card-cuisine, .food-card-meta { font-size: 9px; } .food-card-price { font-size: 11px; } }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; animation-duration: .01ms !important; transition-duration: .01ms !important; } }
  `]
})
export class FoodCardComponent implements OnDestroy {
  @Input({ required: true }) item!: FoodCardItem;
  @Input() restaurantName = '';
  @Input() cuisine: string[] = [];
  @Input() preparationMinutes: number | null = null;
  @Input() ratingAverage: number | null = null;
  @Input() ratingCount = 0;
  @Input() quantity = 0;
  @Input() disabled = false;
  @Input() offerLabel = '';
  @Input() showViewButton = false;
  @Input() showFavoriteButton = false;
  @Input() favorite = false;
  @Input() favoriteDisabled = false;
  @Output() readonly add = new EventEmitter<void>();
  @Output() readonly quantityChange = new EventEmitter<number>();
  @Output() readonly viewItem = new EventEmitter<void>();
  @Output() readonly favoriteToggle = new EventEmitter<void>();

  failedImageSource = '';
  adding = false;
  openingItem = false;
  private addFeedbackTimer: ReturnType<typeof setTimeout> | null = null;
  private openFeedbackTimer: ReturnType<typeof setTimeout> | null = null;

  addToCart(): void {
    if (this.disabled || this.adding || this.quantity > 0) return;
    this.adding = true;
    this.add.emit();
    this.addFeedbackTimer = setTimeout(() => this.adding = false, 1400);
  }

  openItem(): void {
    if (this.openingItem) return;
    this.openingItem = true;
    this.viewItem.emit();
    this.openFeedbackTimer = setTimeout(() => this.openingItem = false, 1800);
  }

  ngOnDestroy(): void {
    if (this.addFeedbackTimer) clearTimeout(this.addFeedbackTimer);
    if (this.openFeedbackTimer) clearTimeout(this.openFeedbackTimer);
  }

  get imageSource(): string {
    return this.item?.imageData || this.item?.imageUrl || '';
  }

  get placeholderLabel(): string {
    const category = `${this.item?.category || ''} ${this.item?.name || ''}`.toLowerCase();
    if (/biryani|biriyani|rice|pilaf/.test(category)) return 'Rice & biryani';
    if (/burger/.test(category)) return 'Burgers';
    if (/pizza/.test(category)) return 'Pizza';
    if (/dessert|sweet|cake|pastry/.test(category)) return 'Desserts';
    if (/drink|beverage|coffee|juice|tea/.test(category)) return 'Drinks';
    return 'Made fresh for you';
  }

  get placeholderIcon(): string {
    const category = `${this.item?.category || ''} ${this.item?.name || ''}`.toLowerCase();
    if (/biryani|biriyani|rice|pilaf/.test(category)) return '🍛';
    if (/burger/.test(category)) return '🍔';
    if (/pizza/.test(category)) return '🍕';
    if (/dessert|sweet|cake|pastry/.test(category)) return '🍰';
    if (/drink|beverage|coffee|juice|tea/.test(category)) return '🥤';
    return '🍽️';
  }

  get price(): number {
    return this.item.discountPrice ?? this.item.price;
  }

  get hasDiscount(): boolean {
    return this.item.discountPrice !== null &&
      this.item.discountPrice !== undefined &&
      this.item.discountPrice < this.item.price;
  }
}
