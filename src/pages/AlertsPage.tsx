import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, MapPin, MessageSquareWarning, Plus, Search } from 'lucide-react';
import { LeafletDisasterMap } from '../components/LeafletDisasterMap';
import { SeverityText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { translateCategory, translateStatus } from '../i18n/translations';
import { offsetCoordinatesKm } from '../lib/rules';
import { apiRequest } from '../services/api';
import type { AlertSeverity, DisasterAlert, DisasterCategory, ShelterCategory } from '../types/domain';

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
const SHELTER_CATEGORIES: ShelterCategory[] = [
  'Emergency Shelter',
  'Hospital',
  'Relief Center',
  'Food Distribution',
  'Water Distribution',
  'Medical Assistance',
  'Rescue Support',
];

export const AlertsPage: React.FC<{ officialMode?: boolean }> = ({ officialMode = false }) => {
  const { user, isDemo, t } = useAuth();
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
  const [geoLat, setGeoLat] = useState('12.8856');
  const [geoLng, setGeoLng] = useState('77.5453');
  const [radiusKm, setRadiusKm] = useState('5');
  const [pickTarget, setPickTarget] = useState<'alert' | 'shelter'>('alert');
  const [includeNearbyShelter, setIncludeNearbyShelter] = useState(false);
  const [shelterName, setShelterName] = useState('');
  const [shelterCat, setShelterCat] = useState<ShelterCategory>('Emergency Shelter');
  const [shelterAddr, setShelterAddr] = useState('');
  const [shelterPhone, setShelterPhone] = useState('1078');
  const [shelterCap, setShelterCap] = useState('250');
  const [shelterLat, setShelterLat] = useState('12.8946');
  const [shelterLng, setShelterLng] = useState('77.5545');
  const [lastCreatedCoords, setLastCreatedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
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

  const handleMapPick = useCallback(
    (coords: { lat: number; lng: number }) => {
      if (pickTarget === 'shelter' && includeNearbyShelter) {
        setShelterLat(String(coords.lat));
        setShelterLng(String(coords.lng));
      } else {
        setGeoLat(String(coords.lat));
        setGeoLng(String(coords.lng));
        if (includeNearbyShelter) {
          const nearby = offsetCoordinatesKm(coords.lat, coords.lng, 0.9, 0.9);
          setShelterLat(String(nearby.lat));
          setShelterLng(String(nearby.lng));
        }
      }
    },
    [pickTarget, includeNearbyShelter],
  );

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setPublishNotice(null);
    try {
      const parsedLat = geoLat.trim() ? Number(geoLat) : undefined;
      const parsedLng = geoLng.trim() ? Number(geoLng) : undefined;
      const parsedRadius = radiusKm.trim() ? Number(radiusKm) : undefined;

      const res = await apiRequest<{ notifiedCitizens?: number }>('/api/alerts', {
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
          ...(Number.isFinite(parsedLat) && Number.isFinite(parsedLng)
            ? { geoLat: parsedLat, geoLng: parsedLng }
            : {}),
          ...(Number.isFinite(parsedRadius) ? { radiusKm: parsedRadius } : {}),
        }),
      });

      let shelterNote = '';
      if (includeNearbyShelter && shelterName.trim() && shelterAddr.trim()) {
        await apiRequest('/api/shelters', {
          method: 'POST',
          body: JSON.stringify({
            name: shelterName.trim(),
            category: shelterCat,
            address: shelterAddr.trim(),
            latitude: Number(shelterLat),
            longitude: Number(shelterLng),
            contactPhone: shelterPhone.trim() || '1078',
            capacity: Number(shelterCap) || 250,
            occupancy: 0,
            availabilityStatus: 'Open',
            services: ['Drinking Water', 'First Aid'],
            operatingStatus: 'Active',
            sourceName: 'Government Official Entry',
          }),
        });
        shelterNote = ` + ${shelterName.trim()}`;
        setShelterName('');
        setShelterAddr('');
        setIncludeNearbyShelter(false);
        setPickTarget('alert');
      }

      if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
        setLastCreatedCoords({ lat: parsedLat!, lng: parsedLng! });
      } else {
        setLastCreatedCoords(null);
      }

      setShowForm(false);
      setTitle('');
      setAffectedArea('');
      setDescription('');
      setSafetyInstructions('');
      setPublishNotice(
        `${t.alertsPage.publishAlertBtn}: ${res.notifiedCitizens ?? 0} ${t.alertsPage.notifiedCitizensNote}${shelterNote}`,
      );
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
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
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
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
    if (v === 'verified_official') return t.common.verifiedOfficial;
    if (v === 'pending_verification') return t.common.pendingVerification;
    return t.common.simulatedDemo;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
            {officialMode ? t.alertsPage.officialTitle : t.alertsPage.publicTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.alertsPage.subtitle}</p>
        </div>
        {canManageOfficialAlerts && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/official/sms"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-amber-950 hover:bg-amber-100"
            >
              <MessageSquareWarning className="h-4 w-4 text-amber-800" aria-hidden="true" />
              <span>{t.alertsPage.launchSmsBtn}</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#132F54]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{showForm ? t.alertsPage.closeComposerBtn : t.alertsPage.issueAlertBtn}</span>
            </button>
          </div>
        )}
      </div>

      {canManageOfficialAlerts && showForm && (
        <form
          onSubmit={handleCreateAlert}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#0B1F3A]">
            {t.alertsPage.composeHeading}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="alert-title" className="block text-xs font-semibold text-slate-700">
                {t.alertsPage.alertTitleLabel}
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
                {t.alertsPage.categoryLabel}
              </label>
              <select
                id="alert-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as DisasterCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{translateCategory(t, c)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="alert-sev" className="block text-xs font-semibold text-slate-700">
                {t.alertsPage.severityLabel}
              </label>
              <select
                id="alert-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>{t.enums.severity[s]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="alert-area" className="block text-xs font-semibold text-slate-700">
                {t.alertsPage.affectedAreaLabel}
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
                {t.alertsPage.sourceAgencyLabel}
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
                {t.alertsPage.descriptionLabel}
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
                {t.alertsPage.safetyInstructionsLabel}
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
            <div className="sm:col-span-2 grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="alert-lat" className="block text-xs font-semibold text-slate-700">
                  {t.alertsPage.mapLatLabel}
                </label>
                <input
                  id="alert-lat"
                  type="number"
                  step="any"
                  value={geoLat}
                  onChange={(e) => setGeoLat(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="alert-lng" className="block text-xs font-semibold text-slate-700">
                  {t.alertsPage.mapLngLabel}
                </label>
                <input
                  id="alert-lng"
                  type="number"
                  step="any"
                  value={geoLng}
                  onChange={(e) => setGeoLng(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="alert-radius" className="block text-xs font-semibold text-slate-700">
                  {t.alertsPage.radiusKmLabel}
                </label>
                <input
                  id="alert-radius"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="500"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="sm:col-span-2 space-y-2 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  {t.alertsPage.pickLocationHelp}
                </span>
                {includeNearbyShelter && (
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setPickTarget('alert')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        pickTarget === 'alert' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {t.alertsPage.pickAlertCenterBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickTarget('shelter')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        pickTarget === 'shelter' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {t.alertsPage.pickShelterLocationBtn}
                    </button>
                  </div>
                )}
              </div>

              <LeafletDisasterMap
                alerts={alerts}
                heightClass="h-[260px]"
                compact
                onMapClick={handleMapPick}
                pickPrompt={
                  pickTarget === 'shelter' && includeNearbyShelter
                    ? t.alertsPage.pickShelterPrompt
                    : t.alertsPage.pickAlertPrompt
                }
                draftAlert={
                  Number.isFinite(Number(geoLat)) && Number.isFinite(Number(geoLng))
                    ? {
                        lat: Number(geoLat),
                        lng: Number(geoLng),
                        radiusKm: Number(radiusKm) || 5,
                        severity,
                        label: title || t.alertsPage.draftAlertLabel,
                      }
                    : null
                }
                draftShelter={
                  includeNearbyShelter &&
                  Number.isFinite(Number(shelterLat)) &&
                  Number.isFinite(Number(shelterLng))
                    ? {
                        lat: Number(shelterLat),
                        lng: Number(shelterLng),
                        label: shelterName || t.alertsPage.draftShelterLabel,
                      }
                    : null
                }
              />
            </div>

            <div className="sm:col-span-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeNearbyShelter}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludeNearbyShelter(checked);
                    if (checked && Number.isFinite(Number(geoLat)) && Number.isFinite(Number(geoLng))) {
                      const nearby = offsetCoordinatesKm(Number(geoLat), Number(geoLng), 0.9, 0.9);
                      setShelterLat(String(nearby.lat));
                      setShelterLng(String(nearby.lng));
                    } else {
                      setPickTarget('alert');
                    }
                  }}
                />
                <span>{t.alertsPage.alsoCreateShelter}</span>
              </label>

              {includeNearbyShelter && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <label htmlFor="alert-shelter-name" className="block text-xs font-semibold text-slate-700">
                      {t.alertsPage.shelterNameLabel}
                    </label>
                    <input
                      id="alert-shelter-name"
                      required={includeNearbyShelter}
                      minLength={3}
                      value={shelterName}
                      onChange={(e) => setShelterName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="alert-shelter-cat" className="block text-xs font-semibold text-slate-700">
                      {t.alertsPage.facilityCategoryLabel}
                    </label>
                    <select
                      id="alert-shelter-cat"
                      value={shelterCat}
                      onChange={(e) => setShelterCat(e.target.value as ShelterCategory)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      {SHELTER_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{translateCategory(t, c)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="alert-shelter-cap" className="block text-xs font-semibold text-slate-700">
                      {t.alertsPage.capacityLabel}
                    </label>
                    <input
                      id="alert-shelter-cap"
                      type="number"
                      min="1"
                      value={shelterCap}
                      onChange={(e) => setShelterCap(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="alert-shelter-addr" className="block text-xs font-semibold text-slate-700">
                      {t.alertsPage.shelterAddressLabel}
                    </label>
                    <input
                      id="alert-shelter-addr"
                      required={includeNearbyShelter}
                      minLength={4}
                      value={shelterAddr}
                      onChange={(e) => setShelterAddr(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="alert-shelter-phone" className="block text-xs font-semibold text-slate-700">
                      {t.alertsPage.contactPhoneLabel}
                    </label>
                    <input
                      id="alert-shelter-phone"
                      value={shelterPhone}
                      onChange={(e) => setShelterPhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="alert-shelter-lat" className="block text-xs font-semibold text-slate-700">
                      {t.alertsPage.shelterLatLabel}
                    </label>
                    <input
                      id="alert-shelter-lat"
                      type="number"
                      step="any"
                      value={shelterLat}
                      onChange={(e) => setShelterLat(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="alert-shelter-lng" className="block text-xs font-semibold text-slate-700">
                      {t.alertsPage.shelterLngLabel}
                    </label>
                    <input
                      id="alert-shelter-lng"
                      type="number"
                      step="any"
                      value={shelterLng}
                      onChange={(e) => setShelterLng(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? t.alertsPage.publishing : t.alertsPage.publishAlertBtn}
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
            aria-label={t.common.search}
            placeholder={t.alertsPage.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs sm:text-sm"
          />
        </div>
        <select
          aria-label={t.common.category}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
        >
          <option value="all">{t.alertsPage.allCategories}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{translateCategory(t, c)}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            aria-label={t.common.severity}
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
          >
            <option value="all">{t.alertsPage.allSeverities}</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>{t.enums.severity[s]}</option>
            ))}
          </select>
          <select
            aria-label={t.alertsPage.sortNewest}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'severity')}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs sm:text-sm"
          >
            <option value="newest">{t.alertsPage.sortNewest}</option>
            <option value="severity">{t.alertsPage.sortSeverity}</option>
          </select>
        </div>
      </div>

      {publishNotice && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-900">
          <span>{publishNotice}</span>
          {lastCreatedCoords && (
            <Link
              to={`/app/map?lat=${lastCreatedCoords.lat}&lng=${lastCreatedCoords.lng}`}
              className="font-semibold text-emerald-950 underline hover:text-teal-800 whitespace-nowrap"
            >
              {t.alertsPage.viewOnMap} →
            </Link>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.common.loading}
        </div>
      ) : sortedAlerts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-2 text-sm font-semibold text-slate-900">{t.alertsPage.noAlertsTitle}</h2>
          <p className="mt-1 text-xs text-slate-500">
            {isDemo ? t.alertsPage.noAlertsDemoDesc : t.alertsPage.noAlertsLiveDesc}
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
                  <span>{translateCategory(t, alert.category)}</span>
                  <span aria-hidden="true">·</span>
                  <span className={alert.isDemo ? 'font-semibold text-amber-800' : 'font-semibold text-teal-800'}>
                    {verificationLabel(alert.verificationStatus)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{translateStatus(t, alert.publicationStatus)}</span>
                </div>
                <span className="font-mono tabular-nums">
                  {t.common.issued} {new Date(alert.issuedAt).toLocaleString()}
                </span>
              </div>

              <h2 className="mt-2 font-display text-lg font-bold text-[#0B1F3A]">{alert.title}</h2>
              <p className="mt-1 text-xs font-medium text-slate-700">
                {t.alertsPage.affectedAreaLabel.replace(' *', '')}: {alert.affectedArea}
              </p>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{alert.description}</p>

              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-800">
                <span className="font-semibold text-[#0B1F3A]">
                  {t.alertsPage.safetyInstructionsPrefix}:{' '}
                </span>
                {alert.safetyInstructions}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500">
                  {t.common.source}: {alert.sourceName}
                  {alert.expiresAt
                    ? ` · ${t.common.expires} ${new Date(alert.expiresAt).toLocaleString()}`
                    : ''}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {alert.geoLat != null && alert.geoLng != null && (
                    <Link
                      to={`/app/map?lat=${alert.geoLat}&lng=${alert.geoLng}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                      <span>{t.alertsPage.viewOnMap}</span>
                    </Link>
                  )}

                  {canManageOfficialAlerts && (
                    <Link
                      to={`/app/official/sms?alertId=${encodeURIComponent(alert.id)}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-medium text-amber-950 hover:bg-amber-100 whitespace-nowrap"
                    >
                      <MessageSquareWarning className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
                      <span>{t.alertsPage.launchSmsBtn}</span>
                    </Link>
                  )}

                  {canManageOfficialAlerts && alert.geoLat != null && alert.geoLng != null && (
                    <Link
                      to={`/app/shelters?lat=${alert.geoLat}&lng=${alert.geoLng}&area=${encodeURIComponent(alert.affectedArea)}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-700 bg-white px-3 py-1.5 font-medium text-teal-800 hover:bg-teal-50 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.alertsPage.addShelterNearby}</span>
                    </Link>
                  )}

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
                      <span>
                        {alert.acknowledged ? t.alertsPage.acknowledged : t.alertsPage.acknowledgeAlert}
                      </span>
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
                          {t.alertsPage.publishBtn}
                        </button>
                      )}
                      {alert.publicationStatus === 'published' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleUpdateAlertStatus(alert.id, 'expired')}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {t.alertsPage.markExpiredBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleUpdateAlertStatus(alert.id, 'withdrawn')}
                            className="rounded-lg border border-red-300 px-3 py-1.5 font-medium text-red-700 hover:bg-red-50"
                          >
                            {t.alertsPage.withdrawBtn}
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
