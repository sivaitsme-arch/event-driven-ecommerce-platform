import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, shareReplay, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthResponse, LoginRequest, RegisterRequest, UserRole, UserSession } from '../models/api.models';

const ACCESS_TOKEN_KEY = 'ecommerce_access_token';
const REFRESH_TOKEN_KEY = 'ecommerce_refresh_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly authUrl = `${API_BASE_URL}/api/v1/auth`;

  private refreshInFlight$: Observable<AuthResponse> | null = null;

  private readonly userSignal = signal<UserSession | null>(this.loadSessionFromStorage());

  readonly user = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null);
  readonly isAdmin = computed(() => this.userSignal()?.role === 'ROLE_ADMIN');

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authUrl}/login`, request).pipe(
      tap((tokens) => this.persistTokens(tokens))
    );
  }

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authUrl}/register`, request).pipe(
      tap((tokens) => this.persistTokens(tokens))
    );
  }

  refreshToken(): Observable<AuthResponse> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token available'));
    }

    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.http
        .post<AuthResponse>(`${this.authUrl}/refresh`, { refreshToken })
        .pipe(
          tap((tokens) => this.persistTokens(tokens)),
          shareReplay(1),
          finalize(() => {
            this.refreshInFlight$ = null;
          })
        );
    }

    return this.refreshInFlight$;
  }

  logout(redirect = true): void {
    const refreshToken = this.getRefreshToken();
    if (refreshToken) {
      this.http.post<void>(`${this.authUrl}/logout`, { refreshToken }).subscribe({
        error: () => {
          // Best-effort server revocation; clear local session regardless
        }
      });
    }
    this.clearSession();
    if (redirect) {
      this.router.navigate(['/login']);
    }
  }

  getAccessToken(): string | null {
    return isPlatformBrowser(this.platformId) ? localStorage.getItem(ACCESS_TOKEN_KEY) : null;
  }

  getRefreshToken(): string | null {
    return isPlatformBrowser(this.platformId) ? localStorage.getItem(REFRESH_TOKEN_KEY) : null;
  }

  private persistTokens(tokens: AuthResponse): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    }
    this.userSignal.set(this.decodeJwt(tokens.accessToken));
  }

  private clearSession(): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    }
    this.userSignal.set(null);
  }

  private loadSessionFromStorage(): UserSession | null {
    const token = this.getAccessToken();
    return token ? this.decodeJwt(token) : null;
  }

  private decodeJwt(token: string): UserSession | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        return null;
      }
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64)) as {
        sub?: string;
        userId?: number;
        role?: UserRole;
      };
      if (!payload.sub || !payload.userId || !payload.role) {
        return null;
      }
      return {
        userId: Number(payload.userId),
        email: payload.sub,
        role: payload.role
      };
    } catch {
      return null;
    }
  }
}
