import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/authApi';
import {
  LoginCredentials,
  RegisterCredentials,
  ChangePasswordCredentials,
  User,
} from '../types/authTypes';
import {
  apiClient,
  getAccessToken,
  getCurrentOrganizationId,
  setAccessToken,
  setCurrentOrganizationId,
} from '@/app/api/apiClient';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export const useAuth = () => {
  const queryClient = useQueryClient();
  const [token, setTokenState] = useState<string | null>(getAccessToken);

  // Attempt silent refresh on initial application load to restore session from HttpOnly cookie
  const { isLoading: isInitializing } = useQuery({
    queryKey: ['auth', 'init'],
    queryFn: async () => {
      try {
        if (!getAccessToken()) {
          const res = await authApi.refresh();
          const accessToken = res.accessToken || res.token || '';
          setTokenState(accessToken);
          queryClient.setQueryData(['auth', 'me'], res.user);
          return res.user;
        }
      } catch {
        // No active refresh session
      }
      return null;
    },
    retry: false,
    staleTime: Infinity,
  });

  const {
    data: user,
    isLoading: isLoadingUser,
    refetch: refetchUser,
  } = useQuery<User>({
    queryKey: ['auth', 'me'],
    queryFn: authApi.getMe,
    enabled: !!token,
    retry: false,
  });

  // Ensure an active organization ID is set once authenticated so multi-tenant queries & RBAC run
  useEffect(() => {
    if (!token || getCurrentOrganizationId()) return;

    let cancelled = false;
    apiClient
      .get('/organizations')
      .then((res) => {
        if (cancelled) return;
        const orgs = res.data?.data;
        if (Array.isArray(orgs) && orgs.length > 0) {
          const firstOrgId = orgs[0].id || orgs[0].organizationId;
          if (firstOrgId) {
            setCurrentOrganizationId(firstOrgId);
            queryClient.invalidateQueries({ queryKey: ['me', 'permissions'] });
            queryClient.invalidateQueries({ queryKey: ['crm'] });
            queryClient.invalidateQueries({ queryKey: ['sales'] });
          }
        }
      })
      .catch(() => {
        // Ignore if user has no organization yet
      });

    return () => {
      cancelled = true;
    };
  }, [token, queryClient]);

  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => authApi.login(credentials),
    onSuccess: (data) => {
      const accessToken = data.accessToken || data.token || '';
      setAccessToken(accessToken);
      setTokenState(accessToken);
      queryClient.setQueryData(['auth', 'me'], data.user);
    },
  });

  const registerMutation = useMutation({
    mutationFn: (credentials: RegisterCredentials) => authApi.register(credentials),
  });

  const logoutMutation = useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      setAccessToken(null);
      setTokenState(null);
      queryClient.clear();
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: authApi.logoutAll,
    onSettled: () => {
      setAccessToken(null);
      setTokenState(null);
      queryClient.clear();
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (credentials: ChangePasswordCredentials) =>
      authApi.changePassword(credentials),
    onSuccess: () => {
      setAccessToken(null);
      setTokenState(null);
      queryClient.clear();
    },
  });

  const isAuthenticated = !!token || !!user;
  const authStatus: AuthStatus = isInitializing || isLoadingUser
    ? 'loading'
    : isAuthenticated
      ? 'authenticated'
      : 'unauthenticated';

  return {
    token,
    user,
    status: authStatus,
    isAuthenticated,
    isLoadingUser: isLoadingUser || isInitializing,
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,
    register: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    registerError: registerMutation.error,
    logout: logoutMutation.mutateAsync,
    logoutAll: logoutAllMutation.mutateAsync,
    changePassword: changePasswordMutation.mutateAsync,
    refetchUser,
  };
};
