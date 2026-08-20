import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { LoginForm } from '../components/LoginForm';
import { ROUTES } from '@/constants/routes';

export const LoginPage: React.FC = () => {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--bg-primary)',
        padding: '1.5rem',
      }}
    >
      <div style={{ width: '100%', maxWidth: '420px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: 'var(--primary)' }}>
            TarunaERP
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            Enterprise Resource Planning System
          </p>
        </div>

        <Card title="Sign in to your account">
          <LoginForm />
          <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.875rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>Don't have an account? </span>
            <Link to={ROUTES.REGISTER} style={{ fontWeight: 600 }}>
              Sign Up
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};
