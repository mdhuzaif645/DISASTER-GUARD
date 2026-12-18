import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Shield } from 'lucide-react';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/api';

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentMessage(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSentMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.auth.resetUnableFallback);
    } finally {
      setLoading(false);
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
              <h1 className="font-display text-lg font-bold text-[#0B1F3A]">{t.auth.forgotTitle}</h1>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-600">{t.auth.forgotDesc}</p>

          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {sentMessage && (
            <div role="status" className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>{sentMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700">
                {t.auth.emailLabel}
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#0B1F3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
            >
              {loading ? t.auth.sendingResetLink : t.auth.sendResetLink}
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
