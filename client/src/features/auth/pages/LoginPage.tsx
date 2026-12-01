import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutGrid,
  Users,
  BarChart2,
  Briefcase,
  ArrowRight,
  HelpCircle,
  LogIn,
} from 'lucide-react';
import { LoginForm } from '../components/LoginForm';
import { ROUTES } from '@/constants/routes';

export const LoginPage: React.FC = () => {
  return (
    <div className="auth-split-container">
      {/* Left Section (46% Desktop) - Dark Charcoal Branding & Preview Panel */}
      <div className="auth-left-panel">
        {/* Top Brand Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <img
            src="/taruna_logo.png"
            alt="TarunaERP Logo"
            style={{
              width: '62px',
              height: '62px',
              borderRadius: '8px',
              objectFit: 'contain',
              flexShrink: 0,
            }}
          />
          <span style={{ fontSize: '1.1rem', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.01em' }}>
            TarunaERP
          </span>
        </div>

        {/* Hero Copy & Decorative Dashboard Preview */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(0.6rem, 1.4vh, 1.15rem)', margin: 'auto 0', minHeight: 0 }}>
          <div>
            <div
              style={{
                fontSize: '0.64rem',
                fontWeight: 600,
                letterSpacing: '0.09em',
                color: '#ba43b0ff',
                textTransform: 'uppercase',
                marginBottom: '0.4rem',
              }}
            >
              ENTERPRISE WORKSPACE
            </div>
            <h1
              style={{
                fontSize: 'clamp(1.5rem, 2.3vw, 1.95rem)',
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: '-0.02em',
                color: '#FFFFFF',
              }}
            >
              Less complexity.
              <br />
              <span style={{ color: '#b62fabff' }}>More possibility.</span>
            </h1>
            <p
              style={{
                fontSize: '0.82rem',
                color: '#9CA3AF',
                marginTop: '0.5rem',
                lineHeight: 1.45,
                maxWidth: '390px',
              }}
            >
              Bring your operations and customer relationships together. Make space for what&apos;s next.
            </p>
          </div>

          {/* Promotional Video Preview */}
          <div
            style={{
              borderRadius: '14px',
              overflow: 'hidden',
              boxShadow: '0 14px 32px rgba(0, 0, 0, 0.35)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              backgroundColor: '#181A18',
              lineHeight: 0,
              height: 'clamp(210px, 34vh, 310px)',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <video
              autoPlay
              loop
              muted
              playsInline
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                borderRadius: '14px',
                objectFit: 'cover',
              }}
            >
              <source
                src="/Promotional_video_showcasing_ent%E2%80%A6_56fee1d9_t0-12.2.mp4"
                type="video/mp4"
              />
              <source
                src="/Promotional_video_showcasing_ent…_56fee1d9_t0-12.2.mp4"
                type="video/mp4"
              />
              Your browser does not support the video tag.
            </video>
          </div>

          {/* 3 Feature Highlights */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', paddingTop: '0.1rem' }}>
            {[
              { label: 'Relationships', icon: Users, color: '#D5F58A' },
              { label: 'Opportunities', icon: Briefcase, color: '#C4B5FD' },
              { label: 'Insights', icon: BarChart2, color: '#F9A8D4' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <div
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '6px',
                      backgroundColor: '#2B2E29',
                      border: '1px solid rgba(255,255,255,0.06)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={12} color={item.color} />
                  </div>
                  <span style={{ fontSize: '0.74rem', color: '#D1D5DB', fontWeight: 500 }}>
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Branding */}
        <div
          style={{
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            paddingTop: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#FFFFFF' }}>
              Your business. In better focus.
            </div>
            <div style={{ fontSize: '0.72rem', color: '#858585', marginTop: '0.1rem' }}>
              Enterprise Resource Planning System
            </div>
          </div>
          <ArrowRight size={16} color="#D5F58A" />
        </div>
      </div>

      {/* Right Section (54% Desktop) - Light Authentication Panel */}
      <div className="auth-right-panel">
        {/* Top Row: Mobile Brand + Support Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <div className="auth-mobile-brand">
            <img
              src="/taruna_logo.png"
              alt="TarunaERP Logo"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '7px',
                objectFit: 'contain',
                flexShrink: 0,
              }}
            />
            <span style={{ fontSize: '1rem', fontWeight: 700, color: '#242424' }}>TarunaERP</span>
          </div>

          <div
            style={{
              marginLeft: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontSize: '0.78rem',
            }}
          >
            <span style={{ color: '#858585' }}>Need help?</span>
            <Link
              to={ROUTES.CONTACT}
              style={{ color: '#242424', fontWeight: 600, textDecoration: 'none' }}
            >
              Contact support
            </Link>
            <HelpCircle size={14} color="#858585" />
          </div>
        </div>

        {/* Vertically Centered Login Form */}
        <div
          style={{
            width: '100%',
            maxWidth: '380px',
            margin: 'auto',
            padding: '0.5rem 0',
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '9px',
              backgroundColor: '#EAE0F8',
              color: '#7451A6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.85rem',
            }}
          >
            <LogIn size={17} strokeWidth={2} />
          </div>

          <h2
            style={{
              fontSize: '1.45rem',
              fontWeight: 700,
              color: '#242424',
              letterSpacing: '-0.015em',
            }}
          >
            Sign in to your account
          </h2>
          <p
            style={{
              fontSize: '0.84rem',
              color: '#858585',
              marginTop: '0.25rem',
              marginBottom: '1.25rem',
            }}
          >
            Welcome back. Let&apos;s get you to work.
          </p>

          <LoginForm />

          <div
            style={{
              marginTop: '1.1rem',
              textAlign: 'center',
              fontSize: '0.8rem',
            }}
          >
            <span style={{ color: '#858585' }}>Don&apos;t have an account? </span>
            <Link
              to={ROUTES.REGISTER}
              style={{ fontWeight: 600, color: '#7451A6', textDecoration: 'none' }}
            >
              Sign Up
            </Link>
          </div>

          {/* Workspace Info */}
          <div
            style={{
              marginTop: '1.25rem',
              paddingTop: '0.95rem',
              borderTop: '1px solid #E8E6E3',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              color: '#858585',
              fontSize: '0.76rem',
            }}
          >
            <LayoutGrid size={13} color="#858585" />
            <span>One account. Your entire workspace.</span>
          </div>
        </div>

        {/* Footer */}
        <footer
          style={{
            borderTop: '1px solid #E8E6E3',
            paddingTop: '0.65rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.72rem',
            color: '#858585',
          }}
        >
          <span></span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <Link to={ROUTES.RESOURCES} style={{ color: '#858585', textDecoration: 'none' }}>
              Privacy Policy
            </Link>
            <Link to={ROUTES.RESOURCES} style={{ color: '#858585', textDecoration: 'none' }}>
              Terms of Service
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
};
