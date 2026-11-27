import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Shield,
  Users,
  Bell,
  Settings,
  FileSearch,
  Activity,
  ArrowRight,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ROUTES } from '@/constants/routes';
import { useOrganizations } from '../hooks/useOrganizations';
import { useRoles } from '../hooks/useRoles';
import { useMembers } from '../hooks/useMembers';
import { useNotifications } from '../hooks/useNotifications';

export const PlatformDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { organizations, currentOrg } = useOrganizations();
  const { roles } = useRoles();
  const { members } = useMembers();
  const { unreadCount } = useNotifications({ limit: 1 });

  const kpiCards = [
    {
      label: 'Active Workspace',
      value: currentOrg?.name || 'None selected',
      sub: currentOrg ? `${currentOrg.currency} • ${currentOrg.timezone}` : `${organizations.length} available`,
      bg: 'var(--kpi-purple)',
      icon: Building2,
      iconColor: '#7451A6',
      path: ROUTES.PLATFORM_ORGANIZATIONS,
    },
    {
      label: 'Organization Roles',
      value: roles.length.toString(),
      sub: 'System & custom RBAC roles',
      bg: 'var(--kpi-blue)',
      icon: Shield,
      iconColor: '#0369A1',
      path: ROUTES.PLATFORM_ROLES,
    },
    {
      label: 'Workspace Members',
      value: members.length.toString(),
      sub: 'Active tenant memberships',
      bg: 'var(--kpi-lime)',
      icon: Users,
      iconColor: '#4D7C0F',
      path: ROUTES.PLATFORM_MEMBERS,
    },
    {
      label: 'Unread Notifications',
      value: unreadCount.toString(),
      sub: 'In-app workspace alerts',
      bg: 'var(--kpi-pink)',
      icon: Bell,
      iconColor: '#9D4E65',
      path: ROUTES.PLATFORM_NOTIFICATIONS,
    },
  ];

  const quickLinks = [
    {
      title: 'Organizations & Workspaces',
      desc: 'Switch active tenant workspace or create a new organization.',
      icon: Building2,
      path: ROUTES.PLATFORM_ORGANIZATIONS,
    },
    {
      title: 'Roles & Permission Matrix',
      desc: 'Create custom roles and assign module-level permissions.',
      icon: Shield,
      path: ROUTES.PLATFORM_ROLES,
    },
    {
      title: 'Members & Role Assignments',
      desc: 'Inspect organization members and manage assigned roles.',
      icon: Users,
      path: ROUTES.PLATFORM_MEMBERS,
    },
    {
      title: 'Organization Settings',
      desc: 'Configure module-scoped JSON settings for this workspace.',
      icon: Settings,
      path: ROUTES.PLATFORM_SETTINGS,
    },
    {
      title: 'Audit Logs',
      desc: 'Inspect immutable compliance trails and old/new value diffs.',
      icon: FileSearch,
      path: ROUTES.PLATFORM_AUDIT_LOGS,
    },
    {
      title: 'Platform Activities',
      desc: 'Browse chronological entity activity timelines across modules.',
      icon: Activity,
      path: ROUTES.PLATFORM_ACTIVITIES,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      <div>
        <h1 style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Platform Administration
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
          Multi-tenant workspace management, RBAC security, settings, notifications, and auditability.
        </p>
      </div>

      {/* Live KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1rem',
        }}
      >
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              onClick={() => navigate(kpi.path)}
              style={{
                backgroundColor: kpi.bg,
                borderRadius: 'var(--radius-lg)',
                padding: '1rem 1.1rem',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.5rem',
                border: '1px solid rgba(0, 0, 0, 0.04)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#4B5563' }}>
                  {kpi.label}
                </span>
                <Icon size={15} color={kpi.iconColor} />
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#1F2937' }}>
                {kpi.value}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#6B7280' }}>{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Submodule Directory */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
          gap: '1rem',
        }}
      >
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.path}
              style={{
                padding: '1.1rem 1.2rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.85rem',
              }}
            >
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--primary-light)',
                    color: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={17} />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                    {item.title}
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                    {item.desc}
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button variant="ghost" size="sm" onClick={() => navigate(item.path)}>
                  Open <ArrowRight size={13} />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
