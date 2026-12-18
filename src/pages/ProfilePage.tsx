import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateRole } from '../i18n/translations';
import { isValidPhoneInput } from '../lib/rules';
import { ApiError, apiRequest } from '../services/api';
import type { LanguageCode } from '../types/domain';

export const ProfilePage: React.FC = () => {
  const { user, isDemo, language, t, refreshUser, setLanguage } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || '');
  const [address, setAddress] = useState(user?.address || '');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    user?.preferredLanguage || language || 'en',
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);
  const [passError, setPassError] = useState<string | null>(null);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setSaved(false);
    if (fullName.trim().length < 2) {
      setProfileError(t.auth.fullNameMinError);
      return;
    }
    if (!isValidPhoneInput(phone)) {
      setProfileError(t.auth.phoneInvalidError);
      return;
    }

    setSaving(true);
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          city: city.trim(),
          address: address.trim(),
          preferredLanguage,
        }),
      });
      setLanguage(preferredLanguage);
      await refreshUser();
      setSaved(true);
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : t.auth.registrationFailedFallback);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);
    if (newPassword.length < 8) {
      setPassError(t.auth.passwordMinError);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPassError(t.auth.passwordMismatchError);
      return;
    }
    setChangingPass(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPassSuccess(t.profilePage.passwordUpdatedBanner);
    } catch (err) {
      setPassError(err instanceof ApiError ? err.message : t.auth.resetUnableFallback);
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">{t.profilePage.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.profilePage.subtitle}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-[#0B1F3A]">
            <User className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#0B1F3A]">{user.email}</div>
            <div className="text-xs font-medium text-teal-800">
              {translateRole(user.role, language)}
            </div>
          </div>
        </div>

        {profileError && (
          <div role="alert" className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
            <AlertCircle className="h-4 w-4 text-red-700 shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        {saved && (
          <div role="status" className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>{t.profilePage.updatedBanner}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700">
                {t.profilePage.fullNameLabel}
              </label>
              <input
                id="prof-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700">
                  {t.profilePage.mobileLabel}
                </label>
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                  {t.profilePage.mobileUnverifiedTag}
                </span>
              </div>
              <input
                id="prof-phone"
                type="tel"
                placeholder="+91 98450 00000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-[11px] text-slate-500">{t.profilePage.mobileNoOtpNote}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-city" className="block text-xs font-semibold text-slate-700">
                {t.profilePage.cityLabel}
              </label>
              <input
                id="prof-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-lang" className="block text-xs font-semibold text-slate-700">
                {t.profilePage.preferredLangLabel}
              </label>
              <select
                id="prof-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prof-addr" className="block text-xs font-semibold text-slate-700">
              {t.profilePage.addressLabel}
            </label>
            <input
              id="prof-addr"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0B1F3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
          >
            {saving ? t.common.saving : t.profilePage.saveProfileBtn}
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <KeyRound className="h-4 w-4 text-teal-700" />
          <h2 className="font-display text-base font-bold text-[#0B1F3A]">
            {t.profilePage.passwordSectionTitle}
          </h2>
        </div>
        <p className="mt-2 text-xs text-slate-600">{t.profilePage.passwordSectionDesc}</p>

        {isDemo ? (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            {t.profilePage.demoPasswordNote}
          </p>
        ) : (
          <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
            {passError && (
              <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                <AlertCircle className="h-4 w-4 text-red-700 shrink-0" />
                <span>{passError}</span>
              </div>
            )}
            {passSuccess && (
              <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>{passSuccess}</span>
              </div>
            )}
            <div>
              <label htmlFor="cur-pass" className="block text-xs font-semibold text-slate-700">
                {t.profilePage.currentPasswordLabel}
              </label>
              <input
                id="cur-pass"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="new-pass" className="block text-xs font-semibold text-slate-700">
                  {t.profilePage.newPasswordLabel}
                </label>
                <input
                  id="new-pass"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="confirm-new-pass" className="block text-xs font-semibold text-slate-700">
                  {t.auth.confirmNewPasswordLabel}
                </label>
                <input
                  id="confirm-new-pass"
                  type="password"
                  required
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={changingPass}
              className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
            >
              {changingPass ? t.auth.updatingPassword : t.profilePage.updatePasswordBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
