import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const orderingComponent = () => import('../app.component').then((module) => module.OrderingAppComponent);
const routes: Routes = [
  { path: '', loadComponent: orderingComponent },
  { path: 'home', loadComponent: orderingComponent },
  { path: 'search', loadComponent: orderingComponent },
  { path: 'restaurant/:id', loadComponent: orderingComponent },
  { path: 'cart', loadComponent: orderingComponent },
  { path: 'orders', loadComponent: orderingComponent },
  { path: 'profile', loadComponent: orderingComponent },
  { path: 'chat', loadComponent: orderingComponent },
  { path: '**', loadComponent: orderingComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)]
})
export class OrderingModule {}
