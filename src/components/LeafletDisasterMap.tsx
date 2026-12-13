import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Layers, MapPin } from 'lucide-react';
import type { CommunityReport, DisasterAlert, ShelterResource, SosIncident } from '../types/domain';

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

interface LeafletDisasterMapProps {
  alerts?: DisasterAlert[];
  shelters?: ShelterResource[];
  reports?: CommunityReport[];
  incidents?: SosIncident[];
  heightClass?: string;
  compact?: boolean;
}

export const LeafletDisasterMap: React.FC<LeafletDisasterMapProps> = ({
  alerts = [],
  shelters = [],
  reports = [],
  incidents = [],
  heightClass = 'h-[460px]',
  compact = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [showAlerts, setShowAlerts] = useState(true);
  const [showShelters, setShowShelters] = useState(true);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showReports, setShowReports] = useState(true);
  const [showIncidents, setShowIncidents] = useState(true);
  const [selectedItem, setSelectedItem] = useState<MapItem | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Default center near Bengaluru / K S Institute of Technology corridor
    const map = L.map(containerRef.current, {
      center: [12.895, 77.555],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &amp; OpenStreetMap contributors',
        maxZoom: 19,
      },
    ).addTo(map);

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
    };
  }, []);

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
            subtitle: `${a.category} · ${a.severity}`,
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
        subtitle: `${s.category} · ${s.availabilityStatus}`,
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
            title: `${r.category} (${r.status})`,
            subtitle: r.locationText,
            lat: r.latitude,
            lng: r.longitude,
            meta: r.description,
            source: 'Community Hazard Report',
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
            subtitle: `${inc.priority} · ${inc.status}`,
            lat: inc.latitude,
            lng: inc.longitude,
            meta: inc.manualLocation,
            source: 'SOS Incident Request',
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
      marker.on('click', () => setSelectedItem(item));
      marker.addTo(group);
    });

    if (userLocation) {
      L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 8,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#2563EB',
        fillOpacity: 1,
      })
        .bindTooltip('Your Current Location')
        .addTo(group);
    }
  }, [alerts, shelters, reports, incidents, showAlerts, showShelters, showHospitals, showReports, showIncidents, userLocation]);

  const handleLocateMe = () => {
    setLocError(null);
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        mapRef.current?.setView([coords.lat, coords.lng], 14);
      },
      () => {
        setLocError('Location permission denied or unavailable. Map stays centered on default corridor.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="space-y-3" data-testid="disaster-map-widget">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <Layers className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Layers:</span>
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showAlerts} onChange={(e) => setShowAlerts(e.target.checked)} />
              <span>Alerts ({alerts.filter((a) => a.geoLat != null).length})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showShelters} onChange={(e) => setShowShelters(e.target.checked)} />
              <span>Shelters & Relief</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showHospitals} onChange={(e) => setShowHospitals(e.target.checked)} />
              <span>Hospitals</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showReports} onChange={(e) => setShowReports(e.target.checked)} />
              <span>Hazard Reports</span>
            </label>
            {incidents.length > 0 && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={showIncidents} onChange={(e) => setShowIncidents(e.target.checked)} />
                <span>Authorized SOS</span>
              </label>
            )}
          </div>

          <button
            type="button"
            onClick={handleLocateMe}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Crosshair className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>My Location</span>
          </button>
        </div>
      )}

      {locError && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {locError}
        </p>
      )}

      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <div ref={containerRef} className={`w-full ${heightClass}`} />
      </div>

      {selectedItem && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                <span>{selectedItem.subtitle}</span>
                {selectedItem.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-800">Simulated Demo</span>
                  </>
                )}
              </div>
              <h3 className="mt-1 text-sm font-bold text-[#0B1F3A]">{selectedItem.title}</h3>
              <p className="mt-1 text-slate-600">{selectedItem.meta}</p>
              <p className="mt-2 text-[11px] text-slate-500">
                Source: {selectedItem.source} · Updated: {new Date(selectedItem.updatedAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <p className="text-[11px] text-slate-500">
        Map data &copy; Esri &amp; OpenStreetMap contributors. DisasterGuard displays verified or
        explicitly labeled resources and does not guarantee route safety without official road
        clearance.
      </p>
    </div>
  );
};
