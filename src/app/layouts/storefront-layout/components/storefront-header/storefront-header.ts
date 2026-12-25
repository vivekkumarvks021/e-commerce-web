import { Component, inject } from '@angular/core';

import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { CartFacade } from '@features/cart/services/cart.facade';

import { MatBadgeModule } from '@angular/material/badge';
import { AuthService } from '@features/auth/services/auth.service';

@Component({
  selector: 'app-storefront-header',
  imports: [
    RouterLink,
    RouterLinkActive,
    ReactiveFormsModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatBadgeModule,
  ],
  templateUrl: './storefront-header.html',
  styleUrl: './storefront-header.css',
})
export class StorefrontHeader {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  readonly currentUser = this.authService.currentUser;

  readonly isAdmin = this.authService.isAdmin;
  readonly searchControl = new FormControl('', {
    nonNullable: true,
  });
  private readonly cartFacade = inject(CartFacade);

  readonly cartCount = this.cartFacade.count;
  onSearch(): void {
    const search = this.searchControl.value.trim();

    void this.router.navigate(['/products'], {
      queryParams: {
        search: search || null,
      },
    });
  }

  logout(): void {
    this.authService.logout();

    void this.router.navigate(['/auth/login']);
  }
}
