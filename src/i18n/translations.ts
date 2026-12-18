import type {
  AlertSeverity,
  LanguageCode,
  UserRole,
} from '../types/domain';
import { EN_TRANSLATIONS } from './en';
import { HI_TRANSLATIONS } from './hi';
import { KN_TRANSLATIONS } from './kn';
import type { TranslationDictionary } from './types';

export type { TranslationDictionary } from './types';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  kn: 'ಕನ್ನಡ (Kannada)',
  hi: 'हिन्दी (Hindi)',
};

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: EN_TRANSLATIONS,
  kn: KN_TRANSLATIONS,
  hi: HI_TRANSLATIONS,
};

function resolveDictAndKey(
  first: TranslationDictionary | string,
  second: string | LanguageCode = 'en',
): { t: TranslationDictionary; key: string } {
  if (typeof first === 'string') {
    const lang = (second in TRANSLATIONS ? second : 'en') as LanguageCode;
    return { t: TRANSLATIONS[lang], key: first };
  }
  return { t: first, key: String(second) };
}

export function translateRole(t: TranslationDictionary, role: UserRole | string): string;
export function translateRole(role: UserRole | string, language?: LanguageCode): string;
export function translateRole(
  first: TranslationDictionary | UserRole | string,
  second?: UserRole | string | LanguageCode,
): string {
  const { t, key } = resolveDictAndKey(first, second);
  if (key in t.roles) {
    return t.roles[key as keyof typeof t.roles];
  }
  return key;
}

export function translateSeverity(t: TranslationDictionary, severity: AlertSeverity | string): string;
export function translateSeverity(severity: AlertSeverity | string, language?: LanguageCode): string;
export function translateSeverity(
  first: TranslationDictionary | AlertSeverity | string,
  second?: AlertSeverity | string | LanguageCode,
): string {
  const { t, key } = resolveDictAndKey(first, second);
  if (key in t.enums.severity) {
    return t.enums.severity[key as keyof typeof t.enums.severity];
  }
  return key;
}

export function translatePriority(t: TranslationDictionary, priority: string): string;
export function translatePriority(priority: string, language?: LanguageCode): string;
export function translatePriority(
  first: TranslationDictionary | string,
  second?: string | LanguageCode,
): string {
  const { t, key } = resolveDictAndKey(first, second);
  if (key in t.enums.incidentPriority) {
    return t.enums.incidentPriority[key as keyof typeof t.enums.incidentPriority];
  }
  return key;
}

export function translateStatus(t: TranslationDictionary, status: string): string;
export function translateStatus(status: string, language?: LanguageCode): string;
export function translateStatus(
  first: TranslationDictionary | string,
  second?: string | LanguageCode,
): string {
  const { t, key } = resolveDictAndKey(first, second);
  if (key in t.enums.incidentStatus) {
    return t.enums.incidentStatus[key as keyof typeof t.enums.incidentStatus];
  }
  if (key in t.enums.reportStatus) {
    return t.enums.reportStatus[key as keyof typeof t.enums.reportStatus];
  }
  if (key in t.enums.availability) {
    return t.enums.availability[key as keyof typeof t.enums.availability];
  }
  if (key in t.enums.alertStatus) {
    return t.enums.alertStatus[key as keyof typeof t.enums.alertStatus];
  }
  if (key in t.enums.checkinStatus) {
    return t.enums.checkinStatus[key as keyof typeof t.enums.checkinStatus];
  }
  if (key in t.enums.smsStatus) {
    return t.enums.smsStatus[key as keyof typeof t.enums.smsStatus];
  }
  return key;
}

export function translateCategory(t: TranslationDictionary, category: string): string;
export function translateCategory(category: string, language?: LanguageCode): string;
export function translateCategory(
  first: TranslationDictionary | string,
  second?: string | LanguageCode,
): string {
  const { t, key } = resolveDictAndKey(first, second);
  if (key in t.enums.alertCategory) {
    return t.enums.alertCategory[key as keyof typeof t.enums.alertCategory];
  }
  if (key in t.enums.shelterCategory) {
    return t.enums.shelterCategory[key as keyof typeof t.enums.shelterCategory];
  }
  if (key in t.enums.hazardCategory) {
    return t.enums.hazardCategory[key as keyof typeof t.enums.hazardCategory];
  }
  return key;
}
