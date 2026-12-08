import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: 'app/**', renderMode: RenderMode.Client },
  { path: 'search', renderMode: RenderMode.Client },
  { path: 'restaurants', renderMode: RenderMode.Client },
  { path: 'cart', renderMode: RenderMode.Client },
  { path: 'orders', renderMode: RenderMode.Client },
  { path: 'profile', renderMode: RenderMode.Client },
  { path: 'chat', renderMode: RenderMode.Client },
  { path: '', renderMode: RenderMode.Client },
  { path: 'partner/**', renderMode: RenderMode.Client },
  { path: 'admin/**', renderMode: RenderMode.Client },
  { path: 'login/**', renderMode: RenderMode.Client },
  { path: 'activate-restaurant', renderMode: RenderMode.Client },
  { path: 'terms/restaurant-partner', renderMode: RenderMode.Client },
  { path: 'policies', renderMode: RenderMode.Client },
  { path: 'about', renderMode: RenderMode.Client },
  { path: 'restaurant/:slug', renderMode: RenderMode.Server },
  { path: 'restaurant/**', renderMode: RenderMode.Client },
  {
    path: '**',
    renderMode: RenderMode.Server
  }
];
