import React from 'react';
import { PlatformNotification } from '../../types/platform.types';
import { NotificationItem } from './NotificationItem';

interface NotificationDropdownProps {
  notifications: PlatformNotification[];
  unreadCount: number;
  isLoading: boolean;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onViewAll: () => void;
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  notifications,
  unreadCount,
  isLoading,
  onMarkAsRead,
  onMarkAllAsRead,
  onViewAll,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        right: 0,
        top: '42px',
        width: '320px',
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.08)',
        padding: '0.85rem',
        zIndex: 60,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>
          Notifications {unreadCount > 0 && `(${unreadCount})`}
        </span>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllAsRead}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--primary)',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Mark all read
          </button>
        )}
      </div>

      {isLoading ? (
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '0.75rem 0', textAlign: 'center' }}>
          Loading notifications...
        </p>
      ) : notifications.length === 0 ? (
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '0.75rem 0', textAlign: 'center' }}>
          You&apos;re all caught up. No workspace alerts.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '280px', overflowY: 'auto' }}>
          {notifications.slice(0, 5).map((item) => (
            <NotificationItem
              key={item.id}
              notification={item}
              onMarkAsRead={onMarkAsRead}
              compact
            />
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={onViewAll}
        style={{
          borderTop: '1px solid var(--border-color)',
          paddingTop: '0.55rem',
          background: 'none',
          borderLeft: 'none',
          borderRight: 'none',
          borderBottom: 'none',
          color: 'var(--primary)',
          fontSize: '0.78rem',
          fontWeight: 600,
          cursor: 'pointer',
          textAlign: 'center',
        }}
      >
        View all notifications
      </button>
    </div>
  );
};
