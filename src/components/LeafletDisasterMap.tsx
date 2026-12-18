import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Layers, LocateFixed, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateCategory, translatePriority, translateSeverity, translateStatus } from '../i18n/translations';
import { findNearbyShelters } from '../lib/rules';
import type {
  AlertSeverity,
  CommunityReport,
  DisasterAlert,
  ShelterResource,
  SosIncident,
} from '../types/domain';

interface MapItem {
  id: string;
  kind: 'alert' | 'shelter' | 'hospital' | 'report' | 'incident';
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  meta: string;
  source: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface DraftAlertPin {
  lat: number;
  lng: number;
  radiusKm?: number;
  severity?: AlertSeverity;
  label?: string;
}

export interface DraftShelterPin {
  lat: number;
  lng: number;
  label?: string;
}

interface LeafletDisasterMapProps {
  alerts?: DisasterAlert[];
  shelters?: ShelterResource[];
  reports?: CommunityReport[];
  incidents?: SosIncident[];
  heightClass?: string;
  compact?: boolean;
  focusCoords?: { lat: number; lng: number; zoom?: number } | null;
  pickPrompt?: string | null;
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  draftAlert?: DraftAlertPin | null;
  draftShelter?: DraftShelterPin | null;
  onAddShelterNearCoords?: (coords: { lat: number; lng: number; areaName?: string }) => void;
}

export const LeafletDisasterMap: React.FC<LeafletDisasterMapProps> = ({
  alerts = [],
  shelters = [],
  reports = [],
  incidents = [],
  heightClass = 'h-[460px]',
  compact = false,
  focusCoords = null,
  pickPrompt = null,
  onMapClick,
  draftAlert = null,
  draftShelter = null,
  onAddShelterNearCoords,
}) => {
  const { language, t } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMapClickRef = useRef(onMapClick);
  const initialFitDoneRef = useRef(false);

  const [showAlerts, setShowAlerts] = useState(true);
  const [showShelters, setShowShelters] = useState(true);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showReports, setShowReports] = useState(true);
  const [showIncidents, setShowIncidents] = useState(true);
  const [selectedItem, setSelectedItem] = useState<MapItem | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = focusCoords
      ? [focusCoords.lat, focusCoords.lng]
      : [12.895, 77.555];
    const initialZoom = focusCoords?.zoom ?? 12;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: true,
    });

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &amp; OpenStreetMap contributors',
        maxZoom: 19,
      },
    ).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onMapClickRef.current) {
        onMapClickRef.current({
          lat: Number(e.latlng.lat.toFixed(5)),
          lng: Number(e.latlng.lng.toFixed(5)),
        });
      }
    });

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      initialFitDoneRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    if (Number.isFinite(focusCoords.lat) && Number.isFinite(focusCoords.lng)) {
      map.setView([focusCoords.lat, focusCoords.lng], focusCoords.zoom ?? 13);
      initialFitDoneRef.current = true;
    }
  }, [focusCoords?.lat, focusCoords?.lng, focusCoords?.zoom]);

  const collectAllPoints = (): [number, number][] => {
    const pts: [number, number][] = [];
    alerts.forEach((a) => {
      if (a.geoLat != null && a.geoLng != null) pts.push([a.geoLat, a.geoLng]);
    });
    shelters.forEach((s) => pts.push([s.latitude, s.longitude]));
    reports.forEach((r) => {
      if (r.latitude != null && r.longitude != null) pts.push([r.latitude, r.longitude]);
    });
    incidents.forEach((i) => {
      if (i.latitude != null && i.longitude != null) pts.push([i.latitude, i.longitude]);
    });
    if (draftAlert && Number.isFinite(draftAlert.lat) && Number.isFinite(draftAlert.lng)) {
      pts.push([draftAlert.lat, draftAlert.lng]);
    }
    if (draftShelter && Number.isFinite(draftShelter.lat) && Number.isFinite(draftShelter.lng)) {
      pts.push([draftShelter.lat, draftShelter.lng]);
    }
    return pts;
  };

  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();
    const items: MapItem[] = [];

    if (showAlerts) {
      alerts.forEach((a) => {
        if (a.geoLat != null && a.geoLng != null) {
          items.push({
            id: a.id,
            kind: 'alert',
            title: a.title,
            subtitle: `${translateCategory(a.category, language)} · ${translateSeverity(a.severity, language)}`,
            lat: a.geoLat,
            lng: a.geoLng,
            meta: a.affectedArea,
            source: a.sourceName,
            updatedAt: a.updatedAt,
            isDemo: a.isDemo,
          });
          L.circle([a.geoLat, a.geoLng], {
            radius: (a.radiusKm || 3) * 1000,
            color: a.severity === 'Critical' ? '#B91C1C' : '#D97706',
            fillColor: a.severity === 'Critical' ? '#EF4444' : '#F59E0B',
            fillOpacity: 0.14,
            weight: 1.5,
            interactive: false,
          }).addTo(group);
        }
      });
    }

    shelters.forEach((s) => {
      const isHosp = s.category === 'Hospital' || s.category === 'Medical Assistance';
      if ((isHosp && !showHospitals) || (!isHosp && !showShelters)) return;
      items.push({
        id: s.id,
        kind: isHosp ? 'hospital' : 'shelter',
        title: s.name,
        subtitle: `${translateCategory(s.category, language)} · ${translateStatus(s.availabilityStatus, language)}`,
        lat: s.latitude,
        lng: s.longitude,
        meta: s.address,
        source: s.sourceName,
        updatedAt: s.lastUpdatedAt,
        isDemo: s.isDemo,
      });
    });

    if (showReports) {
      reports.forEach((r) => {
        if (r.latitude != null && r.longitude != null) {
          items.push({
            id: r.id,
            kind: 'report',
            title: `${translateCategory(r.category, language)} (${translateStatus(r.status, language)})`,
            subtitle: r.locationText,
            lat: r.latitude,
            lng: r.longitude,
            meta: r.description,
            source: t.reportsPage.communityReportsTitle,
            updatedAt: r.updatedAt,
            isDemo: r.isDemo,
          });
        }
      });
    }

    if (showIncidents) {
      incidents.forEach((inc) => {
        if (inc.latitude != null && inc.longitude != null) {
          items.push({
            id: inc.id,
            kind: 'incident',
            title: `${inc.referenceCode} — ${inc.incidentType}`,
            subtitle: `${translatePriority(inc.priority, language)} · ${translateStatus(inc.status, language)}`,
            lat: inc.latitude,
            lng: inc.longitude,
            meta: inc.manualLocation,
            source: t.nav.sos,
            updatedAt: inc.updatedAt,
            isDemo: inc.isDemo,
          });
        }
      });
    }

    const colorByKind: Record<MapItem['kind'], string> = {
      alert: '#D97706',
      shelter: '#0F766E',
      hospital: '#0B1F3A',
      report: '#7C3AED',
      incident: '#DC2626',
    };

    items.forEach((item) => {
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: item.kind === 'incident' ? 9 : 7,
        color: '#FFFFFF',
        weight: 2,
        fillColor: colorByKind[item.kind],
        fillOpacity: 0.95,
      });
      marker.bindTooltip(`${item.title} (${item.subtitle})`);
      marker.on('click', (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        setSelectedItem(item);
      });
      marker.addTo(group);
    });

    // Live Draft Alert Zone Preview
    if (draftAlert && Number.isFinite(draftAlert.lat) && Number.isFinite(draftAlert.lng)) {
      const isCrit = draftAlert.severity === 'Critical';
      L.circle([draftAlert.lat, draftAlert.lng], {
        radius: (draftAlert.radiusKm || 3) * 1000,
        color: isCrit ? '#B91C1C' : '#D97706',
        fillColor: isCrit ? '#EF4444' : '#F59E0B',
        fillOpacity: 0.2,
        weight: 2,
        dashArray: '6, 4',
        interactive: false,
      }).addTo(group);

      L.circleMarker([draftAlert.lat, draftAlert.lng], {
        radius: 9,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: isCrit ? '#B91C1C' : '#D97706',
        fillOpacity: 1,
      })
        .bindTooltip(draftAlert.label || t.alertsPage.draftAlertLabel)
        .addTo(group);
    }

    // Live Draft Shelter Pin Preview
    if (draftShelter && Number.isFinite(draftShelter.lat) && Number.isFinite(draftShelter.lng)) {
      L.circleMarker([draftShelter.lat, draftShelter.lng], {
        radius: 9,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#0F766E',
        fillOpacity: 1,
      })
        .bindTooltip(draftShelter.label || t.alertsPage.draftShelterLabel)
        .addTo(group);
    }

    if (userLocation) {
      L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 8,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#2563EB',
        fillOpacity: 1,
      })
        .bindTooltip(t.mapPage.yourCurrentLocation)
        .addTo(group);
    }

    if (!initialFitDoneRef.current && !focusCoords) {
      const pts = collectAllPoints();
      if (pts.length === 1) {
        map.setView(pts[0], 13);
        initialFitDoneRef.current = true;
      } else if (pts.length > 1) {
        map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 14 });
        initialFitDoneRef.current = true;
      }
    }
  }, [
    alerts,
    shelters,
    reports,
    incidents,
    showAlerts,
    showShelters,
    showHospitals,
    showReports,
    showIncidents,
    userLocation,
    draftAlert,
    draftShelter,
    focusCoords,
    language,
    t,
  ]);

  const handleFitAllPins = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts = collectAllPoints();
    if (pts.length === 0) {
      map.setView([12.895, 77.555], 12);
      return;
    }
    if (pts.length === 1) {
      map.setView(pts[0], 13);
      return;
    }
    map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 14 });
  };

  const handleLocateMe = () => {
    setLocError(null);
    if (!navigator.geolocation) {
      setLocError(t.mapPage.geoUnsupported);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        mapRef.current?.setView([coords.lat, coords.lng], 14);
      },
      () => {
        setLocError(t.mapPage.geoDenied);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const nearbySheltersForSelectedAlert =
    selectedItem?.kind === 'alert'
      ? findNearbyShelters(shelters, selectedItem.lat, selectedItem.lng, 25).slice(0, 3)
      : [];

  return (
    <div className="space-y-3" data-testid="disaster-map-widget">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <Layers className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>{t.mapPage.layersLabel}:</span>
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showAlerts} onChange={(e) => setShowAlerts(e.target.checked)} />
              <span>{t.mapPage.layerAlerts} ({alerts.filter((a) => a.geoLat != null).length})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showShelters} onChange={(e) => setShowShelters(e.target.checked)} />
              <span>{t.mapPage.layerShelters} ({shelters.filter((s) => s.category !== 'Hospital' && s.category !== 'Medical Assistance').length})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showHospitals} onChange={(e) => setShowHospitals(e.target.checked)} />
              <span>{t.mapPage.layerHospitals}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showReports} onChange={(e) => setShowReports(e.target.checked)} />
              <span>{t.mapPage.layerReports}</span>
            </label>
            {incidents.length > 0 && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={showIncidents} onChange={(e) => setShowIncidents(e.target.checked)} />
                <span>{t.mapPage.layerSos}</span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFitAllPins}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <LocateFixed className="h-3.5 w-3.5 text-[#0B1F3A]" aria-hidden="true" />
              <span>{t.mapPage.fitAllPins}</span>
            </button>
            <button
              type="button"
              onClick={handleLocateMe}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Crosshair className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>{t.mapPage.myLocation}</span>
            </button>
          </div>
        </div>
      )}

      {pickPrompt && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-950"
        >
          <span>{pickPrompt}</span>
        </div>
      )}

      {locError && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {locError}
        </p>
      )}

      <div
        className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${
          onMapClick ? 'ring-2 ring-teal-600/30 [&_.leaflet-container]:!cursor-crosshair' : ''
        }`}
      >
        <div ref={containerRef} className={`w-full ${heightClass}`} />
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-600" aria-hidden="true" />
            <span>{t.mapPage.layerAlerts}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-teal-700" aria-hidden="true" />
            <span>{t.mapPage.layerShelters}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0B1F3A]" aria-hidden="true" />
            <span>{t.mapPage.layerHospitals}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-violet-600" aria-hidden="true" />
            <span>{t.mapPage.layerReports}</span>
          </span>
        </div>
      )}

      {selectedItem && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <span>{selectedItem.subtitle}</span>
                {selectedItem.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-800">{t.common.simulatedDemo}</span>
                  </>
                )}
              </div>
              <h3 className="mt-1 text-sm font-bold text-[#0B1F3A]">{selectedItem.title}</h3>
              <p className="mt-1 text-slate-600">{selectedItem.meta}</p>
              <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                {t.common.coordinates}: {selectedItem.lat.toFixed(5)}, {selectedItem.lng.toFixed(5)} · {t.common.source}: {selectedItem.source}
              </p>

              {selectedItem.kind === 'alert' && (
                <div className="mt-3 border-t border-slate-100 pt-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {t.mapPage.nearbySheltersTitle} ({nearbySheltersForSelectedAlert.length})
                    </span>
                    {onAddShelterNearCoords && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddShelterNearCoords({
                            lat: selectedItem.lat,
                            lng: selectedItem.lng,
                            areaName: selectedItem.meta,
                          })
                        }
                        className="rounded-md bg-[#0F766E] px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                      >
                        {t.mapPage.addShelterNearAlert}
                      </button>
                    )}
                  </div>
                  {nearbySheltersForSelectedAlert.length > 0 ? (
                    <ul className="space-y-1 text-slate-600">
                      {nearbySheltersForSelectedAlert.map(({ shelter, distanceKm }) => (
                        <li key={shelter.id} className="flex items-center justify-between gap-2 tabular-nums">
                          <span className="truncate">
                            {shelter.name} ({translateStatus(shelter.availabilityStatus, language)})
                          </span>
                          <span className="font-mono text-slate-500 shrink-0">{distanceKm} km</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-slate-500">{t.mapPage.noNearbyShelters}</p>
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 shrink-0"
            >
              {t.common.close}
            </button>
          </div>
        </div>
      )}

      <p className="text-[11px] text-slate-500">{t.mapPage.mapAttribution}</p>
    </div>
  );
};
