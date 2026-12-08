import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MarketplaceChatComponent } from './marketplace-chat.component';
import { MarketplaceHomeComponent } from './marketplace-home.component';
import { RestaurantDirectoryComponent } from './restaurant-directory.component';
import { DishDetailComponent } from './dish-detail.component';
import { RestaurantDetailComponent } from './restaurant-detail.component';

const routes: Routes = [
  { path: 'marketplace/blog/:slug', redirectTo: '/blog/:slug', pathMatch: 'full' },
  { path: 'marketplace/cuisine/:slug', redirectTo: '/cuisine/:slug', pathMatch: 'full' },
  { path: 'marketplace/location/:slug', redirectTo: '/location/:slug', pathMatch: 'full' },
  { path: 'marketplace/for-restaurants', redirectTo: '/for-restaurants', pathMatch: 'full' },
  { path: 'marketplace/ai-food-assistant', redirectTo: '/ai-food-assistant', pathMatch: 'full' },
  { path: 'marketplace/food-delivery-qatar', redirectTo: '/food-delivery-qatar', pathMatch: 'full' },
  { path: 'marketplace/pricing', redirectTo: '/pricing', pathMatch: 'full' },
  { path: 'marketplace/contact', redirectTo: '/contact', pathMatch: 'full' },
  { path: 'marketplace/faq', redirectTo: '/faq', pathMatch: 'full' },
  { path: 'marketplace/marketplace-chat', redirectTo: '/marketplace-chat', pathMatch: 'full' },
  { path: 'marketplace/blog', redirectTo: '/blog', pathMatch: 'full' },
  { path: 'marketplace', component: MarketplaceHomeComponent, pathMatch: 'full' },
  { path: 'marketplace/explore', component: RestaurantDirectoryComponent },
  { path: 'marketplace/restaurants', component: RestaurantDirectoryComponent },
  { path: 'marketplace/restaurant/:slug', component: RestaurantDetailComponent },
  { path: 'marketplace/dish/:slug', component: DishDetailComponent },
  { path: 'marketplace/cuisines', component: RestaurantDirectoryComponent },
  { path: 'marketplace/locations', component: RestaurantDirectoryComponent },
  { path: 'explore', component: RestaurantDirectoryComponent },
  { path: 'dish/:slug', component: DishDetailComponent },
  { path: 'restaurants', component: RestaurantDirectoryComponent },
  { path: 'cuisines', component: RestaurantDirectoryComponent },
  { path: 'locations', component: RestaurantDirectoryComponent },
  { path: 'marketplace-chat', component: MarketplaceChatComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)]
})
export class MarketplaceModule {}
