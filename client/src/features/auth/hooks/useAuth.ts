import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { authApi } from '../api/authApi';
import { LoginCredentials, RegisterCredentials, User } from '../types/authTypes';

export const useAuth = () => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('auth_token'));

  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => authApi.login(credentials),
    onSuccess: (data) => {
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('auth_user', JSON.stringify(data.user));
      setToken(data.token);
      window.location.href = '/dashboard';
    },
  });

  const registerMutation = useMutation({
    mutationFn: (credentials: RegisterCredentials) => authApi.register(credentials),
    onSuccess: (data) => {
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('auth_user', JSON.stringify(data.user));
      setToken(data.token);
      window.location.href = '/dashboard';
    },
  });

  const { data: user, isLoading: isLoadingUser } = useQuery<User>({
    queryKey: ['auth', 'me'],
    queryFn: authApi.getMe,
    enabled: !!token,
    retry: false,
  });

  const logout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    setToken(null);
    window.location.href = '/login';
  };

  return {
    token,
    user,
    isAuthenticated: !!token,
    isLoadingUser,
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,
    register: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    registerError: registerMutation.error,
    logout,
  };
};
