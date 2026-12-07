import { useState, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/authApi';
import { clearOnboardingState } from '@/features/onboarding/utils/onboardingStorage';
import {
  LoginCredentials,
  RegisterCredentials,
  ChangePasswordCredentials,
  User,
} from '../types/authTypes';
import { normalizeClientPlatformRole } from './platformRoleAccess';
import { reconcileUserOrganizationSelection } from '../utils/onboardingRouting';
import { organizationApi } from '@/features/platform/api/organizationApi';
import {
  getAccessToken,
  getCurrentOrganizationId,
  setAccessToken,
  setCurrentOrganizationId,
} from '@/app/api/apiClient';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export const useAuth = () => {
  const queryClient = useQueryClient();
  const [token, setTokenState] = useState<string | null>(getAccessToken);
  const prevUserIdRef = useRef<string | null>(null);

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

  useEffect(() => {
    const currentId = user?.id ?? null;
    if (prevUserIdRef.current && currentId && prevUserIdRef.current !== currentId) {
      clearOnboardingState();
      queryClient.invalidateQueries({ queryKey: ['me', 'permissions'] });
      queryClient.invalidateQueries({ queryKey: ['me', 'entitlements'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    }
    if (currentId) {
      prevUserIdRef.current = currentId;
    }
  }, [user?.id, queryClient]);

  // Verify or initialize active organization context strictly for normal USERs (never PLATFORM_OWNER).
  // Never persists an unauthorized or suspended organization ID in `active_org_id`.
  useEffect(() => {
    if (!token || !user) return;
    if (normalizeClientPlatformRole(user.platformRole) === 'PLATFORM_OWNER') {
      return;
    }

    let cancelled = false;
    organizationApi
      .listDiscoverable()
      .then(async (discoverableOrgs) => {
        if (cancelled) return;
        const reconciled = reconcileUserOrganizationSelection({
          discoverableOrgs,
          storedActiveOrgId: getCurrentOrganizationId(),
        });

        if (reconciled.shouldClearStoredOrgId) {
          setCurrentOrganizationId(null);
        }

        if (reconciled.autoSelectOrgId) {
          const verifiedOrg = await organizationApi.getById(reconciled.autoSelectOrgId);
          if (cancelled || verifiedOrg.status !== 'ACTIVE') return;
          setCurrentOrganizationId(verifiedOrg.id);
          queryClient.invalidateQueries({ queryKey: ['me', 'permissions'] });
          queryClient.invalidateQueries({ queryKey: ['me', 'entitlements'] });
          queryClient.invalidateQueries({ queryKey: ['platform'] });
          queryClient.invalidateQueries({ queryKey: ['crm'] });
          queryClient.invalidateQueries({ queryKey: ['sales'] });
          queryClient.invalidateQueries({ queryKey: ['hr'] });
          queryClient.invalidateQueries({ queryKey: ['purchase'] });
          queryClient.invalidateQueries({ queryKey: ['tenant'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        }
      })
      .catch(() => {
        // Ignore if user has no organization yet or network fails temporarily
      });

    return () => {
      cancelled = true;
    };
  }, [token, user, queryClient]);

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
      prevUserIdRef.current = null;
      clearOnboardingState();
      setAccessToken(null);
      setTokenState(null);
      setCurrentOrganizationId(null);
      queryClient.clear();
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: authApi.logoutAll,
    onSettled: () => {
      prevUserIdRef.current = null;
      clearOnboardingState();
      setAccessToken(null);
      setTokenState(null);
      setCurrentOrganizationId(null);
      queryClient.clear();
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (credentials: ChangePasswordCredentials) =>
      authApi.changePassword(credentials),
    onSuccess: () => {
      setAccessToken(null);
      setTokenState(null);
      setCurrentOrganizationId(null);
      queryClient.clear();
    },
  });

  const isAuthenticated = !!token || !!user;
  const authStatus: AuthStatus =
    isInitializing || isLoadingUser || (!!token && !user)
      ? 'loading'
      : isAuthenticated
        ? 'authenticated'
        : 'unauthenticated';

  const platformRole = normalizeClientPlatformRole(user?.platformRole);
  const isPlatformOwner = authStatus === 'authenticated' && platformRole === 'PLATFORM_OWNER';

  return {
    token,
    user,
    platformRole,
    isPlatformOwner,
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
