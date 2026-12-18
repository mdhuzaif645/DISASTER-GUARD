import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ClipboardCheck,
  MessageSquareWarning,
  Siren,
  Users,
} from 'lucide-react';
import { SeverityText, StatusText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { translatePriority, translateSeverity, translateStatus } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { AlertSeverity, IncidentPriority, IncidentStatus, SosIncident, UserProfile } from '../types/domain';

type OfficialViewMode = 'overview' | 'incidents' | 'responders' | 'analytics';

interface AnalyticsSummary {
  activeAlerts: number;
  openIncidents: number;
  criticalIncidents: number;
  pendingReports: number;
  availableShelters: number;
  alertSeverityCounts?: Record<string, number>;
  incidentStatusCounts?: Record<string, number>;
  totalShelterCapacity?: number;
  totalShelterOccupancy?: number;
  smsCampaignSummary?: {
    totalCampaigns: number;
    totalTargeted: number;
    deliveredCount: number;
    failedCount: number;
    deliveryRatePercent: number;
  };
}

export const OfficialDashboard: React.FC<{ mode?: OfficialViewMode }> = ({ mode = 'overview' }) => {
  const { t } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [incidents, setIncidents] = useState<SosIncident[]>([]);
  const [responders, setResponders] = useState<UserProfile[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [selectedResponder, setSelectedResponder] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [sumRes, incRes, respRes] = await Promise.all([
        apiRequest<AnalyticsSummary>('/api/analytics/summary'),
        apiRequest<{ incidents: SosIncident[] }>('/api/incidents'),
        apiRequest<{ users: UserProfile[] }>('/api/admin/users'),
      ]);
      setSummary(sumRes);
      setIncidents(incRes.incidents);
      setResponders(respRes.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load operations data.');
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssignResponder = async (incidentId: string) => {
    const responderId = selectedResponder[incidentId] || responders[0]?.id;
    if (!responderId) return;
    setError(null);
    try {
      await apiRequest(`/api/incidents/${incidentId}/assign`, {
        method: 'POST',
        body: JSON.stringify({
          responderId,
          note: 'Assigned by Government Official Operations Desk',
        }),
      });
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed.');
    }
  };

  const handleUpdateIncident = async (
    incidentId: string,
    status: IncidentStatus,
    priority?: IncidentPriority,
  ) => {
    setError(null);
    try {
      await apiRequest(`/api/incidents/${incidentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          priority,
          note: priority ? `Escalated to ${priority} by Government Official` : `Updated to ${status}`,
        }),
      });
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const filteredIncidents = incidents
    .filter((i) => (statusFilter === 'all' ? true : i.status === statusFilter))
    .filter((i) => (priorityFilter === 'all' ? true : i.priority === priorityFilter));

  const shelterUtilPercent =
    summary?.totalShelterCapacity && summary.totalShelterCapacity > 0
      ? Math.round(((summary.totalShelterOccupancy || 0) / summary.totalShelterCapacity) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-teal-800">{t.officialDashboard.centerLabel}</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
            {mode === 'incidents'
              ? t.officialDashboard.incidentsTitle
              : mode === 'responders'
                ? t.officialDashboard.respondersTitle
                : mode === 'analytics'
                  ? t.officialDashboard.analyticsTitle
                  : t.officialDashboard.overviewTitle}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            {t.officialDashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/app/official/alerts"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132F54]"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>{t.officialDashboard.manageAlertsBtn}</span>
          </Link>
          <Link
            to="/app/official/sms"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100"
          >
            <MessageSquareWarning className="h-3.5 w-3.5 text-amber-800" />
            <span>{t.officialDashboard.smsSimulatorBtn}</span>
          </Link>
          <Link
            to="/app/reports"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ClipboardCheck className="h-3.5 w-3.5 text-teal-700" />
            <span>{t.officialDashboard.moderateReportsBtn}</span>
          </Link>
        </div>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.officialDashboard.kpiPublishedAlerts}</div>
            <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {summary.activeAlerts}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.officialDashboard.kpiOpenIncidents}</div>
            <div className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
              {summary.openIncidents}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.officialDashboard.kpiCriticalEmergencies}</div>
            <div className="mt-1 text-2xl font-bold text-red-700 tabular-nums">
              {summary.criticalIncidents}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.officialDashboard.kpiPendingReports}</div>
            <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {summary.pendingReports}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.officialDashboard.kpiAvailableShelters}</div>
            <div className="mt-1 text-2xl font-bold text-[#0F766E] tabular-nums">
              {summary.availableShelters}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          {error}
        </div>
      )}

      {(mode === 'overview' || mode === 'incidents') && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Siren className="h-4 w-4 text-red-700" />
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                {t.officialDashboard.incidentsHeading}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <select
                aria-label={t.common.priority}
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="all">{t.officialDashboard.allPriorities}</option>
                <option value="Critical">{t.enums.incidentPriority.Critical}</option>
                <option value="High">{t.enums.incidentPriority.High}</option>
                <option value="Medium">{t.enums.incidentPriority.Medium}</option>
                <option value="Low">{t.enums.incidentPriority.Low}</option>
              </select>
              <select
                aria-label={t.common.status}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="all">{t.officialDashboard.allStatuses}</option>
                <option value="Submitted">{t.enums.incidentStatus.Submitted}</option>
                <option value="Under Review">{t.enums.incidentStatus['Under Review']}</option>
                <option value="Assigned">{t.enums.incidentStatus.Assigned}</option>
                <option value="Responder Accepted">{t.enums.incidentStatus['Responder Accepted']}</option>
                <option value="Responding">{t.enums.incidentStatus.Responding}</option>
                <option value="Resolved">{t.enums.incidentStatus.Resolved}</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {filteredIncidents.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">{t.officialDashboard.noIncidentsMatch}</p>
            ) : (
              filteredIncidents.map((inc) => (
                <div key={inc.id} className="rounded-lg border border-slate-200 p-4 text-xs space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">
                        {inc.referenceCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900">{inc.incidentType}</span>
                      <span aria-hidden="true">·</span>
                      <span className={inc.priority === 'Critical' ? 'font-bold text-red-700' : 'text-amber-800 font-semibold'}>
                        {translatePriority(t, inc.priority)}
                      </span>
                    </div>
                    <StatusText status={inc.status} />
                  </div>

                  <p className="text-slate-600">
                    {inc.manualLocation} · {t.officialDashboard.citizenLabel}: {inc.contactName} ({inc.peopleCount} {t.officialDashboard.peopleUnit})
                  </p>
                  <p className="text-slate-800">{inc.description}</p>

                  {inc.status !== 'Resolved' && inc.status !== 'Cancelled' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`${t.officialDashboard.assignResponderBtn} ${inc.referenceCode}`}
                          value={selectedResponder[inc.id] || inc.assignedResponderId || responders[0]?.id || ''}
                          onChange={(e) =>
                            setSelectedResponder((prev) => ({ ...prev, [inc.id]: e.target.value }))
                          }
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          {responders.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.fullName}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleAssignResponder(inc.id)}
                          className="rounded-md bg-[#0F766E] px-3 py-1.5 font-semibold text-white hover:bg-teal-800"
                        >
                          {inc.assignedResponderId
                            ? t.officialDashboard.reassignResponderBtn
                            : t.officialDashboard.assignResponderBtn}
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {inc.priority !== 'Critical' && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateIncident(inc.id, inc.status, 'Critical')}
                            className="rounded-md border border-red-300 px-2.5 py-1 font-medium text-red-700 hover:bg-red-50"
                          >
                            {t.officialDashboard.escalateCriticalBtn}
                          </button>
                        )}
                        {inc.status === 'Submitted' && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateIncident(inc.id, 'Under Review')}
                            className="rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700"
                          >
                            {t.officialDashboard.markUnderReviewBtn}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {(mode === 'overview' || mode === 'responders') && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Users className="h-4 w-4 text-teal-700" />
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {t.officialDashboard.responderWorkloadHeading}
            </h2>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">{t.officialDashboard.colResponderUnit}</th>
                  <th className="py-2 pr-4 font-semibold">{t.officialDashboard.colZone}</th>
                  <th className="py-2 pr-4 font-semibold text-right">{t.officialDashboard.colAssigned}</th>
                  <th className="py-2 font-semibold text-right">{t.officialDashboard.colResolved}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {responders.map((r) => {
                  const unitIncidents = incidents.filter((i) => i.assignedResponderId === r.id);
                  const activeCount = unitIncidents.filter((i) => i.status !== 'Resolved').length;
                  const resolvedCount = unitIncidents.filter((i) => i.status === 'Resolved').length;
                  return (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{r.fullName}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{r.city || 'Bengaluru'}</td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{activeCount}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{resolvedCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(mode === 'analytics' || mode === 'overview') && (
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-teal-700" />
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                {t.officialDashboard.analyticsStatusBreakdown}
              </h2>
            </div>
            <ul className="mt-4 space-y-2 text-xs">
              {['Submitted', 'Under Review', 'Assigned', 'Responder Accepted', 'Responding', 'Resolved'].map(
                (st) => {
                  const count =
                    summary?.incidentStatusCounts?.[st] ??
                    incidents.filter((i) => i.status === st).length;
                  return (
                    <li key={st} className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-700">{translateStatus(t, st)}</span>
                      <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">{count}</span>
                    </li>
                  );
                },
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                  {t.officialDashboard.analyticsAlertSeverity}
                </h2>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                {(['Critical', 'Warning', 'Watch', 'Advisory'] as AlertSeverity[]).map((sev) => (
                  <div key={sev} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <SeverityText severity={sev} />
                    <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">
                      {summary?.alertSeverityCounts?.[sev] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {summary && (
              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0B1F3A]">
                    {t.officialDashboard.analyticsShelterUtilization}
                  </span>
                  <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                    {shelterUtilPercent}%
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                  {summary.totalShelterOccupancy ?? 0} / {summary.totalShelterCapacity ?? 0}{' '}
                  {t.officialDashboard.bedsOccupiedOf}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-[#0F766E] transition-all"
                    style={{ width: `${Math.min(100, shelterUtilPercent)}%` }}
                  />
                </div>
              </div>
            )}

            {summary?.smsCampaignSummary && (
              <div className="border-t border-slate-100 pt-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0B1F3A]">
                    {t.officialDashboard.analyticsSmsSummary}
                  </span>
                  <span className="font-mono font-bold text-amber-800">
                    {t.common.simulatedDemo}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-amber-50 p-2.5">
                    <div className="text-[11px] text-amber-900">
                      {t.officialDashboard.campaignsSentLabel}
                    </div>
                    <div className="font-mono text-sm font-bold text-amber-950 tabular-nums">
                      {summary.smsCampaignSummary.totalCampaigns} ({summary.smsCampaignSummary.totalTargeted} SMS)
                    </div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-2.5">
                    <div className="text-[11px] text-emerald-900">
                      {t.officialDashboard.simulatedRateLabel}
                    </div>
                    <div className="font-mono text-sm font-bold text-emerald-950 tabular-nums">
                      {summary.smsCampaignSummary.deliveryRatePercent}%
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2 mb-2">
                <Building2 className="h-4 w-4 text-teal-700" />
                <h3 className="text-xs font-bold text-[#0B1F3A]">
                  {t.officialDashboard.quickLinksTitle}
                </h3>
              </div>
              <div className="space-y-1.5 text-xs">
                <Link to="/app/official/alerts" className="block text-teal-800 font-medium hover:underline">
                  {t.officialDashboard.linkAlertConsole}
                </Link>
                <Link to="/app/official/sms" className="block text-amber-900 font-medium hover:underline">
                  {t.officialDashboard.linkSmsConsole}
                </Link>
                <Link to="/app/shelters" className="block text-teal-800 font-medium hover:underline">
                  {t.officialDashboard.linkShelterControl}
                </Link>
                <Link to="/app/reports" className="block text-teal-800 font-medium hover:underline">
                  {t.officialDashboard.linkModerationQueue}
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
