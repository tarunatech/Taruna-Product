import React from 'react';
import { NavLink } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

interface SidebarProps {
  isOpen: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen }) => {
  const navItems = [
    { label: 'Dashboard', path: ROUTES.DASHBOARD, icon: '📊' },
    { label: 'Feature Module', path: ROUTES.FEATURES, icon: '📦' },
    { label: 'Settings', path: ROUTES.SETTINGS, icon: '⚙️' },
  ];

  return (
    <aside
      style={{
        width: isOpen ? '240px' : '0px',
        backgroundColor: 'var(--bg-secondary)',
        borderRight: isOpen ? '1px solid var(--border-color)' : 'none',
        height: 'calc(100vh - 64px)',
        overflowY: 'auto',
        transition: 'width 0.25s ease',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {isOpen && (
        <div style={{ padding: '1.25rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ padding: '0.5rem 0.75rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Core Navigation
            </span>
          </div>
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.65rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                backgroundColor: isActive ? 'var(--primary-light)' : 'transparent',
                fontWeight: isActive ? 600 : 400,
                fontSize: '0.9rem',
                textDecoration: 'none',
              })}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      )}
    </aside>
  );
};
