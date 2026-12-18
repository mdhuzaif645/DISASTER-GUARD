import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  FileText,
  Siren,
  Users,
} from 'lucide-react';
import { LeafletDisasterMap } from '../components/LeafletDisasterMap';
import { SeverityText, StatusText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { translateCategory, translateStatus } from '../i18n/translations';
import { computeChecklistProgress } from '../lib/rules';
import { apiRequest } from '../services/api';
import type {
  AppNotification,
  CommunityReport,
  DisasterAlert,
  SafetyCheckIn,
  ShelterResource,
  SosIncident,
} from '../types/domain';

export const CitizenDashboard: React.FC = () => {
  const { user, isDemo, t } = useAuth();
  const [alerts, setAlerts] = useState<DisasterAlert[]>([]);
  const [shelters, setShelters] = useState<ShelterResource[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [incidents, setIncidents] = useState<SosIncident[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [checkIns, setCheckIns] = useState<SafetyCheckIn[]>([]);

  useEffect(() => {
    const qs = isDemo ? '?demo=true' : '';
    Promise.all([
      apiRequest<{ alerts: DisasterAlert[] }>(`/api/alerts${qs}`).catch(() => ({ alerts: [] })),
      apiRequest<{ shelters: ShelterResource[] }>(`/api/shelters${qs}`).catch(() => ({ shelters: [] })),
      apiRequest<{ reports: CommunityReport[] }>(`/api/reports${qs}`).catch(() => ({ reports: [] })),
      apiRequest<{ incidents: SosIncident[] }>('/api/incidents').catch(() => ({ incidents: [] })),
      apiRequest<{ notifications: AppNotification[] }>('/api/notifications').catch(() => ({ notifications: [] })),
      apiRequest<{ checkIns: SafetyCheckIn[] }>('/api/family').catch(() => ({ checkIns: [] })),
    ]).then(([a, s, r, inc, n, fam]) => {
      setAlerts(a.alerts);
      setShelters(s.shelters);
      setReports(r.reports);
      setIncidents(inc.incidents);
      setNotifications(n.notifications);
      setCheckIns(fam.checkIns);
    });
  }, [isDemo]);

  let checklistChecked: string[] = [];
  try {
    const raw = localStorage.getItem('disasterguard_checklist_v1');
    checklistChecked = raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    checklistChecked = [];
  }
  const checklistProgress = computeChecklistProgress(checklistChecked, 11);

  const nearbyShelters = shelters.filter((s) => s.category !== 'Hospital').slice(0, 3);
  const nearbyHospitals = shelters
    .filter((s) => s.category === 'Hospital' || s.category === 'Medical Assistance')
    .slice(0, 3);
  const unreadNotifs = notifications.filter((n) => !n.isRead);

  return (
    <div className="space-y-6">
      {/* Welcome & Quick SOS Action */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-teal-800">{t.citizenDashboard.portalLabel}</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
            {t.citizenDashboard.welcomePrefix} {user?.fullName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            {user?.city ? `${user.city} · ` : ''}
            {t.citizenDashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/app/family"
            className="inline-flex items-center gap-2 rounded-lg border border-teal-700 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-teal-800 hover:bg-teal-50 whitespace-nowrap"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{t.citizenDashboard.safeCheckInBtn}</span>
          </Link>
          <Link
            to="/app/sos"
            className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-red-800 whitespace-nowrap"
          >
            <Siren className="h-4 w-4" aria-hidden="true" />
            <span>{t.citizenDashboard.quickSosBtn}</span>
          </Link>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t.citizenDashboard.kpiActiveAlerts}</div>
          <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">{alerts.length}</div>
          <Link to="/app/alerts" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline">
            <span>{t.citizenDashboard.kpiViewAlerts}</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t.citizenDashboard.kpiMySos}</div>
          <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">
            {incidents.filter((i) => i.status !== 'Resolved' && i.status !== 'Cancelled').length}
          </div>
          <Link to="/app/sos" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline">
            <span>{t.citizenDashboard.kpiTrackSos}</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t.citizenDashboard.kpiChecklist}</div>
          <div className="mt-1 text-2xl font-bold text-[#0F766E] tabular-nums">
            {checklistProgress.percent}%
          </div>
          <Link to="/app/preparedness" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline">
            <span>
              {checklistProgress.completed}/{checklistProgress.total} {t.citizenDashboard.kpiItemsReady}
            </span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t.citizenDashboard.kpiFamilySafety}</div>
          <div className="mt-1 text-base font-bold text-[#0B1F3A]">
            {checkIns[0] ? translateStatus(t, checkIns[0].status) : t.citizenDashboard.kpiNoCheckinYet}
          </div>
          <Link to="/app/family" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline">
            <span>{t.citizenDashboard.kpiManageFamily}</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Alerts + Map Preview */}
        <div className="lg:col-span-7 min-w-0 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-[#0B1F3A] truncate">
                  {t.citizenDashboard.relevantAlertsTitle}
                </h2>
              </div>
              <Link to="/app/alerts" className="text-xs font-semibold text-teal-800 hover:underline whitespace-nowrap shrink-0">
                {t.citizenDashboard.allAlertsLink}
              </Link>
            </div>
            {alerts.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">{t.citizenDashboard.noPublishedAlerts}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {alerts.slice(0, 3).map((a) => (
                  <li key={a.id} className="py-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <SeverityText severity={a.severity} />
                      <span className="text-slate-500">{translateCategory(t, a.category)}</span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900 break-words">{a.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-600">{a.affectedArea}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                {t.citizenDashboard.mapPreviewTitle}
              </h2>
              <Link to="/app/map" className="text-xs font-semibold text-teal-800 hover:underline whitespace-nowrap shrink-0">
                {t.citizenDashboard.openFullMap}
              </Link>
            </div>
            <LeafletDisasterMap
              alerts={alerts}
              shelters={shelters}
              reports={reports}
              heightClass="h-[260px]"
              compact
            />
          </section>
        </div>

        {/* Right: Shelters, Hospitals, Reports, Notifications */}
        <div className="lg:col-span-5 min-w-0 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                  {t.citizenDashboard.nearbySheltersTitle}
                </h2>
              </div>
              <Link to="/app/shelters" className="text-xs font-semibold text-teal-800 hover:underline">
                {t.common.viewAll} →
              </Link>
            </div>
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <p className="font-semibold text-slate-700">{t.citizenDashboard.sheltersHubsSub}</p>
                {nearbyShelters.map((s) => (
                  <div key={s.id} className="mt-1.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span className="text-slate-900 truncate pr-2">{s.name}</span>
                    <StatusText status={s.availabilityStatus} />
                  </div>
                ))}
              </div>
              <div>
                <p className="font-semibold text-slate-700">{t.citizenDashboard.hospitalsSub}</p>
                {nearbyHospitals.map((h) => (
                  <div key={h.id} className="mt-1.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span className="text-slate-900 truncate pr-2">{h.name}</span>
                    <StatusText status={h.availabilityStatus} />
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-700" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                  {t.citizenDashboard.recentReportsTitle}
                </h2>
              </div>
              <Link to="/app/reports" className="text-xs font-semibold text-teal-800 hover:underline">
                {t.citizenDashboard.reportHazardLink}
              </Link>
            </div>
            <ul className="mt-2 divide-y divide-slate-100 text-xs">
              {reports.slice(0, 3).map((r) => (
                <li key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">{translateCategory(t, r.category)}</div>
                    <div className="text-slate-500 truncate">{r.locationText}</div>
                  </div>
                  <StatusText status={r.status} />
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                  {t.citizenDashboard.recentNotificationsTitle} ({unreadNotifs.length} {t.citizenDashboard.unreadSuffix})
                </h2>
              </div>
              <Link to="/app/notifications" className="text-xs font-semibold text-teal-800 hover:underline">
                {t.citizenDashboard.inboxLink}
              </Link>
            </div>
            <ul className="mt-2 divide-y divide-slate-100 text-xs">
              {notifications.slice(0, 3).map((n) => (
                <li key={n.id} className="py-2.5">
                  <div className="font-semibold text-slate-900">{n.title}</div>
                  <div className="text-slate-600">{n.body}</div>
                </li>
              ))}
              {notifications.length === 0 && (
                <li className="py-3 text-slate-500">{t.citizenDashboard.noRecentNotifications}</li>
              )}
            </ul>
            <div className="mt-3 flex gap-3 border-t border-slate-100 pt-3 text-xs font-medium">
              <Link to="/app/preparedness" className="inline-flex items-center gap-1 text-teal-800 hover:underline">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{t.citizenDashboard.guidesLink}</span>
              </Link>
              <Link to="/app/assistant" className="inline-flex items-center gap-1 text-teal-800 hover:underline">
                <Users className="h-3.5 w-3.5" />
                <span>{t.citizenDashboard.askAiLink}</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
