import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize, Observable, tap } from 'rxjs';
import { AuthResponse, CurrentUser, LoginRequest } from './auth.model';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly tokenKey = 'taskhub_token';
  private logoutInProgress = false;

  public currentUser = signal<CurrentUser | null>(null);

  constructor(
    private http: HttpClient,
    private router: Router,
  ) {}

  public login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', request).pipe(
      tap((response) => {
        localStorage.setItem(this.tokenKey, response.token);
        this.currentUser.set(response.user);
      }),
    );
  }

  public me(): Observable<CurrentUser> {
    return this.http
      .get<CurrentUser>('/api/auth/me')
      .pipe(tap((user) => this.currentUser.set(user)));
  }

  public initCurrentUser(): void {
    if (!this.getToken()) {
      this.currentUser.set(null);
      return;
    }

    this.me().subscribe({
      error: () => this.clearLocalSession(),
    });
  }

  public getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  public isLoggedIn(): boolean {
    return !!this.getToken();
  }

  public logout(): void {
    const token = this.getToken();

    if (!token) {
      this.clearLocalSession();
      return;
    }

    if (this.logoutInProgress) {
      return;
    }

    this.logoutInProgress = true;

    this.http
      .post<void>('/api/auth/logout', null)
      .pipe(
        finalize(() => {
          this.logoutInProgress = false;
        }),
      )
      .subscribe({
        next: () => {
          if (this.getToken() === token) {
            this.clearLocalSession();
          }
        },
        error: (error) => {
          if (this.getToken() !== token) {
            return;
          }

          if (error.status === 401) {
            this.clearLocalSession();
            return;
          }

          window.alert('Logout failed. Please try again.');
        },
      });
  }

  public clearLocalSession(): void {
    localStorage.removeItem(this.tokenKey);
    this.currentUser.set(null);
    this.router.navigate(['/auth/login']);
  }
}
