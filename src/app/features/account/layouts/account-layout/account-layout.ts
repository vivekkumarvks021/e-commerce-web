import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '@features/auth/services/auth.service';

@Component({
  selector: 'app-account-layout',

  imports: [RouterLink, RouterLinkActive, RouterOutlet, MatIconModule],

  templateUrl: './account-layout.html',

  styleUrl: './account-layout.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountLayout {
  private readonly authService = inject(AuthService);

  readonly currentUser = this.authService.currentUser;

  // Customer Initials
  readonly initials = computed(() => {
    const name = this.currentUser()?.name?.trim();

    if (!name) {
      return 'U';
    }

    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join('');
  });

  // Account Navigation
  readonly navigationItems = [
    {
      label: 'My Profile',
      icon: 'person_outline',
      route: '/account/profile',
    },
    {
      label: 'Saved Addresses',
      icon: 'location_on',
      route: '/account/addresses',
    },
    {
      label: 'My Orders',
      icon: 'receipt_long',
      route: '/orders',
    },
    {
      label: 'Change Password',
      icon: 'lock_outline',
      route: '/account/change-password',
    },
  ];
}
