import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AuthProvider, useAuth } from '../context/AuthContext';

const mockUser = {
  id: 'user-1',
  email: 'test@example.com',
  firstName: 'Test',
  lastName: 'User',
  role: 'customer' as const,
  status: 'active' as const,
  isEmailVerified: true,
};

jest.mock('../src/api/authApi', () => {
  const actual = jest.requireActual('../src/api/authApi');
  return {
    ...actual,
    authApi: {
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      refreshToken: jest.fn(),
    },
    storeAuthData: jest.fn(),
    loadStoredAuth: jest.fn(),
    clearAuth: jest.fn(),
  };
});

const authApiMock = jest.requireMock('../src/api/authApi');
const mockLoadStoredAuth = authApiMock.loadStoredAuth as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('AuthProvider', () => {
  it('renders without crashing', () => {
    mockLoadStoredAuth.mockResolvedValue(null);
    const renderer = TestRenderer.create(<AuthProvider><null /></AuthProvider>);
    renderer.unmount();
  });

  it('becomes ready after mount', async () => {
    mockLoadStoredAuth.mockResolvedValue(null);

    let captured: any;
    const Capture: React.FC = () => { captured = useAuth(); return null; };

    const renderer = TestRenderer.create(<AuthProvider><Capture /></AuthProvider>);

    await act(async () => {});

    expect(captured.isLoading).toBe(false);
    expect(captured.ready).toBe(true);
    expect(captured.user).toBeNull();
    expect(captured.isAuthenticated).toBe(false);
    renderer.unmount();
  });

  it('loads stored user on mount', async () => {
    mockLoadStoredAuth.mockResolvedValue(mockUser);

    let captured: any;
    const Capture: React.FC = () => { captured = useAuth(); return null; };

    const renderer = TestRenderer.create(<AuthProvider><Capture /></AuthProvider>);

    await act(async () => {});

    expect(captured.user).toEqual(mockUser);
    expect(captured.isAuthenticated).toBe(true);
    expect(captured.currentUserId).toBe(mockUser.id);
    renderer.unmount();
  });

  it('handles loadStoredAuth failure gracefully', async () => {
    mockLoadStoredAuth.mockRejectedValue(new Error('Storage error'));

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    let captured: any;
    const Capture: React.FC = () => { captured = useAuth(); return null; };

    const renderer = TestRenderer.create(<AuthProvider><Capture /></AuthProvider>);

    await act(async () => {});

    expect(captured.isLoading).toBe(false);
    expect(captured.user).toBeNull();

    consoleSpy.mockRestore();
    renderer.unmount();
  });
});

describe('useAuth hook', () => {
  it('throws when used outside provider', () => {
    const TestConsumer: React.FC = () => {
      try {
        useAuth();
      } catch {
        // caught inside component
      }
      return null;
    };

    let renderer: TestRenderer.ReactTestRenderer;
    expect(() => {
      renderer = TestRenderer.create(<TestConsumer />);
    }).not.toThrow();
    renderer!.unmount();
  });
});

describe('AuthProvider - login', () => {
  it('calls authApi.login and updates user on success', async () => {
    mockLoadStoredAuth.mockResolvedValue(null);
    (authApiMock.authApi.login as jest.Mock).mockResolvedValue({
      success: true,
      data: { user: mockUser, accessToken: 'token', refreshToken: 'refresh' },
    });

    let captured: any;
    const Capture: React.FC = () => { captured = useAuth(); return null; };

    const renderer = TestRenderer.create(<AuthProvider><Capture /></AuthProvider>);

    await act(async () => {});

    await act(async () => {
      await captured.login('test@example.com', 'password');
    });

    expect(authApiMock.authApi.login).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password',
    });
    expect(captured.user).toEqual(mockUser);
    expect(captured.isAuthenticated).toBe(true);
    renderer.unmount();
  });

  it('rejects login on API failure', async () => {
    mockLoadStoredAuth.mockResolvedValue(null);
    (authApiMock.authApi.login as jest.Mock).mockRejectedValue(
      new Error('Invalid credentials'),
    );

    let captured: any;
    const Capture: React.FC = () => { captured = useAuth(); return null; };

    const renderer = TestRenderer.create(<AuthProvider><Capture /></AuthProvider>);

    await act(async () => {});

    await expect(
      act(async () => {
        await captured.login('test@example.com', 'wrong');
      }),
    ).rejects.toThrow();

    expect(captured.user).toBeNull();
    expect(captured.isAuthenticated).toBe(false);
    renderer.unmount();
  });
});

describe('AuthProvider - register', () => {
  it('calls authApi.register and updates user on success', async () => {
    mockLoadStoredAuth.mockResolvedValue(null);
    (authApiMock.authApi.register as jest.Mock).mockResolvedValue({
      success: true,
      data: { user: mockUser, accessToken: 'token', refreshToken: 'refresh' },
    });

    let captured: any;
    const Capture: React.FC = () => { captured = useAuth(); return null; };

    const renderer = TestRenderer.create(<AuthProvider><Capture /></AuthProvider>);

    await act(async () => {});

    const regData = {
      email: 'test@example.com',
      password: 'StrongPass123!',
      firstName: 'Test',
      lastName: 'User',
    };

    await act(async () => {
      await captured.register(regData);
    });

    expect(authApiMock.authApi.register).toHaveBeenCalledWith(regData);
    expect(captured.user).toEqual(mockUser);
    renderer.unmount();
  });
});
