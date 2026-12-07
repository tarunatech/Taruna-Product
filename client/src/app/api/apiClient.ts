import { useSyncExternalStore } from 'react';
import axios, { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { env } from '../config/env';
import { shouldAttachOrganizationHeader } from './organizationHeaderPolicy';

// In-Memory Token & Organization Storage (Prevents XSS token theft)
let inMemoryAccessToken: string | null = null;
let currentOrganizationId: string | null = null;
const orgListeners = new Set<() => void>();

export const setAccessToken = (token: string | null) => {
  inMemoryAccessToken = token;
};

export const getAccessToken = (): string | null => inMemoryAccessToken;

export const setCurrentOrganizationId = (orgId: string | null) => {
  currentOrganizationId = orgId;
  if (orgId) {
    localStorage.setItem('active_org_id', orgId);
  } else {
    localStorage.removeItem('active_org_id');
  }
  orgListeners.forEach((listener) => listener());
};

export const getCurrentOrganizationId = (): string | null => {
  if (!currentOrganizationId && typeof window !== 'undefined') {
    currentOrganizationId = localStorage.getItem('active_org_id');
  }
  return currentOrganizationId;
};

const subscribeOrg = (listener: () => void) => {
  orgListeners.add(listener);
  return () => orgListeners.delete(listener);
};

export const useOrganizationId = (): string | null => {
  return useSyncExternalStore(subscribeOrg, getCurrentOrganizationId, () => null);
};

export const apiClient: AxiosInstance = axios.create({
  baseURL: env.API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Send HttpOnly refresh cookies
  timeout: 15000,
});

// Request Interceptor: Attach in-memory JWT & active organization ID (excluding global /platform/admin routes)
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (inMemoryAccessToken && config.headers) {
      config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    }

    if (config.headers) {
      if (!shouldAttachOrganizationHeader(config.url, config.baseURL)) {
        delete config.headers['x-organization-id'];
        delete config.headers['X-Organization-ID'];
      } else {
        const orgId = getCurrentOrganizationId();
        if (orgId && !config.headers['x-organization-id']) {
          config.headers['x-organization-id'] = orgId;
        }
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Token Refresh Queue Management (Prevents Concurrent Refresh Storms)
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: any = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

// Response Interceptor: Silent Token Refresh & Loop Prevention
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error) => {
    const originalRequest = error.config;

    // Ignore 401 on login or refresh to prevent infinite loops
    const isAuthRoute =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/register');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => apiClient(originalRequest))
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Attempt silent refresh via HttpOnly cookie
        const refreshResponse = await axios.post(
          `${env.API_BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        );

        const newAccessToken =
          refreshResponse.data?.data?.accessToken || refreshResponse.data?.data?.token;

        if (newAccessToken) {
          setAccessToken(newAccessToken);
          processQueue(null);
          return apiClient(originalRequest);
        } else {
          throw new Error('No access token in refresh response');
        }
      } catch (refreshError) {
        processQueue(refreshError);
        setAccessToken(null);
        setCurrentOrganizationId(null);
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
