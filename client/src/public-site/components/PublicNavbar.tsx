import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, ArrowRight } from 'lucide-react';
import { MAIN_NAV_LINKS } from '../data/navigationData';

export const PublicNavbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="pub-navbar">
      <div className="pub-container pub-nav-container">
        {/* Brand Logo */}
        <Link to="/" className="pub-nav-brand">
          <div className="pub-nav-logo-icon">T</div>
          <span>Taruna<span style={{ color: 'var(--pub-primary)' }}>ERP</span></span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav aria-label="Main Navigation">
          <ul className="pub-nav-links">
            {MAIN_NAV_LINKS.map((link) => (
              <li key={link.path}>
                <NavLink
                  to={link.path}
                  className={({ isActive }) =>
                    `pub-nav-link ${isActive ? 'active' : ''}`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Desktop Right Action Buttons */}
        <div className="pub-nav-actions">
          <Link to="/login" className="pub-btn pub-btn-ghost">
            Login
          </Link>
          <Link to="/onboarding/apps" className="pub-btn pub-btn-primary">
            <span>Get Started</span>
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* Mobile Hamburger Toggle */}
        <button
          className="pub-mobile-toggle"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label={mobileMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="pub-mobile-menu" role="dialog" aria-modal="true">
          {MAIN_NAV_LINKS.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              className="pub-mobile-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
            <Link
              to="/login"
              className="pub-btn pub-btn-secondary"
              onClick={() => setMobileMenuOpen(false)}
            >
              Login to Account
            </Link>
            <Link
              to="/onboarding/apps"
              className="pub-btn pub-btn-primary"
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>Get Started Free</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
