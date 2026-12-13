import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, ExternalLink, MapPin, Plus, Search } from 'lucide-react';
import { LeafletDisasterMap } from '../components/LeafletDisasterMap';
import { StatusText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { offsetCoordinatesKm } from '../lib/rules';
import { apiRequest } from '../services/api';
import type {
  AvailabilityStatus,
  DisasterAlert,
  ShelterCategory,
  ShelterResource,
} from '../types/domain';

const CATEGORIES: ShelterCategory[] = [
  'Emergency Shelter',
  'Hospital',
  'Relief Center',
  'Food Distribution',
  'Water Distribution',
  'Medical Assistance',
  'Rescue Support',
];

export const SheltersPage: React.FC = () => {
  const { user, isDemo } = useAuth();
  const [searchParams] = useSearchParams();
  const [shelters, setShelters] = useState<ShelterResource[]>([]);
  const [alerts, setAlerts] = useState<DisasterAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showMap, setShowMap] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editOccupancy, setEditOccupancy] = useState<string>('');
  const [editAvail, setEditAvail] = useState<AvailabilityStatus>('Open');
  const [showAddForm, setShowAddForm] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<ShelterCategory>('Emergency Shelter');
  const [newAddr, setNewAddr] = useState('');
  const [newLat, setNewLat] = useState('12.885');
  const [newLng, setNewLng] = useState('77.545');
  const [newCap, setNewCap] = useState('200');
  const [newPhone, setNewPhone] = useState('1078');
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);

  const canManage = user?.role === 'government_official' || user?.role === 'emergency_responder';
  const isOfficial = user?.role === 'government_official';

  useEffect(() => {
    const pLat = Number(searchParams.get('lat'));
    const pLng = Number(searchParams.get('lng'));
    const pArea = searchParams.get('area');
    if (
      isOfficial &&
      searchParams.get('lat') &&
      searchParams.get('lng') &&
      Number.isFinite(pLat) &&
      Number.isFinite(pLng)
    ) {
      const nearby = offsetCoordinatesKm(pLat, pLng, 0.9, 0.9);
      setNewLat(String(nearby.lat));
      setNewLng(String(nearby.lng));
      if (pArea) setNewAddr(`Near ${pArea}`);
      setFocusCoords({ lat: pLat, lng: pLng, zoom: 13 });
      setShowAddForm(true);
    }
  }, [searchParams, isOfficial]);

  const loadShelters = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (isDemo) qs.set('demo', 'true');
      if (categoryFilter !== 'all') qs.set('category', categoryFilter);
      if (search.trim()) qs.set('q', search.trim());

      const alertQs = isDemo ? '?demo=true' : '';
      const [res, alertRes] = await Promise.all([
        apiRequest<{ shelters: ShelterResource[] }>(`/api/shelters?${qs.toString()}`),
        apiRequest<{ alerts: DisasterAlert[] }>(`/api/alerts${alertQs}`).catch(() => ({ alerts: [] })),
      ]);
      setShelters(res.shelters);
      setAlerts(alertRes.alerts);
    } finally {
      setLoading(false);
    }
  }, [isDemo, categoryFilter, search]);

  useEffect(() => {
    void loadShelters();
  }, [loadShelters]);

  const handleSaveUpdate = async (id: string) => {
    await apiRequest(`/api/shelters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        occupancy: editOccupancy === '' ? null : Number(editOccupancy),
        availabilityStatus: editAvail,
      }),
    });
    setEditingId(null);
    await loadShelters();
  };

  const handleVerifyShelter = async (id: string) => {
    await apiRequest(`/api/shelters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        verificationStatus: 'verified_official',
      }),
    });
    await loadShelters();
  };

  const handleAddShelter = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await apiRequest('/api/shelters', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          category: newCat,
          address: newAddr,
          latitude: Number(newLat),
          longitude: Number(newLng),
          contactPhone: newPhone,
          capacity: Number(newCap),
          occupancy: 0,
          availabilityStatus: 'Open',
          services: ['Drinking Water', 'First Aid'],
          operatingStatus: 'Active',
          sourceName: 'Government Official Entry',
        }),
      });
      const savedName = newName;
      setFocusCoords({ lat: Number(newLat), lng: Number(newLng), zoom: 13 });
      setShowAddForm(false);
      setShowMap(true);
      setNewName('');
      setNewAddr('');
      setStatusMessage(`Added facility "${savedName}" and placed it on the map.`);
      await loadShelters();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save shelter facility.');
    }
  };

  const handleMapPick = useCallback((coords: { lat: number; lng: number }) => {
    setNewLat(String(coords.lat));
    setNewLng(String(coords.lng));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
            Shelters, Hospitals & Relief Resources
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Occupancy and availability are shown only when maintained by authorized managers, with
            explicit verification status and timestamps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMap(!showMap)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>{showMap ? 'Hide Map' : 'Show Map'}</span>
          </button>
          {isOfficial && (
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132F54]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showAddForm ? 'Close Facility Form' : 'Add Relief Resource'}</span>
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
          {errorMessage}
        </div>
      )}

      {isOfficial && showAddForm && (
        <form onSubmit={handleAddShelter} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              Add Shelter / Relief Facility
            </h2>
            <p className="text-xs text-slate-600">
              Click anywhere on the map below (near an active disaster alert zone or anywhere else) to set the shelter coordinates.
            </p>
          </div>

          <LeafletDisasterMap
            alerts={alerts}
            shelters={shelters}
            heightClass="h-[280px]"
            compact
            focusCoords={focusCoords}
            onMapClick={handleMapPick}
            pickPrompt="Click anywhere on the map to drop the shelter or relief hub marker."
            draftShelter={
              Number.isFinite(Number(newLat)) && Number.isFinite(Number(newLng))
                ? { lat: Number(newLat), lng: Number(newLng), label: newName || 'New Shelter Pin' }
                : null
            }
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="shelter-name" className="block text-xs font-semibold text-slate-700">
                Facility Name *
              </label>
              <input
                id="shelter-name"
                required
                minLength={3}
                placeholder="Facility Name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="shelter-cat" className="block text-xs font-semibold text-slate-700">
                Category *
              </label>
              <select
                id="shelter-cat"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as ShelterCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="shelter-phone" className="block text-xs font-semibold text-slate-700">
                Contact Phone *
              </label>
              <input
                id="shelter-phone"
                required
                placeholder="Contact Phone"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="shelter-addr" className="block text-xs font-semibold text-slate-700">
                Full Street Address *
              </label>
              <input
                id="shelter-addr"
                required
                minLength={4}
                placeholder="Full Street Address"
                value={newAddr}
                onChange={(e) => setNewAddr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="shelter-cap" className="block text-xs font-semibold text-slate-700">
                Capacity *
              </label>
              <input
                id="shelter-cap"
                type="number"
                required
                min="1"
                placeholder="Capacity"
                value={newCap}
                onChange={(e) => setNewCap(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="shelter-lat" className="block text-xs font-semibold text-slate-700">
                Latitude *
              </label>
              <input
                id="shelter-lat"
                type="number"
                step="any"
                required
                placeholder="Latitude"
                value={newLat}
                onChange={(e) => setNewLat(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="shelter-lng" className="block text-xs font-semibold text-slate-700">
                Longitude *
              </label>
              <input
                id="shelter-lng"
                type="number"
                step="any"
                required
                placeholder="Longitude"
                value={newLng}
                onChange={(e) => setNewLng(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-mono tabular-nums"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Save Facility
              </button>
            </div>
          </div>
        </form>
      )}

      {showMap && !showAddForm && (
        <LeafletDisasterMap
          alerts={alerts}
          shelters={shelters}
          heightClass="h-[380px]"
          focusCoords={focusCoords}
        />
      )}

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            aria-label="Search shelters, hospitals, or neighborhood"
            placeholder="Search shelters, hospitals, or neighborhood..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs sm:text-sm"
          />
        </div>
        <select
          aria-label="Filter by resource category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
        >
          <option value="all">All Resource Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading shelters and relief resources...
        </div>
      ) : shelters.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          <Building2 className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 font-semibold">No shelters found</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shelters.map((s) => (
            <article key={s.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-teal-800">{s.category}</span>
                  <span aria-hidden="true">·</span>
                  <StatusText status={s.availabilityStatus} />
                </div>
                <span className={s.isDemo ? 'text-amber-800 font-medium' : 'text-slate-600'}>
                  {s.verificationStatus === 'verified_official'
                    ? 'Verified Official'
                    : s.verificationStatus === 'pending'
                      ? 'Unverified Submission'
                      : 'Simulated Demo'}
                </span>
              </div>

              <h2 className="mt-2 font-display text-base font-bold text-[#0B1F3A]">{s.name}</h2>
              <p className="mt-1 text-xs text-slate-600">{s.address}</p>

              <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs tabular-nums">
                <div>
                  <span className="text-slate-500">Capacity:</span>{' '}
                  <strong className="text-slate-900">{s.capacity}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Occupancy:</span>{' '}
                  <strong className="text-slate-900">
                    {s.occupancy != null ? `${s.occupancy} / ${s.capacity}` : 'Not maintained'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Contact:</span>{' '}
                  <strong className="text-slate-900">{s.contactPhone || 'N/A'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Status:</span>{' '}
                  <strong className="text-slate-900">{s.operatingStatus}</strong>
                </div>
              </div>

              {s.services.length > 0 && (
                <p className="mt-3 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Services: </span>
                  {s.services.join(' · ')}
                </p>
              )}
              {s.accessibilityFeatures && (
                <p className="mt-1 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Accessibility: </span>
                  {s.accessibilityFeatures}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500">
                  Updated {new Date(s.lastUpdatedAt).toLocaleString()}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/app/map?lat=${s.latitude}&lng=${s.longitude}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <MapPin className="h-3 w-3 text-teal-700" aria-hidden="true" />
                    <span>Show on Map</span>
                  </Link>
                  <a
                    href={`https://www.openstreetmap.org/directions?to=${s.latitude},${s.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <span>Directions</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(s.id);
                        setEditOccupancy(s.occupancy != null ? String(s.occupancy) : '');
                        setEditAvail(s.availabilityStatus);
                      }}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-800 hover:bg-slate-50"
                    >
                      Update Availability
                    </button>
                  )}

                  {isOfficial && s.verificationStatus === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void handleVerifyShelter(s.id)}
                      className="rounded-lg bg-[#0F766E] px-2.5 py-1.5 font-medium text-white hover:bg-teal-800"
                    >
                      Verify Official
                    </button>
                  )}
                </div>
              </div>

              {editingId === s.id && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <input
                    type="number"
                    min={0}
                    placeholder="Occupancy"
                    value={editOccupancy}
                    onChange={(e) => setEditOccupancy(e.target.value)}
                    className="w-28 rounded-md border border-slate-300 bg-white px-2 py-1"
                  />
                  <select
                    value={editAvail}
                    onChange={(e) => setEditAvail(e.target.value as AvailabilityStatus)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1"
                  >
                    <option value="Open">Open</option>
                    <option value="Limited">Limited</option>
                    <option value="Full">Full</option>
                    <option value="Closed">Closed</option>
                    <option value="Unverified">Unverified</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleSaveUpdate(s.id)}
                    className="rounded-md bg-[#0B1F3A] px-3 py-1 font-semibold text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="text-slate-600 px-2 py-1"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
