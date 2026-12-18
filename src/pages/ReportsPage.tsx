import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Crosshair, FileText, Upload } from 'lucide-react';
import { StatusText } from '../components/SeverityLabel';
import { useAuth } from '../context/AuthContext';
import { translateCategory } from '../i18n/translations';
import { ApiError, apiRequest } from '../services/api';
import type { CommunityReport, HazardCategory } from '../types/domain';

const HAZARD_CATEGORIES: HazardCategory[] = [
  'Flooded road',
  'Fallen tree',
  'Landslide',
  'Fire',
  'Blocked road',
  'Damaged building',
  'Waterlogging',
  'Infrastructure damage',
  'Other hazard',
];

export const ReportsPage: React.FC = () => {
  const { user, isDemo, t } = useAuth();
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const [category, setCategory] = useState<HazardCategory>('Flooded road');
  const [description, setDescription] = useState('');
  const [locationText, setLocationText] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isCitizen = user?.role === 'citizen';
  const isOfficial = user?.role === 'government_official';

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (isDemo) qs.set('demo', 'true');
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await apiRequest<{ reports: CommunityReport[] }>(`/api/reports?${qs.toString()}`);
      setReports(res.reports);
    } finally {
      setLoading(false);
    }
  }, [isDemo, statusFilter]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleCaptureLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(Number(pos.coords.latitude.toFixed(6)));
      setLongitude(Number(pos.coords.longitude.toFixed(6)));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('description', description);
      fd.append('locationText', locationText);
      if (latitude != null) fd.append('latitude', String(latitude));
      if (longitude != null) fd.append('longitude', String(longitude));
      if (image) fd.append('image', image);

      await apiRequest('/api/reports', { method: 'POST', body: fd, isFormData: true });
      setSuccess(t.reportsPage.submitSuccess);
      setDescription('');
      setLocationText('');
      setImage(null);
      window.dispatchEvent(new Event('disasterguard:notifications-updated'));
      await loadReports();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleModerate = async (
    id: string,
    status: 'Under Review' | 'Verified' | 'Rejected' | 'Resolved',
  ) => {
    await apiRequest(`/api/reports/${id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        moderationNote: `Marked ${status} by Government Official`,
      }),
    });
    window.dispatchEvent(new Event('disasterguard:notifications-updated'));
    await loadReports();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">{t.reportsPage.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.reportsPage.subtitle}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {isCitizen && (
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 h-fit">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {t.reportsPage.submitHeading}
            </h2>

            {error && (
              <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div role="status" className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="rep-cat" className="block text-xs font-semibold text-slate-700">
                  {t.reportsPage.categoryLabel}
                </label>
                <select
                  id="rep-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as HazardCategory)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {HAZARD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{translateCategory(t, c)}</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="rep-loc" className="block text-xs font-semibold text-slate-700">
                    {t.reportsPage.locationLabel}
                  </label>
                  <button
                    type="button"
                    onClick={handleCaptureLocation}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline"
                  >
                    <Crosshair className="h-3 w-3" />
                    <span>{t.reportsPage.useGps}</span>
                  </button>
                </div>
                <input
                  id="rep-loc"
                  required
                  minLength={3}
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {latitude != null && (
                  <p className="mt-1 text-[11px] font-mono text-teal-800 tabular-nums">
                    GPS: {latitude}, {longitude}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="rep-desc" className="block text-xs font-semibold text-slate-700">
                  {t.reportsPage.descriptionLabel}
                </label>
                <textarea
                  id="rep-desc"
                  required
                  minLength={8}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{image ? image.name : t.reportsPage.optionalImage}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setImage(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#0B1F3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132F54] disabled:opacity-60"
              >
                {submitting ? t.common.submitting : t.reportsPage.submitBtn}
              </button>
            </form>
          </div>
        )}

        <div className={`${isCitizen ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {isOfficial
                ? t.reportsPage.moderationQueueTitle
                : t.reportsPage.communityReportsTitle}
            </h2>
            <select
              aria-label={t.common.status}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="all">{t.officialDashboard.allStatuses}</option>
              <option value="Submitted">{t.enums.reportStatus.Submitted}</option>
              <option value="Under Review">{t.enums.reportStatus['Under Review']}</option>
              <option value="Verified">{t.enums.reportStatus.Verified}</option>
              <option value="Rejected">{t.enums.reportStatus.Rejected}</option>
              <option value="Resolved">{t.enums.reportStatus.Resolved}</option>
            </select>
          </div>

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              {t.common.loading}
            </div>
          ) : reports.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              <FileText className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2">{t.reportsPage.noReportsMatch}</p>
            </div>
          ) : (
            reports.map((rep) => (
              <article key={rep.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0B1F3A]">
                      {translateCategory(t, rep.category)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <StatusText status={rep.status} />
                  </div>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {new Date(rep.createdAt).toLocaleString()}
                  </span>
                </div>

                <p className="mt-2 text-xs font-medium text-slate-700">
                  {t.common.location}: {rep.locationText}
                </p>
                <p className="mt-1.5 text-sm text-slate-700">{rep.description}</p>
                {rep.moderationNote && (
                  <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    {t.reportsPage.officialNotePrefix}: {rep.moderationNote}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{rep.reporterLabel}</span>
                  {isOfficial && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleModerate(rep.id, 'Verified')}
                        className="rounded-md bg-[#0F766E] px-2.5 py-1 font-medium text-white hover:bg-teal-800"
                      >
                        {t.reportsPage.verifyBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerate(rep.id, 'Under Review')}
                        className="rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700"
                      >
                        {t.reportsPage.underReviewBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerate(rep.id, 'Rejected')}
                        className="rounded-md border border-red-300 px-2.5 py-1 font-medium text-red-700"
                      >
                        {t.reportsPage.rejectBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerate(rep.id, 'Resolved')}
                        className="rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700"
                      >
                        {t.reportsPage.resolveBtn}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
