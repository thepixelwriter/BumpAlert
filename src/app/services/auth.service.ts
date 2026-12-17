import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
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

  async updateUsername(username: string): Promise<AuthUser> {
    const session = this.sessionSubject.value;
    if (!session) {
      throw new Error('Sign in before changing your username.');
    }

    const response = await firstValueFrom(
      this.http.patch<{ username: string }>(`${API_BASE_URL}/auth/username`, { username }, {
        headers: new HttpHeaders({ Authorization: `Bearer ${session.token}` }),
      }),
    );
    const updatedSession = {
      ...session,
      user: { ...session.user, username: response.username },
    };
    this.saveSession(updatedSession);
    return updatedSession.user;
  }

  signOut(): void {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    this.sessionSubject.next(null);
  }

  private saveSession(session: AuthSession): void {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    this.sessionSubject.next(session);
  }

  private readStoredSession(): AuthSession | null {
    const stored = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!stored) {
      return null;
    }

    try {
      const session: unknown = JSON.parse(stored);
      if (isAuthSession(session)) {
        return session;
      }
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (error) {
      console.warn('BumpAlert: unable to restore the saved sign-in session', error);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
    return null;
  }
}
