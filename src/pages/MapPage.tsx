import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Building2, List, Map as MapIcon, Plus } from 'lucide-react';
import { LeafletDisasterMap } from '../components/LeafletDisasterMap';
import { useAuth } from '../context/AuthContext';
import { offsetCoordinatesKm } from '../lib/rules';
import { apiRequest } from '../services/api';
import type {
  AlertSeverity,
  CommunityReport,
  DisasterAlert,
  DisasterCategory,
  ShelterCategory,
  ShelterResource,
  SosIncident,
} from '../types/domain';

const ALERT_CATEGORIES: DisasterCategory[] = [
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

const ALERT_SEVERITIES: AlertSeverity[] = ['Information', 'Advisory', 'Watch', 'Warning', 'Critical'];

const SHELTER_CATEGORIES: ShelterCategory[] = [
  'Emergency Shelter',
  'Hospital',
  'Relief Center',
  'Food Distribution',
  'Water Distribution',
  'Medical Assistance',
  'Rescue Support',
];

type CreateMode = 'none' | 'alert' | 'shelter';
type PickTarget = 'alert' | 'shelter';

export const MapPage: React.FC = () => {
  const { isDemo, user } = useAuth();
  const [searchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [alerts, setAlerts] = useState<DisasterAlert[]>([]);
  const [shelters, setShelters] = useState<ShelterResource[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [incidents, setIncidents] = useState<SosIncident[]>([]);

  const isOfficial = user?.role === 'government_official';
  const [createMode, setCreateMode] = useState<CreateMode>('none');
  const [pickTarget, setPickTarget] = useState<PickTarget>('alert');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Alert creation fields
  const [alertTitle, setAlertTitle] = useState('');
  const [alertCategory, setAlertCategory] = useState<DisasterCategory>('Flood');
  const [alertSeverity, setAlertSeverity] = useState<AlertSeverity>('Warning');
  const [alertArea, setAlertArea] = useState('');
  const [alertDesc, setAlertDesc] = useState('');
  const [alertInstr, setAlertInstr] = useState('');
  const [alertSource, setAlertSource] = useState('State Disaster Management Authority');
  const [alertLat, setAlertLat] = useState('12.8856');
  const [alertLng, setAlertLng] = useState('77.5453');
  const [alertRadiusKm, setAlertRadiusKm] = useState('5');
  const [includeNearbyShelter, setIncludeNearbyShelter] = useState(true);

  // Shelter creation fields (shared between standalone Add Shelter & paired with Alert)
  const [shelterName, setShelterName] = useState('');
  const [shelterCat, setShelterCat] = useState<ShelterCategory>('Emergency Shelter');
  const [shelterAddr, setShelterAddr] = useState('');
  const [shelterPhone, setShelterPhone] = useState('1078');
  const [shelterCap, setShelterCap] = useState('250');
  const [shelterLat, setShelterLat] = useState('12.8946');
  const [shelterLng, setShelterLng] = useState('77.5545');

  const paramLat = Number(searchParams.get('lat'));
  const paramLng = Number(searchParams.get('lng'));
  const focusCoords =
    Number.isFinite(paramLat) &&
    Number.isFinite(paramLng) &&
    searchParams.get('lat') &&
    searchParams.get('lng')
      ? { lat: paramLat, lng: paramLng, zoom: 13 }
      : null;

  const loadMapData = useCallback(async () => {
    const qs = isDemo ? '?demo=true' : '';
    const [a, s, r, i] = await Promise.all([
      apiRequest<{ alerts: DisasterAlert[] }>(`/api/alerts${qs}`).catch(() => ({ alerts: [] })),
      apiRequest<{ shelters: ShelterResource[] }>(`/api/shelters${qs}`).catch(() => ({ shelters: [] })),
      apiRequest<{ reports: CommunityReport[] }>(`/api/reports${qs}`).catch(() => ({ reports: [] })),
      user && (user.role === 'government_official' || user.role === 'emergency_responder')
        ? apiRequest<{ incidents: SosIncident[] }>('/api/incidents').catch(() => ({ incidents: [] }))
        : Promise.resolve({ incidents: [] }),
    ]);
    setAlerts(a.alerts);
    setShelters(s.shelters);
    setReports(r.reports);
    setIncidents(i.incidents);
  }, [isDemo, user]);

  useEffect(() => {
    void loadMapData();
  }, [loadMapData]);

  const startAlertCreation = () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setViewMode('map');
    setCreateMode('alert');
    setPickTarget('alert');
  };

  const startShelterCreation = (preset?: { lat: number; lng: number; areaName?: string }) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setViewMode('map');
    setCreateMode('shelter');
    setPickTarget('shelter');
    if (preset) {
      const nearby = offsetCoordinatesKm(preset.lat, preset.lng, 0.9, 0.9);
      setShelterLat(String(nearby.lat));
      setShelterLng(String(nearby.lng));
      if (preset.areaName && !shelterAddr) {
        setShelterAddr(`Near ${preset.areaName}`);
      }
    }
  };

  const handleMapClick = useCallback(
    (coords: { lat: number; lng: number }) => {
      if (createMode === 'none') return;
      if (createMode === 'alert' && pickTarget === 'alert') {
        setAlertLat(String(coords.lat));
        setAlertLng(String(coords.lng));
        if (includeNearbyShelter) {
          const offset = offsetCoordinatesKm(coords.lat, coords.lng, 0.9, 0.9);
          setShelterLat(String(offset.lat));
          setShelterLng(String(offset.lng));
        }
      } else {
        setShelterLat(String(coords.lat));
        setShelterLng(String(coords.lng));
      }
    },
    [createMode, pickTarget, includeNearbyShelter],
  );

  const handleCreateAlertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const latNum = Number(alertLat);
      const lngNum = Number(alertLng);
      const radNum = Number(alertRadiusKm);

      const alertRes = await apiRequest<{ notifiedCitizens?: number }>('/api/alerts', {
        method: 'POST',
        body: JSON.stringify({
          title: alertTitle,
          category: alertCategory,
          severity: alertSeverity,
          affectedArea: alertArea,
          description: alertDesc,
          safetyInstructions: alertInstr,
          sourceName: alertSource,
          publicationStatus: 'published',
          geoLat: latNum,
          geoLng: lngNum,
          radiusKm: Number.isFinite(radNum) ? radNum : 5,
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
            capacity: Number(shelterCap) || 200,
            occupancy: 0,
            availabilityStatus: 'Open',
            services: ['Drinking Water', 'First Aid'],
            operatingStatus: 'Active',
            sourceName: 'Government Official Map Entry',
          }),
        });
        shelterNote = ` and added nearby shelter "${shelterName.trim()}"`;
        setShelterName('');
        setShelterAddr('');
      }

      setCreateMode('none');
      setAlertTitle('');
      setAlertArea('');
      setAlertDesc('');
      setAlertInstr('');
      setStatusMessage(
        `Disaster alert published on map${shelterNote}.${
          alertRes.notifiedCitizens
            ? ` Notified ${alertRes.notifiedCitizens} citizen account(s).`
            : ''
        }`,
      );
      await loadMapData();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to create alert on map.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateShelterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await apiRequest('/api/shelters', {
        method: 'POST',
        body: JSON.stringify({
          name: shelterName.trim(),
          category: shelterCat,
          address: shelterAddr.trim(),
          latitude: Number(shelterLat),
          longitude: Number(shelterLng),
          contactPhone: shelterPhone.trim() || '1078',
          capacity: Number(shelterCap) || 200,
          occupancy: 0,
          availabilityStatus: 'Open',
          services: ['Drinking Water', 'First Aid'],
          operatingStatus: 'Active',
          sourceName: 'Government Official Map Entry',
        }),
      });
      const createdName = shelterName.trim();
      setCreateMode('none');
      setShelterName('');
      setShelterAddr('');
      setStatusMessage(`Added shelter "${createdName}" onto the Disaster Map.`);
      await loadMapData();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to add shelter on map.');
    } finally {
      setSaving(false);
    }
  };

  const parsedAlertLat = Number(alertLat);
  const parsedAlertLng = Number(alertLng);
  const parsedAlertRadius = Number(alertRadiusKm);
  const parsedShelterLat = Number(shelterLat);
  const parsedShelterLng = Number(shelterLng);

  const pickPrompt =
    createMode === 'alert'
      ? pickTarget === 'alert'
        ? 'Click anywhere on the map to place the disaster alert zone (currently editing Alert Center).'
        : 'Click anywhere on the map to position the nearby emergency shelter.'
      : createMode === 'shelter'
        ? 'Click anywhere on the map to drop the shelter or relief facility marker.'
        : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
            Interactive Disaster & Resource Map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live street map of disaster zones, emergency shelters, hospitals, and verified hazard
            reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOfficial && (
            <>
              <button
                type="button"
                onClick={createMode === 'alert' ? () => setCreateMode('none') : startAlertCreation}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  createMode === 'alert'
                    ? 'border border-amber-400 bg-amber-50 text-amber-950'
                    : 'bg-[#0B1F3A] text-white hover:bg-[#132F54]'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{createMode === 'alert' ? 'Close Alert Pinning' : 'Pin Alert on Map'}</span>
              </button>
              <button
                type="button"
                onClick={
                  createMode === 'shelter'
                    ? () => setCreateMode('none')
                    : () => startShelterCreation()
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  createMode === 'shelter'
                    ? 'border border-teal-400 bg-teal-50 text-teal-950'
                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Building2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                <span>{createMode === 'shelter' ? 'Close Shelter Pinning' : 'Add Shelter on Map'}</span>
              </button>
            </>
          )}

          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                viewMode === 'map' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Map View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('list');
                setCreateMode('none');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                viewMode === 'list' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>List View</span>
            </button>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {viewMode === 'map' ? (
        <div className={isOfficial && createMode !== 'none' ? 'grid gap-6 lg:grid-cols-12 items-start' : ''}>
          <div className={isOfficial && createMode !== 'none' ? 'lg:col-span-7 min-w-0' : ''}>
            <LeafletDisasterMap
              alerts={alerts}
              shelters={shelters}
              reports={reports}
              incidents={incidents}
              heightClass={isOfficial && createMode !== 'none' ? 'h-[560px]' : 'h-[540px]'}
              focusCoords={focusCoords}
              pickPrompt={pickPrompt}
              onMapClick={createMode !== 'none' ? handleMapClick : undefined}
              draftAlert={
                createMode === 'alert' && Number.isFinite(parsedAlertLat) && Number.isFinite(parsedAlertLng)
                  ? {
                      lat: parsedAlertLat,
                      lng: parsedAlertLng,
                      radiusKm: Number.isFinite(parsedAlertRadius) ? parsedAlertRadius : 5,
                      severity: alertSeverity,
                      label: alertTitle || 'Draft Disaster Alert Center',
                    }
                  : null
              }
              draftShelter={
                (createMode === 'shelter' || (createMode === 'alert' && includeNearbyShelter)) &&
                Number.isFinite(parsedShelterLat) &&
                Number.isFinite(parsedShelterLng)
                  ? {
                      lat: parsedShelterLat,
                      lng: parsedShelterLng,
                      label: shelterName || 'Draft Nearby Shelter',
                    }
                  : null
              }
              onAddShelterNearCoords={isOfficial ? startShelterCreation : undefined}
            />
          </div>

          {isOfficial && createMode === 'alert' && (
            <form
              onSubmit={handleCreateAlertSubmit}
              className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                    Create Disaster Alert on Map
                  </h2>
                  <p className="text-xs text-slate-600">
                    Click the map to place the disaster zone and optional nearby shelter.
                  </p>
                </div>
                {includeNearbyShelter && (
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setPickTarget('alert')}
                      className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${
                        pickTarget === 'alert' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Pick Alert
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickTarget('shelter')}
                      className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${
                        pickTarget === 'shelter' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Pick Shelter
                    </button>
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="map-alert-title" className="block text-xs font-semibold text-slate-700">
                    Alert Title *
                  </label>
                  <input
                    id="map-alert-title"
                    required
                    minLength={5}
                    placeholder="e.g., Flash Flood Warning — Koramangala"
                    value={alertTitle}
                    onChange={(e) => setAlertTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="map-alert-cat" className="block text-xs font-semibold text-slate-700">
                    Category *
                  </label>
                  <select
                    id="map-alert-cat"
                    value={alertCategory}
                    onChange={(e) => setAlertCategory(e.target.value as DisasterCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  >
                    {ALERT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="map-alert-sev" className="block text-xs font-semibold text-slate-700">
                    Severity *
                  </label>
                  <select
                    id="map-alert-sev"
                    value={alertSeverity}
                    onChange={(e) => setAlertSeverity(e.target.value as AlertSeverity)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  >
                    {ALERT_SEVERITIES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="map-alert-area" className="block text-xs font-semibold text-slate-700">
                    Affected Area *
                  </label>
                  <input
                    id="map-alert-area"
                    required
                    minLength={3}
                    placeholder="Neighborhood or district"
                    value={alertArea}
                    onChange={(e) => setAlertArea(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="map-alert-radius" className="block text-xs font-semibold text-slate-700">
                    Radius (km)
                  </label>
                  <input
                    id="map-alert-radius"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="500"
                    value={alertRadiusKm}
                    onChange={(e) => setAlertRadiusKm(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="map-alert-source" className="block text-xs font-semibold text-slate-700">
                    Issuing Agency *
                  </label>
                  <input
                    id="map-alert-source"
                    required
                    value={alertSource}
                    onChange={(e) => setAlertSource(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="map-alert-desc" className="block text-xs font-semibold text-slate-700">
                    Situation Description *
                  </label>
                  <textarea
                    id="map-alert-desc"
                    required
                    minLength={10}
                    rows={2}
                    value={alertDesc}
                    onChange={(e) => setAlertDesc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="map-alert-instr" className="block text-xs font-semibold text-slate-700">
                    Citizen Safety Instructions *
                  </label>
                  <textarea
                    id="map-alert-instr"
                    required
                    minLength={10}
                    rows={2}
                    value={alertInstr}
                    onChange={(e) => setAlertInstr(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="map-alert-lat" className="block text-xs font-semibold text-slate-700">
                    Alert Latitude *
                  </label>
                  <input
                    id="map-alert-lat"
                    type="number"
                    step="any"
                    required
                    value={alertLat}
                    onChange={(e) => setAlertLat(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="map-alert-lng" className="block text-xs font-semibold text-slate-700">
                    Alert Longitude *
                  </label>
                  <input
                    id="map-alert-lng"
                    type="number"
                    step="any"
                    required
                    value={alertLng}
                    onChange={(e) => setAlertLng(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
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
                        if (checked && Number.isFinite(parsedAlertLat) && Number.isFinite(parsedAlertLng)) {
                          const offset = offsetCoordinatesKm(parsedAlertLat, parsedAlertLng, 0.9, 0.9);
                          setShelterLat(String(offset.lat));
                          setShelterLng(String(offset.lng));
                        } else {
                          setPickTarget('alert');
                        }
                      }}
                    />
                    <span>Also create a nearby Emergency Shelter / Relief Hub</span>
                  </label>
                </div>
              </div>

              {includeNearbyShelter && (
                <div className="border-t border-slate-200 pt-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F766E]">
                      Nearby Shelter (~1.2 km offset)
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickTarget('shelter')}
                      className="text-xs font-medium text-teal-800 hover:underline"
                    >
                      Reposition shelter on map →
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="map-paired-shelter-name" className="block text-xs font-semibold text-slate-700">
                        Shelter / Facility Name *
                      </label>
                      <input
                        id="map-paired-shelter-name"
                        required={includeNearbyShelter}
                        minLength={3}
                        placeholder="e.g., Koramangala Civic Relief Hall"
                        value={shelterName}
                        onChange={(e) => setShelterName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="map-paired-shelter-cat" className="block text-xs font-semibold text-slate-700">
                        Facility Type
                      </label>
                      <select
                        id="map-paired-shelter-cat"
                        value={shelterCat}
                        onChange={(e) => setShelterCat(e.target.value as ShelterCategory)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {SHELTER_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="map-paired-shelter-cap" className="block text-xs font-semibold text-slate-700">
                        Capacity
                      </label>
                      <input
                        id="map-paired-shelter-cap"
                        type="number"
                        min="1"
                        value={shelterCap}
                        onChange={(e) => setShelterCap(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="map-paired-shelter-addr" className="block text-xs font-semibold text-slate-700">
                        Shelter Address *
                      </label>
                      <input
                        id="map-paired-shelter-addr"
                        required={includeNearbyShelter}
                        minLength={4}
                        placeholder="Street address or landmark near alert"
                        value={shelterAddr}
                        onChange={(e) => setShelterAddr(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="map-paired-shelter-lat" className="block text-xs font-semibold text-slate-700">
                        Shelter Lat
                      </label>
                      <input
                        id="map-paired-shelter-lat"
                        type="number"
                        step="any"
                        value={shelterLat}
                        onChange={(e) => setShelterLat(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="map-paired-shelter-lng" className="block text-xs font-semibold text-slate-700">
                        Shelter Lng
                      </label>
                      <input
                        id="map-paired-shelter-lng"
                        type="number"
                        step="any"
                        value={shelterLng}
                        onChange={(e) => setShelterLng(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateMode('none')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving
                    ? 'Publishing...'
                    : includeNearbyShelter
                      ? 'Publish Alert & Nearby Shelter'
                      : 'Publish Alert on Map'}
                </button>
              </div>
            </form>
          )}

          {isOfficial && createMode === 'shelter' && (
            <form
              onSubmit={handleCreateShelterSubmit}
              className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                  Add Shelter / Relief Facility on Map
                </h2>
                <p className="text-xs text-slate-600">
                  Click anywhere on the map (or near any active alert zone) to place this shelter.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="map-shelter-name" className="block text-xs font-semibold text-slate-700">
                    Facility Name *
                  </label>
                  <input
                    id="map-shelter-name"
                    required
                    minLength={3}
                    placeholder="e.g., Ward 184 Emergency Shelter"
                    value={shelterName}
                    onChange={(e) => setShelterName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="map-shelter-cat" className="block text-xs font-semibold text-slate-700">
                    Category *
                  </label>
                  <select
                    id="map-shelter-cat"
                    value={shelterCat}
                    onChange={(e) => setShelterCat(e.target.value as ShelterCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                  >
                    {SHELTER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="map-shelter-phone" className="block text-xs font-semibold text-slate-700">
                    Contact Phone *
                  </label>
                  <input
                    id="map-shelter-phone"
                    required
                    value={shelterPhone}
                    onChange={(e) => setShelterPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="map-shelter-addr" className="block text-xs font-semibold text-slate-700">
                    Full Street Address *
                  </label>
                  <input
                    id="map-shelter-addr"
                    required
                    minLength={4}
                    placeholder="Street address or landmark"
                    value={shelterAddr}
                    onChange={(e) => setShelterAddr(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="map-shelter-cap" className="block text-xs font-semibold text-slate-700">
                    Capacity *
                  </label>
                  <input
                    id="map-shelter-cap"
                    type="number"
                    required
                    min="1"
                    value={shelterCap}
                    onChange={(e) => setShelterCap(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
                  />
                </div>
                <div className="hidden sm:block" />
                <div>
                  <label htmlFor="map-shelter-lat" className="block text-xs font-semibold text-slate-700">
                    Latitude *
                  </label>
                  <input
                    id="map-shelter-lat"
                    type="number"
                    step="any"
                    required
                    value={shelterLat}
                    onChange={(e) => setShelterLat(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="map-shelter-lng" className="block text-xs font-semibold text-slate-700">
                    Longitude *
                  </label>
                  <input
                    id="map-shelter-lng"
                    type="number"
                    step="any"
                    required
                    value={shelterLng}
                    onChange={(e) => setShelterLng(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateMode('none')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Save Shelter Pin'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              Shelters & Medical Facilities ({shelters.length})
            </h2>
            <ul className="mt-3 divide-y divide-slate-100 text-xs">
              {shelters.map((s) => (
                <li key={s.id} className="py-3">
                  <div className="font-semibold text-slate-900">{s.name}</div>
                  <div className="mt-0.5 text-slate-600">
                    {s.category} · {s.availabilityStatus} · {s.address}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              Mapped Alerts & Reports ({alerts.length + reports.length})
            </h2>
            <ul className="mt-3 divide-y divide-slate-100 text-xs">
              {alerts.map((a) => (
                <li key={a.id} className="py-3">
                  <div className="font-semibold text-slate-900">{a.title}</div>
                  <div className="mt-0.5 text-slate-600">
                    {a.severity} · {a.affectedArea}
                  </div>
                </li>
              ))}
              {reports.map((r) => (
                <li key={r.id} className="py-3">
                  <div className="font-semibold text-slate-900">{r.category}</div>
                  <div className="mt-0.5 text-slate-600">
                    {r.status} · {r.locationText}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
