import React from 'react';
import { Link } from 'react-router-dom';
import { RegisterForm } from '../components/RegisterForm';
import { ROUTES } from '@/constants/routes';

export const RegisterPage: React.FC = () => {
  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#14111D',
        padding: '1.5rem',
        overflow: 'hidden',
      }}
    >
      {/* Fullscreen Abstract Background Video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          zIndex: 0,
          pointerEvents: 'none',
        }}
      >
        <source
          src="/Abstract_background_for_software…_f178eee9.mp4"
          type="video/mp4"
        />
        <source
          src="/Abstract_background_for_software…_f178eee9.mp4"
          type="video/mp4"
        />
      </video>

      {/* Subtle Readability Overlay */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(16, 13, 24, 0.45)',
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: '420px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          
          <img
            src="/taruna_logo.png"
            alt="TarunaERP Logo"
            style={{
              width: '82px',
              height: '82px',
              borderRadius: '8px',
              objectFit: 'contain',
              flexShrink: 0,
            }}
          /> <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#ddcfd9ff' }}>
            TarunaERP 
          </h1>
          <p style={{ color: '#E5E7EB', marginTop: '0.5rem' }}>
            Create your enterprise account
          </p>
        </div>

        <div
          style={{
            backgroundColor: 'rgba(26, 22, 38, 0.72)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            border: '1px solid rgba(196, 181, 253, 0.18)',
            borderRadius: '18px',
            padding: '1.85rem',
            boxShadow: '0 24px 48px rgba(0, 0, 0, 0.45)',
          }}
        >
          <h2
            style={{
              fontSize: '1.25rem',
              fontWeight: 600,
              color: '#FFFFFF',
              marginBottom: '1.25rem',
            }}
          >
            Get started
          </h2>
          <RegisterForm />
          <div style={{ marginTop: '1.4rem', textAlign: 'center', fontSize: '0.875rem' }}>
            <span style={{ color: '#A8A2B8' }}>Already have an account? </span>
            <Link to={ROUTES.LOGIN} style={{ fontWeight: 600, color: '#C4B5FD' }}>
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
