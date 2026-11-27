import React, { useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useNotifications } from '../../../hooks/useNotifications';
import { NotificationItem } from '../../../components/notifications/NotificationItem';

export const NotificationsPage: React.FC = () => {
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [page, setPage] = useState(1);
  const limit = 20;

  const isReadParam =
    readFilter === 'all' ? undefined : readFilter === 'read' ? true : false;

  const {
    notifications,
    meta,
    unreadCount,
    isLoading,
    isError,
    error,
    markAsRead,
    markAllAsRead,
    isMarkingAllRead,
  } = useNotifications({
    isRead: isReadParam,
    page,
    limit,
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Notifications
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            In-app workspace alerts and workflow updates ({unreadCount} unread).
          </p>
        </div>

        {unreadCount > 0 && (
          <RequirePermission permission="platform.notification.update">
            <Button
              variant="outline"
              isLoading={isMarkingAllRead}
              onClick={() => markAllAsRead()}
            >
              <CheckCheck size={15} /> Mark All Read
            </Button>
          </RequirePermission>
        )}
      </div>

      <Card style={{ padding: '0.75rem 1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {(['all', 'unread', 'read'] as const).map((tab) => (
            <Button
              key={tab}
              size="sm"
              variant={readFilter === tab ? 'primary' : 'secondary'}
              onClick={() => {
                setReadFilter(tab);
                setPage(1);
              }}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Button>
          ))}
        </div>
      </Card>

      {isLoading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading notifications...
        </div>
      ) : isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load notifications: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : notifications.length === 0 ? (
        <Card style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          No notifications found.
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {notifications.map((item) => (
            <NotificationItem
              key={item.id}
              notification={item}
              onMarkAsRead={(id) => markAsRead(id)}
            />
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Page {meta.page} of {meta.totalPages} ({meta.total} total)
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
