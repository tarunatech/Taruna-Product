import React from 'react';

export const SalesChartPreview: React.FC = () => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];
  const values = [45, 62, 58, 80, 74, 92, 88, 110];
  const maxVal = 120;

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
        gap: '1rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#0f172a' }}>Revenue Growth</h4>
          <p style={{ fontSize: '0.75rem', color: '#64748b' }}>Monthly revenue trend (in ₹ Lakhs)</p>
        </div>
        <span
          style={{
            backgroundColor: '#eff6ff',
            color: '#2563eb',
            fontSize: '0.75rem',
            fontWeight: 600,
            padding: '0.2rem 0.6rem',
            borderRadius: '9999px',
          }}
        >
          +24.8% YOY
        </span>
      </div>

      <div style={{ height: '140px', display: 'flex', alignItems: 'flex-end', gap: '0.75rem', paddingTop: '1rem' }}>
        {values.map((v, i) => {
          const heightPercent = (v / maxVal) * 100;
          const isLatest = i === values.length - 1;

          return (
            <div
              key={months[i]}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.4rem',
                height: '100%',
                justifyContent: 'flex-end',
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: `${heightPercent}%`,
                  backgroundColor: isLatest ? '#2563eb' : '#93c5fd',
                  borderRadius: '4px 4px 0 0',
                  transition: 'height 0.4s ease',
                }}
              />
              <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: isLatest ? 600 : 400 }}>
                {months[i]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
