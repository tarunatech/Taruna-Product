import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { registerSchema } from '../schemas/authSchema';
import { useAuth } from '../hooks/useAuth';

export const RegisterForm: React.FC = () => {
  const navigate = useNavigate();
  const { register, isRegistering } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; form?: string }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = registerSchema.safeParse({ name, email, password });
    if (!result.success) {
      const fieldErrors: { [key: string]: string } = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    try {
      await register({ name, email, password });
      navigate('/login', { replace: true });
    } catch (err: any) {
      setErrors({ form: err.response?.data?.error?.message || err.response?.data?.message || 'Registration failed.' });
    }
  };

  const inputStyle = (hasError?: string): React.CSSProperties => ({
    padding: '0.68rem 0.9rem',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    color: '#FFFFFF',
    border: hasError
      ? '1px solid rgba(248, 113, 113, 0.7)'
      : '1px solid rgba(196, 181, 253, 0.2)',
    borderRadius: '10px',
    fontSize: '0.92rem',
    outline: 'none',
    width: '100%',
    transition: 'border-color 0.2s, background-color 0.2s',
  });

  const labelStyle: React.CSSProperties = {
    fontSize: '0.84rem',
    fontWeight: 500,
    color: '#D1CDE0',
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {errors.form && (
        <div
          style={{
            padding: '0.75rem',
            backgroundColor: 'rgba(220, 38, 38, 0.16)',
            border: '1px solid rgba(248, 113, 113, 0.35)',
            color: '#FCA5A5',
            borderRadius: '10px',
            fontSize: '0.85rem',
          }}
        >
          {errors.form}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <label style={labelStyle}>Full Name</label>
        <input
          type="text"
          placeholder="John Doe"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          style={inputStyle(errors.name)}
        />
        {errors.name && <span style={{ fontSize: '0.78rem', color: '#FCA5A5' }}>{errors.name}</span>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <label style={labelStyle}>Email Address</label>
        <input
          type="email"
          placeholder="john@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={inputStyle(errors.email)}
        />
        {errors.email && <span style={{ fontSize: '0.78rem', color: '#FCA5A5' }}>{errors.email}</span>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <label style={labelStyle}>Password</label>
        <input
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={inputStyle(errors.password)}
        />
        {errors.password && <span style={{ fontSize: '0.78rem', color: '#FCA5A5' }}>{errors.password}</span>}
      </div>

      <Button
        type="submit"
        isLoading={isRegistering}
        style={{
          width: '100%',
          marginTop: '0.5rem',
          height: '44px',
          background: 'linear-gradient(135deg, #8B5CF6 0%, #7451A6 100%)',
          color: '#FFFFFF',
          borderRadius: '10px',
          fontWeight: 600,
          boxShadow: '0 6px 20px rgba(116, 81, 166, 0.4)',
        }}
      >
        Create Account
      </Button>
    </form>
  );
};
