import { Routes } from '@angular/router';

export const STOREFRONT_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('@features/home/pages/home/home').then((m) => m.Home),
  },
  {
    path: 'products',
    loadComponent: () =>
      import('@features/products/pages/product-list/product-list').then((m) => m.ProductList),
  },
  {
    path: 'products/:productId',
    loadComponent: () =>
      import('@features/products/pages/product-details/product-details').then(
        (m) => m.ProductDetails,
      ),
  },
  {
    path: 'cart',
    loadComponent: () => import('@features/cart/pages/cart/cart').then((m) => m.Cart),
  },
  {
    path: 'checkout',
    loadComponent: () =>
      import('@features/checkout/pages/checkout/checkout').then((m) => m.Checkout),
  },
  {
    path: 'order-confirmation/:orderId',
    loadComponent: () =>
      import('@features/orders/pages/order-confirmation/order-confirmation').then(
        (m) => m.OrderConfirmation,
      ),
  },
  {
    path: 'orders',
    loadComponent: () =>
      import('@features/orders/pages/my-orders/my-orders').then((m) => m.MyOrders),
  },
  {
    path: 'orders/:orderId',
    data: { mode: 'details' },
    loadComponent: () =>
      import('@features/orders/pages/order-confirmation/order-confirmation').then(
        (m) => m.OrderConfirmation,
      ),
  },
];
