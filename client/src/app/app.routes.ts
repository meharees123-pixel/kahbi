import { Routes } from '@angular/router';

const orderingComponent = () => import('./app.component').then((module) => module.OrderingAppComponent);

export const appRoutes: Routes = [
  { path: 'app', loadChildren: () => import('./ordering/ordering.module').then((module) => module.OrderingModule) },
  { path: 'search', loadComponent: orderingComponent },
  { path: 'restaurants', loadComponent: orderingComponent },
  { path: 'cart', loadComponent: orderingComponent },
  { path: 'orders', loadComponent: orderingComponent },
  { path: 'profile', loadComponent: orderingComponent },
  { path: 'chat', loadComponent: orderingComponent },
  { path: 'partner', loadChildren: () => import('./partner/partner.module').then((module) => module.PartnerModule) },
  { path: 'admin', loadChildren: () => import('./admin/admin.module').then((module) => module.AdminModule) },
  { path: 'restaurant', loadChildren: () => import('./partner/partner.module').then((module) => module.PartnerModule) },
  { path: 'blog', loadChildren: () => import('./blog/blog.module').then((module) => module.BlogModule) },
  { path: 'login/:portal', loadComponent: orderingComponent },
  { path: 'login', loadComponent: orderingComponent },
  { path: 'activate-restaurant', loadComponent: orderingComponent },
  { path: 'terms/restaurant-partner', loadComponent: orderingComponent },
  { path: 'policies', loadComponent: orderingComponent },
  { path: 'about', loadComponent: orderingComponent },
  { path: '', loadComponent: orderingComponent, pathMatch: 'full' },
  { path: '', loadChildren: () => import('./marketplace/marketplace.module').then((module) => module.MarketplaceModule) },
  { path: '', loadChildren: () => import('./seo-pages/seo-page.module').then((module) => module.SEOPageModule) },
  { path: '**', loadComponent: () => import('./not-found.component').then((module) => module.NotFoundComponent) }
];
