import { Routes } from '@angular/router';

export const appRoutes: Routes = [
  { path: 'app', loadChildren: () => import('./ordering/ordering.module').then((module) => module.OrderingModule) },
  { path: 'partner', loadChildren: () => import('./partner/partner.module').then((module) => module.PartnerModule) },
  { path: 'admin', loadChildren: () => import('./admin/admin.module').then((module) => module.AdminModule) },
  { path: 'restaurant', loadChildren: () => import('./partner/partner.module').then((module) => module.PartnerModule) },
  { path: 'blog', loadChildren: () => import('./blog/blog.module').then((module) => module.BlogModule) },
  { path: 'login', loadChildren: () => import('./ordering/ordering.module').then((module) => module.OrderingModule) },
  { path: 'activate-restaurant', loadChildren: () => import('./ordering/ordering.module').then((module) => module.OrderingModule) },
  { path: 'terms/restaurant-partner', loadChildren: () => import('./ordering/ordering.module').then((module) => module.OrderingModule) },
  { path: 'policies', loadChildren: () => import('./ordering/ordering.module').then((module) => module.OrderingModule) },
  { path: 'about', loadChildren: () => import('./ordering/ordering.module').then((module) => module.OrderingModule) },
  { path: '', loadChildren: () => import('./marketplace/marketplace.module').then((module) => module.MarketplaceModule) },
  { path: '', loadChildren: () => import('./seo-pages/seo-page.module').then((module) => module.SEOPageModule) },
  { path: '**', loadComponent: () => import('./not-found.component').then((module) => module.NotFoundComponent) }
];
