import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const orderingComponent = () => import('../app.component').then((module) => module.OrderingAppComponent);
const routes: Routes = [
  { path: '', loadComponent: orderingComponent },
  { path: 'register', loadComponent: orderingComponent },
  { path: 'dashboard', loadComponent: orderingComponent },
  { path: 'orders', loadComponent: orderingComponent },
  { path: 'menu', loadComponent: orderingComponent },
  { path: 'analytics', loadComponent: orderingComponent },
  { path: 'finance', loadComponent: orderingComponent },
  { path: 'policies', loadComponent: orderingComponent },
  { path: 'support', loadComponent: orderingComponent },
  { path: 'settings', loadComponent: orderingComponent },
  { path: ':slug', loadComponent: () => import('../marketplace/restaurant-detail.component').then((module) => module.RestaurantDetailComponent) },
  { path: '**', loadComponent: orderingComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)]
})
export class PartnerModule {}
