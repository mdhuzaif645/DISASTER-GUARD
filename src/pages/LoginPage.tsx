import React, { useEffect, useState } from 'react';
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

const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberEmail: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

const PORTAL_ROLES: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: 'citizen',
    title: 'Citizen Login',
    subtitle: 'Alerts, SOS requests, shelters, reports & family safety',
    icon: Users,
  },
  {
    role: 'emergency_responder',
    title: 'Emergency Responder Login',
    subtitle: 'Assigned dispatches, status updates & field response',
    icon: Siren,
  },
  {
    role: 'government_official',
    title: 'Government Official Login',
    subtitle: 'Official alerts, incident coordination & report verification',
    icon: UserCheck,
  },
  {
    role: 'system_administrator',
    title: 'System Administrator Login',
    subtitle: 'User provisioning, roles, integrations & audit logs',
    icon: Lock,
  },
];

const REMEMBER_EMAIL_KEY = 'disasterguard_remember_email';

export const LoginPage: React.FC = () => {
  const { t, health, loginWithSupabase, enterDemoMode } = useAuth();
  const navigate = useNavigate();

  const [selectedPortalRole, setSelectedPortalRole] = useState<UserRole>('citizen');
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);
  const [bootstrapNeeded, setBootstrapNeeded] = useState(false);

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
        setServerError('Unable to sign in. Please try again.');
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
      setServerError(err instanceof Error ? err.message : 'Unable to launch demo session.');
    } finally {
      setDemoLoadingRole(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <OfflineBanner />

      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="text-xs font-medium text-slate-600 hover:text-[#0B1F3A]">
          ← Back to DisasterGuard Home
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
              <p className="font-medium text-white">Role-Verified Portal Sign In</p>
              <p className="mt-0.5 text-slate-400">
                {health?.supabaseConnected
                  ? 'Live Supabase Authentication Connected'
                  : health?.supabaseConfigured
                    ? 'Supabase Keys Configured · Database Setup Check Required'
                    : 'Demo Mode Ready · Supabase Secrets Pending'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Portal Selector + Login Form */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              1. Select Intended Login Portal
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Selecting a portal indicates your intended workspace only. The backend verifies your
              assigned database role and denies mismatched logins.
            </p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Login Portal Role">
              {PORTAL_ROLES.map((item) => {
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
                2. Sign In Credentials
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
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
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
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-teal-800 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    {...register('password')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                  <span>Remember my email on this device</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-[#0B1F3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60 transition-colors"
              >
                {isSubmitting
                  ? 'Verifying credentials...'
                  : `Sign In to ${PORTAL_ROLES.find((r) => r.role === selectedPortalRole)?.title}`}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-200 pt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                New citizen resident?{' '}
                <Link to="/register" className="font-semibold text-teal-800 hover:underline">
                  Create Citizen Account
                </Link>
              </span>
              {bootstrapNeeded && (
                <Link to="/admin-setup" className="font-semibold text-[#0B1F3A] hover:underline">
                  Initial Administrator Setup →
                </Link>
              )}
            </div>
          </div>

          {/* College Presentation Demo Mode Launcher */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
                <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0" aria-hidden="true" />
                <span>College Presentation Demo Mode (Isolated Simulation)</span>
              </div>
              <h2 className="mt-2 font-display text-lg font-bold text-slate-900">
                Explore All 4 Roles Without Production Credentials
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                Use Demo Mode to demonstrate Citizen, Responder, Government Official, and System
                Administrator workflows for {t.institutionName}. Demo data is strictly separated
                from live Supabase records and never transmits real emergency dispatches.
              </p>

              <div className="mt-4 space-y-2.5">
                {PORTAL_ROLES.map((item) => (
                  <button
                    key={`demo-${item.role}`}
                    type="button"
                    disabled={demoLoadingRole !== null}
                    onClick={() => void handleEnterDemo(item.role)}
                    className="flex w-full items-center justify-between rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-left text-xs font-semibold text-slate-900 hover:bg-amber-50 disabled:opacity-60 transition-colors"
                  >
                    <span>
                      Enter Demo as {item.title.replace(' Login', '')}
                    </span>
                    <Play className="h-3.5 w-3.5 text-amber-800 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 space-y-2">
              <p className="font-semibold text-slate-900">Account Provisioning Policy</p>
              <p>
                Only Citizen accounts can self-register publicly. Emergency Responders, Government
                Officials, and System Administrators are provisioned strictly by an authorized System
                Administrator.
              </p>
              {health?.supabaseConnected ? (
                <p className="pt-1 text-emerald-800 font-medium">
                  Live database status: Connected to Supabase PostgreSQL &amp; Auth.
                </p>
              ) : health?.supabaseConfigured ? (
                <p className="pt-1 text-amber-900 font-medium">
                  Live database status: Supabase keys are configured, but the database check failed
                  {health.supabaseError ? ` (${health.supabaseError})` : ''}. Ensure{' '}
                  <span className="font-mono">supabase/migrations/001_initial_schema.sql</span> and{' '}
                  <span className="font-mono">002_rls_policies.sql</span> have been executed in your
                  Supabase SQL Editor and verify your project URL/keys.
                </p>
              ) : (
                <p className="pt-1 text-amber-900 font-medium">
                  Live database status: Supabase environment keys are not configured yet. Configure{' '}
                  <span className="font-mono">SUPABASE_URL</span>,{' '}
                  <span className="font-mono">SUPABASE_ANON_KEY</span>, and{' '}
                  <span className="font-mono">SUPABASE_SERVICE_ROLE_KEY</span> to enable live login.
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
