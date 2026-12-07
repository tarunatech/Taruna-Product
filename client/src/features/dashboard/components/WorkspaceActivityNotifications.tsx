import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Bell, Check, ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { ROUTES } from '@/constants/routes';
import type {
  PlatformActivity,
  PlatformNotification,
} from '@/features/platform/types/platform.types';
import { extractApiError } from '@/utils/apiError';

interface WorkspaceActivityNotificationsProps {
  canViewActivities: boolean;
  activities: PlatformActivity[];
  isActivitiesLoading: boolean;
  isActivitiesError: boolean;
  activitiesError: unknown;
  onRetryActivities: () => void;
  canViewNotifications: boolean;
  notifications: PlatformNotification[];
  unreadCount: number;
  isNotificationsLoading: boolean;
  isNotificationsError: boolean;
  notificationsError: unknown;
  onRetryNotifications: () => void;
  onMarkAsRead: (id: string) => Promise<unknown>;
  canUpdateNotifications: boolean;
}

export const WorkspaceActivityNotifications: React.FC<
  WorkspaceActivityNotificationsProps
> = ({
  canViewActivities,
  activities,
  isActivitiesLoading,
  isActivitiesError,
  activitiesError,
  onRetryActivities,
  canViewNotifications,
  notifications,
  unreadCount,
  isNotificationsLoading,
  isNotificationsError,
  notificationsError,
  onRetryNotifications,
  onMarkAsRead,
  canUpdateNotifications,
}) => {
  const navigate = useNavigate();

  if (!canViewActivities && !canViewNotifications) {
    return null;
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
        gap: '1.15rem',
      }}
    >
      {canViewActivities && (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Activity size={17} color="#0F766E" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Recent Workspace Activity</h3>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(ROUTES.PLATFORM_ACTIVITIES)}
            >
              View all <ArrowRight size={13} />
            </Button>
          </div>

          {isActivitiesLoading ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Loading recent activities...
            </div>
          ) : isActivitiesError ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <FeedbackAlert
                variant="error"
                message={extractApiError(activitiesError, 'Failed to load workspace activities.').message}
              />
              <div>
                <Button size="sm" variant="secondary" onClick={onRetryActivities}>
                  Retry
                </Button>
              </div>
            </div>
          ) : activities.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '0.75rem 0' }}>
              No recent activity recorded in this organization.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {activities.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderRadius: '8px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.65rem',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {item.title}
                    </div>
                    {item.description && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                        {item.description}
                      </div>
                    )}
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {item.module} • {new Date(item.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <Badge variant="neutral">{item.activityType}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {canViewNotifications && (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Bell size={17} color="#C2410C" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Notifications</h3>
              {unreadCount > 0 && <Badge variant="warning">{unreadCount} unread</Badge>}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(ROUTES.PLATFORM_NOTIFICATIONS)}
            >
              View all <ArrowRight size={13} />
            </Button>
          </div>

          {isNotificationsLoading ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Loading notifications...
            </div>
          ) : isNotificationsError ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <FeedbackAlert
                variant="error"
                message={extractApiError(notificationsError, 'Failed to load notifications.').message}
              />
              <div>
                <Button size="sm" variant="secondary" onClick={onRetryNotifications}>
                  Retry
                </Button>
              </div>
            </div>
          ) : notifications.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '0.75rem 0' }}>
              You are all caught up — no workspace notifications yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderRadius: '8px',
                    backgroundColor: notif.isRead ? 'var(--bg-card)' : '#FFFBF5',
                    border: notif.isRead
                      ? '1px solid var(--border-color)'
                      : '1px solid rgba(194, 65, 12, 0.3)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.65rem',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {notif.title}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                      {notif.body}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {new Date(notif.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {!notif.isRead && canUpdateNotifications && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void onMarkAsRead(notif.id)}
                      aria-label={`Mark ${notif.title} as read`}
                    >
                      <Check size={13} />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
