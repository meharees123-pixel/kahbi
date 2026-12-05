import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

export interface FoodCardItem {
  _id: string;
  name: string;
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
    <article class="food-card" *ngIf="imageSource">
      <img class="food-card-image" [src]="imageSource" [alt]="item.name" loading="lazy" decoding="async">
      <div class="food-card-content">
        <div class="food-card-badges">
          <span class="food-card-badge food-card-offer" *ngIf="offerLabel || hasDiscount">{{ offerLabel || 'Offer' }}</span>
          <span class="food-card-badge" *ngIf="item.bestSeller">Popular</span>
          <span class="food-card-badge food-card-vegetarian" *ngIf="item.foodType === 'VEGETARIAN' || item.foodType === 'VEGAN'">Vegetarian</span>
        </div>
        <strong class="food-card-name">{{ item.name }}</strong>
        <span class="food-card-restaurant" *ngIf="restaurantName">{{ restaurantName }}</span>
        <span class="food-card-cuisine" *ngIf="cuisine.length">{{ cuisine.join(' · ') }}</span>
        <div class="food-card-meta">
          <span *ngIf="ratingCount > 0">★ {{ ratingAverage | number:'1.1-1' }}</span>
          <span *ngIf="preparationMinutes !== null">{{ preparationMinutes }}–{{ preparationMinutes + 10 }} min</span>
        </div>
        <div class="food-card-footer">
          <strong class="food-card-price">{{ item.currency || 'QAR' }} {{ price | number:'1.2-2' }}</strong>
          <button *ngIf="quantity < 1" class="food-card-add" type="button" [disabled]="disabled" (click)="add.emit()">Add</button>
          <div *ngIf="quantity > 0" class="food-card-quantity" role="group" [attr.aria-label]="'Quantity of ' + item.name">
            <button type="button" [attr.aria-label]="'Remove one ' + item.name" (click)="quantityChange.emit(quantity - 1)">−</button>
            <span aria-live="polite">{{ quantity }}</span>
            <button type="button" [disabled]="disabled || quantity >= 20" [attr.aria-label]="'Add one ' + item.name" (click)="quantityChange.emit(quantity + 1)">+</button>
          </div>
        </div>
        <button *ngIf="showViewButton" class="food-card-view" type="button" (click)="viewItem.emit()">View item</button>
      </div>
    </article>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .food-card { display: grid; grid-template-columns: minmax(88px, 132px) minmax(0, 1fr); min-width: 0; overflow: hidden; border: 1px solid var(--line); border-radius: 14px; background: var(--paper); box-shadow: 0 4px 14px rgb(17 24 39 / 4%); }
    .food-card-image { width: 100%; height: 100%; min-height: 132px; max-height: 180px; object-fit: cover; background: var(--cream); }
    .food-card-content { display: grid; align-content: center; gap: 5px; min-width: 0; padding: 12px; }
    .food-card-badges { display: flex; flex-wrap: wrap; gap: 4px; }
    .food-card-badge { width: fit-content; padding: 3px 7px; border-radius: 999px; color: var(--premium-dark); background: var(--cream); font-size: 9px; font-weight: 700; }
    .food-card-offer { color: #694d05; background: #fff2c7; }
    .food-card-vegetarian { color: #23613f; background: #e8f5eb; }
    .food-card-name { overflow-wrap: anywhere; color: var(--ink); font-size: 14px; line-height: 1.25; }
    .food-card-restaurant { overflow: hidden; color: var(--ink); font-size: 11px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
    .food-card-cuisine { overflow: hidden; color: var(--muted); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
    .food-card-meta { display: flex; flex-wrap: wrap; gap: 9px; color: var(--muted); font-size: 10px; }
    .food-card-meta > span:first-child { color: #8a640c; }
    .food-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 3px; }
    .food-card-price { color: var(--premium-dark); font-size: 13px; white-space: nowrap; }
    .food-card-add, .food-card-quantity { min-height: 36px; border: 1px solid var(--brand); border-radius: 9px; color: var(--brand); background: white; font: inherit; font-size: 12px; font-weight: 750; }
    .food-card-add { min-width: 62px; padding: 0 12px; cursor: pointer; }
    .food-card-add:hover:not(:disabled) { color: white; background: var(--brand); }
    .food-card-add:disabled { opacity: .45; cursor: not-allowed; }
    .food-card-quantity { display: flex; align-items: center; overflow: hidden; }
    .food-card-quantity > button { width: 34px; height: 34px; border: 0; color: inherit; background: transparent; font: inherit; font-size: 17px; cursor: pointer; }
    .food-card-quantity > button:disabled { opacity: .4; cursor: not-allowed; }
    .food-card-quantity > span { min-width: 22px; text-align: center; font-size: 12px; }
    .food-card-view { justify-self: start; padding: 3px 0; border: 0; color: var(--brand); background: transparent; font: inherit; font-size: 10px; font-weight: 650; cursor: pointer; }
    @media (max-width: 420px) { .food-card { grid-template-columns: 88px minmax(0, 1fr); } .food-card-image { min-height: 118px; } .food-card-content { padding: 9px; } .food-card-name { font-size: 12px; } .food-card-restaurant, .food-card-cuisine, .food-card-meta { font-size: 9px; } .food-card-price { font-size: 11px; } }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; } }
  `]
})
export class FoodCardComponent {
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
  @Output() readonly add = new EventEmitter<void>();
  @Output() readonly quantityChange = new EventEmitter<number>();
  @Output() readonly viewItem = new EventEmitter<void>();

  get imageSource(): string {
    return this.item?.imageData || this.item?.imageUrl || '';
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
