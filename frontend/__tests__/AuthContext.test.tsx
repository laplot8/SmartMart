import React from 'react';
import { render, act } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { authApi, storeAuthData, loadStoredAuth, clearAuth, User } from '../src/features/auth/api/authApi';

jest.mock('../src/features/auth/api/authApi');
jest.mock('../src/utils/toast', () => ({
  showToast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));
jest.mock('../src/services/notification/firebaseMessaging', () => ({
  initPushNotifications: jest.fn(),
  unregisterDeviceFromBackend: jest.fn().mockResolvedValue(undefined),
}));

const mockAuthApi = authApi as jest.Mocked<typeof authApi>;
const mockStoreAuthData = storeAuthData as jest.MockedFunction<typeof storeAuthData>;
const mockLoadStoredAuth = loadStoredAuth as jest.MockedFunction<typeof loadStoredAuth>;
const mockClearAuth = clearAuth as jest.MockedFunction<typeof clearAuth>;

const flushPromises = async () => {
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  });
};

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 'user123',
  email: 'test@example.com',
  firstName: 'John',
  lastName: 'Doe',
  role: 'customer',
  status: 'active',
  isEmailVerified: true,
  ...overrides,
});

const makeAuthResponse = (user: User) => ({
  success: true,
  data: {
    user,
    accessToken: 'access-token-123',
    refreshToken: 'refresh-token-123',
  },
});

describe('AuthContext', () => {
   let auth: ReturnType<typeof useAuth> | null = null;
  let unmount: (() => void) | undefined;

  beforeEach(() => {
    jest.clearAllMocks();
    mockLoadStoredAuth.mockResolvedValue(null);
    auth = null;
    unmount = undefined;
  });

  afterEach(() => {
    if (unmount) unmount();
  });

  const Harness = () => {
    auth = useAuth();
    return null;
  };

  const setup = async () => {
    const utils = await render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    );
    unmount = utils.unmount;
    await flushPromises();
  };

  describe('initialization', () => {
    it('starts with isLoading true, ready false and user null', async () => {
      mockLoadStoredAuth.mockImplementation(() => new Promise(() => {}));
      const utils = await render(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );
      unmount = utils.unmount;

      expect(auth!.isLoading).toBe(true);
      expect(auth!.ready).toBe(false);
      expect(auth!.user).toBeNull();
      expect(auth!.isAuthenticated).toBe(false);
    });

    it('loads stored auth on mount and becomes ready', async () => {
      const storedUser = makeUser();
      mockLoadStoredAuth.mockResolvedValue(storedUser);

      await setup();

      expect(mockLoadStoredAuth).toHaveBeenCalled();
      expect(auth!.user).toEqual(storedUser);
      expect(auth!.isAuthenticated).toBe(true);
      expect(auth!.currentUserId).toBe('user123');
      expect(auth!.ready).toBe(true);
      expect(auth!.isLoading).toBe(false);
    });

    it('handles loadStoredAuth failure gracefully', async () => {
      mockLoadStoredAuth.mockRejectedValue(new Error('Storage error'));

      await setup();

      expect(auth!.ready).toBe(true);
      expect(auth!.user).toBeNull();
      expect(auth!.isAuthenticated).toBe(false);
    });
  });

  describe('login', () => {
    it('successfully logs in, stores auth data and sets user', async () => {
      const user = makeUser();
      const authResponse = makeAuthResponse(user);
      mockAuthApi.login.mockResolvedValue(authResponse);
      mockStoreAuthData.mockResolvedValue(undefined);

      await setup();

      let loginResult: User | null = null;
      await act(async () => {
        loginResult = await auth!.login('test@example.com', 'password123');
      });

      expect(mockAuthApi.login).toHaveBeenCalledWith({ email: 'test@example.com', password: 'password123' });
      expect(mockStoreAuthData).toHaveBeenCalledWith(authResponse);
      expect(loginResult).toEqual(user);
      expect(auth!.user).toEqual(user);
      expect(auth!.isAuthenticated).toBe(true);
      expect(auth!.currentUserId).toBe('user123');
    });

    it('throws and does not set user when login fails', async () => {
      const error = new Error('Invalid credentials');
      (error as any).response = { data: { message: 'Invalid credentials' } };
      mockAuthApi.login.mockRejectedValue(error);

      await setup();

      await expect(
        act(async () => {
          await auth!.login('test@example.com', 'wrongpassword');
        }),
      ).rejects.toThrow();

      expect(mockStoreAuthData).not.toHaveBeenCalled();
      expect(auth!.user).toBeNull();
      expect(auth!.isAuthenticated).toBe(false);
    });

    it('handles network error during login', async () => {
      mockAuthApi.login.mockRejectedValue(new Error('Network error'));

      await setup();

      await expect(
        act(async () => {
          await auth!.login('test@example.com', 'password123');
        }),
      ).rejects.toThrow('Network error');

      expect(auth!.user).toBeNull();
    });
  });

  describe('register', () => {
    it('successfully registers but does not establish a session (OTP verification required first)', async () => {
      const user = makeUser({ id: 'user456', email: 'new@example.com', firstName: 'Jane', lastName: 'Smith', isEmailVerified: false });
      const authResponse = makeAuthResponse(user);
      mockAuthApi.register.mockResolvedValue(authResponse);

      await setup();

      await act(async () => {
        await auth!.register({
          email: 'new@example.com',
          password: 'password123',
          firstName: 'Jane',
          lastName: 'Smith',
          phone: '1234567890',
          role: 'customer',
        });
      });

      expect(mockAuthApi.register).toHaveBeenCalledWith({
        email: 'new@example.com',
        password: 'password123',
        firstName: 'Jane',
        lastName: 'Smith',
        phone: '1234567890',
        role: 'customer',
      });
      // A killed/reopened app must not resume as logged-in before the OTP
      // is ever verified, so register() deliberately never stores auth data
      // or sets the user — that only happens via verifyEmail().
      expect(mockStoreAuthData).not.toHaveBeenCalled();
      expect(auth!.user).toBeNull();
      expect(auth!.isAuthenticated).toBe(false);
    });

    it('throws and does not set user when registration fails', async () => {
      const error = new Error('Email already exists');
      (error as any).response = { data: { message: 'Email already exists' } };
      mockAuthApi.register.mockRejectedValue(error);

      await setup();

      await expect(
        act(async () => {
          await auth!.register({
            email: 'existing@example.com',
            password: 'password123',
            firstName: 'Jane',
            lastName: 'Smith',
          });
        }),
      ).rejects.toThrow();

      expect(mockStoreAuthData).not.toHaveBeenCalled();
      expect(auth!.isAuthenticated).toBe(false);
    });
  });

  describe('logout', () => {
    it('calls logout API, clears auth data and resets user state', async () => {
      const authResponse = makeAuthResponse(makeUser());
      mockAuthApi.login.mockResolvedValue(authResponse);
      mockStoreAuthData.mockResolvedValue(undefined);
      mockAuthApi.logout.mockResolvedValue(undefined);
      mockClearAuth.mockResolvedValue(undefined);

      await setup();

      await act(async () => {
        await auth!.login('test@example.com', 'password123');
      });
      expect(auth!.isAuthenticated).toBe(true);

      await act(async () => {
        await auth!.logout();
      });

      expect(mockAuthApi.logout).toHaveBeenCalled();
      expect(mockClearAuth).toHaveBeenCalled();
      expect(auth!.user).toBeNull();
      expect(auth!.isAuthenticated).toBe(false);
      expect(auth!.currentUserId).toBeNull();
    });

    it('clears auth data even if logout API call fails', async () => {
      const authResponse = makeAuthResponse(makeUser());
      mockAuthApi.login.mockResolvedValue(authResponse);
      mockStoreAuthData.mockResolvedValue(undefined);
      mockAuthApi.logout.mockRejectedValue(new Error('API error'));
      mockClearAuth.mockResolvedValue(undefined);

      await setup();

      await act(async () => {
        await auth!.login('test@example.com', 'password123');
      });

      await act(async () => {
        await auth!.logout();
      });

      expect(mockClearAuth).toHaveBeenCalled();
      expect(auth!.user).toBeNull();
      expect(auth!.isAuthenticated).toBe(false);
    });
  });

  describe('token persistence', () => {
    it('persists tokens and user data via storeAuthData on login', async () => {
      const user = makeUser();
      const authResponse = makeAuthResponse(user);
      mockAuthApi.login.mockResolvedValue(authResponse);
      mockStoreAuthData.mockResolvedValue(undefined);

      await setup();

      await act(async () => {
        await auth!.login('test@example.com', 'password123');
      });

      expect(mockStoreAuthData).toHaveBeenCalledWith(authResponse);
    });

    it('clears tokens and user data via clearAuth on logout', async () => {
      const authResponse = makeAuthResponse(makeUser());
      mockAuthApi.login.mockResolvedValue(authResponse);
      mockStoreAuthData.mockResolvedValue(undefined);
      mockAuthApi.logout.mockResolvedValue(undefined);
      mockClearAuth.mockResolvedValue(undefined);

      await setup();

      await act(async () => {
        await auth!.login('test@example.com', 'password123');
      });
      await act(async () => {
        await auth!.logout();
      });

      expect(mockClearAuth).toHaveBeenCalled();
    });

    it('restores user from persisted storage on app restart', async () => {
      const storedUser = makeUser();
      mockLoadStoredAuth.mockResolvedValue(storedUser);

      await setup();

      expect(mockLoadStoredAuth).toHaveBeenCalled();
      expect(auth!.user).toEqual(storedUser);
      expect(auth!.isAuthenticated).toBe(true);
    });

    it('does not restore auth when storage is empty', async () => {
      mockLoadStoredAuth.mockResolvedValue(null);

      await setup();

      expect(auth!.user).toBeNull();
      expect(auth!.isAuthenticated).toBe(false);
    });
  });

  describe('setCurrentUser', () => {
    it('sets user when userId matches a stored user', async () => {
      const storedUser = makeUser();
      mockLoadStoredAuth.mockResolvedValue(storedUser);

      await setup();

      await act(async () => {
        await auth!.setCurrentUser('user123');
      });

      expect(auth!.user).toEqual(storedUser);
      expect(auth!.currentUserId).toBe('user123');
    });

    it('does not change user when userId does not match stored user', async () => {
      const storedUser = makeUser();
      mockLoadStoredAuth.mockResolvedValue(storedUser);

      await setup();

      await act(async () => {
        await auth!.setCurrentUser('other-user');
      });

      expect(auth!.user).toEqual(storedUser);
    });

    it('clears auth when null userId provided', async () => {
      const storedUser = makeUser();
      mockLoadStoredAuth.mockResolvedValue(storedUser);
      mockClearAuth.mockResolvedValue(undefined);

      await setup();

      await act(async () => {
        await auth!.setCurrentUser(null);
      });

      expect(mockClearAuth).toHaveBeenCalled();
      expect(auth!.user).toBeNull();
      expect(auth!.isAuthenticated).toBe(false);
    });
  });
});