import React from 'react';

export const RecentOrdersPreview: React.FC = () => {
  const mockOrders = [
    { id: 'SO-2026-0891', customer: 'Bharat Industrial Corp', amount: '₹3,45,000', status: 'Delivered', date: 'Today' },
    { id: 'SO-2026-0890', customer: 'Tata Motors Vendor Hub', amount: '₹12,80,000', status: 'Processing', date: 'Today' },
    { id: 'SO-2026-0889', customer: 'Larsen Engineering', amount: '₹6,15,500', status: 'Approved', date: 'Yesterday' },
    { id: 'SO-2026-0888', customer: 'Apex Logistics Ltd', amount: '₹1,90,000', status: 'Delivered', date: 'Yesterday' },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Delivered':
        return { bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0' };
      case 'Processing':
        return { bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' };
      case 'Approved':
        return { bg: '#fffbeb', color: '#d97706', border: '#fde68a' };
      default:
        return { bg: '#f1f5f9', color: '#64748b', border: '#e2e8f0' };
    }
  };

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '12px',
        padding: '1.25rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#0f172a' }}>Live Order Stream</h4>
          <p style={{ fontSize: '0.75rem', color: '#64748b' }}>Real-time sales & fulfillment pipeline</p>
        </div>
        <span style={{ fontSize: '0.75rem', color: '#2563eb', fontWeight: 600, cursor: 'pointer' }}>
          View All →
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        {mockOrders.map((ord) => {
          const badge = getStatusBadge(ord.status);
          return (
            <div
              key={ord.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.6rem 0.75rem',
                backgroundColor: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid #f1f5f9',
                fontSize: '0.8125rem',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{ord.customer}</span>
                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{ord.id} • {ord.date}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{ord.amount}</span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    padding: '0.2rem 0.5rem',
                    borderRadius: '9999px',
                    backgroundColor: badge.bg,
                    color: badge.color,
                    border: `1px solid ${badge.border}`,
                  }}
                >
                  {ord.status}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
