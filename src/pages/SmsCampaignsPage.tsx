import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  MessageSquareWarning,
  Play,
  Send,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { SeverityText, StatusText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { LANGUAGE_LABELS, translateRole, translateStatus } from '../i18n/translations';
import { buildLocalizedSmsTemplates, countSmsSegments } from '../lib/rules';
import { ApiError, apiRequest } from '../services/api';
import type {
  AlertSeverity,
  DisasterAlert,
  SmsAudienceFilter,
  SmsCampaign,
  SmsDeliveryStatus,
  SmsEligibleRecipient,
} from '../types/domain';

const SEVERITIES: AlertSeverity[] = ['Information', 'Advisory', 'Watch', 'Warning', 'Critical'];

interface SmsListResponse {
  campaigns: SmsCampaign[];
  eligibleRecipients: SmsEligibleRecipient[];
  stats: {
    totalCampaigns: number;
    totalTargeted: number;
    queuedCount: number;
    sentCount: number;
    deliveredCount: number;
    failedCount: number;
    deliveryRatePercent: number;
  };
  storage: 'demo' | 'supabase' | 'memory_fallback';
  migrationRequired?: boolean;
}

export const SmsCampaignsPage: React.FC = () => {
  const { isDemo, t } = useAuth();
  const [searchParams] = useSearchParams();

  const [alerts, setAlerts] = useState<DisasterAlert[]>([]);
  const [campaigns, setCampaigns] = useState<SmsCampaign[]>([]);
  const [eligibleRecipients, setEligibleRecipients] = useState<SmsEligibleRecipient[]>([]);
  const [stats, setStats] = useState<SmsListResponse['stats']>({
    totalCampaigns: 0,
    totalTargeted: 0,
    queuedCount: 0,
    sentCount: 0,
    deliveredCount: 0,
    failedCount: 0,
    deliveryRatePercent: 0,
  });
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Composer state
  const [selectedAlertId, setSelectedAlertId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState<AlertSeverity>('Warning');
  const [affectedArea, setAffectedArea] = useState('Bengaluru South · Kanakapura Road');
  const [audienceFilter, setAudienceFilter] = useState<SmsAudienceFilter>('all_citizens_with_phone');
  const [targetCity, setTargetCity] = useState('Bengaluru');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const initialDrafts = useMemo(
    () =>
      buildLocalizedSmsTemplates({
        title: 'Heavy Rainfall & Urban Flood Advisory',
        category: 'Flood',
        severity: 'Warning',
        affectedArea: 'Bengaluru South · Kanakapura Road',
        safetyInstructions: 'Move away from low-lying underpasses and verify nearest open relief shelter.',
      }),
    [],
  );
  const [messageEn, setMessageEn] = useState(initialDrafts.en);
  const [messageKn, setMessageKn] = useState(initialDrafts.kn);
  const [messageHi, setMessageHi] = useState(initialDrafts.hi);
  const [launching, setLaunching] = useState(false);

  // History filtering & per-campaign simulation loading
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState<'all' | SmsDeliveryStatus>('all');
  const [simulatingId, setSimulatingId] = useState<string | null>(null);

  const applyAlertTemplate = useCallback((alert: DisasterAlert) => {
    setSelectedAlertId(alert.id);
    setTitle(alert.title);
    setSeverity(alert.severity);
    setAffectedArea(alert.affectedArea);
    const localized = buildLocalizedSmsTemplates({
      title: alert.title,
      category: alert.category,
      severity: alert.severity,
      affectedArea: alert.affectedArea,
      safetyInstructions: alert.safetyInstructions,
    });
    setMessageEn(localized.en);
    setMessageKn(localized.kn);
    setMessageHi(localized.hi);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = isDemo ? '?demo=true' : '';
      const [smsRes, alertRes] = await Promise.all([
        apiRequest<SmsListResponse>('/api/sms-campaigns'),
        apiRequest<{ alerts: DisasterAlert[] }>(`/api/alerts${qs}`).catch(() => ({ alerts: [] })),
      ]);
      setCampaigns(smsRes.campaigns);
      setEligibleRecipients(smsRes.eligibleRecipients);
      setStats(smsRes.stats);
      setMigrationRequired(Boolean(smsRes.migrationRequired));
      setAlerts(alertRes.alerts);

      const queryAlertId = searchParams.get('alertId');
      if (queryAlertId) {
        const matched = alertRes.alerts.find((a) => a.id === queryAlertId);
        if (matched) {
          applyAlertTemplate(matched);
        }
      } else if (!title && alertRes.alerts[0]) {
        applyAlertTemplate(alertRes.alerts[0]);
      } else if (!title) {
        setTitle('[DEMO — NOT ACTUALLY SENT] Disaster Advisory Broadcast');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load SMS simulation campaigns.');
    } finally {
      setLoading(false);
    }
  }, [isDemo, searchParams, applyAlertTemplate, title]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const matchingRecipientsPreview = useMemo(() => {
    const withPhone = eligibleRecipients.filter((r) => r.hasPhone);
    switch (audienceFilter) {
      case 'all_citizens_with_phone':
        return withPhone.filter((r) => r.role === 'citizen');
      case 'all_users_with_phone':
        return withPhone;
      case 'city_residents': {
        const cityNorm = targetCity.trim().toLowerCase();
        if (!cityNorm) return withPhone.filter((r) => r.role === 'citizen');
        return withPhone.filter((r) => (r.city || '').toLowerCase().includes(cityNorm));
      }
      case 'responders_only':
        return withPhone.filter((r) => r.role === 'emergency_responder');
      case 'custom_selection': {
        const set = new Set(selectedUserIds);
        return withPhone.filter((r) => set.has(r.id));
      }
      default:
        return withPhone;
    }
  }, [eligibleRecipients, audienceFilter, targetCity, selectedUserIds]);

  const handleAlertSelection = (id: string) => {
    setSelectedAlertId(id);
    if (!id) {
      const custom = buildLocalizedSmsTemplates({
        title: title || 'Custom Disaster Advisory',
        category: 'Emergency',
        severity,
        affectedArea: affectedArea || 'Target District',
        safetyInstructions: 'Follow official municipal evacuation advisories.',
      });
      setMessageEn(custom.en);
      setMessageKn(custom.kn);
      setMessageHi(custom.hi);
      return;
    }
    const found = alerts.find((a) => a.id === id);
    if (found) applyAlertTemplate(found);
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusBanner(null);
    setLaunching(true);
    try {
      await apiRequest('/api/sms-campaigns', {
        method: 'POST',
        body: JSON.stringify({
          alertId: selectedAlertId || null,
          title,
          severity,
          affectedArea,
          audienceFilter,
          targetCity: audienceFilter === 'city_residents' ? targetCity : undefined,
          selectedUserIds: audienceFilter === 'custom_selection' ? selectedUserIds : undefined,
          messageEn,
          messageKn,
          messageHi,
        }),
      });
      setStatusBanner(t.smsPage.campaignCreatedBanner);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to queue simulated SMS campaign.');
    } finally {
      setLaunching(false);
    }
  };

  const handleSimulateStep = async (campaignId: string, mode: 'step' | 'complete_all') => {
    setError(null);
    setStatusBanner(null);
    setSimulatingId(campaignId);
    try {
      await apiRequest(`/api/sms-campaigns/${campaignId}/simulate`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
      });
      setStatusBanner(t.smsPage.simulationUpdatedBanner);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to advance SMS simulation.');
    } finally {
      setSimulatingId(null);
    }
  };

  const segEn = countSmsSegments(messageEn, 'en');
  const segKn = countSmsSegments(messageKn, 'kn');
  const segHi = countSmsSegments(messageHi, 'hi');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-md border border-amber-300 bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-950 mb-2">
            <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.smsPage.demoBadge}</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">{t.smsPage.title}</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">{t.smsPage.subtitle}</p>
        </div>
      </div>

      {/* Prominent Zero-Cost / Demo Disclosure Banner */}
      <div
        role="note"
        className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3"
      >
        <ShieldAlert className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-bold text-sm">{t.smsPage.demoDisclosureTitle}</p>
          <p className="mt-1 leading-relaxed">{t.smsPage.demoDisclosureBody}</p>
          {migrationRequired && (
            <p className="mt-2 font-semibold text-red-900">
              PostgreSQL tables not detected yet — storing live simulation runs in server memory. Run{' '}
              <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded">
                supabase/migrations/003_sms_campaigns.sql
              </code>{' '}
              in Supabase SQL Editor for permanent persistence.
            </p>
          )}
        </div>
      </div>

      {/* Analytics KPI Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {t.smsPage.analyticsHeading}
            </h2>
          </div>
          <span className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
            {t.smsPage.demoBadge}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs text-slate-500">{t.smsPage.metricCampaigns}</div>
            <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {stats.totalCampaigns}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs text-slate-500">{t.smsPage.metricRecipients}</div>
            <div className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {stats.totalTargeted}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs text-slate-500">{t.smsPage.metricDelivered}</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
              {stats.deliveredCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs text-slate-500">{t.smsPage.metricFailed}</div>
            <div className="mt-1 text-2xl font-bold text-red-700 tabular-nums">
              {stats.failedCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs text-slate-500">{t.smsPage.metricDeliveryRate}</div>
            <div className="mt-1 text-2xl font-bold text-[#0F766E] tabular-nums">
              {stats.deliveryRatePercent}%
            </div>
          </div>
        </div>

        {stats.totalTargeted > 0 && (
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 flex">
            <div
              className="bg-emerald-600 transition-all"
              style={{ width: `${(stats.deliveredCount / stats.totalTargeted) * 100}%` }}
              title={`${t.enums.smsStatus.delivered}: ${stats.deliveredCount}`}
            />
            <div
              className="bg-amber-500 transition-all"
              style={{ width: `${(stats.sentCount / stats.totalTargeted) * 100}%` }}
              title={`${t.enums.smsStatus.sent}: ${stats.sentCount}`}
            />
            <div
              className="bg-slate-400 transition-all"
              style={{ width: `${(stats.queuedCount / stats.totalTargeted) * 100}%` }}
              title={`${t.enums.smsStatus.queued}: ${stats.queuedCount}`}
            />
            <div
              className="bg-red-600 transition-all"
              style={{ width: `${(stats.failedCount / stats.totalTargeted) * 100}%` }}
              title={`${t.enums.smsStatus.failed}: ${stats.failedCount}`}
            />
          </div>
        )}
      </section>

      {statusBanner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-950"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
        >
          <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Composer & History Grid */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Composer Form */}
        <form
          onSubmit={handleCreateCampaign}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {t.smsPage.composerTitle}
            </h2>
            <p className="mt-0.5 text-[11px] font-semibold text-amber-800">{t.smsPage.demoBadge}</p>
          </div>

          <div>
            <label htmlFor="sms-alert-select" className="block text-xs font-semibold text-slate-700">
              {t.smsPage.selectAlertLabel}
            </label>
            <select
              id="sms-alert-select"
              value={selectedAlertId}
              onChange={(e) => handleAlertSelection(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
            >
              <option value="">{t.smsPage.customAlertOption}</option>
              {alerts.map((a) => (
                <option key={a.id} value={a.id}>
                  [{a.severity}] {a.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sms-title" className="block text-xs font-semibold text-slate-700">
              {t.smsPage.campaignTitleLabel}
            </label>
            <input
              id="sms-title"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sms-severity" className="block text-xs font-semibold text-slate-700">
                {t.smsPage.severityLabel}
              </label>
              <select
                id="sms-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {t.enums.severity[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sms-area" className="block text-xs font-semibold text-slate-700">
                {t.smsPage.affectedAreaLabel}
              </label>
              <input
                id="sms-area"
                required
                minLength={2}
                value={affectedArea}
                onChange={(e) => setAffectedArea(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sms-audience" className="block text-xs font-semibold text-slate-700">
              {t.smsPage.audienceLabel}
            </label>
            <select
              id="sms-audience"
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value as SmsAudienceFilter)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
            >
              <option value="all_citizens_with_phone">{t.smsPage.audienceAllCitizens}</option>
              <option value="all_users_with_phone">{t.smsPage.audienceAllUsers}</option>
              <option value="city_residents">{t.smsPage.audienceCity}</option>
              <option value="responders_only">{t.smsPage.audienceResponders}</option>
              <option value="custom_selection">{t.smsPage.audienceCustom}</option>
            </select>
          </div>

          {audienceFilter === 'city_residents' && (
            <div>
              <label htmlFor="sms-city" className="block text-xs font-semibold text-slate-700">
                {t.smsPage.targetCityLabel}
              </label>
              <input
                id="sms-city"
                value={targetCity}
                onChange={(e) => setTargetCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          )}

          {audienceFilter === 'custom_selection' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 max-h-40 overflow-y-auto">
              {eligibleRecipients
                .filter((r) => r.hasPhone)
                .map((r) => {
                  const checked = selectedUserIds.includes(r.id);
                  return (
                    <label key={r.id} className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedUserIds((prev) =>
                              e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                            )
                          }
                        />
                        <span className="font-medium text-slate-900">{r.fullName}</span>
                      </span>
                      <span className="font-mono text-slate-500">{r.maskedPhone}</span>
                    </label>
                  );
                })}
            </div>
          )}

          {/* Eligible Recipients Summary */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between font-semibold text-[#0B1F3A]">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-teal-700" />
                <span>{t.smsPage.recipientsSelectedTitle}</span>
              </span>
              <span className="font-mono tabular-nums">{matchingRecipientsPreview.length}</span>
            </div>
            <div className="max-h-24 overflow-y-auto space-y-1">
              {matchingRecipientsPreview.map((r) => (
                <div key={r.id} className="flex items-center justify-between text-[11px] text-slate-600">
                  <span className="truncate pr-2">
                    {r.fullName} ({translateRole(t, r.role)})
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0 font-mono">
                    <span>{r.maskedPhone}</span>
                    <span className="rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-900">
                      {t.smsPage.unverifiedTag}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Localized Message Previews */}
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <h3 className="text-xs font-bold text-[#0B1F3A]">{t.smsPage.localizedPreviewHeading}</h3>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="sms-msg-en" className="font-semibold text-slate-700">
                  {LANGUAGE_LABELS.en}
                </label>
                <span className="font-mono text-slate-500 tabular-nums">
                  {segEn.chars} {t.smsPage.charCountLabel} · {segEn.segments} {t.smsPage.segmentsLabel} ({segEn.encoding})
                </span>
              </div>
              <textarea
                id="sms-msg-en"
                required
                minLength={5}
                rows={2}
                value={messageEn}
                onChange={(e) => setMessageEn(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="sms-msg-kn" className="font-semibold text-slate-700">
                  {LANGUAGE_LABELS.kn}
                </label>
                <span className="font-mono text-slate-500 tabular-nums">
                  {segKn.chars} {t.smsPage.charCountLabel} · {segKn.segments} {t.smsPage.segmentsLabel} ({segKn.encoding})
                </span>
              </div>
              <textarea
                id="sms-msg-kn"
                required
                minLength={5}
                rows={2}
                value={messageKn}
                onChange={(e) => setMessageKn(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="sms-msg-hi" className="font-semibold text-slate-700">
                  {LANGUAGE_LABELS.hi}
                </label>
                <span className="font-mono text-slate-500 tabular-nums">
                  {segHi.chars} {t.smsPage.charCountLabel} · {segHi.segments} {t.smsPage.segmentsLabel} ({segHi.encoding})
                </span>
              </div>
              <textarea
                id="sms-msg-hi"
                required
                minLength={5}
                rows={2}
                value={messageHi}
                onChange={(e) => setMessageHi(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={launching || matchingRecipientsPreview.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{launching ? t.smsPage.launchingBtn : t.smsPage.launchCampaignBtn}</span>
          </button>
        </form>

        {/* Right: Campaign History & Simulation Telemetry */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              {t.smsPage.historyHeading}
            </h2>
            <select
              aria-label={t.smsPage.colStatus}
              value={deliveryStatusFilter}
              onChange={(e) => setDeliveryStatusFilter(e.target.value as 'all' | SmsDeliveryStatus)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="all">{t.smsPage.filterAllStatus}</option>
              <option value="queued">{t.enums.smsStatus.queued}</option>
              <option value="sent">{t.enums.smsStatus.sent}</option>
              <option value="delivered">{t.enums.smsStatus.delivered}</option>
              <option value="failed">{t.enums.smsStatus.failed}</option>
            </select>
          </div>

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              {t.common.loading}
            </div>
          ) : campaigns.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              {t.smsPage.noCampaignsYet}
            </div>
          ) : (
            campaigns.map((camp) => {
              const filteredDeliveries =
                deliveryStatusFilter === 'all'
                  ? camp.deliveries
                  : camp.deliveries.filter((d) => d.status === deliveryStatusFilter);

              const hasPending = camp.queuedCount > 0 || camp.sentCount > 0;

              return (
                <article
                  key={camp.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <SeverityText severity={camp.severity} />
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-amber-900 bg-amber-100 border border-amber-200 rounded px-2 py-0.5 text-[11px]">
                          {t.smsPage.demoBadge}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-bold text-[#0B1F3A]">
                        {camp.title}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {camp.affectedArea} · {new Date(camp.createdAt).toLocaleString()}
                      </p>
                    </div>

                    {hasPending && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={simulatingId === camp.id}
                          onClick={() => void handleSimulateStep(camp.id, 'step')}
                          className="inline-flex items-center gap-1 rounded-lg border border-teal-700 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-60"
                        >
                          <Play className="h-3 w-3" />
                          <span>
                            {camp.queuedCount > 0
                              ? t.smsPage.advanceToSentBtn
                              : t.smsPage.advanceDeliveryBtn}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={simulatingId === camp.id}
                          onClick={() => void handleSimulateStep(camp.id, 'complete_all')}
                          className="rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                        >
                          {t.smsPage.runFullSimBtn}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Status Breakdown Counters */}
                  <div className="grid grid-cols-4 gap-2 text-center text-xs tabular-nums">
                    <div className="rounded-lg bg-slate-50 p-2">
                      <div className="text-slate-500">{t.enums.smsStatus.queued}</div>
                      <div className="font-bold text-slate-800">{camp.queuedCount}</div>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-2">
                      <div className="text-amber-800">{t.enums.smsStatus.sent}</div>
                      <div className="font-bold text-amber-900">{camp.sentCount}</div>
                    </div>
                    <div className="rounded-lg bg-emerald-50 p-2">
                      <div className="text-emerald-800">{t.enums.smsStatus.delivered}</div>
                      <div className="font-bold text-emerald-900">{camp.deliveredCount}</div>
                    </div>
                    <div className="rounded-lg bg-red-50 p-2">
                      <div className="text-red-800">{t.enums.smsStatus.failed}</div>
                      <div className="font-bold text-red-900">{camp.failedCount}</div>
                    </div>
                  </div>

                  {/* Recipient Delivery Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-semibold">{t.smsPage.colRecipient}</th>
                          <th className="py-2 pr-3 font-semibold">{t.smsPage.colMobile}</th>
                          <th className="py-2 pr-3 font-semibold">{t.smsPage.colLanguage}</th>
                          <th className="py-2 pr-3 font-semibold">{t.smsPage.colStatus}</th>
                          <th className="py-2 font-semibold">{t.smsPage.colNotes}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredDeliveries.map((d) => (
                          <tr key={d.id}>
                            <td className="py-2 pr-3 font-medium text-slate-900">{d.recipientName}</td>
                            <td className="py-2 pr-3 font-mono text-slate-600 whitespace-nowrap">
                              {d.maskedPhone}{' '}
                              <span className="text-[10px] text-amber-800 font-sans">
                                ({t.smsPage.unverifiedTag})
                              </span>
                            </td>
                            <td className="py-2 pr-3 uppercase font-mono text-slate-700">
                              {d.preferredLanguage}
                            </td>
                            <td className="py-2 pr-3 whitespace-nowrap">
                              <StatusText status={d.status} />
                            </td>
                            <td className="py-2 text-slate-600">{d.statusNote}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
