import React, { useCallback, useEffect, useState } from 'react';
import { Check, MapPin, Siren, X } from 'lucide-react';
import { StatusText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { translatePriority, translateStatus } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { IncidentStatus, SosIncident } from '../types/domain';

export const ResponderDashboard: React.FC<{ historyOnly?: boolean }> = ({ historyOnly = false }) => {
  const { user, t } = useAuth();
  const [incidents, setIncidents] = useState<SosIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const loadAssigned = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ incidents: SosIncident[] }>('/api/incidents');
      setIncidents(res.incidents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assigned incidents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssigned();
  }, [loadAssigned]);

  const handleAcceptDecline = async (id: string, action: 'accept' | 'decline') => {
    setError(null);
    try {
      await apiRequest(`/api/incidents/${id}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          reason: action === 'decline' ? notesById[id] || 'Unit currently occupied' : undefined,
        }),
      });
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
      await loadAssigned();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleStatusUpdate = async (id: string, status: IncidentStatus) => {
    setError(null);
    try {
      await apiRequest(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          note: notesById[id] || `Status updated to ${status} by responder`,
        }),
      });
      setNotesById((prev) => ({ ...prev, [id]: '' }));
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
      await loadAssigned();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update incident status.');
    }
  };

  const pendingAssignments = incidents.filter((i) => i.status === 'Assigned');
  const activeResponses = incidents.filter((i) =>
    ['Responder Accepted', 'Responding', 'Assistance Provided'].includes(i.status),
  );
  const criticalCount = incidents.filter(
    (i) => i.priority === 'Critical' && i.status !== 'Resolved',
  ).length;
  const resolvedHistory = incidents.filter((i) => i.status === 'Resolved');

  const displayList = historyOnly ? resolvedHistory : incidents;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-semibold text-teal-800">{t.responderDashboard.opsLabel}</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
          {historyOnly
            ? t.responderDashboard.historyTitle
            : `${t.responderDashboard.consoleTitlePrefix} ${user?.fullName}`}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-600">
          {t.responderDashboard.leastPrivilegeDesc}
        </p>
      </div>

      {!historyOnly && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.responderDashboard.kpiTotalAssigned}</div>
            <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {incidents.length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.responderDashboard.kpiPendingAcceptance}</div>
            <div className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
              {pendingAssignments.length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.responderDashboard.kpiActiveResponses}</div>
            <div className="mt-1 text-2xl font-bold text-[#0F766E] tabular-nums">
              {activeResponses.length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{t.responderDashboard.kpiCriticalPriority}</div>
            <div className="mt-1 text-2xl font-bold text-red-700 tabular-nums">{criticalCount}</div>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.responderDashboard.loadingAssigned}
        </div>
      ) : displayList.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          <Siren className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 font-semibold text-slate-900">
            {historyOnly
              ? t.responderDashboard.noResolvedHistory
              : t.responderDashboard.noAssignedIncidents}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayList.map((inc) => (
            <article key={inc.id} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">
                    {inc.referenceCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      inc.priority === 'Critical' ? 'text-red-700' : 'text-amber-800'
                    }`}
                  >
                    {translatePriority(t, inc.priority)} {t.responderDashboard.prioritySuffix}
                  </span>
                  <span aria-hidden="true">·</span>
                  <StatusText status={inc.status} />
                </div>
                <span className="font-mono text-slate-500 tabular-nums">
                  {t.responderDashboard.assignedUpdatedPrefix} {new Date(inc.updatedAt).toLocaleString()}
                </span>
              </div>

              <h2 className="mt-2 font-display text-lg font-bold text-[#0B1F3A]">
                {inc.incidentType}
              </h2>
              <p className="mt-1 text-sm text-slate-700">{inc.description}</p>

              <div className="mt-3 grid gap-2 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-slate-500">{t.common.location}: </span>
                  <strong className="text-slate-900">{inc.manualLocation}</strong>
                  {inc.latitude != null && (
                    <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-teal-800">
                      <MapPin className="h-3 w-3" />
                      <span>
                        {inc.latitude}, {inc.longitude}
                      </span>
                    </div>
                  )}
                </div>
                <div>
                  <span className="text-slate-500">{t.responderDashboard.citizenContactLabel}: </span>
                  <strong className="text-slate-900">
                    {inc.contactName} ({inc.contactPhone})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">{t.responderDashboard.peopleMedicalLabel}: </span>
                  <strong className="text-slate-900">
                    {inc.peopleCount} {inc.accessibilityNotes ? `· ${inc.accessibilityNotes}` : ''}
                  </strong>
                </div>
              </div>

              {inc.status !== 'Resolved' && inc.status !== 'Cancelled' && (
                <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder={t.responderDashboard.notePlaceholder}
                      value={notesById[inc.id] || ''}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [inc.id]: e.target.value }))
                      }
                      className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />

                    {inc.status === 'Assigned' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleAcceptDecline(inc.id, 'accept')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{t.responderDashboard.acceptAssignmentBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAcceptDecline(inc.id, 'decline')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>{t.responderDashboard.declineBtn}</span>
                        </button>
                      </>
                    )}

                    {inc.status === 'Responder Accepted' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(inc.id, 'Responding')}
                        className="rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        {t.responderDashboard.markRespondingBtn}
                      </button>
                    )}

                    {inc.status === 'Responding' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(inc.id, 'Assistance Provided')}
                        className="rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        {t.responderDashboard.recordArrivalBtn}
                      </button>
                    )}

                    {(inc.status === 'Responding' || inc.status === 'Assistance Provided') && (
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(inc.id, 'Resolved')}
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        {t.responderDashboard.markResolvedBtn}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-700">
                  {t.responderDashboard.recentUpdatesTitle}
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                  {inc.history.slice(-4).map((h) => (
                    <li key={h.id}>
                      <strong className="text-slate-900">{translateStatus(t, h.status)}</strong>
                      {h.note ? `: ${h.note}` : ''} ·{' '}
                      <span className="font-mono text-[11px] text-slate-400">
                        {new Date(h.createdAt).toLocaleTimeString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
