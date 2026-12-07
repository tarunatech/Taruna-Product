import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { loginSchema } from '../schemas/authSchema';
import { useAuth } from '../hooks/useAuth';
import { normalizeClientPlatformRole } from '../hooks/platformRoleAccess';
import {
  reconcileUserOrganizationSelection,
  resolvePlatformOwnerPostLoginPath,
} from '../utils/onboardingRouting';
import { ROUTES } from '@/constants/routes';
import { getCurrentOrganizationId, setCurrentOrganizationId } from '@/app/api/apiClient';
import { organizationApi } from '@/features/platform/api/organizationApi';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';

interface LoginLocationState {
  registrationSuccess?: boolean;
  registeredEmail?: string;
  from?: {
    pathname?: string;
    search?: string;
  };
}

export const LoginForm: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { login, isLoggingIn } = useAuth();

  const locationState = (location.state as LoginLocationState | null) || null;
  const initialEmail =
    typeof locationState?.registeredEmail === 'string' ? locationState.registeredEmail : '';

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showRegistrationSuccess, setShowRegistrationSuccess] = useState(
    Boolean(locationState?.registrationSuccess)
  );
  const [isResolvingPostLogin, setIsResolvingPostLogin] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const rawIntendedPath = locationState?.from?.pathname
    ? `${locationState.from.pathname}${locationState.from.search || ''}`
    : null;

  const isBusy = isLoggingIn || isResolvingPostLogin;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setShowRegistrationSuccess(false);

    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      const fieldErrors: { [key: string]: string } = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    try {
      const authData = await login({
        email: result.data.email,
        password: result.data.password,
      });

      const role = normalizeClientPlatformRole(authData.user?.platformRole);
      if (role === 'PLATFORM_OWNER') {
        setCurrentOrganizationId(null);
        navigate(resolvePlatformOwnerPostLoginPath(rawIntendedPath), { replace: true });
        return;
      }

      setIsResolvingPostLogin(true);
      try {
        const discoverableOrgs = await organizationApi.listDiscoverable();
        queryClient.setQueryData(['tenant', 'organizations', 'discoverable'], discoverableOrgs);

        const reconciled = reconcileUserOrganizationSelection({
          discoverableOrgs,
          storedActiveOrgId: getCurrentOrganizationId(),
          intendedPath: rawIntendedPath,
        });

        if (reconciled.shouldClearStoredOrgId) {
          setCurrentOrganizationId(null);
        }

        if (reconciled.autoSelectOrgId) {
          const verifiedOrg = await organizationApi.getById(reconciled.autoSelectOrgId);
          if (verifiedOrg.status === 'ACTIVE') {
            setCurrentOrganizationId(verifiedOrg.id);
            queryClient.invalidateQueries({ queryKey: ['me', 'permissions'] });
            queryClient.invalidateQueries({ queryKey: ['me', 'entitlements'] });
            queryClient.invalidateQueries({ queryKey: ['platform'] });
            queryClient.invalidateQueries({ queryKey: ['crm'] });
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            queryClient.invalidateQueries({ queryKey: ['hr'] });
            queryClient.invalidateQueries({ queryKey: ['purchase'] });
          }
        } else {
          queryClient.invalidateQueries({ queryKey: ['me', 'entitlements'] });
        }

        navigate(reconciled.nextPath, { replace: true });
      } catch {
        // Fallback safely to workspace resolver if discovery fails transiently
        navigate(ROUTES.DASHBOARD, { replace: true });
      } finally {
        setIsResolvingPostLogin(false);
      }
    } catch (err: unknown) {
      const parsed = extractApiError(err, 'Login failed. Please check your credentials.');
      setErrors({ form: parsed.message });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', width: '100%' }}
    >
      {showRegistrationSuccess && (
        <FeedbackAlert
          variant="success"
          message="Account created successfully. Please sign in."
          onDismiss={() => setShowRegistrationSuccess(false)}
        />
      )}

      {errors.form && (
        <FeedbackAlert variant="error" message={errors.form} />
      )}

      {/* Email Field */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <label htmlFor="login-email" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#242424' }}>
          Email Address
        </label>
        <div className={`auth-input-wrap ${errors.email ? 'has-error' : ''}`}>
          <Mail size={15} color="#858585" style={{ flexShrink: 0, marginRight: '0.55rem' }} />
          <input
            id="login-email"
            type="email"
            placeholder="name@company.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              border: 'none',
              outline: 'none',
              background: 'transparent',
              width: '100%',
              fontSize: '0.88rem',
              color: '#242424',
            }}
          />
        </div>
        {errors.email && (
          <span style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>{errors.email}</span>
        )}
      </div>

      {/* Password Field */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <label htmlFor="login-password" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#242424' }}>
          Password
        </label>
        <div className={`auth-input-wrap ${errors.password ? 'has-error' : ''}`}>
          <Lock size={15} color="#858585" style={{ flexShrink: 0, marginRight: '0.55rem' }} />
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{
              border: 'none',
              outline: 'none',
              background: 'transparent',
              width: '100%',
              fontSize: '0.88rem',
              color: '#242424',
            }}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            style={{
              background: 'none',
              border: 'none',
              color: '#858585',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.2rem',
              marginLeft: '0.35rem',
            }}
          >
            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
        {errors.password && (
          <span style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>{errors.password}</span>
        )}
      </div>

      {/* Remember Me & Forgot Password Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.78rem',
          marginTop: '-0.1rem',
        }}
      >
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            color: '#858585',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            style={{
              width: '14px',
              height: '14px',
              accentColor: '#7451A6',
              cursor: 'pointer',
            }}
          />
          <span>Remember me</span>
        </label>

        <Link
          to={ROUTES.CONTACT}
          style={{
            color: '#7451A6',
            fontWeight: 500,
            textDecoration: 'none',
          }}
        >
          Forgot password?
        </Link>
      </div>

      {/* Primary Dark Charcoal Sign In Button */}
      <button
        type="submit"
        disabled={isBusy}
        style={{
          position: 'relative',
          width: '100%',
          height: '42px',
          backgroundColor: '#202320',
          color: '#FFFFFF',
          border: 'none',
          borderRadius: '10px',
          fontSize: '0.88rem',
          fontWeight: 600,
          cursor: isBusy ? 'not-allowed' : 'pointer',
          opacity: isBusy ? 0.7 : 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: '0.2rem',
          transition: 'opacity 0.2s ease',
        }}
      >
        <span>{isBusy ? 'Signing In...' : 'Sign In'}</span>
        {!isBusy && (
          <ArrowRight
            size={15}
            color="#D5F58A"
            style={{ position: 'absolute', right: '1.1rem' }}
          />
        )}
      </button>
    </form>
  );
};
