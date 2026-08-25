import React from 'react';
import { Outlet } from 'react-router-dom';
import { PublicNavbar } from '../components/PublicNavbar';
import { PublicFooter } from '../components/PublicFooter';
import '../styles/public-site.css';

export const PublicLayout: React.FC = () => {
  return (
    <div className="taruna-public-site">
      <PublicNavbar />
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
};
