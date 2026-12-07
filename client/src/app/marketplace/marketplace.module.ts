import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MarketplaceChatComponent } from './marketplace-chat.component';
import { MarketplaceHomeComponent } from './marketplace-home.component';
import { RestaurantDirectoryComponent } from './restaurant-directory.component';
import { DishDetailComponent } from './dish-detail.component';

const routes: Routes = [
  { path: '', component: MarketplaceHomeComponent, pathMatch: 'full' },
  { path: 'explore', component: RestaurantDirectoryComponent },
  { path: 'dish/:slug', component: DishDetailComponent },
  { path: 'marketplace', component: RestaurantDirectoryComponent },
  { path: 'restaurants', component: RestaurantDirectoryComponent },
  { path: 'cuisines', component: RestaurantDirectoryComponent },
  { path: 'locations', component: RestaurantDirectoryComponent },
  { path: 'marketplace-chat', component: MarketplaceChatComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)]
})
export class MarketplaceModule {}
