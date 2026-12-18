import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Phone, Plus, Trash2, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateStatus } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { EmergencyContact, FamilyMember, SafetyCheckIn } from '../types/domain';

const CONTACTS_CACHE_KEY = 'disasterguard_offline_contacts_v1';

export const FamilySafetyPage: React.FC = () => {
  const { t } = useAuth();
  const [contacts, setContacts] = useState<EmergencyContact[]>(() => {
    try {
      const raw = localStorage.getItem(CONTACTS_CACHE_KEY);
      return raw ? (JSON.parse(raw) as EmergencyContact[]) : [];
    } catch {
      return [];
    }
  });
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [checkIns, setCheckIns] = useState<SafetyCheckIn[]>([]);

  // Check-in form
  const [status, setStatus] = useState<'safe' | 'need_assistance' | 'relocating'>('safe');
  const [message, setMessage] = useState('');
  const [shareLocation, setShareLocation] = useState(false);
  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);

  // Add Contact form
  const [cName, setCName] = useState('');
  const [cRel, setCRel] = useState('');
  const [cPhone, setCPhone] = useState('');

  // Add Family Member form
  const [mName, setMName] = useState('');
  const [mRel, setMRel] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mConsent, setMConsent] = useState(false);

  const loadFamily = useCallback(async () => {
    try {
      const res = await apiRequest<{
        contacts: EmergencyContact[];
        members: FamilyMember[];
        checkIns: SafetyCheckIn[];
      }>('/api/family');
      setContacts(res.contacts);
      setMembers(res.members);
      setCheckIns(res.checkIns);
      try {
        localStorage.setItem(CONTACTS_CACHE_KEY, JSON.stringify(res.contacts));
      } catch {
        // Ignore
      }
    } catch {
      // Retain offline cached contacts
    }
  }, []);

  useEffect(() => {
    void loadFamily();
  }, [loadFamily]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCheckIn(true);
    try {
      let lat: number | null = null;
      let lng: number | null = null;

      if (shareLocation && navigator.geolocation) {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              lat = pos.coords.latitude;
              lng = pos.coords.longitude;
              resolve();
            },
            () => resolve(),
            { timeout: 5000 },
          );
        });
      }

      await apiRequest('/api/family/checkin', {
        method: 'POST',
        body: JSON.stringify({
          status,
          message,
          shareLocation,
          latitude: lat,
          longitude: lng,
        }),
      });
      setMessage('');
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
      await loadFamily();
    } finally {
      setSubmittingCheckIn(false);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/family/contacts', {
      method: 'POST',
      body: JSON.stringify({ name: cName, relationship: cRel, phone: cPhone }),
    });
    setCName('');
    setCRel('');
    setCPhone('');
    await loadFamily();
  };

  const handleDeleteContact = async (id: string) => {
    await apiRequest(`/api/family/contacts/${id}`, { method: 'DELETE' });
    await loadFamily();
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/family/members', {
      method: 'POST',
      body: JSON.stringify({
        displayName: mName,
        relationship: mRel,
        phone: mPhone,
        shareLocationConsent: mConsent,
      }),
    });
    setMName('');
    setMRel('');
    setMPhone('');
    setMConsent(false);
    await loadFamily();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">{t.familyPage.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.familyPage.subtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Check-In Box */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#0B1F3A]">
            {t.familyPage.checkInHeading}
          </h2>
          <form onSubmit={handleCheckIn} className="mt-4 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { val: 'safe', label: t.enums.checkinStatus.safe },
                  { val: 'relocating', label: t.enums.checkinStatus.relocating },
                  { val: 'need_assistance', label: t.enums.checkinStatus.need_assistance },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setStatus(opt.val)}
                  className={`rounded-lg border py-2.5 text-xs font-semibold transition-colors ${
                    status === opt.val
                      ? opt.val === 'safe'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : opt.val === 'need_assistance'
                          ? 'border-red-700 bg-red-50 text-red-900'
                          : 'border-amber-700 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="chk-msg" className="block text-xs font-semibold text-slate-700">
                {t.familyPage.statusNoteLabel}
              </label>
              <input
                id="chk-msg"
                placeholder={t.familyPage.statusNotePlaceholder}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={shareLocation}
                onChange={(e) => setShareLocation(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              <span>{t.familyPage.consentCheckbox}</span>
            </label>

            <button
              type="submit"
              disabled={submittingCheckIn}
              className="w-full rounded-lg bg-[#0F766E] py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {submittingCheckIn ? t.familyPage.recordingBtn : t.familyPage.broadcastBtn}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-4">
            <h3 className="text-xs font-bold text-slate-700">{t.familyPage.recentCheckInsTitle}</h3>
            <ul className="mt-2 space-y-2 text-xs">
              {checkIns.map((c) => (
                <li key={c.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B1F3A]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                      <span>{translateStatus(t, c.status)}</span>
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {new Date(c.checkedInAt).toLocaleString()}
                    </span>
                  </div>
                  {c.message && <p className="mt-1 text-slate-700">{c.message}</p>}
                  {c.locationShared && c.latitude != null && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono text-teal-800 tabular-nums">
                      <MapPin className="h-3 w-3" />
                      <span>
                        {c.latitude.toFixed(4)}, {c.longitude?.toFixed(4)}
                      </span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Emergency Contacts & Trusted Family Members */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-teal-700" />
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                {t.familyPage.contactsTitle}
              </h2>
            </div>

            <ul className="mt-3 divide-y divide-slate-100 text-xs">
              {contacts.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {c.name} <span className="text-slate-500 font-normal">({c.relationship})</span>
                    </div>
                    <div className="font-mono text-slate-600 tabular-nums">{c.phone}</div>
                  </div>
                  <button
                    type="button"
                    aria-label={`${t.common.deleteLabel}: ${c.name}`}
                    onClick={() => void handleDeleteContact(c.id)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddContact} className="mt-4 grid gap-2 sm:grid-cols-3">
              <input
                required
                placeholder={t.familyPage.namePlaceholder}
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                required
                placeholder={t.familyPage.relationshipPlaceholder}
                value={cRel}
                onChange={(e) => setCRel(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1.5">
                <input
                  required
                  placeholder={t.familyPage.phonePlaceholder}
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  aria-label={t.familyPage.contactsTitle}
                  className="rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-white shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-teal-700" />
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                {t.familyPage.trustedGroupTitle}
              </h2>
            </div>

            <ul className="mt-3 divide-y divide-slate-100 text-xs">
              {members.map((m) => (
                <li key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {m.displayName}{' '}
                      <span className="text-slate-500 font-normal">· {m.relationship}</span>
                    </div>
                    <div className="text-slate-500">
                      {m.shareLocationConsent
                        ? t.familyPage.locationConsentGranted
                        : t.familyPage.locationPrivate}
                    </div>
                  </div>
                  <span className="font-medium text-teal-800">
                    {translateStatus(t, m.lastStatus || 'unknown')}
                  </span>
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddMember} className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  required
                  placeholder={t.familyPage.memberNamePlaceholder}
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  required
                  placeholder={t.familyPage.relationshipPlaceholder}
                  value={mRel}
                  onChange={(e) => setMRel(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder={t.familyPage.phoneOptionalPlaceholder}
                  value={mPhone}
                  onChange={(e) => setMPhone(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mConsent}
                    onChange={(e) => setMConsent(e.target.checked)}
                  />
                  <span>{t.familyPage.consentMemberCheckbox}</span>
                </label>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {t.familyPage.addFamilyMemberBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
