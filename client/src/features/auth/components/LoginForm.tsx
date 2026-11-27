import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { loginSchema } from '../schemas/authSchema';
import { useAuth } from '../hooks/useAuth';
import { ROUTES } from '@/constants/routes';

export const LoginForm: React.FC = () => {
  const navigate = useNavigate();
  const { login, isLoggingIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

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
      await login({ email, password });
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      setErrors({
        form:
          err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Login failed. Please check credentials.',
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', width: '100%' }}>
      {errors.form && (
        <div
          style={{
            padding: '0.6rem 0.8rem',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            borderRadius: '10px',
            fontSize: '0.82rem',
            border: '1px solid rgba(220, 38, 38, 0.2)',
          }}
        >
          {errors.form}
        </div>
      )}

      {/* Email Field */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#242424' }}>
          Email Address
        </label>
        <div className={`auth-input-wrap ${errors.email ? 'has-error' : ''}`}>
          <Mail size={15} color="#858585" style={{ flexShrink: 0, marginRight: '0.55rem' }} />
          <input
            type="email"
            placeholder="admin@tarunaerp.com"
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
        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#242424' }}>
          Password
        </label>
        <div className={`auth-input-wrap ${errors.password ? 'has-error' : ''}`}>
          <Lock size={15} color="#858585" style={{ flexShrink: 0, marginRight: '0.55rem' }} />
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="••••••••"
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
        disabled={isLoggingIn}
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
          cursor: isLoggingIn ? 'not-allowed' : 'pointer',
          opacity: isLoggingIn ? 0.7 : 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: '0.2rem',
          transition: 'opacity 0.2s ease',
        }}
      >
        <span>{isLoggingIn ? 'Signing In...' : 'Sign In'}</span>
        {!isLoggingIn && (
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
