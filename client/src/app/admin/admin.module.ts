import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdminHistoryComponent, AdminMonitoringComponent } from './admin-history.component';

const orderingComponent = () => import('../app.component').then((module) => module.OrderingAppComponent);
const routes: Routes = [
  { path: '', loadComponent: orderingComponent },
  { path: 'dashboard', loadComponent: orderingComponent },
  { path: 'restaurants', loadComponent: orderingComponent },
  { path: 'orders', loadComponent: orderingComponent },
  { path: 'registrations', loadComponent: orderingComponent },
  { path: 'settings', loadComponent: orderingComponent },
  { path: 'audit-logs', component: AdminHistoryComponent },
  { path: 'error-logs', component: AdminHistoryComponent },
  { path: 'email-history', component: AdminHistoryComponent },
  { path: 'ai-history', component: AdminHistoryComponent },
  { path: 'security-logs', component: AdminHistoryComponent },
  { path: 'user-activity', component: AdminHistoryComponent },
  { path: 'monitoring', component: AdminMonitoringComponent },
  { path: '**', loadComponent: orderingComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)]
})
export class AdminModule {}
