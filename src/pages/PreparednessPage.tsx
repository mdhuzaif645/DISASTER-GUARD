import React, { useEffect, useState } from 'react';
import { BookOpen, CheckSquare, ExternalLink, RotateCcw, Square } from 'lucide-react';
import { computeChecklistProgress } from '../lib/rules';
import { apiRequest } from '../services/api';
import type { PreparednessGuide } from '../types/domain';

const GUIDES_CACHE_KEY = 'disasterguard_cached_guides_v1';
const CHECKLIST_STORAGE_KEY = 'disasterguard_checklist_v1';

const MASTER_CHECKLISTS: Array<{
  section: string;
  items: Array<{ id: string; label: string }>;
}> = [
  {
    section: 'Household Emergency Kit Checklist',
    items: [
      { id: 'kit-water', label: '3-day drinking water supply (3 liters per person/day)' },
      { id: 'kit-food', label: 'Non-perishable dry rations & manual opener' },
      { id: 'kit-meds', label: 'First aid kit, ORS sachets, and 7-day prescription meds' },
      { id: 'kit-light', label: 'Waterproof LED flashlight, spare batteries, and power bank' },
      { id: 'kit-radio', label: 'Battery-powered AM/FM radio & emergency whistle' },
    ],
  },
  {
    section: 'Important Documents & Evacuation Checklist',
    items: [
      { id: 'doc-ids', label: 'Aadhaar, passport, and medical cards sealed in waterproof pouch' },
      { id: 'doc-cash', label: 'Small denomination cash reserve & emergency contact card' },
      { id: 'evac-bag', label: 'Grab-and-go bag packed with sturdy closed-toe shoes' },
    ],
  },
  {
    section: 'Family Communication Plan',
    items: [
      { id: 'fam-meeting', label: 'Agreed neighborhood & out-of-zone family meeting point' },
      { id: 'fam-contact', label: 'Designated out-of-city relative as central check-in contact' },
      { id: 'fam-valves', label: 'All adults know how to turn off electricity, gas, and water mains' },
    ],
  },
];

const ALL_ITEM_IDS = MASTER_CHECKLISTS.flatMap((s) => s.items.map((i) => i.id));

export const PreparednessPage: React.FC = () => {
  const [guides, setGuides] = useState<PreparednessGuide[]>(() => {
    try {
      const raw = localStorage.getItem(GUIDES_CACHE_KEY);
      return raw ? (JSON.parse(raw) as PreparednessGuide[]) : [];
    } catch {
      return [];
    }
  });
  const [selectedSlug, setSelectedSlug] = useState<string>('floods');
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [cachedAt, setCachedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`${GUIDES_CACHE_KEY}_ts`);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    apiRequest<{ guides: PreparednessGuide[] }>('/api/preparedness')
      .then((res) => {
        setGuides(res.guides);
        const now = new Date().toISOString();
        setCachedAt(now);
        try {
          localStorage.setItem(GUIDES_CACHE_KEY, JSON.stringify(res.guides));
          localStorage.setItem(`${GUIDES_CACHE_KEY}_ts`, now);
        } catch {
          // Ignore quota errors
        }
      })
      .catch(() => {
        // Offline fallback already loaded from localStorage
      });
  }, []);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const progress = computeChecklistProgress(checkedIds, ALL_ITEM_IDS.length);
  const activeGuide = guides.find((g) => g.slug === selectedSlug) || guides[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
            Disaster Preparedness Resource Center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verified safety procedures and household checklists cached locally for offline access.
          </p>
        </div>
        {cachedAt && (
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            Offline cache synced: {new Date(cachedAt).toLocaleString()}
          </span>
        )}
      </div>

      {/* Interactive Household & Evacuation Checklists */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              Household Preparedness & Family Communication Checklists
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Completed{' '}
              <span className="font-mono font-semibold text-teal-800 tabular-nums">
                {progress.completed} / {progress.total} ({progress.percent}%)
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCheckedIds([]);
              localStorage.removeItem(CHECKLIST_STORAGE_KEY);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Checklist</span>
          </button>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-[#0F766E] transition-all"
            style={{ width: `${progress.percent}%` }}
          />
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-3">
          {MASTER_CHECKLISTS.map((group) => (
            <div key={group.section} className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#0B1F3A]">{group.section}</h3>
              <ul className="space-y-2">
                {group.items.map((item) => {
                  const checked = checkedIds.includes(item.id);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className="flex w-full items-start gap-2 rounded-lg border border-slate-200 p-2.5 text-left text-xs hover:bg-slate-50"
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 text-[#0F766E] shrink-0 mt-0.5" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <span className={checked ? 'line-through text-slate-500' : 'text-slate-800'}>
                          {item.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Hazard-Specific Guides */}
      <section className="space-y-4">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-2">
          {guides.map((g) => (
            <button
              key={g.slug}
              type="button"
              onClick={() => setSelectedSlug(g.slug)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeGuide?.slug === g.slug
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {g.category}
            </button>
          ))}
        </div>

        {activeGuide && (
          <article className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>{activeGuide.category} Safety Protocol</span>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-[#0B1F3A]">
                  {activeGuide.title}
                </h2>
              </div>
              <div className="text-xs text-slate-500 text-right">
                <div>Reviewed: {activeGuide.reviewedAt}</div>
                {activeGuide.sourceUrl ? (
                  <a
                    href={activeGuide.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-teal-800 hover:underline mt-0.5"
                  >
                    <span>{activeGuide.sourceName}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span>{activeGuide.sourceName}</span>
                )}
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B1F3A]">Before the Disaster</h3>
                <ul className="mt-2 space-y-2 text-xs text-slate-700 list-disc pl-4">
                  {activeGuide.beforeSteps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-800">During the Disaster</h3>
                <ul className="mt-2 space-y-2 text-xs text-slate-700 list-disc pl-4">
                  {activeGuide.duringSteps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-teal-800">After the Disaster</h3>
                <ul className="mt-2 space-y-2 text-xs text-slate-700 list-disc pl-4">
                  {activeGuide.afterSteps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid gap-6 border-t border-slate-200 pt-5 md:grid-cols-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900">Emergency Kit Items</h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {activeGuide.kitItems.map((k, idx) => (
                    <li key={idx}>{k}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900">Key Precautions</h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {activeGuide.precautions.map((p, idx) => (
                    <li key={idx}>{p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold text-red-700">Actions to Avoid</h3>
                <ul className="mt-2 space-y-1.5 text-xs text-red-900 list-disc pl-4">
                  {activeGuide.avoidActions.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        )}
      </section>
    </div>
  );
};
