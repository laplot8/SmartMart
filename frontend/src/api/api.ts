import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { showToast } from '../../utils/toast';

const API_BASE_URL = 'http://10.0.2.2:3000/api';

class ApiService {
  private client: AxiosInstance;
  private isRefreshing = false;
  private refreshTokenPromise: Promise<string> | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        const accessToken = await AsyncStorage.getItem('@access_token');
        if (accessToken && config.headers) {
          config.headers.Authorization = `Bearer ${accessToken}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        if (error.response?.status === 401 && !originalRequest._retry) {
          if (this.isRefreshing) {
            try {
              const newToken = await this.refreshTokenPromise!;
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
              }
              return this.client(originalRequest);
            } catch (err) {
              return Promise.reject(err);
            }
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const newToken = await this.refreshAccessToken();
            this.isRefreshing = false;
            this.refreshTokenPromise = null;

            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            return this.client(originalRequest);
          } catch (err) {
            this.isRefreshing = false;
            this.refreshTokenPromise = null;
            await this.clearAuthData();
            showToast.error('Session expired. Please log in again.');
            return Promise.reject(err);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private async refreshAccessToken(): Promise<string> {
    const refreshToken = await AsyncStorage.getItem('@refresh_token');
    if (!refreshToken) {
      throw new Error('No refresh token');
    }

    const response = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
    const { accessToken } = response.data.data;
    await AsyncStorage.setItem('@access_token', accessToken);
    return accessToken;
  }

  private async clearAuthData(): Promise<void> {
    await AsyncStorage.multiRemove(['@access_token', '@refresh_token', '@user_data']);
  }

  getClient(): AxiosInstance {
    return this.client;
  }
}

export const api = new ApiService().getClient();

export const setAuthTokens = async (accessToken: string, refreshToken: string): Promise<void> => {
  await AsyncStorage.multiSet([
    ['@access_token', accessToken],
    ['@refresh_token', refreshToken],
  ]);
};

export const clearAuthTokens = async (): Promise<void> => {
  await AsyncStorage.multiRemove(['@access_token', '@refresh_token', '@user_data']);
};

export const getStoredAccessToken = async (): Promise<string | null> => {
  return AsyncStorage.getItem('@access_token');
};

export const getStoredRefreshToken = async (): Promise<string | null> => {
  return AsyncStorage.getItem('@refresh_token');
};

export const setUserData = async (user: any): Promise<void> => {
  await AsyncStorage.setItem('@user_data', JSON.stringify(user));
};

export const getUserData = async (): Promise<any | null> => {
  const data = await AsyncStorage.getItem('@user_data');
  return data ? JSON.parse(data) : null;
};

export const removeUserData = async (): Promise<void> => {
  await AsyncStorage.removeItem('@user_data');
};