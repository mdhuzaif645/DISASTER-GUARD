import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ClipboardCheck,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  RotateCcw,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Siren,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateRole } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { AppNotification, UserRole } from '../types/domain';
import { LanguageSelector } from '../components/LanguageSelector';
import { OfflineBanner } from '../components/OfflineBanner';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export const AppLayout: React.FC = () => {
  const { user, isDemo, language, t, logout, enterDemoMode, resetDemoMode } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnreadCount = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{ notifications: AppNotification[] }>('/api/notifications');
      setUnreadCount(res.notifications.filter((n) => !n.isRead).length);
    } catch {
      // ignore if offline
    }
  }, [user]);

  useEffect(() => {
    void loadUnreadCount();
    const handler = () => {
      void loadUnreadCount();
    };
    window.addEventListener('disasterguard:notifications-updated', handler);
    const interval = window.setInterval(handler, 30_000);
    return () => {
      window.removeEventListener('disasterguard:notifications-updated', handler);
      window.clearInterval(interval);
    };
  }, [loadUnreadCount]);

  if (!user) return null;

  const navByRole: Record<UserRole, NavItem[]> = {
    citizen: [
      { label: t.nav.dashboard, to: '/app/citizen', icon: LayoutDashboard },
      { label: t.nav.alerts, to: '/app/alerts', icon: AlertTriangle },
      { label: t.nav.map, to: '/app/map', icon: MapIcon },
      { label: t.nav.sos, to: '/app/sos', icon: Siren },
      { label: t.nav.shelters, to: '/app/shelters', icon: Building2 },
      { label: t.nav.reports, to: '/app/reports', icon: FileText },
      { label: t.nav.preparedness, to: '/app/preparedness', icon: BookOpen },
      { label: t.nav.family, to: '/app/family', icon: Users },
      { label: t.nav.aiAssistant, to: '/app/assistant', icon: MessageSquare },
      { label: t.nav.notifications, to: '/app/notifications', icon: Bell, badgeCount: unreadCount },
      { label: t.nav.profile, to: '/app/profile', icon: User },
    ],
    emergency_responder: [
      { label: t.nav.dashboard, to: '/app/responder', icon: LayoutDashboard },
      { label: t.nav.assignedIncidents, to: '/app/responder/incidents', icon: Siren },
      { label: t.nav.incidentMap, to: '/app/map', icon: MapIcon },
      { label: t.nav.responseHistory, to: '/app/responder/history', icon: History },
      { label: t.nav.shelters, to: '/app/shelters', icon: Building2 },
      { label: t.nav.notifications, to: '/app/notifications', icon: Bell, badgeCount: unreadCount },
      { label: t.nav.profile, to: '/app/profile', icon: User },
    ],
    government_official: [
      { label: t.nav.dashboard, to: '/app/official', icon: LayoutDashboard },
      { label: t.nav.alertManagement, to: '/app/official/alerts', icon: AlertTriangle },
      { label: t.nav.smsSimulation, to: '/app/official/sms', icon: Send },
      { label: t.nav.incidentManagement, to: '/app/official/incidents', icon: Siren },
      { label: t.nav.responderManagement, to: '/app/official/responders', icon: Users },
      { label: t.nav.shelterManagement, to: '/app/shelters', icon: Building2 },
      { label: t.nav.reports, to: '/app/reports', icon: ClipboardCheck },
      { label: t.nav.map, to: '/app/map', icon: MapIcon },
      { label: t.nav.analytics, to: '/app/official/analytics', icon: BarChart3 },
      { label: t.nav.notifications, to: '/app/notifications', icon: Bell, badgeCount: unreadCount },
      { label: t.nav.profile, to: '/app/profile', icon: User },
    ],
    system_administrator: [
      { label: t.nav.dashboard, to: '/app/admin', icon: LayoutDashboard },
      { label: t.nav.userManagement, to: '/app/admin/users', icon: Users },
      { label: t.nav.roleManagement, to: '/app/admin/roles', icon: Shield },
      { label: t.nav.systemConfig, to: '/app/admin/config', icon: Settings },
      { label: t.nav.integrationSettings, to: '/app/admin/integrations', icon: Wrench },
      { label: t.nav.auditLogs, to: '/app/admin/audit-logs', icon: FileText },
      { label: t.nav.systemHealth, to: '/app/admin/health', icon: Activity },
      { label: t.nav.profile, to: '/app/profile', icon: User },
    ],
  };

  const navItems = navByRole[user.role];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSwitchDemoRole = async (role: UserRole) => {
    const res = await enterDemoMode(role);
    window.dispatchEvent(new Event('disasterguard:notifications-updated'));
    navigate(res.redirectTo);
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await resetDemoMode();
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <OfflineBanner />

      {isDemo && (
        <div className="border-b border-amber-300 bg-amber-100/80 px-4 py-2 text-xs text-amber-950">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0" aria-hidden="true" />
              <span>{t.demoBanner}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="demo-role-switcher" className="text-amber-900 font-medium">
                {t.common.demoRoleLabel}:
              </label>
              <select
                id="demo-role-switcher"
                value={user.role}
                onChange={(e) => void handleSwitchDemoRole(e.target.value as UserRole)}
                className="rounded-md border border-amber-400 bg-white px-2 py-1 text-xs font-medium text-slate-900"
              >
                <option value="citizen">{t.roles.citizen}</option>
                <option value="emergency_responder">{t.roles.emergency_responder}</option>
                <option value="government_official">{t.roles.government_official}</option>
                <option value="system_administrator">{t.roles.system_administrator}</option>
              </select>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleResetDemo()}
                className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-white px-2.5 py-1 text-xs font-medium text-amber-950 hover:bg-amber-50 disabled:opacity-60 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{resetting ? t.common.resettingDemo : t.common.resetDemoData}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Authenticated Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={t.common.toggleMenu}
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden shrink-0"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#0B1F3A] text-white shrink-0">
                <Shield className="h-4 w-4 sm:h-5 sm:w-5 text-teal-400" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold leading-tight tracking-tight text-[#0B1F3A] font-display">
                  {t.brandName}
                </div>
                <div className="text-[11px] font-medium leading-tight text-slate-600">
                  {t.institutionName}
                </div>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center">
              <LanguageSelector compact />
            </div>
            <PWAInstallButton />
            <div className="hidden md:block text-right border-l border-slate-200 pl-3">
              <div className="text-xs font-semibold text-slate-900 truncate max-w-[180px]">
                {user.fullName}
              </div>
              <div className="text-[11px] text-teal-800 font-medium">
                {translateRole(user.role, language)}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label={t.nav.logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.nav.logout}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-5">
          <nav aria-label="Role Navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to.split('/').length <= 3}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#0B1F3A] text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                    <span
                      data-testid="nav-unread-count"
                      className="rounded-md bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums"
                    >
                      {item.badgeCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-auto pt-6 border-t border-slate-200 px-2">
            <p className="text-[11px] font-medium text-slate-500">
              {t.common.emergencyHelplinesTitle}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-800 tabular-nums">
              112 ({t.common.emergencyShort}) · 1078 ({t.common.disasterShort})
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/50"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="Mobile Navigation"
              className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-white p-4 shadow-xl overflow-y-auto"
            >
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <div className="text-sm font-bold text-[#0B1F3A]">{t.brandName}</div>
                  <div className="text-[11px] text-slate-600">{t.institutionName}</div>
                  <div className="text-[11px] font-medium text-teal-800 mt-0.5">
                    {translateRole(user.role, language)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={t.common.closeMenu}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mb-3 pb-3 border-b border-slate-200 sm:hidden">
                <LanguageSelector compact />
              </div>
              <div className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to.split('/').length <= 3}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium ${
                          isActive
                            ? 'bg-[#0B1F3A] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                        <span className="rounded-md bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                          {item.badgeCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </nav>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
