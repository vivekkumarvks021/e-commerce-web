import { Component, inject, signal } from '@angular/core';

import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '@features/auth/services/auth.service';

@Component({
  selector: 'app-admin-layout',

  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],

  templateUrl: './admin-layout.html',

  styleUrl: './admin-layout.css',
})
export class AdminLayout {
  private readonly authService = inject(AuthService);

  private readonly router = inject(Router);

  readonly currentUser = this.authService.currentUser;

  // Sidebar State
  readonly sidebarCollapsed = signal(false);

  readonly mobileMenuOpen = signal(false);

  // Sidebar Navigation
  readonly menuItems = [
    {
      label: 'Dashboard',
      icon: 'dashboard',
      route: '/admin/dashboard',
    },

    {
      label: 'Products',
      icon: 'inventory_2',
      route: '/admin/products',
    },

    {
      label: 'Categories',
      icon: 'category',
      route: '/admin/categories',
    },

    {
      label: 'Orders',
      icon: 'receipt_long',
      route: '/admin/orders',
    },

    {
      label: 'Coupons',
      icon: 'confirmation_number',
      route: '/admin/coupons',
    },
  ];

  // Toggle Desktop Sidebar
  toggleSidebar(): void {
    this.sidebarCollapsed.update((value) => !value);
  }

  // Toggle Mobile Sidebar
  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((value) => !value);
  }

  // Close Mobile Sidebar
  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  // Logout
  logout(): void {
    this.authService.logout();

    void this.router.navigate(['/auth/login']);
  }
}
