import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  { path: '', redirectTo: '/', pathMatch: 'full' },
  { path: 'home', redirectTo: '/', pathMatch: 'full' },
  { path: 'search', redirectTo: '/search', pathMatch: 'full' },
  { path: 'restaurant/:id', redirectTo: '/restaurant/:id', pathMatch: 'full' },
  { path: 'cart', redirectTo: '/cart', pathMatch: 'full' },
  { path: 'orders', redirectTo: '/orders', pathMatch: 'full' },
  { path: 'profile', redirectTo: '/profile', pathMatch: 'full' },
  { path: 'chat', redirectTo: '/chat', pathMatch: 'full' },
  { path: '**', redirectTo: '/' }
];

@NgModule({
  imports: [RouterModule.forChild(routes)]
})
export class OrderingModule {}
