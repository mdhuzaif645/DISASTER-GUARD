import React from 'react';
import { Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LANGUAGE_LABELS } from '../i18n/translations';
import type { LanguageCode } from '../types/domain';

export const LanguageSelector: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { language, setLanguage } = useAuth();

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <Globe className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
      <label htmlFor="dg-lang-select" className="sr-only">
        Preferred Language
      </label>
      <select
        id="dg-lang-select"
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        className={`rounded-lg border border-slate-300 bg-white text-slate-800 focus:border-teal-700 ${
          compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs'
        }`}
      >
        {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
          <option key={code} value={code}>
            {LANGUAGE_LABELS[code]}
          </option>
        ))}
      </select>
    </div>
  );
};
