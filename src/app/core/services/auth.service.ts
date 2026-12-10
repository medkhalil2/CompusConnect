import { Injectable, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { User, UserRole, AuthTokens, LoginCredentials, RegisterData } from '../models';
import { MOCK_CURRENT_USER, MOCK_USERS, simulateApiCall } from './mock-data';

/** Shared password for every demo persona in the prototype. */
export const DEMO_PASSWORD = 'demo123';

/** Marks a deliberate sign-out so a reload does not restore the demo user. */
const SIGNED_OUT_KEY = 'cc_signed_out';

@Injectable({ providedIn: 'root' })
export class AuthService {
  /** Current authenticated user */
  readonly currentUser = signal<User | null>(MOCK_CURRENT_USER);
  
  /** Auth tokens */
  readonly tokens = signal<AuthTokens | null>({
    accessToken: 'mock-access-token-default',
    refreshToken: 'mock-refresh-token-default',
    expiresIn: 3600,
  });
  
  /** Loading state */
  readonly isLoading = signal(false);
  
  /** Error message */
  readonly error = signal<string | null>(null);
  
  /** Computed: is user authenticated */
  readonly isAuthenticated = computed(() => !!this.currentUser());
  
  /** Computed: user role */
  readonly userRole = computed(() => this.currentUser()?.role ?? null);
  
  /** Computed: role checks */
  readonly isStudent = computed(() => this.userRole() === 'student');
  readonly isClubAdmin = computed(() => this.userRole() === 'club_admin');
  readonly isFaculty = computed(() => this.userRole() === 'faculty');
  readonly isAdmin = computed(() => this.userRole() === 'admin');
  readonly isStaff = computed(() => this.isFaculty() || this.isAdmin());

  constructor(private router: Router) {
    try {
      // An explicit sign-out marker is required: without it, clearing
      // cc_user on logout looks identical to a first visit, so the demo
      // persona below would silently sign the user back in on reload.
      if (localStorage.getItem(SIGNED_OUT_KEY) === 'true') {
        this.currentUser.set(null);
        this.tokens.set(null);
        return;
      }

      const storedUser = localStorage.getItem('cc_user');
      const storedTokens = localStorage.getItem('cc_tokens');
      if (storedUser) {
        this.currentUser.set(JSON.parse(storedUser));
      } else {
        this.currentUser.set(MOCK_CURRENT_USER);
      }
      if (storedTokens) {
        this.tokens.set(JSON.parse(storedTokens));
      }
    } catch {
      this.currentUser.set(MOCK_CURRENT_USER);
    }
  }

  selectPersona(user: User): void {
    this.currentUser.set(user);
    this.persistAuth(user, {
      accessToken: 'mock-access-token-' + Date.now(),
      refreshToken: 'mock-refresh-token-' + Date.now(),
      expiresIn: 3600,
    });
  }

  /** Login with email/password */
  async login(credentials: LoginCredentials): Promise<User> {
    this.isLoading.set(true);
    this.error.set(null);
    
    try {
      // Simulate API call - in real app, call backend
      const user = MOCK_USERS.find(u => u.email === credentials.email);
      
      if (!user) {
        throw new Error('Invalid email or password');
      }
      
      // In real app, verify password hash. The prototype accepts the shared
      // demo password only, so a wrong password fails like it would in production.
      if (credentials.password !== DEMO_PASSWORD) {
        throw new Error('Invalid email or password');
      }
      
      const tokens: AuthTokens = {
        accessToken: 'mock-access-token-' + Date.now(),
        refreshToken: 'mock-refresh-token-' + Date.now(),
        expiresIn: 3600,
      };
      
      await simulateApiCall(user);
      
      this.currentUser.set(user);
      this.tokens.set(tokens);
      this.persistAuth(user, tokens);
      
      return user;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Login failed');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Register new user */
  async register(data: RegisterData): Promise<User> {
    this.isLoading.set(true);
    this.error.set(null);
    
    try {
      // Check if email exists
      if (MOCK_USERS.some(u => u.email === data.email)) {
        throw new Error('Email already registered');
      }

      if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) {
        throw new Error('Passwords do not match');
      }
      
      const newUser: User = {
        id: 'user-' + Date.now(),
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      
      // In real app, this would be an API call
      await simulateApiCall(newUser);
      
      // Auto-login after registration
      const tokens: AuthTokens = {
        accessToken: 'mock-access-token-' + Date.now(),
        refreshToken: 'mock-refresh-token-' + Date.now(),
        expiresIn: 3600,
      };
      
      this.currentUser.set(newUser);
      this.tokens.set(tokens);
      this.persistAuth(newUser, tokens);
      
      return newUser;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Registration failed');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Logout current user */
  async logout(): Promise<void> {
    this.isLoading.set(true);
    try {
      // In real app, call logout endpoint to invalidate refresh token
      await simulateApiCall(void 0, 100);
    } finally {
      this.clearAuth();
      this.isLoading.set(false);
      this.router.navigate(['/auth/login']);
    }
  }

  /** Refresh access token */
  async refreshToken(): Promise<string | null> {
    const refreshToken = this.tokens()?.refreshToken;
    if (!refreshToken) return null;
    
    try {
      // In real app, call refresh endpoint
      const newTokens: AuthTokens = {
        accessToken: 'mock-access-token-' + Date.now(),
        refreshToken: 'mock-refresh-token-' + Date.now(),
        expiresIn: 3600,
      };
      
      await simulateApiCall(newTokens, 100);
      this.tokens.set(newTokens);
      localStorage.setItem('cc_tokens', JSON.stringify(newTokens));
      
      return newTokens.accessToken;
    } catch {
      this.clearAuth();
      return null;
    }
  }

  /** Get current access token */
  getAccessToken(): string | null {
    return this.tokens()?.accessToken ?? null;
  }

  /** Update user profile */
  async updateProfile(updates: Partial<User>): Promise<User> {
    const user = this.currentUser();
    if (!user) throw new Error('Not authenticated');
    
    const updatedUser = { ...user, ...updates, updatedAt: new Date() };
    await simulateApiCall(updatedUser);
    
    this.currentUser.set(updatedUser);
    localStorage.setItem('cc_user', JSON.stringify(updatedUser));
    
    return updatedUser;
  }

  /** Delete the current account and all locally stored data for it */
  async deleteAccount(): Promise<void> {
    const id = this.currentUser()?.id;
    if (id) {
      Object.keys(localStorage)
        .filter(k => k.startsWith(`cc_settings_${id}_`))
        .forEach(k => localStorage.removeItem(k));
    }
    await this.logout();
  }

  /** Check if user has required role */
  hasRole(roles: UserRole | UserRole[]): boolean {
    const role = this.userRole();
    if (!role) return false;
    const roleArray = Array.isArray(roles) ? roles : [roles];
    return roleArray.includes(role);
  }

  /** Persist auth to localStorage */
  private persistAuth(user: User, tokens: AuthTokens): void {
    localStorage.setItem('cc_user', JSON.stringify(user));
    localStorage.setItem('cc_tokens', JSON.stringify(tokens));
    localStorage.removeItem(SIGNED_OUT_KEY);
  }

  /** Clear auth state */
  private clearAuth(): void {
    this.currentUser.set(null);
    this.tokens.set(null);
    this.error.set(null);
    this.clearStorage();
  }

  private clearStorage(): void {
    localStorage.removeItem('cc_user');
    localStorage.removeItem('cc_tokens');
    localStorage.setItem(SIGNED_OUT_KEY, 'true');
  }

  /** Demo login helpers for prototype */
  async demoLoginAs(role: UserRole): Promise<User> {
    const user = MOCK_USERS.find(u => u.role === role);
    if (!user) {
      throw new Error('Invalid demo role');
    }
    return this.login({ email: user.email, password: DEMO_PASSWORD });
  }
}