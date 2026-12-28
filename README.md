# E-Commerce Web

![Angular](https://img.shields.io/badge/Angular-Frontend-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Language-3178C6?logo=typescript&logoColor=white)
![NgRx](https://img.shields.io/badge/NgRx-State%20Management-BA2BD2)
![RxJS](https://img.shields.io/badge/RxJS-Reactive%20Programming-B7178C?logo=reactivex&logoColor=white)
![Angular Material](https://img.shields.io/badge/Angular%20Material-UI-3F51B5?logo=angular&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-Styling-06B6D4?logo=tailwindcss&logoColor=white)

A modern Angular e-commerce application featuring a customer storefront and a role-based admin panel. Built around standalone components, feature-based architecture, reactive state management and real-world shopping, checkout, inventory and order fulfillment workflows.

> **Companion API:** E-Commerce API (Node.js, Express and MongoDB).  
> **Project status:** Active development. Cash on Delivery (COD) and manual order fulfillment are supported.

<!-- Add the actual GitHub URL of the backend repository here. -->

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Frontend Architecture](#frontend-architecture)
- [Application Routes](#application-routes)
- [Cart and Checkout Workflow](#cart-and-checkout-workflow)
- [Getting Started](#getting-started)
- [Validation Scenarios](#validation-scenarios)
- [Roadmap](#roadmap)
- [Author](#author)

## Features

### Customer Storefront

| Module            | Implemented functionality                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| Authentication    | Registration, login, authenticated session restoration and protected routes                            |
| Home              | Latest products, hero product and category-based navigation                                            |
| Product catalogue | Search, category filters, sorting, pagination and skeleton loading                                     |
| Product details   | Product image, description, price, availability and cart actions                                       |
| Shopping cart     | Inline add/remove and quantity controls, persistent cart, live header count and server synchronization |
| Checkout          | Shipping address selection, manual address form, order summary and COD placement                       |
| Saved addresses   | Add, edit, remove, set default, Home/Work/Other labels and optional saving during checkout             |
| Orders            | Order history, details, status timeline, courier tracking link and eligible cancellation               |
| My account        | Profile updates and password change                                                                    |

### Admin Panel

- Role-based navigation and protected admin routes.
- Sales dashboard with total revenue, orders, ordering customers, pending COD collection, seven-day revenue, order status distribution and recent orders.
- Product creation and editing with image upload, categories, pricing and initial stock.
- Product catalogue with active/inactive and stock filters, activation and soft deactivation.
- Inventory visibility with low-stock and out-of-stock alerts.
- Reusable stock adjustment dialog for restock, damage, expiry, loss and correction.
- Stock history showing movement references and quantities before and after adjustments.
- Order listing, status filters, search, pagination and detailed order view.
- Manual shipping details, fulfillment status updates, tracking and COD payment confirmation.
- Quick navigation between admin and customer storefront.

## Technology Stack

| Area                 | Technology                                                     |
| -------------------- | -------------------------------------------------------------- |
| Framework            | Angular, standalone components, built-in template control flow |
| Language             | TypeScript                                                     |
| Local reactive state | Angular Signals and computed values                            |
| Global cart state    | NgRx Store, Effects, Selectors and Facade                      |
| Async operations     | RxJS, HttpClient                                               |
| Forms                | Angular Reactive Forms and validators                          |
| UI                   | Angular Material and Tailwind CSS                              |
| Routing              | Angular Router, lazy-loaded routes and route guards            |
| API integration      | REST APIs, JWT authentication                                  |

## Frontend Architecture

The application is feature-oriented, with dedicated models, services, components and pages. Shared authentication and navigation concerns are organized separately from business features.

```text
src/app/
├── core/
│   ├── guards/
│   └── services/
├── features/
│   ├── account/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── models/
│   │   ├── pages/
│   │   └── services/
│   ├── admin/
│   ├── auth/
│   ├── cart/
│   │   ├── models/
│   │   ├── services/
│   │   └── store/
│   │       ├── cart.actions.ts
│   │       ├── cart.effects.ts
│   │       ├── cart.reducer.ts
│   │       └── cart.selectors.ts
│   ├── checkout/
│   ├── orders/
│   └── products/
├── layouts/
│   └── storefront-layout/
└── app.routes.ts
```

The tree shows the main feature organization; additional pages, utilities and services are grouped within their respective features.

### State Management

```mermaid
flowchart LR
    U["Angular components"] --> F["CartFacade"]
    F --> A["NgRx actions"]
    A --> R["Reducer / Store"]
    R --> S["Selectors"]
    S --> U
    A --> E["NgRx effects"]
    E --> H["CartService / HttpClient"]
    H --> B["E-Commerce API"]
    B --> E
    E --> R
```

- **Signals** manage component-level state, selected addresses, filters, loading indicators and computed values.
- **NgRx Store** keeps cart data consistent across the Home page, product cards, product details, shopping cart, checkout and header.
- **Effects** handle API calls and serialize cart save operations.
- **Selectors and facade** expose derived state and actions without tightly coupling components to the store.
- **Session version checks** help prevent stale cart responses from being applied after a reset or session change.

### UI and Maintainability

- Standalone components and lazy-loaded feature routes.
- OnPush change detection in suitable components.
- Reusable product cards, skeleton loaders, address dialogs and inventory adjustment dialogs.
- Reactive forms with client-side validation and server error feedback.
- Accessible labels, disabled-state handling, keyboard-friendly controls and responsive layouts.
- Error, loading, empty and retry states for API-backed screens.
- Local cart updates without replacing the full cart UI on every quantity adjustment.

## Application Routes

### Customer

| Route                          | Page                       |
| ------------------------------ | -------------------------- |
| `/`                            | Home                       |
| `/products`                    | Product catalogue          |
| `/products/:productId`         | Product details            |
| `/cart`                        | Shopping cart              |
| `/checkout`                    | Checkout                   |
| `/order-confirmation/:orderId` | Order confirmation         |
| `/orders`                      | My orders                  |
| `/orders/:orderId`             | Order details and tracking |
| `/account/profile`             | My profile                 |
| `/account/addresses`           | Saved addresses            |
| `/account/change-password`     | Change password            |

### Admin

| Route                             | Page                                     |
| --------------------------------- | ---------------------------------------- |
| `/admin/dashboard`                | Analytics and inventory overview         |
| `/admin/products`                 | Product management                       |
| `/admin/products/new`             | Add product                              |
| `/admin/products/:productId/edit` | Edit product                             |
| `/admin/categories`               | Category management                      |
| `/admin/orders`                   | Orders                                   |
| `/admin/orders/:orderId`          | Order details and fulfillment management |

Authentication, guest and admin guards control navigation. The backend independently enforces access control; UI guards are not a substitute for server-side authorization.

## Cart and Checkout Workflow

```mermaid
flowchart TD
    A["Browse products"] --> B["Add / adjust cart quantity"]
    B --> C["Synchronize cart with API"]
    C --> D["Checkout"]
    D --> E["Select saved address or enter a new address"]
    E --> F["Place COD order"]
    F --> G{"Backend accepts order?"}
    G -->|Stock conflict| H["Review affected products and update cart"]
    H --> D
    G -->|Unconfirmed request| I["Retry original checkout request"]
    I --> F
    G -->|Confirmed| J{"Save manual address?"}
    J -->|Yes| K["Save address to address book"]
    J -->|No| L["Order confirmation"]
    K --> L
```

### Handling Real-World Edge Cases

- Block adding out-of-stock products and prevent quantity increases beyond known availability.
- Reconcile stale stock with the backend and offer a review dialog for conflicting items.
- Prevent placing a new order while the cart has unsynchronized changes.
- Preserve the checkout request ID and original payload for retries when confirmation is uncertain.
- Support both saved and manually entered shipping addresses.
- Save a new address only with the customer's permission, after order confirmation.
- Keep a successfully placed order successful even if the optional address-save request fails.
- Show order tracking progress using order status history and courier details from the API.

## Getting Started

### Prerequisites

- Node.js and npm (use a version compatible with the Angular project's package requirements).
- Git.
- Running E-Commerce API with a configured MongoDB database.

### 1. Clone and install

Replace the placeholder with this frontend repository's GitHub URL.

```bash
git clone <frontend-repository-url> e-commerce-web
cd e-commerce-web
npm install
```

### 2. Configure the API URL

Update the existing Angular environment configuration imported as `@env/environment`:

```typescript
apiUrl: 'http://localhost:3000';
```

Start the companion backend API before opening the frontend. The backend should allow the frontend origin, normally `http://localhost:4200`.

### 3. Run the application

```bash
npx ng serve
```

Open [http://localhost:4200](http://localhost:4200).

Register a customer to explore the storefront. Use an authorized development admin account to access admin functionality.

### 4. Build

```bash
npx ng build
```

Configure the production API URL before building for a deployment environment.

<!--
Optional: add screenshots from a demo account under docs/screenshots/ and reference
them here. Remove real customer names, phone numbers, addresses and other private data.
-->

## Validation Scenarios

Recommended manual regression checks and candidates for automated testing:

| Scenario                                     | Expected behavior                                        |
| -------------------------------------------- | -------------------------------------------------------- |
| Add a product from the home page             | Quantity controls, header count and cart update together |
| Increase quantity at the stock limit         | Quantity increase is blocked                             |
| Open checkout with changed availability      | Stock conflict can be reviewed and corrected             |
| Select a default saved address               | Correct shipping information is used                     |
| Check Save Address while entering an address | Address is saved after a successful order                |
| Retry an uncertain checkout                  | Same checkout request is submitted                       |
| Log in as a customer                         | Admin navigation is restricted                           |
| Restock from dashboard                       | Adjustment dialog opens and dashboard data refreshes     |

## Roadmap

- [ ] Wishlist and saved products
- [ ] Product ratings and reviews
- [ ] Coupons and promotions
- [ ] Invoice download
- [ ] Return and refund UI
- [ ] Online payment checkout
- [ ] Server-side catalogue filtering and pagination
- [ ] Automated unit and end-to-end tests
- [ ] Production optimization and CI/CD deployment

## Author

**Vivek Kumar** — Senior Frontend Developer

Angular · React · TypeScript · Node.js
