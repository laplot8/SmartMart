import { api } from '../../../services/api/httpClient';
import { setAuthTokens, setUserData, getUserData, clearAuthTokens, removeUserData } from '../../../services/api/httpClient';

export interface AuthResponse {
  success: boolean;
  data: {
    user: User;
    accessToken: string;
    refreshToken: string;
  };
}

export interface RegisterResponse {
  success: boolean;
  data: {
    user: User;
  };
}

export type HonorScoreReason =
  | 'order_cancelled'
  | 'report_rejected'
  | 'clean_order_streak'
  | 'admin_adjustment'
  | 'time_recovery';

export interface HonorScoreEvent {
  _id: string;
  delta: number;
  scoreAfter: number;
  reason: HonorScoreReason;
  note?: string;
  createdAt: string;
}

export interface HonorScoreData {
  score: number;
  history: HonorScoreEvent[];
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'customer' | 'seller' | 'admin';
  status: 'active' | 'inactive' | 'suspended';
  isEmailVerified?: boolean;
  phone?: string;
  avatar?: string;
  lastLoginAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role?: 'customer' | 'seller';
}

export interface VerifyEmailData {
  email: string;
  otp: string;
}

export interface ForgotPasswordData {
  email: string;
}

export interface ResetPasswordData {
  token: string;
  newPassword: string;
}

export interface SendOtpData {
  email: string;
}

export interface VerifyResetOtpData {
  email: string;
  otp: string;
}

export interface ResetWithOtpData {
  email: string;
  otp: string;
  newPassword: string;
}

export interface RefreshTokenResponse {
  success: boolean;
  data: {
    accessToken: string;
  };
}

export interface SellerApplicationInput {
  shopName: string;
  phone: string;
  description?: string;
  location?: string;
  sellsFromHome?: boolean;
}

export interface SellerApplicationData {
  status: 'pending' | 'approved' | 'rejected';
  shopName: string;
  phone: string;
  description?: string;
  location?: string;
  sellsFromHome: boolean;
  submittedAt: string;
  reviewedAt?: string;
}

export const authApi = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', credentials);
    return response.data;
  },

  googleSignIn: async (idToken: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/google', { idToken });
    return response.data;
  },

  register: async (data: RegisterData): Promise<RegisterResponse> => {
    const response = await api.post<RegisterResponse>('/auth/register', data);
    return response.data;
  },

  verifyEmail: async (data: VerifyEmailData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/verify-email', data);
    return response.data;
  },

  sendOtp: async (data: SendOtpData): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/send-otp', data);
    return response.data;
  },

  forgotPassword: async (data: ForgotPasswordData): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/forgot-password', data);
    return response.data;
  },

  sendResetOtp: async (data: SendOtpData): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/send-reset-otp', data);
    return response.data;
  },

  verifyResetOtp: async (
    data: VerifyResetOtpData,
  ): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/verify-reset-otp', data);
    return response.data;
  },

  resetWithOtp: async (data: ResetWithOtpData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/reset-with-otp', data);
    return response.data;
  },

  resetPassword: async (data: ResetPasswordData): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/reset-password', data);
    return response.data;
  },

  changePassword: async (
    oldPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/change-password', { oldPassword, newPassword });
    return response.data;
  },

  refreshToken: async (refreshToken: string): Promise<RefreshTokenResponse> => {
    const response = await api.post<RefreshTokenResponse>('/auth/refresh', { refreshToken });
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },

  getProfile: async (): Promise<User> => {
    const response = await api.get<{ success: boolean; data: User }>('/auth/profile');
    return response.data.data;
  },

  getHonorScore: async (): Promise<HonorScoreData> => {
    const response = await api.get<{ success: boolean; data: HonorScoreData }>('/auth/honor-score');
    return response.data.data;
  },

  updateProfile: async (data: Partial<User>): Promise<User> => {
    const response = await api.put<{ success: boolean; data: User }>('/auth/profile', data);
    return response.data.data;
  },

  uploadAvatar: async (image: { uri: string; name: string; type: string }): Promise<User> => {
    const formData = new FormData();
    formData.append('avatar', image as any);
    const response = await api.post<{ success: boolean; data: User }>('/auth/avatar', formData);
    return response.data.data;
  },

  submitSellerApplication: async (
    data: SellerApplicationInput,
  ): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/seller-application', data);
    return response.data;
  },

  getSellerApplicationStatus: async (): Promise<{
    success: boolean;
    data: { role: string; application: SellerApplicationData | null };
  }> => {
    const response = await api.get('/auth/seller-application');
    return response.data;
  },

  deleteAccount: async (
    scope: 'account' | 'shop',
    reason: string,
  ): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete('/auth/account', { data: { scope, reason } });
    return response.data;
  },
};

export const storeAuthData = async (authData: AuthResponse): Promise<void> => {
  await setAuthTokens(authData.data.accessToken, authData.data.refreshToken);
  await setUserData(authData.data.user);
};

export const loadStoredAuth = async (): Promise<User | null> => {
  return getUserData();
};

export const clearAuth = async (): Promise<void> => {
  await clearAuthTokens();
  await removeUserData();
};