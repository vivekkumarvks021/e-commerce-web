import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { environment } from '@env/environment';
import { TokenService } from '@core/services/token.service';

import { LoginRequest, LoginResponse, RegisterRequest, AuthResponse } from '../models/auth.model';
import { CartFacade } from '@features/cart/services/cart.facade';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenService = inject(TokenService);
  private readonly cartFacade = inject(CartFacade);
  private readonly apiUrl = environment.apiUrl;

  private readonly token = signal<string | null>(this.tokenService.getToken());

  readonly isAuthenticated = computed(() => !!this.token());

  login(payload: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, payload).pipe(
      tap((response) => {
        if (!response.success || !response.token) {
          throw new Error(response.message || 'Login failed');
        }

        this.tokenService.setToken(response.token);
        this.token.set(response.token);
      }),
    );
  }

  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, payload).pipe(
      tap((response) => {
        if (!response.success) {
          throw new Error(response.message || 'Registration failed');
        }
      }),
    );
  }

  logout(): void {
    this.tokenService.removeToken();
    this.token.set(null);
    this.cartFacade.clearCart();
  }

  getValidToken(): string | null {
    const token = this.tokenService.getToken();

    if (!token || !this.tokenService.isTokenValid(token)) {
      this.logout();
      return null;
    }

    return token;
  }

  hasValidSession(): boolean {
    return !!this.getValidToken();
  }
}
