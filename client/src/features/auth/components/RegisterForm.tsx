import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Circle, Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import type { ApiFieldError } from '@/types/common';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { evaluatePasswordRequirements, registerSchema } from '../schemas/authSchema';
import { useAuth } from '../hooks/useAuth';

export const RegisterForm: React.FC = () => {
  const navigate = useNavigate();
  const { register, isRegistering } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    form?: string;
    details?: ApiFieldError[];
  }>({});

  const passwordChecks = evaluatePasswordRequirements(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = registerSchema.safeParse({ name, email, password });
    if (!result.success) {
      const fieldErrors: { name?: string; email?: string; password?: string } = {};
      result.error.errors.forEach((err) => {
        const key = err.path[0] as 'name' | 'email' | 'password' | undefined;
        if (key && !fieldErrors[key]) {
          fieldErrors[key] = err.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    try {
      await register({
        name: result.data.name,
        email: result.data.email,
        password: result.data.password,
      });

      navigate(ROUTES.LOGIN, {
        replace: true,
        state: {
          registrationSuccess: true,
          registeredEmail: result.data.email,
        },
      });
    } catch (err: unknown) {
      const parsed = extractApiError(err, 'Registration failed. Please verify your details.');
      setErrors({
        name: parsed.fieldErrors.name || parsed.fieldErrors.firstName,
        email: parsed.fieldErrors.email,
        password: parsed.fieldErrors.password,
        form: parsed.message,
        details: parsed.details,
      });
    }
  };

  const ruleItems = [
    { met: passwordChecks.hasMinLength, label: 'At least 8 characters' },
    { met: passwordChecks.hasUppercase, label: 'One uppercase letter' },
    { met: passwordChecks.hasLowercase, label: 'One lowercase letter' },
    { met: passwordChecks.hasNumber, label: 'One number' },
    { met: passwordChecks.hasSpecialChar, label: 'One special character (@$!%*?&#...)' },
  ];

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', width: '100%' }}
    >
      {errors.form && (
        <FeedbackAlert
          variant="error"
          message={errors.form}
          details={errors.details}
        />
      )}

      {/* Full Name */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <label htmlFor="register-name" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#242424' }}>
          Full Name
        </label>
        <div className={`auth-input-wrap ${errors.name ? 'has-error' : ''}`}>
          <UserIcon size={15} color="#858585" style={{ flexShrink: 0, marginRight: '0.55rem' }} />
          <input
            id="register-name"
            type="text"
            placeholder="John Doe"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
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
        {errors.name && (
          <span style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>{errors.name}</span>
        )}
      </div>

      {/* Email Address */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <label htmlFor="register-email" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#242424' }}>
          Email Address
        </label>
        <div className={`auth-input-wrap ${errors.email ? 'has-error' : ''}`}>
          <Mail size={15} color="#858585" style={{ flexShrink: 0, marginRight: '0.55rem' }} />
          <input
            id="register-email"
            type="email"
            placeholder="john@company.com"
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
        <label htmlFor="register-password" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#242424' }}>
          Password
        </label>
        <div className={`auth-input-wrap ${errors.password ? 'has-error' : ''}`}>
          <Lock size={15} color="#858585" style={{ flexShrink: 0, marginRight: '0.55rem' }} />
          <input
            id="register-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Create a strong password"
            autoComplete="new-password"
            aria-describedby="register-password-requirements"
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

        {/* Clear pre-submission password checklist */}
        <ul
          id="register-password-requirements"
          style={{
            listStyle: 'none',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.25rem 0.65rem',
            marginTop: '0.25rem',
            padding: '0.5rem 0.65rem',
            backgroundColor: '#F2EFEA',
            borderRadius: '8px',
            fontSize: '0.72rem',
          }}
        >
          {ruleItems.map((rule) => (
            <li
              key={rule.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                color: rule.met ? '#15803D' : '#6B6A67',
                fontWeight: rule.met ? 600 : 400,
              }}
            >
              {rule.met ? <Check size={12} color="#16A34A" /> : <Circle size={10} color="#9CA3AF" />}
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={isRegistering}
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
          cursor: isRegistering ? 'not-allowed' : 'pointer',
          opacity: isRegistering ? 0.7 : 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: '0.2rem',
          transition: 'opacity 0.2s ease',
        }}
      >
        <span>{isRegistering ? 'Creating Account...' : 'Create Account'}</span>
        {!isRegistering && (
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
