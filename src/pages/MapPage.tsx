import React, { useEffect, useState } from 'react';
import { List, Map as MapIcon } from 'lucide-react';
import { LeafletDisasterMap } from '../components/LeafletDisasterMap';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import type { CommunityReport, DisasterAlert, ShelterResource, SosIncident } from '../types/domain';

export const MapPage: React.FC = () => {
  const { isDemo, user } = useAuth();
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [alerts, setAlerts] = useState<DisasterAlert[]>([]);
  const [shelters, setShelters] = useState<ShelterResource[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [incidents, setIncidents] = useState<SosIncident[]>([]);

  useEffect(() => {
    const qs = isDemo ? '?demo=true' : '';
    Promise.all([
      apiRequest<{ alerts: DisasterAlert[] }>(`/api/alerts${qs}`).catch(() => ({ alerts: [] })),
      apiRequest<{ shelters: ShelterResource[] }>(`/api/shelters${qs}`).catch(() => ({ shelters: [] })),
      apiRequest<{ reports: CommunityReport[] }>(`/api/reports${qs}`).catch(() => ({ reports: [] })),
      user && (user.role === 'government_official' || user.role === 'emergency_responder')
        ? apiRequest<{ incidents: SosIncident[] }>('/api/incidents').catch(() => ({ incidents: [] }))
        : Promise.resolve({ incidents: [] }),
    ]).then(([a, s, r, i]) => {
      setAlerts(a.alerts);
      setShelters(s.shelters);
      setReports(r.reports);
      setIncidents(i.incidents);
    });
  }, [isDemo, user]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
            Interactive Disaster & Resource Map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            OpenStreetMap view of mapped alerts, emergency shelters, hospitals, and verified hazard
            reports.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              viewMode === 'map' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Map View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              viewMode === 'list' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>List View</span>
          </button>
        </div>
      </div>

      {viewMode === 'map' ? (
        <LeafletDisasterMap
          alerts={alerts}
          shelters={shelters}
          reports={reports}
          incidents={incidents}
          heightClass="h-[540px]"
        />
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
