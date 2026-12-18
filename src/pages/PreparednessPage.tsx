import React, { useEffect, useState } from 'react';
import { BookOpen, CheckSquare, ExternalLink, RotateCcw, Square } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateCategory } from '../i18n/translations';
import { computeChecklistProgress } from '../lib/rules';
import { apiRequest } from '../services/api';
import type { PreparednessGuide } from '../types/domain';

const GUIDES_CACHE_KEY = 'disasterguard_cached_guides_v1';
const CHECKLIST_STORAGE_KEY = 'disasterguard_checklist_v1';

export const PreparednessPage: React.FC = () => {
  const { t, language } = useAuth();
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

  const totalChecklistItems = t.preparednessPage.checklistSections.reduce(
    (sum, s) => sum + s.items.length,
    0,
  );
  const progress = computeChecklistProgress(checkedIds, totalChecklistItems);
  const activeGuide = guides.find((g) => g.slug === selectedSlug) || guides[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
            {t.preparednessPage.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.preparednessPage.subtitle}</p>
        </div>
        {cachedAt && (
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {t.preparednessPage.offlineCacheSynced}: {new Date(cachedAt).toLocaleString()}
          </span>
        )}
      </div>

      {/* Interactive Household & Evacuation Checklists */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              {t.preparednessPage.checklistHeading}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {t.preparednessPage.completedLabel}{' '}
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
            <span>{t.preparednessPage.resetChecklistBtn}</span>
          </button>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-[#0F766E] transition-all"
            style={{ width: `${progress.percent}%` }}
          />
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-3">
          {t.preparednessPage.checklistSections.map((group) => (
            <div key={group.sectionKey} className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#0B1F3A]">{group.title}</h3>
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
              {translateCategory(t, g.category)}
            </button>
          ))}
        </div>

        {language !== 'en' && (
          <p className="text-[11px] text-slate-500 px-1">{t.common.translationNotice}</p>
        )}

        {activeGuide && (
          <article className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {translateCategory(t, activeGuide.category)} {t.preparednessPage.safetyProtocolSuffix}
                  </span>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-[#0B1F3A]">
                  {activeGuide.title}
                </h2>
              </div>
              <div className="text-xs text-slate-500 text-right">
                <div>
                  {t.preparednessPage.reviewedLabel}: {activeGuide.reviewedAt}
                </div>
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
                <h3 className="text-sm font-bold text-[#0B1F3A]">{t.preparednessPage.beforeTitle}</h3>
                <ul className="mt-2 space-y-2 text-xs text-slate-700 list-disc pl-4">
                  {activeGuide.beforeSteps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-800">{t.preparednessPage.duringTitle}</h3>
                <ul className="mt-2 space-y-2 text-xs text-slate-700 list-disc pl-4">
                  {activeGuide.duringSteps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-teal-800">{t.preparednessPage.afterTitle}</h3>
                <ul className="mt-2 space-y-2 text-xs text-slate-700 list-disc pl-4">
                  {activeGuide.afterSteps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid gap-6 border-t border-slate-200 pt-5 md:grid-cols-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900">{t.preparednessPage.kitItemsTitle}</h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {activeGuide.kitItems.map((k, idx) => (
                    <li key={idx}>{k}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900">{t.preparednessPage.precautionsTitle}</h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {activeGuide.precautions.map((p, idx) => (
                    <li key={idx}>{p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold text-red-700">{t.preparednessPage.avoidTitle}</h3>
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
