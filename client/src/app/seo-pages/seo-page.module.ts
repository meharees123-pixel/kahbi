import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SeoPageComponent } from './seo-page.component';

const routes: Routes = [
  { path: 'ai-food-search', component: SeoPageComponent },
  { path: 'ai-restaurant-discovery', component: SeoPageComponent },
  { path: 'ai-food-assistant', component: SeoPageComponent },
  { path: 'ai-food-ordering-platform', component: SeoPageComponent },
  { path: 'food-delivery-qatar', component: SeoPageComponent },
  { path: 'food-delivery-doha', component: SeoPageComponent },
  { path: 'food-delivery-lusail', component: SeoPageComponent },
  { path: 'arabic-food-qatar', component: SeoPageComponent },
  { path: 'indian-food-qatar', component: SeoPageComponent },
  { path: 'south-indian-food-qatar', component: SeoPageComponent },
  { path: 'biryani-qatar', component: SeoPageComponent },
  { path: 'grill-restaurants-qatar', component: SeoPageComponent },
  { path: 'restaurant-marketplace-qatar', component: SeoPageComponent },
  { path: 'restaurants-in-qatar', component: SeoPageComponent },
  { path: 'for-restaurants', component: SeoPageComponent },
  { path: 'partner-with-kabhi', component: SeoPageComponent },
  { path: 'pricing', component: SeoPageComponent },
  { path: 'success-stories', component: SeoPageComponent },
  { path: 'contact', component: SeoPageComponent },
  { path: 'faq', component: SeoPageComponent },
  { path: 'privacy', redirectTo: '/privacy-policy', pathMatch: 'full' },
  { path: 'terms', redirectTo: '/terms-and-conditions', pathMatch: 'full' },
  { path: 'cuisine/:slug', component: SeoPageComponent },
  { path: 'location/:slug', component: SeoPageComponent },
  { path: 'south-indian-restaurants-qatar', redirectTo: 'south-indian-food-qatar', pathMatch: 'full' }
];

@NgModule({
  imports: [RouterModule.forChild(routes)]
})
export class SEOPageModule {}
