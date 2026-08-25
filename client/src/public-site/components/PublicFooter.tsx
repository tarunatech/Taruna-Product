import React from 'react';
import { Link } from 'react-router-dom';
import { FOOTER_COLUMNS } from '../data/navigationData';
import { ShieldCheck, Heart } from 'lucide-react';

export const PublicFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="pub-footer" aria-labelledby="footer-heading">
      <h2 id="footer-heading" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>
        Footer Navigation
      </h2>
      <div className="pub-container">
        <div className="pub-footer-grid">
          {/* Brand Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
              <div className="pub-nav-logo-icon">T</div>
              <span style={{ fontFamily: 'var(--pub-font-heading)', fontSize: '1.35rem', fontWeight: 800, color: '#ffffff' }}>
                Taruna<span style={{ color: 'var(--pub-primary)' }}>ERP</span>
              </span>
            </Link>

            <p style={{ fontSize: '0.9rem', color: '#94a3b8', lineHeight: 1.6, maxWidth: '300px' }}>
              The modern, modular, event-driven enterprise resource planning platform built for Indian businesses and global scaling operations.
            </p>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748b', fontSize: '0.8rem' }}>
              <ShieldCheck size={16} color="#10b981" />
              <span>Multi-Tenant Enterprise Cloud</span>
            </div>
          </div>

          {/* Categorized Footer Columns */}
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <div className="pub-footer-col-title">{col.title}</div>
              <ul className="pub-footer-list">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.path}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Bar */}
        <div
          style={{
            borderTop: '1px solid #1e293b',
            paddingTop: '2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            fontSize: '0.85rem',
            color: '#64748b',
          }}
        >
          <div>
            © {currentYear} TarunaERP Platform Inc. All rights reserved.
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span>Built with precision for enterprise scalability</span>
            <Heart size={14} color="#ef4444" fill="#ef4444" />
          </div>
        </div>
      </div>
    </footer>
  );
};
