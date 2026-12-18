import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Shield } from 'lucide-react';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/api';

function extractRecoveryTokenFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
  const hashParams = new URLSearchParams(hash);
  const queryParams = new URLSearchParams(window.location.search);
  return hashParams.get('access_token') || queryParams.get('access_token') || '';
}

export const ResetPasswordPage: React.FC = () => {
  const { t } = useAuth();
  const recoveryToken = useMemo(() => extractRecoveryTokenFromUrl(), []);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!recoveryToken) {
      setError(t.auth.resetMissingToken);
      return;
    }
    if (newPassword.length < 8) {
      setError(t.auth.passwordMinError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.auth.passwordMismatchError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          accessToken: recoveryToken,
          newPassword,
        }),
      });
      setSuccess(res.message || t.auth.resetSuccessMsg);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.auth.resetUnableFallback);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-md space-y-4">
        <div className="flex justify-end">
          <LanguageSelector compact />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1F3A] text-white">
              <Shield className="h-5 w-5 text-teal-400" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-teal-800">{t.institutionName}</p>
              <h1 className="font-display text-lg font-bold text-[#0B1F3A]">{t.auth.resetTitle}</h1>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-600">{t.auth.resetDesc}</p>

          {!recoveryToken && !success && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <AlertCircle className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
              <span>{t.auth.resetMissingToken}</span>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div role="status" className="mt-4 space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
              <div className="flex items-start gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
              <Link to="/login" className="inline-block font-semibold text-teal-800 underline">
                {t.common.returnToLogin}
              </Link>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="recovery-new-pass" className="block text-xs font-semibold text-slate-700">
                {t.auth.newPasswordLabel}
              </label>
              <div className="relative mt-1">
                <input
                  id="recovery-new-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-9 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="recovery-confirm-pass" className="block text-xs font-semibold text-slate-700">
                {t.auth.confirmNewPasswordLabel}
              </label>
              <input
                id="recovery-confirm-pass"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !recoveryToken}
              className="w-full rounded-lg bg-[#0B1F3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
            >
              {submitting ? t.auth.updatingPassword : t.auth.updatePasswordBtn}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link to="/login" className="text-xs font-medium text-teal-800 hover:underline">
              {t.common.returnToLogin}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
