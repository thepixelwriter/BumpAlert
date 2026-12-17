import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from './api-endpoint';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  email: string;
  provider: string;
  googleId: string | null;
  avatarUrl: string | null;
}

interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface UsernameAvailability {
  available: boolean;
  remainingChanges: number;
}

type AuthResponse = AuthSession;

const SESSION_STORAGE_KEY = 'bumpalert_session';

function isAuthSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== 'object' || !('token' in value) || !('user' in value)) {
    return false;
  }
  const user = value.user;
  return typeof value.token === 'string' &&
    !!user &&
    typeof user === 'object' &&
    'id' in user &&
    typeof user.id === 'string' &&
    'name' in user &&
    typeof user.name === 'string' &&
    'username' in user &&
    typeof user.username === 'string' &&
    'email' in user &&
    typeof user.email === 'string' &&
    'provider' in user &&
    typeof user.provider === 'string' &&
    'googleId' in user &&
    (typeof user.googleId === 'string' || user.googleId === null) &&
    'avatarUrl' in user &&
    (typeof user.avatarUrl === 'string' || user.avatarUrl === null);
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly sessionSubject = new BehaviorSubject<AuthSession | null>(this.readStoredSession());
  readonly session$ = this.sessionSubject.asObservable();

  constructor(private readonly http: HttpClient) {}

  get currentUser(): AuthUser | null {
    return this.sessionSubject.value?.user ?? null;
  }

  get accessToken(): string | null {
    return this.sessionSubject.value?.token ?? null;
  }

  async login(identifier: string, password: string): Promise<AuthUser> {
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(`${API_BASE_URL}/auth/login`, { identifier, password }),
    );
    this.saveSession(response);
    return response.user;
  }

  async register(name: string, username: string, email: string, password: string): Promise<AuthUser> {
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(`${API_BASE_URL}/auth/register`, { name, username, email, password }),
    );
    this.saveSession(response);
    return response.user;
  }

  async checkUsernameAvailability(username: string): Promise<UsernameAvailability> {
    const session = this.sessionSubject.value;
    if (!session) {
      throw new Error('Sign in before checking username availability.');
    }

    return firstValueFrom(
      this.http.get<UsernameAvailability>(`${API_BASE_URL}/auth/username-availability`, {
        headers: new HttpHeaders({ Authorization: `Bearer ${session.token}` }),
        params: new HttpParams().set('username', username),
      }),
    );
  }

  async updateUsername(username: string): Promise<{ user: AuthUser; remainingChanges: number }> {
    const session = this.sessionSubject.value;
    if (!session) {
      throw new Error('Sign in before changing your username.');
    }

    const response = await firstValueFrom(
      this.http.patch<{ username: string; remainingChanges: number }>(`${API_BASE_URL}/auth/username`, { username }, {
        headers: new HttpHeaders({ Authorization: `Bearer ${session.token}` }),
      }),
    );
    const updatedSession = {
      ...session,
      user: { ...session.user, username: response.username },
    };
    this.saveSession(updatedSession);
    return { user: updatedSession.user, remainingChanges: response.remainingChanges };
  }

  async validateStoredSession(): Promise<void> {
    const session = this.sessionSubject.value;
    if (!session) {
      return;
    }

    try {
      await firstValueFrom(this.http.get<{ valid: boolean }>(`${API_BASE_URL}/auth/session`, {
        headers: new HttpHeaders({ Authorization: `Bearer ${session.token}` }),
      }));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.clearSession();
        return;
      }
      console.warn('BumpAlert: unable to validate the saved sign-in session', error);
    }
  }

  signOut(): void {
    const token = this.accessToken;
    this.clearSession();
    if (!token) {
      return;
    }

    void firstValueFrom(this.http.post<void>(`${API_BASE_URL}/auth/logout`, {}, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    })).catch((error: unknown) => {
      console.warn('BumpAlert: server session could not be revoked during sign-out', error);
    });
  }

  invalidateSession(): void {
    this.clearSession();
  }

  private saveSession(session: AuthSession): void {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    this.sessionSubject.next(session);
  }

  private readStoredSession(): AuthSession | null {
    let stored = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!stored) {
      stored = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (stored) {
        localStorage.setItem(SESSION_STORAGE_KEY, stored);
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }
    if (!stored) {
      return null;
    }

    try {
      const session: unknown = JSON.parse(stored);
      if (isAuthSession(session)) {
        return session;
      }
      this.removeStoredSession();
    } catch (error) {
      console.warn('BumpAlert: unable to restore the saved sign-in session', error);
      this.removeStoredSession();
    }
    return null;
  }

  private clearSession(): void {
    this.removeStoredSession();
    this.sessionSubject.next(null);
  }

  private removeStoredSession(): void {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  }
}
