import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, Shield } from 'lucide-react';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/api';

export const AdminSetupPage: React.FC = () => {
  const { t } = useAuth();
  const [status, setStatus] = useState<{
    supabaseConfigured: boolean;
    adminExists: boolean;
    bootstrapSecretConfigured: boolean;
  } | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{
      supabaseConfigured: boolean;
      adminExists: boolean;
      bootstrapSecretConfigured: boolean;
    }>('/api/auth/bootstrap-status')
      .then(setStatus)
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, bootstrapSecret }),
      });
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to provision initial admin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-lg space-y-4">
        <div className="flex justify-end">
          <LanguageSelector compact />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B1F3A] text-white">
              <Shield className="h-5 w-5 text-teal-400" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-teal-800">{t.institutionName}</p>
              <h1 className="font-display text-lg font-bold text-[#0B1F3A]">
                {t.auth.adminSetupTitle}
              </h1>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-600">{t.auth.adminSetupDesc}</p>

          {status?.adminExists && (
            <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <div className="flex items-center gap-2 font-semibold">
                <Lock className="h-4 w-4" />
                <span>{t.auth.adminAlreadyExistsTitle}</span>
              </div>
              <p className="mt-1">{t.auth.adminAlreadyExistsDesc}</p>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>{success}</span>
              </div>
              <Link to="/login" className="mt-2 inline-block font-semibold text-teal-800 underline">
                {t.auth.proceedAdminLogin}
              </Link>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-name" className="block text-xs font-semibold text-slate-700">
                {t.auth.adminFullNameLabel}
              </label>
              <input
                id="admin-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700">
                {t.auth.adminEmailLabel}
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-pass" className="block text-xs font-semibold text-slate-700">
                {t.auth.adminPassLabel}
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-secret" className="block text-xs font-semibold text-slate-700">
                {t.auth.adminSecretLabel}
              </label>
              <input
                id="admin-secret"
                type="password"
                required
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || status?.adminExists}
              className="w-full rounded-lg bg-[#0B1F3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
            >
              {submitting ? t.auth.claimingAdmin : t.auth.claimAdminBtn}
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
