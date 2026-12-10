import React, { useCallback, useEffect, useState } from 'react';
import { Activity, FileText, Lock, Shield, Users, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatRoleLabel } from '../lib/rules';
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
  const { health, refreshHealth } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationSetting[]>([]);
  const [summary, setSummary] = useState<{
    totalUsers: number;
    activeUsers: number;
    roleCounts: Record<string, number>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-semibold text-teal-800">System Administration Console</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
          {mode === 'users'
            ? 'User Account Provisioning'
            : mode === 'roles'
              ? 'Role & Permission Governance'
              : mode === 'integrations' || mode === 'config'
                ? 'System & Integration Settings'
                : mode === 'audit'
                  ? 'Security & Audit Logs'
                  : mode === 'health'
                    ? 'System & Database Health'
                    : 'Platform Administration Overview'}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-600">
          Separation of duties enforced: System Administrators manage accounts, roles, and
          integrations, and cannot fabricate or publish official disaster alerts.
        </p>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Total Users</div>
            <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {summary.totalUsers}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Active Accounts</div>
            <div className="mt-1 text-2xl font-bold text-[#0F766E] tabular-nums">
              {summary.activeUsers}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Database Connection</div>
            <div className="mt-1 text-sm font-bold text-[#0B1F3A]">
              {health?.supabaseConnected ? 'Supabase Connected' : 'Awaiting Supabase Keys'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Gemini AI Backend</div>
            <div className="mt-1 text-sm font-bold text-[#0B1F3A]">
              {health?.geminiConfigured ? 'Configured & Ready' : 'API Key Missing'}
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
                Provision Privileged / User Account
              </h2>
            </div>
            <input
              required
              placeholder="Full Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
            <input
              required
              type="email"
              placeholder="Official Email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
            <input
              required
              minLength={8}
              type="password"
              placeholder="Initial Password (min 8 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
            >
              <option value="citizen">Citizen</option>
              <option value="emergency_responder">Emergency Responder</option>
              <option value="government_official">Government Official</option>
              <option value="system_administrator">System Administrator</option>
            </select>
            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-lg bg-[#0B1F3A] py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
            >
              {creating ? 'Provisioning...' : 'Create Account'}
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              User Directory & Role Assignment
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">User</th>
                    <th className="py-2 pr-3 font-semibold">Assigned Role</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900">{u.fullName}</div>
                        <div className="text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <select
                          aria-label={`Change role for ${u.email}`}
                          value={u.role}
                          onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)}
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="citizen">Citizen</option>
                          <option value="emergency_responder">Emergency Responder</option>
                          <option value="government_official">Government Official</option>
                          <option value="system_administrator">System Administrator</option>
                        </select>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={u.isActive ? 'font-semibold text-emerald-800' : 'font-semibold text-red-700'}>
                          {u.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(u.id, !u.isActive)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {u.isActive ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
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
              Role-Based Access Control Matrix (Server-Enforced)
            </h2>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            {[
              {
                role: 'citizen' as UserRole,
                perms: 'View public alerts & shelters · Submit/track own SOS · Submit hazard reports · Family check-ins',
              },
              {
                role: 'emergency_responder' as UserRole,
                perms: 'View only assigned incidents · Accept/decline dispatch · Update response status & shelter occupancy',
              },
              {
                role: 'government_official' as UserRole,
                perms: 'Publish/withdraw official alerts · Moderate reports · Assign responders · Verify shelters',
              },
              {
                role: 'system_administrator' as UserRole,
                perms: 'Provision accounts · Assign roles · Manage integrations & demo mode · View audit logs (cannot publish alerts)',
              },
            ].map((item) => (
              <div key={item.role} className="rounded-lg border border-slate-200 p-3.5">
                <div className="font-bold text-[#0B1F3A]">{formatRoleLabel(item.role)}</div>
                <div className="mt-1 font-mono text-[11px] text-teal-800 tabular-nums">
                  {summary?.roleCounts[item.role] ?? 0} account(s)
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
              Integrations & System Configuration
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
                  {intg.enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {(mode === 'overview' || mode === 'health') && health && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Activity className="h-4 w-4 text-teal-700" />
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              Live Service & Database Diagnostics
            </h2>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="font-semibold text-slate-700">Supabase PostgreSQL & Auth</div>
              <div className="mt-1 text-slate-900">
                {health.supabaseConnected
                  ? 'Connected and verified'
                  : 'Not connected — set SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY'}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="font-semibold text-slate-700">Gemini AI Server Proxy</div>
              <div className="mt-1 text-slate-900">
                {health.geminiConfigured ? 'Configured (gemini-4-hydrogen)' : 'API key missing'}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="font-semibold text-slate-700">Configured Helplines</div>
              <div className="mt-1 font-mono text-slate-900 tabular-nums">
                {health.emergencyHelplines.primary} / {health.emergencyHelplines.disaster} /{' '}
                {health.emergencyHelplines.ambulance}
              </div>
            </div>
          </div>
        </section>
      )}

      {(mode === 'overview' || mode === 'audit') && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <FileText className="h-4 w-4 text-slate-700" />
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              Audit & Security Event Log
            </h2>
          </div>
          <ul className="mt-3 divide-y divide-slate-100 text-xs">
            {logs.slice(0, 15).map((l) => (
              <li key={l.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-[#0B1F3A]">{l.action}</span>
                  <span className="text-slate-600">
                    {' '}
                    · {l.resourceType} {l.resourceId ? `(${l.resourceId})` : ''}
                    {l.actorRole ? ` · by ${l.actorRole}` : ''}
                  </span>
                </div>
                <span className="font-mono text-slate-400 tabular-nums">
                  {new Date(l.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
            {logs.length === 0 && (
              <li className="py-4 text-slate-500 flex items-center gap-2">
                <Shield className="h-4 w-4" />
                <span>No audit events recorded yet.</span>
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
};
