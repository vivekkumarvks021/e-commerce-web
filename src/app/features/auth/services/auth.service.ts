import { computed, inject, Injectable, signal } from '@angular/core';

import { HttpClient } from '@angular/common/http';

import { Observable, tap, map, switchMap, catchError, throwError, of, timeout } from 'rxjs';

import { environment } from '@env/environment';

import { TokenService } from '@core/services/token.service';

import { CartFacade } from '@features/cart/services/cart.facade';

import { WishlistFacade } from '@features/wishlist/services/wishlist.facade';

import {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  AuthResponse,
  CurrentUser,
  CurrentUserResponse,
} from '../models/auth.model';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly tokenService = inject(TokenService);

  private readonly cartFacade = inject(CartFacade);

  private readonly wishlistFacade = inject(WishlistFacade);

  private readonly apiUrl = environment.apiUrl;

  // Authentication State
  private readonly token = signal<string | null>(this.tokenService.getToken());

  private readonly user = signal<CurrentUser | null>(null);

  // Public Readonly State
  readonly currentUser = this.user.asReadonly();

  readonly isAuthenticated = computed(() => !!this.token() && !!this.user());

  readonly isAdmin = computed(() => this.user()?.userType === 'admin');

  readonly userId = computed(() => this.user()?.userId ?? null);

  // Login
  login(payload: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, payload).pipe(
      switchMap((response) => {
        if (!response.success || !response.token) {
          throw new Error(response.message || 'Login failed');
        }

        this.tokenService.setToken(response.token);

        this.token.set(response.token);

        return this.fetchCurrentUser().pipe(
          map(() => response),

          catchError((error) => {
            this.logout();

            return throwError(() => error);
          }),
        );
      }),
    );
  }

  // Register
  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, payload).pipe(
      tap((response) => {
        if (!response.success) {
          throw new Error(response.message || 'Registration failed');
        }
      }),
    );
  }

  // Fetch Current User
  fetchCurrentUser(): Observable<CurrentUser> {
    return this.http.get<CurrentUserResponse>(`${this.apiUrl}/auth/me`).pipe(
      timeout(10000),

      map((response) => {
        if (!response.success || !response.user) {
          throw new Error(response.message || 'Unable to fetch user information');
        }

        return response.user;
      }),

      tap((user) => {
        const previousUserId = this.user()?.userId;

        this.user.set(user);

        // Initialize Customer State
        if (previousUserId !== user.userId) {
          // Load Current User Cart
          this.cartFacade.loadCart();

          // Reset Previous Wishlist State
          this.wishlistFacade.resetWishlist();

          // Load Current User Wishlist
          this.wishlistFacade.loadWishlist();
        }
      }),
    );
  }

  // Synchronize Updated Profile
  updateCurrentUserProfile(updatedUser: CurrentUser): boolean {
    const currentUser = this.user();

    // Prevent Updating An Invalid Or Different Session
    if (!this.isAuthenticated() || !currentUser || currentUser.userId !== updatedUser.userId) {
      return false;
    }

    // Update Only Editable Profile Fields
    this.user.set({
      ...currentUser,

      name: updatedUser.name,

      mobile: updatedUser.mobile,
    });

    return true;
  }

  // Restore Session
  restoreSession(): Observable<void> {
    const token = this.getValidToken();

    if (!token) {
      return of(undefined);
    }

    return this.fetchCurrentUser().pipe(
      map(() => undefined),

      catchError(() => {
        this.logout();

        return of(undefined);
      }),
    );
  }

  // Get Valid Token
  getValidToken(): string | null {
    const token = this.tokenService.getToken();

    if (!token || !this.tokenService.isTokenValid(token)) {
      this.logout();

      return null;
    }

    this.token.set(token);

    return token;
  }

  // Check Session
  hasValidSession(): boolean {
    return !!this.getValidToken() && !!this.currentUser();
  }

  // Logout
  logout(): void {
    this.tokenService.removeToken();

    this.token.set(null);

    this.user.set(null);

    // Reset Cart State
    this.cartFacade.resetCart();

    // Reset Wishlist State
    this.wishlistFacade.resetWishlist();
  }
}
