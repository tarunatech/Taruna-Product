import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { getInitialSidebarOpen, isMobileViewport } from './layoutHelpers';

export const MainLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    getInitialSidebarOpen(typeof window !== 'undefined' ? window.innerWidth : undefined)
  );
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    isMobileViewport(typeof window !== 'undefined' ? window.innerWidth : undefined)
  );

  useEffect(() => {
    const handleResize = () => {
      const mobileNow = isMobileViewport(window.innerWidth);
      setIsMobile((prev) => {
        if (prev !== mobileNow) {
          setSidebarOpen(!mobileNow);
        }
        return mobileNow;
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', backgroundColor: 'var(--bg-primary)', position: 'relative' }}>
      {isMobile && sidebarOpen && (
        <div
          role="presentation"
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            zIndex: 45,
          }}
        />
      )}

      <Sidebar
        isOpen={sidebarOpen}
        isMobile={isMobile}
        onClose={() => setSidebarOpen(false)}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          height: '100vh',
          overflow: 'hidden',
        }}
      >
        <Header onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />
        <main
          style={{
            flex: 1,
            padding: isMobile ? '1rem' : '1.5rem 2rem',
            overflowY: 'auto',
            backgroundColor: 'var(--bg-primary)',
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};
