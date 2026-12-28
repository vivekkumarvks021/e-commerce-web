import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layouts/admin-layout/admin-layout').then((m) => m.AdminLayout),

    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },

      // Dashboard
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
      },

      // Products
      {
        path: 'products',
        loadComponent: () => import('./pages/products/products').then((m) => m.Products),
      },

      // Add Product
      {
        path: 'products/new',
        loadComponent: () => import('./pages/add-product/add-product').then((m) => m.AddProduct),
      },

      // Edit Product
      {
        path: 'products/:productId/edit',
        loadComponent: () => import('./pages/add-product/add-product').then((m) => m.AddProduct),
      },

      // Stock History
      {
        path: 'products/:productId/stock-history',
        loadComponent: () =>
          import('./pages/stock-history/stock-history').then((m) => m.StockHistory),
      },

      // Categories
      {
        path: 'categories',
        loadComponent: () => import('./pages/categories/categories').then((m) => m.Categories),
      },

      // Orders
      {
        path: 'orders',
        loadComponent: () => import('./pages/orders/orders').then((m) => m.Orders),
      },

      // Order Details
      {
        path: 'orders/:orderId',
        loadComponent: () =>
          import('./pages/order-details/order-details').then((m) => m.OrderDetails),
      },

      // Coupons
      {
        path: 'coupons',
        loadComponent: () => import('./pages/coupons/coupons').then((m) => m.Coupons),
      },
    ],
  },
];
