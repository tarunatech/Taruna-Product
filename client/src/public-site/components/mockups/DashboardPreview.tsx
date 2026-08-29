import React from 'react';
import { DollarSign, ShoppingCart, Users, Package } from 'lucide-react';
import { KpiCard } from './KpiCard';
import { SalesChartPreview } from './SalesChartPreview';
import { RecentOrdersPreview } from './RecentOrdersPreview';
import { InventoryPreview } from './InventoryPreview';

export const DashboardPreview: React.FC = () => {
  return (
    <div className="pub-mockup-frame">
      {/* Mock Window Titlebar */}
      <div className="pub-mockup-header">
        <div className="pub-mockup-dot" style={{ backgroundColor: '#ef4444' }} />
        <div className="pub-mockup-dot" style={{ backgroundColor: '#f59e0b' }} />
        <div className="pub-mockup-dot" style={{ backgroundColor: '#10b981' }} />
        <div
          style={{
            marginLeft: '1rem',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            padding: '0.2rem 1rem',
            fontSize: '0.75rem',
            color: '#64748b',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            width: '280px',
          }}
        >
          <span style={{ color: '#16a34a', fontWeight: 'bold' }}>🔒</span>
          <span>https://app.tarunaerp.com/dashboard</span>
        </div>
      </div>

      {/* Mock Internal Dashboard Shell */}
      <div style={{ backgroundColor: '#f8fafc', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Top Mini Navigation Bar in Mockup */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '1rem',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 'bold',
                fontSize: '0.8rem',
              }}
            >
              T
            </div>
            <div>
              <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>Taruna Industrial Corp</span>
              <span
                style={{
                  marginLeft: '0.5rem',
                  fontSize: '0.7rem',
                  backgroundColor: '#eff6ff',
                  color: '#2563eb',
                  padding: '0.1rem 0.4rem',
                  borderRadius: '4px',
                  fontWeight: 600,
                }}
              >
                Production Tenant
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Role: <strong>Org Owner</strong></span>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                backgroundColor: '#e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.75rem',
                fontWeight: 600,
                color: '#475569',
              }}
            >
              RK
            </div>
          </div>
        </div>

        {/* Mock KPIs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '1rem',
          }}
        >
          <KpiCard
            title="Monthly Revenue"
            value="₹48,92,450"
            change="+18.4%"
            isPositive={true}
            period="last mo."
            icon={DollarSign}
            accentColor="#2563EB"
          />
          <KpiCard
            title="Active Sales Orders"
            value="142"
            change="+12"
            isPositive={true}
            period="this wk."
            icon={ShoppingCart}
            accentColor="#10B981"
          />
          <KpiCard
            title="Pipeline Value"
            value="₹1.42 Cr"
            change="+28.5%"
            isPositive={true}
            period="this mo."
            icon={Users}
            accentColor="#8B5CF6"
          />
          <KpiCard
            title="Inventory Items"
            value="3,840"
            change="-2.1%"
            isPositive={false}
            period="reorder"
            icon={Package}
            accentColor="#F59E0B"
          />
        </div>

        {/* Mock Charts & Order Feeds */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '1.25rem',
          }}
        >
          <SalesChartPreview />
          <RecentOrdersPreview />
        </div>

        <InventoryPreview />
      </div>
    </div>
  );
};
