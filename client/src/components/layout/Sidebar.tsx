import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Building2,
  LayoutGrid,
  Users,
  Briefcase,
  Contact,
  Activity,
  Clock,
  BarChart2,
  Package,
  Settings,
  HelpCircle,
  LogOut,
  ShoppingCart,
  FileText,
  Receipt,
  CreditCard,
  TrendingUp,
  Shield,
  Bell,
  FileSearch,
  Layers,
  CalendarDays,
  UserCheck,
  ShoppingBag,
  Truck,
  PackageCheck,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { OrganizationSwitcher } from '@/features/platform/components/organizations/OrganizationSwitcher';

interface SidebarProps {
  isOpen: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen }) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { permissions, roles, hasPermission, hasAnyPermission } = usePermissions();
  const hasRbacConfigured = permissions.length > 0 || roles.length > 0;

  const crmNavItems = [
    { label: 'CRM Dashboard', path: ROUTES.CRM, icon: LayoutGrid, end: true },
    { label: 'Leads', path: ROUTES.CRM_LEADS, icon: Users, end: false },
    { label: 'Opportunities', path: ROUTES.CRM_OPPORTUNITIES, icon: Briefcase, end: false },
    { label: 'Contacts', path: ROUTES.CRM_CONTACTS, icon: Contact, end: false },
    { label: 'Activities', path: ROUTES.CRM_ACTIVITIES, icon: Activity, end: false },
    { label: 'Follow-ups', path: ROUTES.CRM_FOLLOWUPS, icon: Clock, end: false },
  ];

  const salesNavItems = [
    {
      label: 'Sales Dashboard',
      path: ROUTES.SALES,
      icon: TrendingUp,
      end: true,
      permission: 'sales.customer.view',
    },
    {
      label: 'Customers',
      path: ROUTES.SALES_CUSTOMERS,
      icon: Users,
      end: false,
      permission: 'sales.customer.view',
    },
    {
      label: 'Quotations',
      path: ROUTES.SALES_QUOTATIONS,
      icon: FileText,
      end: false,
      permission: 'sales.order.view',
    },
    {
      label: 'Sales Orders',
      path: ROUTES.SALES_ORDERS,
      icon: ShoppingCart,
      end: false,
      permission: 'sales.order.view',
    },
    {
      label: 'Invoices',
      path: ROUTES.SALES_INVOICES,
      icon: Receipt,
      end: false,
      permission: 'sales.invoice.view',
    },
    {
      label: 'Payments',
      path: ROUTES.SALES_PAYMENTS,
      icon: CreditCard,
      end: false,
      permission: 'sales.payment.view',
    },
  ].filter((item) => !hasRbacConfigured || hasPermission(item.permission));

  const showSalesSection =
    !hasRbacConfigured ||
    hasAnyPermission([
      'sales.customer.view',
      'sales.order.view',
      'sales.invoice.view',
      'sales.payment.view',
    ]);

  const hrNavItems = [
    {
      label: 'HR Overview',
      path: ROUTES.HR,
      icon: LayoutGrid,
      end: true,
      permission: 'hr.employee.view',
    },
    {
      label: 'Employees',
      path: ROUTES.HR_EMPLOYEES,
      icon: Users,
      end: false,
      permission: 'hr.employee.view',
    },
    {
      label: 'Departments',
      path: ROUTES.HR_DEPARTMENTS,
      icon: Building2,
      end: false,
      permission: 'hr.department.view',
    },
    {
      label: 'Attendance',
      path: ROUTES.HR_ATTENDANCE,
      icon: UserCheck,
      end: false,
      permission: 'hr.attendance.view',
    },
    {
      label: 'Leave',
      path: ROUTES.HR_LEAVE,
      icon: CalendarDays,
      end: false,
      permission: 'hr.leave.view',
    },
    {
      label: 'Expenses',
      path: ROUTES.HR_EXPENSES,
      icon: Receipt,
      end: false,
      permission: 'hr.expense.view',
    },
  ].filter((item) => !hasRbacConfigured || hasPermission(item.permission));

  const showHrSection =
    !hasRbacConfigured ||
    hasAnyPermission([
      'hr.employee.view',
      'hr.department.view',
      'hr.attendance.view',
      'hr.leave.view',
      'hr.expense.view',
    ]);

  const purchaseNavItems = [
    {
      label: 'Purchase Overview',
      path: ROUTES.PURCHASE,
      icon: ShoppingBag,
      end: true,
      permission: 'purchase.supplier.view',
    },
    {
      label: 'Suppliers',
      path: ROUTES.PURCHASE_SUPPLIERS,
      icon: Truck,
      end: false,
      permission: 'purchase.supplier.view',
    },
    {
      label: 'Purchase Requests',
      path: ROUTES.PURCHASE_REQUESTS,
      icon: FileText,
      end: false,
      permission: 'purchase.request.view',
    },
    {
      label: 'Purchase Orders',
      path: ROUTES.PURCHASE_ORDERS,
      icon: ShoppingCart,
      end: false,
      permission: 'purchase.order.view',
    },
    {
      label: 'Goods Receipts',
      path: ROUTES.PURCHASE_RECEIPTS,
      icon: PackageCheck,
      end: false,
      permission: 'purchase.receipt.view',
    },
    {
      label: 'Supplier Bills',
      path: ROUTES.PURCHASE_BILLS,
      icon: Receipt,
      end: false,
      permission: 'purchase.bill.view',
    },
  ].filter((item) => !hasRbacConfigured || hasPermission(item.permission));

  const showPurchaseSection =
    !hasRbacConfigured ||
    hasAnyPermission([
      'purchase.supplier.view',
      'purchase.request.view',
      'purchase.order.view',
      'purchase.receipt.view',
      'purchase.bill.view',
    ]);

  const coreNavItems = [
    { label: 'System Overview', path: ROUTES.DASHBOARD, icon: BarChart2, end: true },
    { label: 'Feature Module', path: ROUTES.FEATURES, icon: Package, end: false },
  ];

  const platformNavItems = [
    {
      label: 'Platform Overview',
      path: ROUTES.PLATFORM_HOME,
      icon: Layers,
      end: true,
      permission: '',
    },
    {
      label: 'Organizations',
      path: ROUTES.PLATFORM_ORGANIZATIONS,
      icon: Building2,
      end: false,
      permission: '',
    },
    {
      label: 'Roles',
      path: ROUTES.PLATFORM_ROLES,
      icon: Shield,
      end: false,
      permission: 'platform.role.view',
    },
    {
      label: 'Members',
      path: ROUTES.PLATFORM_MEMBERS,
      icon: Users,
      end: false,
      permission: 'platform.member.view',
    },
    {
      label: 'Settings',
      path: ROUTES.PLATFORM_SETTINGS,
      icon: Settings,
      end: false,
      permission: 'platform.settings.view',
    },
    {
      label: 'Notifications',
      path: ROUTES.PLATFORM_NOTIFICATIONS,
      icon: Bell,
      end: false,
      permission: 'platform.notification.view',
    },
    {
      label: 'Audit Logs',
      path: ROUTES.PLATFORM_AUDIT_LOGS,
      icon: FileSearch,
      end: false,
      permission: 'platform.audit.view',
    },
    {
      label: 'Activities',
      path: ROUTES.PLATFORM_ACTIVITIES,
      icon: Activity,
      end: false,
      permission: 'platform.activity.view',
    },
  ].filter((item) => !item.permission || !hasRbacConfigured || hasPermission(item.permission));

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      navigate('/login', { replace: true });
    }
  };

  return (
    <aside
      className="sidebar-scroll"
      style={{
        width: isOpen ? '236px' : '0px',
        minWidth: isOpen ? '236px' : '0px',
        backgroundColor: 'var(--sidebar-bg)',
        borderRight: isOpen ? '1px solid var(--sidebar-border)' : 'none',
        height: '100vh',
        overflowY: 'auto',
        overflowX: 'hidden',
        transition: 'width 0.22s ease, min-width 0.22s ease',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}
    >
      {isOpen && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            padding: '1rem 0.75rem',
          }}
        >
          {/* Enterprise Brand Header */}
          <div
            onClick={() => navigate(ROUTES.CRM)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              padding: '0.25rem 0.4rem 1rem 0.4rem',
              cursor: 'pointer',
            }}
          >
            <img
              src="/taruna_logo.png"
              alt="Taruna ERP Logo"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                objectFit: 'contain',
                flexShrink: 0,
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
              <span style={{ color: '#FFFFFF', fontWeight: 700, fontSize: '0.95rem' }}>
                Taruna ERP
              </span>
              <span
                style={{
                  color: 'var(--sidebar-muted)',
                  fontSize: '0.625rem',
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  marginTop: '2px',
                }}
              >
                WORKSPACE
              </span>
            </div>
          </div>

          {/* Organization / Workspace Selector */}
          <OrganizationSwitcher />

          {/* Customer Relationships Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <div style={{ padding: '0.25rem 0.6rem 0.45rem' }}>
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 600,
                  color: '#8A8498',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                Customer Relationships
              </span>
            </div>
            {crmNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  style={({ isActive }) => ({
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.52rem 0.65rem',
                    borderRadius: '8px',
                    color: isActive ? '#FFFFFF' : '#B8B3C4',
                    backgroundColor: isActive ? 'var(--sidebar-active)' : 'transparent',
                    fontWeight: isActive ? 500 : 400,
                    fontSize: '0.84rem',
                    textDecoration: 'none',
                    transition: 'background-color 0.15s ease, color 0.15s ease',
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <Icon
                          size={16}
                          strokeWidth={1.85}
                          color={isActive ? 'var(--sidebar-accent)' : '#8E88A0'}
                        />
                        <span>{item.label}</span>
                      </span>
                      {isActive && (
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '9999px',
                            backgroundColor: 'var(--sidebar-accent)',
                            boxShadow: '0 0 6px rgba(250, 46, 150, 0.6)',
                          }}
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>

          {/* Sales Section */}
          {showSalesSection && salesNavItems.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '1.25rem' }}>
              <div style={{ padding: '0.25rem 0.6rem 0.45rem' }}>
                <span
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 600,
                    color: '#8A8498',
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                  }}
                >
                  Sales
                </span>
              </div>
              {salesNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    style={({ isActive }) => ({
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.52rem 0.65rem',
                      borderRadius: '8px',
                      color: isActive ? '#FFFFFF' : '#B8B3C4',
                      backgroundColor: isActive ? 'var(--sidebar-active)' : 'transparent',
                      fontWeight: isActive ? 500 : 400,
                      fontSize: '0.84rem',
                      textDecoration: 'none',
                      transition: 'background-color 0.15s ease, color 0.15s ease',
                    })}
                  >
                    {({ isActive }) => (
                      <>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <Icon
                            size={16}
                            strokeWidth={1.85}
                            color={isActive ? 'var(--sidebar-accent)' : '#8E88A0'}
                          />
                          <span>{item.label}</span>
                        </span>
                        {isActive && (
                          <span
                            style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '9999px',
                              backgroundColor: 'var(--sidebar-accent)',
                              boxShadow: '0 0 6px rgba(250, 46, 150, 0.6)',
                            }}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          )}

          {/* Human Resources Section */}
          {showHrSection && hrNavItems.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '1.25rem' }}>
              <div style={{ padding: '0.25rem 0.6rem 0.45rem' }}>
                <span
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 600,
                    color: '#8A8498',
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                  }}
                >
                  Human Resources
                </span>
              </div>
              {hrNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    style={({ isActive }) => ({
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.52rem 0.65rem',
                      borderRadius: '8px',
                      color: isActive ? '#FFFFFF' : '#B8B3C4',
                      backgroundColor: isActive ? 'var(--sidebar-active)' : 'transparent',
                      fontWeight: isActive ? 500 : 400,
                      fontSize: '0.84rem',
                      textDecoration: 'none',
                      transition: 'background-color 0.15s ease, color 0.15s ease',
                    })}
                  >
                    {({ isActive }) => (
                      <>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <Icon
                            size={16}
                            strokeWidth={1.85}
                            color={isActive ? 'var(--sidebar-accent)' : '#8E88A0'}
                          />
                          <span>{item.label}</span>
                        </span>
                        {isActive && (
                          <span
                            style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '9999px',
                              backgroundColor: 'var(--sidebar-accent)',
                              boxShadow: '0 0 6px rgba(250, 46, 150, 0.6)',
                            }}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          )}

          {/* Purchase Section */}
          {showPurchaseSection && purchaseNavItems.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '1.25rem' }}>
              <div style={{ padding: '0.25rem 0.6rem 0.45rem' }}>
                <span
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 600,
                    color: '#8A8498',
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                  }}
                >
                  Purchase
                </span>
              </div>
              {purchaseNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    style={({ isActive }) => ({
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.52rem 0.65rem',
                      borderRadius: '8px',
                      color: isActive ? '#FFFFFF' : '#B8B3C4',
                      backgroundColor: isActive ? 'var(--sidebar-active)' : 'transparent',
                      fontWeight: isActive ? 500 : 400,
                      fontSize: '0.84rem',
                      textDecoration: 'none',
                      transition: 'background-color 0.15s ease, color 0.15s ease',
                    })}
                  >
                    {({ isActive }) => (
                      <>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <Icon
                            size={16}
                            strokeWidth={1.85}
                            color={isActive ? 'var(--sidebar-accent)' : '#8E88A0'}
                          />
                          <span>{item.label}</span>
                        </span>
                        {isActive && (
                          <span
                            style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '9999px',
                              backgroundColor: 'var(--sidebar-accent)',
                              boxShadow: '0 0 6px rgba(250, 46, 150, 0.6)',
                            }}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          )}

          {/* Platform Administration Section */}
          {platformNavItems.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '1.25rem' }}>
              <div style={{ padding: '0.25rem 0.6rem 0.45rem' }}>
                <span
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 600,
                    color: '#8A8498',
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                  }}
                >
                  Platform
                </span>
              </div>
              {platformNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    style={({ isActive }) => ({
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.52rem 0.65rem',
                      borderRadius: '8px',
                      color: isActive ? '#FFFFFF' : '#B8B3C4',
                      backgroundColor: isActive ? 'var(--sidebar-active)' : 'transparent',
                      fontWeight: isActive ? 500 : 400,
                      fontSize: '0.84rem',
                      textDecoration: 'none',
                      transition: 'background-color 0.15s ease, color 0.15s ease',
                    })}
                  >
                    {({ isActive }) => (
                      <>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <Icon
                            size={16}
                            strokeWidth={1.85}
                            color={isActive ? 'var(--sidebar-accent)' : '#8E88A0'}
                          />
                          <span>{item.label}</span>
                        </span>
                        {isActive && (
                          <span
                            style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '9999px',
                              backgroundColor: 'var(--sidebar-accent)',
                              boxShadow: '0 0 6px rgba(250, 46, 150, 0.6)',
                            }}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          )}

          {/* Platform Core Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '1.25rem' }}>
            <div style={{ padding: '0.25rem 0.6rem 0.45rem' }}>
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 600,
                  color: '#8A8498',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                Platform Core
              </span>
            </div>
            {coreNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  style={({ isActive }) => ({
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.52rem 0.65rem',
                    borderRadius: '8px',
                    color: isActive ? '#FFFFFF' : '#B8B3C4',
                    backgroundColor: isActive ? 'var(--sidebar-active)' : 'transparent',
                    fontWeight: isActive ? 500 : 400,
                    fontSize: '0.84rem',
                    textDecoration: 'none',
                    transition: 'background-color 0.15s ease, color 0.15s ease',
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <Icon
                          size={16}
                          strokeWidth={1.85}
                          color={isActive ? 'var(--sidebar-accent)' : '#8E88A0'}
                        />
                        <span>{item.label}</span>
                      </span>
                      {isActive && (
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '9999px',
                            backgroundColor: 'var(--sidebar-accent)',
                            boxShadow: '0 0 6px rgba(250, 46, 150, 0.6)',
                          }}
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>

          {/* Bottom Help & Logout */}
          <div style={{ marginTop: 'auto', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div
              onClick={() => navigate('/resources')}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.6rem',
                backgroundColor: 'var(--sidebar-surface)',
                border: '1px solid var(--sidebar-border)',
                borderRadius: '10px',
                padding: '0.7rem 0.75rem',
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={15} color="#9B96A8" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ color: '#FFFFFF', fontSize: '0.78rem', fontWeight: 600 }}>
                  Need a hand?
                </span>
                <span style={{ color: 'var(--sidebar-muted)', fontSize: '0.7rem' }}>
                  Visit the help center
                </span>
              </div>
            </div>

            <button
              onClick={handleLogout}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.55rem 0.65rem',
                background: 'none',
                border: 'none',
                color: '#B8B3C4',
                fontSize: '0.84rem',
                cursor: 'pointer',
                borderRadius: '8px',
                width: '100%',
                textAlign: 'left',
              }}
            >
              <LogOut size={16} color="#8E88A0" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
