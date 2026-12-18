import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Shield } from 'lucide-react';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../context/AuthContext';
import { isValidPhoneInput } from '../lib/rules';
import { ApiError, apiRequest } from '../services/api';

export const RegisterPage: React.FC = () => {
  const { t, language } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const registerFormSchema = useMemo(
    () =>
      z
        .object({
          fullName: z.string().trim().min(2, t.auth.fullNameMinError),
          email: z.string().trim().email(t.auth.validEmailError),
          phone: z
            .string()
            .trim()
            .max(24)
            .refine((val) => isValidPhoneInput(val), { message: t.auth.phoneInvalidError }),
          password: z.string().min(8, t.auth.passwordMinError),
          confirmPassword: z.string().min(8, t.auth.passwordMinError),
          preferredLanguage: z.enum(['en', 'kn', 'hi']),
          city: z.string().trim().optional(),
          address: z.string().trim().optional(),
          privacyConsent: z.boolean().refine((val) => val === true, {
            message: t.auth.privacyConsentError,
          }),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: t.auth.passwordMismatchError,
          path: ['confirmPassword'],
        }),
    [t],
  );

  type RegisterValues = z.infer<typeof registerFormSchema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      phone: '',
      preferredLanguage: language,
      privacyConsent: false,
    },
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: values.fullName,
          email: values.email,
          phone: values.phone || '',
          password: values.password,
          preferredLanguage: values.preferredLanguage,
          city: values.city,
          address: values.address,
          privacyConsent: values.privacyConsent,
        }),
      });
      setSuccessMsg(res.message);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : t.auth.registrationFailedFallback);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-xs font-medium text-slate-600 hover:text-[#0B1F3A]">
            {t.common.backToHome}
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSelector compact />
            <Link to="/login" className="text-xs font-semibold text-teal-800 hover:underline">
              {t.auth.alreadyRegistered}
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B1F3A] text-white shrink-0">
              <Shield className="h-5 w-5 text-teal-400" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-teal-800">{t.institutionName}</p>
              <h1 className="font-display text-xl font-bold text-[#0B1F3A]">
                {t.auth.registerHeading} — {t.brandName}
              </h1>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-600">{t.auth.registerPolicyNote}</p>

          {serverError && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {successMsg && (
            <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>{successMsg}</span>
              </div>
              <Link to="/login" className="mt-2 inline-block font-semibold text-teal-800 underline">
                {t.auth.proceedCitizenLogin}
              </Link>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
                  {t.auth.fullNameLabel}
                </label>
                <input
                  id="reg-name"
                  type="text"
                  {...register('fullName')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.fullName && <p className="mt-1 text-xs text-red-700">{errors.fullName.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700">
                    {t.auth.mobileLabel}
                  </label>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                    {t.auth.mobileUnverifiedBadge}
                  </span>
                </div>
                <input
                  id="reg-phone"
                  type="tel"
                  placeholder="+91 98450 00000"
                  {...register('phone')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <p className="mt-1 text-[11px] text-slate-500">{t.auth.mobileUnverifiedHint}</p>
                {errors.phone && <p className="mt-1 text-xs text-red-700">{errors.phone.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
                  {t.auth.emailLabel} *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  {...register('email')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>}
              </div>

              <div>
                <label htmlFor="reg-lang" className="block text-xs font-semibold text-slate-700">
                  {t.auth.preferredLanguageLabel}
                </label>
                <select
                  id="reg-lang"
                  {...register('preferredLanguage')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="en">English</option>
                  <option value="kn">ಕನ್ನಡ (Kannada)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                  {t.auth.passwordLabel} *
                </label>
                <div className="relative mt-1">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    {...register('password')}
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
                {errors.password && <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700">
                  {t.auth.confirmPasswordLabel}
                </label>
                <input
                  id="reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  {...register('confirmPassword')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-700">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-city" className="block text-xs font-semibold text-slate-700">
                  {t.auth.cityOptionalLabel}
                </label>
                <input
                  id="reg-city"
                  type="text"
                  placeholder="Bengaluru"
                  {...register('city')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="reg-address" className="block text-xs font-semibold text-slate-700">
                  {t.auth.addressOptionalLabel}
                </label>
                <input
                  id="reg-address"
                  type="text"
                  {...register('address')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('privacyConsent')}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span>{t.auth.privacyConsentText}</span>
              </label>
              {errors.privacyConsent && (
                <p className="mt-1 text-xs text-red-700">{errors.privacyConsent.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-[#0B1F3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
            >
              {isSubmitting ? t.auth.creatingAccount : t.auth.createCitizenAccount}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
