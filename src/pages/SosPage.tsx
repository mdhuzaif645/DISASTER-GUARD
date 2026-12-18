import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  PhoneCall,
  Siren,
  Upload,
} from 'lucide-react';
import { StatusText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { translatePriority, translateStatus } from '../i18n/translations';
import { ApiError, apiRequest } from '../services/api';
import type { IncidentPriority, SosIncident } from '../types/domain';

export const SosPage: React.FC = () => {
  const { user, isDemo, health, t } = useAuth();
  const isOnline = useOnlineStatus();

  const [incidents, setIncidents] = useState<SosIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [incidentType, setIncidentType] = useState('Medical Evacuation Support');
  const [description, setDescription] = useState('');
  const [manualLocation, setManualLocation] = useState(user?.address || '');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [peopleCount, setPeopleCount] = useState(1);
  const [contactName, setContactName] = useState(user?.fullName || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [accessibilityNotes, setAccessibilityNotes] = useState('');
  const [priority, setPriority] = useState<IncidentPriority>('High');
  const [photo, setPhoto] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ ref: string; simulated: boolean } | null>(null);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ incidents: SosIncident[] }>('/api/incidents');
      setIncidents(res.incidents);
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadIncidents();
  }, [loadIncidents]);

  const handleGetGps = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError(t.sosPage.geoUnavailable);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        setError(t.sosPage.geoDenied);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConfirmation(null);

    if (!isOnline) {
      setError(t.sosPage.offlineBlockError);
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('incidentType', incidentType);
      formData.append('description', description);
      formData.append('manualLocation', manualLocation);
      if (latitude != null) formData.append('latitude', String(latitude));
      if (longitude != null) formData.append('longitude', String(longitude));
      formData.append('peopleCount', String(peopleCount));
      formData.append('contactName', contactName);
      formData.append('contactPhone', contactPhone);
      if (accessibilityNotes) formData.append('accessibilityNotes', accessibilityNotes);
      formData.append('priority', priority);
      if (photo) formData.append('photo', photo);

      const res = await apiRequest<{ incident: SosIncident; simulated: boolean }>('/api/incidents', {
        method: 'POST',
        body: formData,
        isFormData: true,
      });

      setConfirmation({ ref: res.incident.referenceCode, simulated: res.simulated });
      setDescription('');
      setAccessibilityNotes('');
      setPhoto(null);
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
      await loadIncidents();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : t.sosPage.offlineBlockError,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelSos = async (id: string) => {
    try {
      await apiRequest(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Cancelled', note: 'Cancelled by citizen' }),
      });
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
      await loadIncidents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel SOS.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <PhoneCall className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-red-950">
            <p className="font-bold text-sm">{t.sosPage.helplineBannerTitle}</p>
            <p className="mt-0.5">
              {t.sosPage.helplineBannerBody}{' '}
              <span className="font-mono font-bold tabular-nums">
                {health?.emergencyHelplines.primary || '112'}
              </span>{' '}
              ({t.common.emergencyShort}) /{' '}
              <span className="font-mono font-bold tabular-nums">
                {health?.emergencyHelplines.ambulance || '108'}
              </span>{' '}
              ({t.common.ambulanceShort})
            </p>
          </div>
        </div>
        {isDemo && (
          <span className="text-xs font-semibold text-amber-900 bg-amber-100 border border-amber-300 rounded-md px-3 py-1">
            {t.sosPage.demoBadge}
          </span>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* SOS Request Form */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-200 pb-4">
            <Siren className="h-5 w-5 text-red-700" aria-hidden="true" />
            <h1 className="font-display text-lg font-bold text-[#0B1F3A]">
              {t.sosPage.formTitle}
            </h1>
          </div>

          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {confirmation && (
            <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>
                  {confirmation.simulated
                    ? t.sosPage.simulatedConfirmedTitle
                    : t.sosPage.liveConfirmedTitle}
                </span>
              </div>
              <p className="mt-1">
                {t.sosPage.referenceCodeLabel}:{' '}
                <span className="font-mono font-bold tabular-nums">{confirmation.ref}</span>
              </p>
              {confirmation.simulated && (
                <p className="mt-1 text-amber-900">{t.sosPage.demoNoDispatchNotice}</p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sos-type" className="block text-xs font-semibold text-slate-700">
                  {t.sosPage.incidentTypeLabel}
                </label>
                <select
                  id="sos-type"
                  value={incidentType}
                  onChange={(e) => setIncidentType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {t.sosPage.incidentTypes.map((label, idx) => {
                    const canonical = [
                      'Medical Evacuation Support',
                      'Flood / Waterlogging Rescue',
                      'Building Collapse / Trapped',
                      'Fire / Electrical Hazard',
                      'Stranded Commuters',
                      'Food / Water / Essential Aid',
                    ][idx] || label;
                    return (
                      <option key={canonical} value={canonical}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label htmlFor="sos-priority" className="block text-xs font-semibold text-slate-700">
                  {t.sosPage.urgencyLabel}
                </label>
                <select
                  id="sos-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as IncidentPriority)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Critical">{t.sosPage.urgencyCritical}</option>
                  <option value="High">{t.enums.incidentPriority.High}</option>
                  <option value="Medium">{t.enums.incidentPriority.Medium}</option>
                  <option value="Low">{t.enums.incidentPriority.Low}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="sos-desc" className="block text-xs font-semibold text-slate-700">
                {t.sosPage.descriptionLabel}
              </label>
              <textarea
                id="sos-desc"
                required
                minLength={8}
                rows={3}
                placeholder={t.sosPage.descriptionPlaceholder}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="sos-loc" className="block text-xs font-semibold text-slate-700">
                  {t.sosPage.locationLabel}
                </label>
                <button
                  type="button"
                  onClick={handleGetGps}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline"
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.sosPage.attachGpsBtn}</span>
                </button>
              </div>
              <input
                id="sos-loc"
                required
                minLength={3}
                placeholder={t.sosPage.locationPlaceholder}
                value={manualLocation}
                onChange={(e) => setManualLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {latitude != null && longitude != null && (
                <p className="mt-1 text-[11px] font-mono text-teal-800 tabular-nums">
                  {t.sosPage.gpsAttachedPrefix}: {latitude}, {longitude}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="sos-people" className="block text-xs font-semibold text-slate-700">
                  {t.sosPage.peopleCountLabel}
                </label>
                <input
                  id="sos-people"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={peopleCount}
                  onChange={(e) => setPeopleCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="sos-cname" className="block text-xs font-semibold text-slate-700">
                  {t.sosPage.contactNameLabel}
                </label>
                <input
                  id="sos-cname"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sos-cphone" className="block text-xs font-semibold text-slate-700">
                  {t.sosPage.contactPhoneLabel}
                </label>
                <input
                  id="sos-cphone"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sos-access" className="block text-xs font-semibold text-slate-700">
                {t.sosPage.accessibilityLabel}
              </label>
              <input
                id="sos-access"
                placeholder={t.sosPage.accessibilityPlaceholder}
                value={accessibilityNotes}
                onChange={(e) => setAccessibilityNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="sos-photo" className="block text-xs font-semibold text-slate-700">
                {t.sosPage.photoLabel}
              </label>
              <div className="mt-1 flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{photo ? photo.name : t.sosPage.choosePhotoBtn}</span>
                  <input
                    id="sos-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>
                {photo && (
                  <button
                    type="button"
                    onClick={() => setPhoto(null)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    {t.common.remove}
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-red-700 py-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60 transition-colors"
            >
              {submitting ? t.sosPage.submittingSos : t.sosPage.submitSosBtn}
            </button>
          </form>
        </div>

        {/* Citizen's SOS History & Live Timeline */}
        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
            {t.sosPage.historyTitle}
          </h2>

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              {t.common.loading}
            </div>
          ) : incidents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              {t.sosPage.noSosFound}
            </div>
          ) : (
            incidents.map((inc) => (
              <div key={inc.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">
                    {inc.referenceCode}
                  </span>
                  <StatusText status={inc.status} />
                </div>

                <h3 className="mt-2 text-base font-semibold text-slate-900">{inc.incidentType}</h3>
                <p className="mt-1 text-xs text-slate-600">
                  {t.common.location}: {inc.manualLocation} · {t.sosPage.peoplePrefix}: {inc.peopleCount} · {t.common.priority}:{' '}
                  {translatePriority(t, inc.priority)}
                </p>
                <p className="mt-2 text-sm text-slate-700">{inc.description}</p>

                {inc.assignedResponderName && (
                  <p className="mt-2 text-xs font-medium text-teal-800">
                    {t.sosPage.assignedResponderPrefix}: {inc.assignedResponderName}
                  </p>
                )}

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-700">
                    {t.sosPage.statusTimelineTitle}
                  </p>
                  <ol className="mt-2 space-y-2 text-xs">
                    {inc.history.map((ev) => (
                      <li key={ev.id} className="flex items-start justify-between gap-3 text-slate-600">
                        <span>
                          <strong className="text-slate-900">{translateStatus(t, ev.status)}</strong>
                          {ev.note ? ` — ${ev.note}` : ''}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                          {new Date(ev.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                {inc.status === 'Submitted' && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleCancelSos(inc.id)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {t.sosPage.cancelRequestBtn}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
