import React from 'react';

export const InventoryPreview: React.FC = () => {
  const stockItems = [
    { sku: 'RAW-ALUM-6061', name: 'Aluminum Alloy Ingot 6061', warehouse: 'Warehouse North (Delhi)', stock: '1,420 kg', health: 'Optimal', pct: 85 },
    { sku: 'CMP-BRG-2204', name: 'Precision Ball Bearings', warehouse: 'Warehouse West (Pune)', stock: '340 units', health: 'Low Stock', pct: 22 },
    { sku: 'FNS-MTR-5HP', name: '3-Phase Induction Motor 5HP', warehouse: 'Central Logistics (Surat)', stock: '85 units', health: 'Optimal', pct: 70 },
  ];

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
          <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#0f172a' }}>Multi-Warehouse Inventory</h4>
          <p style={{ fontSize: '0.75rem', color: '#64748b' }}>Automated valuation & replenishment triggers</p>
        </div>
        <span
          style={{
            fontSize: '0.75rem',
            backgroundColor: '#f1f5f9',
            color: '#475569',
            padding: '0.2rem 0.5rem',
            borderRadius: '6px',
            fontWeight: 500,
          }}
        >
          3 Hubs Active
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {stockItems.map((item) => {
          const isLow = item.health === 'Low Stock';
          return (
            <div key={item.sku} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8125rem' }}>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{item.name}</span>
                <span style={{ fontWeight: 700, color: isLow ? '#dc2626' : '#0f172a' }}>{item.stock}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                <span>{item.warehouse}</span>
                <span style={{ color: isLow ? '#dc2626' : '#16a34a', fontWeight: 600 }}>{item.health}</span>
              </div>
              <div style={{ width: '100%', height: '4px', backgroundColor: '#f1f5f9', borderRadius: '9999px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${item.pct}%`,
                    height: '100%',
                    backgroundColor: isLow ? '#ef4444' : '#10b981',
                    borderRadius: '9999px',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
