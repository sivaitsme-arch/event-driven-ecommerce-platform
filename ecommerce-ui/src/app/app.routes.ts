import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin.guard';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
    data: { title: 'Sign in' }
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./features/auth/register.component').then((m) => m.RegisterComponent),
    data: { title: 'Register' }
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/admin/admin-dashboard.component').then((m) => m.AdminDashboardComponent),
    canActivate: [authGuard, adminGuard],
    data: { breadcrumb: 'Dashboard' }
  },
  {
    path: 'admin/orders',
    loadComponent: () =>
      import('./features/admin/admin-orders.component').then((m) => m.AdminOrdersComponent),
    canActivate: [authGuard, adminGuard],
    data: { breadcrumb: 'Admin Orders' }
  },
  {
    path: 'admin/inventory',
    loadComponent: () =>
      import('./features/admin/admin-inventory.component').then((m) => m.AdminInventoryComponent),
    canActivate: [authGuard, adminGuard],
    data: { breadcrumb: 'Inventory Overview' }
  },
  {
    path: 'products',
    loadComponent: () =>
      import('./features/products/products.component').then((m) => m.ProductsComponent),
    canActivate: [authGuard],
    data: { breadcrumb: 'Products & Inventory' }
  },
  {
    path: 'orders',
    loadComponent: () =>
      import('./features/orders/orders.component').then((m) => m.OrdersComponent),
    canActivate: [authGuard],
    data: { breadcrumb: 'Orders' }
  },
  { path: '', redirectTo: 'products', pathMatch: 'full' },
  { path: '**', redirectTo: 'products' }
];
