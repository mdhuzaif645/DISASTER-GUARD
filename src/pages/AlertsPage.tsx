import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Plus, Search } from 'lucide-react';
import { SeverityText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import type { AlertSeverity, DisasterAlert, DisasterCategory } from '../types/domain';

const CATEGORIES: DisasterCategory[] = [
  'Flood',
  'Earthquake',
  'Cyclone',
  'Heavy rainfall',
  'Landslide',
  'Wildfire',
  'Heatwave',
  'Severe storm',
  'Tsunami',
  'Other emergencies',
];

const SEVERITIES: AlertSeverity[] = ['Information', 'Advisory', 'Watch', 'Warning', 'Critical'];

export const AlertsPage: React.FC<{ officialMode?: boolean }> = ({ officialMode = false }) => {
  const { user, isDemo } = useAuth();
  const [alerts, setAlerts] = useState<DisasterAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'severity'>('newest');

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DisasterCategory>('Heavy rainfall');
  const [severity, setSeverity] = useState<AlertSeverity>('Warning');
  const [affectedArea, setAffectedArea] = useState('');
  const [description, setDescription] = useState('');
  const [safetyInstructions, setSafetyInstructions] = useState('');
  const [sourceName, setSourceName] = useState('State Disaster Management Authority');
  const [saving, setSaving] = useState(false);

  const canManageOfficialAlerts = user?.role === 'government_official';

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (isDemo) qs.set('demo', 'true');
      if (categoryFilter !== 'all') qs.set('category', categoryFilter);
      if (severityFilter !== 'all') qs.set('severity', severityFilter);
      if (search.trim()) qs.set('q', search.trim());

      const res = await apiRequest<{ alerts: DisasterAlert[]; message?: string }>(
        `/api/alerts?${qs.toString()}`,
      );
      setAlerts(res.alerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load alerts.');
    } finally {
      setLoading(false);
    }
  }, [isDemo, categoryFilter, severityFilter, search]);

  useEffect(() => {
    void fetchAlerts();
  }, [fetchAlerts]);

  const handleAcknowledge = async (id: string) => {
    try {
      await apiRequest(`/api/alerts/${id}/acknowledge`, { method: 'POST' });
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to acknowledge alert.');
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/api/alerts', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          severity,
          affectedArea,
          description,
          safetyInstructions,
          sourceName,
          publicationStatus: 'published',
        }),
      });
      setShowForm(false);
      setTitle('');
      setAffectedArea('');
      setDescription('');
      setSafetyInstructions('');
      await fetchAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish alert.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateAlertStatus = async (
    id: string,
    publicationStatus: DisasterAlert['publicationStatus'],
  ) => {
    try {
      await apiRequest(`/api/alerts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ publicationStatus }),
      });
      await fetchAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update alert.');
    }
  };

  const severityRank: Record<AlertSeverity, number> = {
    Critical: 5,
    Warning: 4,
    Watch: 3,
    Advisory: 2,
    Information: 1,
  };

  const sortedAlerts = [...alerts].sort((a, b) => {
    if (sortOrder === 'severity') {
      return severityRank[b.severity] - severityRank[a.severity];
    }
    return b.issuedAt.localeCompare(a.issuedAt);
  });

  const verificationLabel = (v: DisasterAlert['verificationStatus']) => {
    if (v === 'verified_official') return 'Verified Official Alert';
    if (v === 'pending_verification') return 'Pending Official Verification';
    return 'Simulated Demo Alert';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
            {officialMode ? 'Official Alert Management' : 'Disaster Alerts & Advisories'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verified bulletins, pending notices, and simulated training alerts are explicitly labeled
            and never mixed.
          </p>
        </div>
        {canManageOfficialAlerts && (
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#132F54]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{showForm ? 'Close Alert Composer' : 'Issue Official Alert'}</span>
          </button>
        )}
      </div>

      {canManageOfficialAlerts && showForm && (
        <form
          onSubmit={handleCreateAlert}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#0B1F3A]">
            Compose & Publish Alert
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="alert-title" className="block text-xs font-semibold text-slate-700">
                Alert Title *
              </label>
              <input
                id="alert-title"
                required
                minLength={5}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="alert-cat" className="block text-xs font-semibold text-slate-700">
                Category *
              </label>
              <select
                id="alert-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as DisasterCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="alert-sev" className="block text-xs font-semibold text-slate-700">
                Severity *
              </label>
              <select
                id="alert-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="alert-area" className="block text-xs font-semibold text-slate-700">
                Affected Area *
              </label>
              <input
                id="alert-area"
                required
                value={affectedArea}
                onChange={(e) => setAffectedArea(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="alert-source" className="block text-xs font-semibold text-slate-700">
                Source Agency *
              </label>
              <input
                id="alert-source"
                required
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="alert-desc" className="block text-xs font-semibold text-slate-700">
                Description *
              </label>
              <textarea
                id="alert-desc"
                required
                minLength={10}
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="alert-instr" className="block text-xs font-semibold text-slate-700">
                Safety Instructions *
              </label>
              <textarea
                id="alert-instr"
                required
                minLength={10}
                rows={2}
                value={safetyInstructions}
                onChange={(e) => setSafetyInstructions(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Publishing...' : 'Publish Alert'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search alerts"
            placeholder="Search by hazard, area, or title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs sm:text-sm"
          />
        </div>
        <select
          aria-label="Filter by disaster category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
          >
            <option value="all">All Severities</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Sort alerts"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'severity')}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs sm:text-sm"
          >
            <option value="newest">Newest</option>
            <option value="severity">Highest Severity</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading alerts...
        </div>
      ) : sortedAlerts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-2 text-sm font-semibold text-slate-900">No active alerts match your filter</h2>
          <p className="mt-1 text-xs text-slate-500">
            {isDemo
              ? 'Try clearing search filters or issuing a simulated alert as a Government Official.'
              : 'Connect Supabase for live official alerts or switch to Demo Mode to view sample alerts.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedAlerts.map((alert) => (
            <article
              key={alert.id}
              className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityText severity={alert.severity} />
                  <span aria-hidden="true">·</span>
                  <span>{alert.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className={alert.isDemo ? 'font-semibold text-amber-800' : 'font-semibold text-teal-800'}>
                    {verificationLabel(alert.verificationStatus)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{alert.publicationStatus}</span>
                </div>
                <span className="font-mono tabular-nums">
                  Issued {new Date(alert.issuedAt).toLocaleString()}
                </span>
              </div>

              <h2 className="mt-2 font-display text-lg font-bold text-[#0B1F3A]">{alert.title}</h2>
              <p className="mt-1 text-xs font-medium text-slate-700">
                Affected Area: {alert.affectedArea}
              </p>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{alert.description}</p>

              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-800">
                <span className="font-semibold text-[#0B1F3A]">Safety Instructions: </span>
                {alert.safetyInstructions}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500">
                  Source: {alert.sourceName}
                  {alert.expiresAt ? ` · Expires ${new Date(alert.expiresAt).toLocaleString()}` : ''}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {user && !canManageOfficialAlerts && (
                    <button
                      type="button"
                      disabled={alert.acknowledged}
                      onClick={() => void handleAcknowledge(alert.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                        alert.acknowledged
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{alert.acknowledged ? 'Acknowledged' : 'Acknowledge Alert'}</span>
                    </button>
                  )}

                  {canManageOfficialAlerts && (
                    <>
                      {alert.publicationStatus !== 'published' && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateAlertStatus(alert.id, 'published')}
                          className="rounded-lg border border-teal-700 px-3 py-1.5 font-medium text-teal-800 hover:bg-teal-50"
                        >
                          Publish
                        </button>
                      )}
                      {alert.publicationStatus === 'published' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleUpdateAlertStatus(alert.id, 'expired')}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Mark Expired
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleUpdateAlertStatus(alert.id, 'withdrawn')}
                            className="rounded-lg border border-red-300 px-3 py-1.5 font-medium text-red-700 hover:bg-red-50"
                          >
                            Withdraw
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
