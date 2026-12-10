import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { User, UserRole, AuthTokens, LoginCredentials, RegisterData } from '../models';
import { MOCK_USERS, MOCK_CURRENT_USER, simulateApiCall } from './mock-data';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock sessionStorage
const sessionStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'sessionStorage', { value: sessionStorageMock });

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
    sessionStorageMock.getItem.mockReturnValue(null);

    TestBed.configureTestingModule({
      providers: [AuthService],
    });
    service = TestBed.inject(AuthService);
  });

  describe('initial state', () => {
    it('should have currentUser signal with mock user', () => {
      expect(service.currentUser()).toBeTruthy();
      expect(service.currentUser()?.email).toBe('student@episup.edu');
    });

    it('should have tokens signal with mock tokens', () => {
      expect(service.tokens()).toBeTruthy();
      expect(service.tokens()?.accessToken).toBeTruthy();
    });

    it('should have isAuthenticated computed as true', () => {
      expect(service.isAuthenticated()).toBe(true);
    });

    it('should have userRole computed correctly', () => {
      expect(service.userRole()).toBe('student');
    });

    it('should have isStudent computed as true', () => {
      expect(service.isStudent()).toBe(true);
      expect(service.isClubAdmin()).toBe(false);
      expect(service.isFaculty()).toBe(false);
      expect(service.isAdmin()).toBe(false);
    });
  });

  describe('selectPersona', () => {
    it('should switch to club_admin persona', () => {
      const clubAdmin = MOCK_USERS.find(u => u.role === 'club_admin');
      expect(clubAdmin).toBeTruthy();

      service.selectPersona(clubAdmin!);
      
      expect(service.currentUser()).toEqual(clubAdmin);
      expect(service.userRole()).toBe('club_admin');
      expect(service.isClubAdmin()).toBe(true);
      expect(service.isStudent()).toBe(false);
    });

    it('should switch to admin persona', () => {
      const admin = MOCK_USERS.find(u => u.role === 'admin');
      expect(admin).toBeTruthy();

      service.selectPersona(admin!);
      
      expect(service.currentUser()).toEqual(admin);
      expect(service.userRole()).toBe('admin');
      expect(service.isAdmin()).toBe(true);
    });

    it('should persist auth to localStorage with cc_user key', () => {
      const clubAdmin = MOCK_USERS.find(u => u.role === 'club_admin');
      service.selectPersona(clubAdmin!);
      
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'cc_user',
        expect.stringContaining('club_admin')
      );
    });
  });

  describe('login', () => {
    it('should login successfully with valid credentials', async () => {
      const credentials: LoginCredentials = {
        email: 'student@episup.edu',
        password: 'demo123',
      };

      const user = await service.login(credentials);
      
      expect(user).toBeTruthy();
      expect(user.email).toBe(credentials.email);
      expect(service.currentUser()).toEqual(user);
      expect(service.isAuthenticated()).toBe(true);
    });

    it('should throw error for invalid email', async () => {
      const credentials: LoginCredentials = {
        email: 'invalid@episup.edu',
        password: 'demo123',
      };

      await expect(service.login(credentials)).rejects.toThrow('Invalid email or password');
    });

    it('should throw error for invalid password', async () => {
      const credentials: LoginCredentials = {
        email: 'student@episup.edu',
        password: 'wrongpassword',
      };

      await expect(service.login(credentials)).rejects.toThrow('Invalid email or password');
    });

    it('should set isLoading during login', async () => {
      const credentials: LoginCredentials = {
        email: 'student@episup.edu',
        password: 'demo123',
      };

      const loginPromise = service.login(credentials);
      expect(service.isLoading()).toBe(true);
      
      await loginPromise;
      expect(service.isLoading()).toBe(false);
    });
  });

  describe('register', () => {
    it('should register new user successfully', async () => {
      const registerData: RegisterData = {
        email: 'newuser@episup.edu',
        password: 'password123',
        confirmPassword: 'password123',
        firstName: 'New',
        lastName: 'User',
        role: 'student',
      };

      const user = await service.register(registerData);
      
      expect(user).toBeTruthy();
      expect(user.email).toBe(registerData.email);
      expect(user.firstName).toBe(registerData.firstName);
      expect(user.lastName).toBe(registerData.lastName);
      expect(user.role).toBe(registerData.role);
    });

    it('should throw error if email already exists', async () => {
      const registerData: RegisterData = {
        email: 'student@episup.edu',
        password: 'password123',
        confirmPassword: 'password123',
        firstName: 'Priya',
        lastName: 'Sharma',
        role: 'student',
      };

      await expect(service.register(registerData)).rejects.toThrow('Email already registered');
    });

    it('should throw error if passwords do not match', async () => {
      const registerData: RegisterData = {
        email: 'newuser@episup.edu',
        password: 'password123',
        confirmPassword: 'differentpassword',
        firstName: 'New',
        lastName: 'User',
        role: 'student',
      };

      await expect(service.register(registerData)).rejects.toThrow('Passwords do not match');
    });
  });

  describe('logout', () => {
    it('should clear current user and tokens', async () => {
      await service.logout();
      
      expect(service.currentUser()).toBeNull();
      expect(service.tokens()).toBeNull();
      expect(service.isAuthenticated()).toBe(false);
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('cc_user');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('cc_tokens');
    });

    it('should clear error state', async () => {
      // Trigger an error first by trying invalid login
      try {
        await service.login({ email: 'invalid@test.com', password: 'wrong' });
      } catch {
        // Expected to throw
      }
      expect(service.error()).toBeTruthy();

      await service.logout();
      expect(service.error()).toBeNull();
    });

    it('should stay signed out after a reload', async () => {
      await service.logout();

      // Replay what logout wrote to storage, then build a fresh service the
      // way a page reload would. Without the sign-out marker, an empty
      // cc_user looks like a first visit and resurrects the demo persona.
      localStorageMock.getItem.mockImplementation((key: string) =>
        key === 'cc_signed_out' ? 'true' : null
      );

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [AuthService] });
      const reloaded = TestBed.inject(AuthService);

      expect(reloaded.currentUser()).toBeNull();
      expect(reloaded.isAuthenticated()).toBe(false);
    });
  });

  describe('refreshToken', () => {
    it('should return new access token when refresh token exists', async () => {
      const newToken = await service.refreshToken();
      
      expect(newToken).toBeTruthy();
      expect(typeof newToken).toBe('string');
      expect(service.tokens()?.accessToken).toBe(newToken);
    });

    it('should return null and logout when no refresh token', async () => {
      await service.logout(); // Clear tokens
      
      const newToken = await service.refreshToken();
      
      expect(newToken).toBeNull();
    });
  });

  describe('getAccessToken', () => {
    it('should return current access token', () => {
      const token = service.getAccessToken();
      expect(token).toBeTruthy();
    });

    it('should return null when no tokens', async () => {
      await service.logout();
      expect(service.getAccessToken()).toBeNull();
    });
  });

  describe('updateProfile', () => {
    it('should update user profile', async () => {
      const updates = { firstName: 'Updated', lastName: 'Name' };
      const updatedUser = await service.updateProfile(updates);
      
      expect(updatedUser.firstName).toBe('Updated');
      expect(updatedUser.lastName).toBe('Name');
      expect(service.currentUser()).toEqual(updatedUser);
    });

    it('should throw error when not authenticated', async () => {
      await service.logout();
      
      await expect(service.updateProfile({ firstName: 'Test' })).rejects.toThrow('Not authenticated');
    });
  });

  describe('hasRole', () => {
    it('should return true for matching role', () => {
      expect(service.hasRole('student')).toBe(true);
      expect(service.hasRole(['student', 'club_admin'])).toBe(true);
    });

    it('should return false for non-matching role', () => {
      expect(service.hasRole('admin')).toBe(false);
      expect(service.hasRole(['club_admin', 'faculty'])).toBe(false);
    });

    it('should return false when not authenticated', async () => {
      await service.logout();
      expect(service.hasRole('student')).toBe(false);
    });
  });

  describe('demoLoginAs', () => {
    it('should login as student', async () => {
      const user = await service.demoLoginAs('student');
      expect(user.role).toBe('student');
      expect(service.isStudent()).toBe(true);
    });

    it('should login as club_admin', async () => {
      const user = await service.demoLoginAs('club_admin');
      expect(user.role).toBe('club_admin');
      expect(service.isClubAdmin()).toBe(true);
    });

    it('should login as faculty', async () => {
      const user = await service.demoLoginAs('faculty');
      expect(user.role).toBe('faculty');
      expect(service.isFaculty()).toBe(true);
    });

    it('should login as admin', async () => {
      const user = await service.demoLoginAs('admin');
      expect(user.role).toBe('admin');
      expect(service.isAdmin()).toBe(true);
    });

    it('should throw for invalid role', async () => {
      await expect(service.demoLoginAs('invalid' as UserRole)).rejects.toThrow('Invalid demo role');
    });
  });
});