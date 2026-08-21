import { apiClient, setAccessToken } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  AuthResponse,
  LoginCredentials,
  RegisterCredentials,
  ChangePasswordCredentials,
  User,
} from '../types/authTypes';

export const authApi = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', credentials);
    const data = response.data.data;
    const token = data.accessToken || data.token;
    if (token) {
      setAccessToken(token);
    }
    return data;
  },

  register: async (credentials: RegisterCredentials): Promise<User> => {
    const response = await apiClient.post<ApiResponse<User>>('/auth/register', credentials);
    return response.data.data;
  },

  refresh: async (): Promise<AuthResponse> => {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/refresh');
    const data = response.data.data;
    const token = data.accessToken || data.token;
    if (token) {
      setAccessToken(token);
    }
    return data;
  },

  getMe: async (): Promise<User> => {
    const response = await apiClient.get<ApiResponse<User>>('/auth/me');
    return response.data.data;
  },

  logout: async (): Promise<void> => {
    await apiClient.post('/auth/logout');
    setAccessToken(null);
  },

  logoutAll: async (): Promise<void> => {
    await apiClient.post('/auth/logout-all');
    setAccessToken(null);
  },

  changePassword: async (credentials: ChangePasswordCredentials): Promise<void> => {
    await apiClient.post('/auth/change-password', credentials);
    setAccessToken(null);
  },
};
