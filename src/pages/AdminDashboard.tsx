import React, { useCallback, useEffect, useState } from 'react';
import { Activity, FileText, Lock, Search, Shield, ShieldCheck, Users, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateRole } from '../i18n/translations';
import { ApiError, apiRequest } from '../services/api';
import type {
  AuditLogEntry,
  IntegrationSetting,
  UserProfile,
  UserRole,
} from '../types/domain';

type AdminMode =
  | 'overview'
  | 'users'
  | 'roles'
  | 'config'
  | 'integrations'
  | 'audit'
  | 'health';

export const AdminDashboard: React.FC<{ mode?: AdminMode }> = ({ mode = 'overview' }) => {
  const { health, refreshHealth, t } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationSetting[]>([]);
  const [summary, setSummary] = useState<{
    totalUsers: number;
    activeUsers: number;
    roleCounts: Record<string, number>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');

  // Create user form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('emergency_responder');
  const [creating, setCreating] = useState(false);

  const loadAdminData = useCallback(async () => {
    try {
      const [uRes, lRes, iRes, sRes] = await Promise.all([
        apiRequest<{ users: UserProfile[] }>('/api/admin/users'),
        apiRequest<{ logs: AuditLogEntry[] }>('/api/admin/audit-logs'),
        apiRequest<{ integrations: IntegrationSetting[] }>('/api/admin/integrations'),
        apiRequest<{ totalUsers: number; activeUsers: number; roleCounts: Record<string, number> }>(
          '/api/analytics/summary',
        ),
      ]);
      setUsers(uRes.users);
      setLogs(lRes.logs);
      setIntegrations(iRes.integrations);
      setSummary(sRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load administrative records.');
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
        }),
      });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create user.');
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (id: string, role: UserRole) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to change role.');
    }
  };

  const handleToggleActive = async (id: string, isActive: boolean) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      });
      await loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update status.');
    }
  };

  const handleToggleIntegration = async (key: string, enabled: boolean) => {
    await apiRequest(`/api/admin/integrations/${key}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    });
    await loadAdminData();
    await refreshHealth();
  };

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === 'all' ? true : u.role === roleFilter;
    const q = userSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.city || '').toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  const filteredLogs = logs.filter((l) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.action.toLowerCase().includes(q) ||
      l.resourceType.toLowerCase().includes(q) ||
      (l.actorRole || '').toLowerCase().includes(q) ||
      (l.resourceId || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-semibold text-teal-800">{t.adminDashboard.consoleLabel}</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
          {mode === 'users'
            ? t.adminDashboard.usersTitle
            : mode === 'roles'
              ? t.adminDashboard.rolesTitle
              : mode === 'integrations' || mode === 'config'
                ? t.adminDashboard.configTitle
                : mode === 'audit'
                  ? t.adminDashboard.auditTitle
                  : mode === 'health'
                    ? t.adminDashboard.healthTitle
                    : t.adminDashboard.overviewTitle}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-600">{t.adminDashboard.separationNote}</p>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.adminDashboard.kpiTotalUsers}</div>
            <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {summary.totalUsers}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.adminDashboard.kpiActiveAccounts}</div>
            <div className="mt-1 text-2xl font-bold text-[#0F766E] tabular-nums">
              {summary.activeUsers}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.adminDashboard.kpiDbConnection}</div>
            <div className="mt-1 text-sm font-bold text-[#0B1F3A]">
              {health?.supabaseConnected
                ? t.adminDashboard.dbConnectedVal
                : t.adminDashboard.dbAwaitingVal}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.adminDashboard.kpiGeminiBackend}</div>
            <div className="mt-1 text-sm font-bold text-[#0B1F3A]">
              {health?.geminiConfigured
                ? t.adminDashboard.geminiReadyVal
                : t.adminDashboard.geminiMissingVal}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          {error}
        </div>
      )}

      {(mode === 'overview' || mode === 'users' || mode === 'roles') && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateUser}
            className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-teal-700" />
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                {t.adminDashboard.provisionHeading}
              </h2>
            </div>
            <input
              required
              placeholder={t.adminDashboard.fullNamePlaceholder}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
            <input
              required
              type="email"
              placeholder={t.adminDashboard.officialEmailPlaceholder}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
            <input
              required
              minLength={8}
              type="password"
              placeholder={t.adminDashboard.initialPasswordPlaceholder}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
            >
              <option value="citizen">{t.roles.citizen}</option>
              <option value="emergency_responder">{t.roles.emergency_responder}</option>
              <option value="government_official">{t.roles.government_official}</option>
              <option value="system_administrator">{t.roles.system_administrator}</option>
            </select>
            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-lg bg-[#0B1F3A] py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
            >
              {creating ? t.adminDashboard.provisioningBtn : t.adminDashboard.createAccountBtn}
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                {t.adminDashboard.directoryHeading}
              </h2>
              <div className="flex flex-wrap gap-2 text-xs">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="search"
                    placeholder={t.adminDashboard.searchUsersPlaceholder}
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5"
                  />
                </div>
                <select
                  aria-label={t.adminDashboard.colAssignedRole}
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                >
                  <option value="all">{t.adminDashboard.allRolesFilter}</option>
                  <option value="citizen">{t.roles.citizen}</option>
                  <option value="emergency_responder">{t.roles.emergency_responder}</option>
                  <option value="government_official">{t.roles.government_official}</option>
                  <option value="system_administrator">{t.roles.system_administrator}</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">{t.adminDashboard.colUser}</th>
                    <th className="py-2 pr-3 font-semibold">{t.adminDashboard.colAssignedRole}</th>
                    <th className="py-2 pr-3 font-semibold">{t.adminDashboard.colStatus}</th>
                    <th className="py-2 font-semibold text-right">{t.adminDashboard.colAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        {t.adminDashboard.noUsersFound}
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900">{u.fullName}</div>
                          <div className="text-slate-500">{u.email}</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <select
                            aria-label={`${t.adminDashboard.colAssignedRole}: ${u.email}`}
                            value={u.role}
                            onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)}
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            <option value="citizen">{t.roles.citizen}</option>
                            <option value="emergency_responder">{t.roles.emergency_responder}</option>
                            <option value="government_official">{t.roles.government_official}</option>
                            <option value="system_administrator">{t.roles.system_administrator}</option>
                          </select>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className={u.isActive ? 'font-semibold text-emerald-800' : 'font-semibold text-red-700'}>
                            {u.isActive ? t.adminDashboard.statusActive : t.adminDashboard.statusSuspended}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(u.id, !u.isActive)}
                            className="rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {u.isActive ? t.adminDashboard.suspendBtn : t.adminDashboard.reactivateBtn}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {(mode === 'overview' || mode === 'roles') && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lock className="h-4 w-4 text-teal-700" />
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {t.adminDashboard.rbacMatrixHeading}
            </h2>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            {[
              { role: 'citizen' as UserRole, perms: t.adminDashboard.citizenPerms },
              { role: 'emergency_responder' as UserRole, perms: t.adminDashboard.responderPerms },
              { role: 'government_official' as UserRole, perms: t.adminDashboard.officialPerms },
              { role: 'system_administrator' as UserRole, perms: t.adminDashboard.adminPerms },
            ].map((item) => (
              <div key={item.role} className="rounded-lg border border-slate-200 p-3.5">
                <div className="font-bold text-[#0B1F3A]">{translateRole(t, item.role)}</div>
                <div className="mt-1 font-mono text-[11px] text-teal-800 tabular-nums">
                  {summary?.roleCounts[item.role] ?? 0} {t.adminDashboard.accountsUnit}
                </div>
                <p className="mt-2 text-slate-600 leading-relaxed">{item.perms}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {(mode === 'overview' || mode === 'integrations' || mode === 'config') && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Wrench className="h-4 w-4 text-teal-700" />
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {t.adminDashboard.integrationsHeading}
            </h2>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {integrations.map((intg) => (
              <div key={intg.key} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{intg.displayName}</div>
                  <div className="text-slate-600">{intg.statusMessage}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleIntegration(intg.key, !intg.enabled)}
                  className={`rounded-lg px-3 py-1.5 font-semibold ${
                    intg.enabled
                      ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
                      : 'bg-slate-100 border border-slate-300 text-slate-700'
                  }`}
                >
                  {intg.enabled ? t.adminDashboard.enabledBadge : t.adminDashboard.disabledBadge}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {(mode === 'overview' || mode === 'health') && health && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Activity className="h-4 w-4 text-teal-700" />
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {t.adminDashboard.diagnosticsHeading}
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="font-semibold text-slate-700">{t.adminDashboard.diagSupabaseTitle}</div>
              <div className="mt-1 text-slate-900">
                {health.supabaseConnected
                  ? t.adminDashboard.diagSupabaseOk
                  : t.adminDashboard.diagSupabaseMissing}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="font-semibold text-slate-700">{t.adminDashboard.diagGeminiTitle}</div>
              <div className="mt-1 text-slate-900">
                {health.geminiConfigured
                  ? t.adminDashboard.diagGeminiOk
                  : t.adminDashboard.diagGeminiMissing}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="font-semibold text-slate-700">{t.adminDashboard.diagHelplinesTitle}</div>
              <div className="mt-1 font-mono text-slate-900 tabular-nums">
                {health.emergencyHelplines.primary} / {health.emergencyHelplines.disaster} /{' '}
                {health.emergencyHelplines.ambulance}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3.5 text-xs flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-teal-800 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-[#0B1F3A]">{t.adminDashboard.securityPostureTitle}</div>
              <p className="mt-0.5 text-slate-700 leading-relaxed">{t.adminDashboard.securityPostureDesc}</p>
            </div>
          </div>
        </section>
      )}

      {(mode === 'overview' || mode === 'audit') && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-700" />
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                {t.adminDashboard.auditHeading}
              </h2>
            </div>
            <div className="relative text-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                placeholder={t.adminDashboard.auditSearchPlaceholder}
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5"
              />
            </div>
          </div>
          <ul className="divide-y divide-slate-100 text-xs">
            {filteredLogs.slice(0, 25).map((l) => (
              <li key={l.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-[#0B1F3A]">{l.action}</span>
                  <span className="text-slate-600">
                    {' '}
                    · {l.resourceType} {l.resourceId ? `(${l.resourceId})` : ''}
                    {l.actorRole ? ` · ${translateRole(t, l.actorRole)}` : ''}
                  </span>
                </div>
                <span className="font-mono text-slate-400 tabular-nums">
                  {new Date(l.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
            {filteredLogs.length === 0 && (
              <li className="py-4 text-slate-500 flex items-center gap-2">
                <Shield className="h-4 w-4" />
                <span>{t.adminDashboard.noAuditEvents}</span>
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
};
