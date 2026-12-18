import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Play,
  Shield,
  ShieldAlert,
  Siren,
  UserCheck,
  Users,
} from 'lucide-react';
import { LanguageSelector } from '../components/LanguageSelector';
import { OfflineBanner } from '../components/OfflineBanner';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/api';
import type { UserRole } from '../types/domain';

const REMEMBER_EMAIL_KEY = 'disasterguard_remember_email';

export const LoginPage: React.FC = () => {
  const { t, health, loginWithSupabase, enterDemoMode } = useAuth();
  const navigate = useNavigate();

  const [selectedPortalRole, setSelectedPortalRole] = useState<UserRole>('citizen');
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);
  const [bootstrapNeeded, setBootstrapNeeded] = useState(false);

  const loginFormSchema = useMemo(
    () =>
      z.object({
        email: z.string().trim().email(t.auth.validEmailError),
        password: z.string().min(1, t.auth.passwordRequiredError),
        rememberEmail: z.boolean().optional(),
      }),
    [t],
  );

  type LoginFormValues = z.infer<typeof loginFormSchema>;

  const portalRoles: Array<{
    role: UserRole;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = useMemo(
    () => [
      {
        role: 'citizen',
        title: t.auth.portalCitizenTitle,
        subtitle: t.auth.portalCitizenSub,
        icon: Users,
      },
      {
        role: 'emergency_responder',
        title: t.auth.portalResponderTitle,
        subtitle: t.auth.portalResponderSub,
        icon: Siren,
      },
      {
        role: 'government_official',
        title: t.auth.portalOfficialTitle,
        subtitle: t.auth.portalOfficialSub,
        icon: UserCheck,
      },
      {
        role: 'system_administrator',
        title: t.auth.portalAdminTitle,
        subtitle: t.auth.portalAdminSub,
        icon: Lock,
      },
    ],
    [t],
  );

  // Redirect to /reset-password if Supabase lands on /login with a recovery hash
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      navigate(`/reset-password${window.location.hash}`, { replace: true });
    }
  }, [navigate]);

  const savedEmail =
    typeof localStorage !== 'undefined' ? localStorage.getItem(REMEMBER_EMAIL_KEY) || '' : '';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: savedEmail,
      password: '',
      rememberEmail: Boolean(savedEmail),
    },
  });

  useEffect(() => {
    apiRequest<{ supabaseConfigured: boolean; adminExists: boolean }>('/api/auth/bootstrap-status')
      .then((res) => {
        if (res.supabaseConfigured && !res.adminExists) {
          setBootstrapNeeded(true);
        }
      })
      .catch(() => {});
  }, []);

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      if (values.rememberEmail) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, values.email);
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
      const { redirectTo } = await loginWithSupabase({
        email: values.email,
        password: values.password,
        selectedPortalRole,
      });
      navigate(redirectTo);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError(t.auth.loginFailedFallback);
      }
    }
  };

  const handleEnterDemo = async (role: UserRole) => {
    setServerError(null);
    setDemoLoadingRole(role);
    try {
      const { redirectTo } = await enterDemoMode(role);
      navigate(redirectTo);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : t.auth.demoLaunchError);
    } finally {
      setDemoLoadingRole(null);
    }
  };

  const activePortalTitle =
    portalRoles.find((r) => r.role === selectedPortalRole)?.title || t.auth.portalCitizenTitle;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <OfflineBanner />

      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="text-xs font-medium text-slate-600 hover:text-[#0B1F3A]">
          {t.common.backToHome}
        </Link>
        <LanguageSelector compact />
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-2 sm:px-6">
        {/* Upper Institutional & Application Branding Area */}
        <div className="mb-8 rounded-xl border border-slate-200 bg-[#0B1F3A] px-6 py-7 text-white">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 border border-white/15 shrink-0">
                <Shield className="h-6 w-6 text-teal-400" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wide text-teal-300">
                  {t.institutionName}
                </p>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {t.brandName}
                </h1>
                <p className="mt-1 text-sm text-slate-300">{t.brandSubtitle}</p>
              </div>
            </div>
            <div className="text-xs text-slate-300 sm:text-right">
              <p className="font-medium text-white">{t.auth.roleVerifiedSignIn}</p>
              <p className="mt-0.5 text-slate-400">
                {!health
                  ? t.auth.checkingLiveDb
                  : health.supabaseConnected
                    ? t.auth.supabaseConnected
                    : health.supabaseConfigured
                      ? t.auth.supabaseConfigCheck
                      : t.auth.demoReadyPendingSecrets}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Portal Selector + Login Form */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              {t.auth.selectPortalHeading}
            </h2>
            <p className="mt-1 text-xs text-slate-600">{t.auth.selectPortalDesc}</p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label={t.auth.selectPortalHeading}>
              {portalRoles.map((item) => {
                const Icon = item.icon;
                const active = selectedPortalRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setSelectedPortalRole(item.role);
                      setServerError(null);
                    }}
                    className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[#0B1F3A] bg-slate-50 ring-1 ring-[#0B1F3A]'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-[#0F766E]' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                {t.auth.credentialsHeading}
              </h2>

              {serverError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
                >
                  <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
                  {t.auth.emailLabel}
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder={t.auth.emailPlaceholder}
                  {...register('email')}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                    {t.auth.passwordLabel}
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-teal-800 hover:underline"
                  >
                    {t.auth.forgotPassword}
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={t.auth.passwordPlaceholder}
                    {...register('password')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register('rememberEmail')}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700"
                  />
                  <span>{t.auth.rememberEmail}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-[#0B1F3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60 transition-colors"
              >
                {isSubmitting ? t.auth.signingIn : `${t.auth.signInToPortal}: ${activePortalTitle}`}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-200 pt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {t.auth.newCitizenPrompt}{' '}
                <Link to="/register" className="font-semibold text-teal-800 hover:underline">
                  {t.auth.createCitizenAccount}
                </Link>
              </span>
              {bootstrapNeeded && (
                <Link to="/admin-setup" className="font-semibold text-[#0B1F3A] hover:underline">
                  {t.auth.initialAdminSetup}
                </Link>
              )}
            </div>
          </div>

          {/* College Presentation Demo Mode Launcher */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
                <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0" aria-hidden="true" />
                <span>{t.auth.demoCardTag}</span>
              </div>
              <h2 className="mt-2 font-display text-lg font-bold text-slate-900">
                {t.auth.demoCardHeading}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                {t.auth.demoCardDesc}
              </p>

              <div className="mt-4 space-y-2.5">
                {portalRoles.map((item) => (
                  <button
                    key={`demo-${item.role}`}
                    type="button"
                    disabled={demoLoadingRole !== null}
                    onClick={() => void handleEnterDemo(item.role)}
                    className="flex w-full items-center justify-between rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-left text-xs font-semibold text-slate-900 hover:bg-amber-50 disabled:opacity-60 transition-colors"
                  >
                    <span>
                      {t.auth.enterDemoAs}: {t.roles[item.role]}
                    </span>
                    <Play className="h-3.5 w-3.5 text-amber-800 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 space-y-2">
              <p className="font-semibold text-slate-900">{t.auth.policyTitle}</p>
              <p>{t.auth.policyDesc}</p>
              {!health ? (
                <p className="pt-1 text-slate-600 font-medium">{t.auth.dbChecking}</p>
              ) : health.supabaseConnected ? (
                <p className="pt-1 text-emerald-800 font-medium">{t.auth.dbConnected}</p>
              ) : health.supabaseConfigured ? (
                <p className="pt-1 text-amber-900 font-medium">
                  {t.auth.dbCheckFailed}
                  {health.supabaseError ? ` (${health.supabaseError})` : ''}
                </p>
              ) : (
                <p className="pt-1 text-amber-900 font-medium">{t.auth.dbNotConfigured}</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
