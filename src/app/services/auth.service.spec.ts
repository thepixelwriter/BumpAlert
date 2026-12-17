import { HttpClient, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from './api-endpoint';
import { AuthService, AuthUser } from './auth.service';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  const user: AuthUser = {
    id: 'user-1',
    name: 'Road Rider',
    username: 'road_rider',
    email: 'rider@example.test',
    provider: 'local',
    googleId: null,
    avatarUrl: null,
  };
  const session = { token: 'persistent-test-token', user };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('persists login state across service instances', async () => {
    const login = auth.login('road_rider', 'test-password');
    http.expectOne(`${API_BASE_URL}/auth/login`).flush(session);
    await login;

    expect(localStorage.getItem('bumpalert_session')).toBe(JSON.stringify(session));
    const restored = new AuthService(TestBed.inject(HttpClient));
    expect(restored.currentUser).toEqual(user);
  });

  it('migrates an existing tab session into persistent storage', () => {
    sessionStorage.setItem('bumpalert_session', JSON.stringify(session));

    const restored = new AuthService(TestBed.inject(HttpClient));

    expect(restored.currentUser).toEqual(user);
    expect(localStorage.getItem('bumpalert_session')).toBe(JSON.stringify(session));
    expect(sessionStorage.getItem('bumpalert_session')).toBeNull();
  });

  it('clears a saved session when the API says its password version is invalid', async () => {
    localStorage.setItem('bumpalert_session', JSON.stringify(session));
    const restored = new AuthService(TestBed.inject(HttpClient));
    const validation = restored.validateStoredSession();
    const request = http.expectOne(`${API_BASE_URL}/auth/session`);
    request.flush({ error: 'Your session is no longer valid.' }, { status: 401, statusText: 'Unauthorized' });
    await validation;

    expect(restored.currentUser).toBeNull();
    expect(localStorage.getItem('bumpalert_session')).toBeNull();
  });
});
