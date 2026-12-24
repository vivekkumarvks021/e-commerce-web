import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class TokenService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly tokenKey = 'access_token';

  setToken(token: string): void {
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem(this.tokenKey, token);
    }
  }

  getToken(): string | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    return sessionStorage.getItem(this.tokenKey);
  }

  removeToken(): void {
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem(this.tokenKey);
    }
  }

  isTokenValid(token: string): boolean {
    try {
      const parts = token.split('.');

      if (parts.length !== 3 || parts.some((part) => !part)) {
        return false;
      }

      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');

      const payload = JSON.parse(atob(base64));

      if (!payload || typeof payload !== 'object') {
        return false;
      }

      if (payload.exp === undefined) {
        return true;
      }

      return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }
}
