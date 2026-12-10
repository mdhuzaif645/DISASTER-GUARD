import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../services/api';
import type { AppNotification, NotificationPreferences } from '../types/domain';

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    alertsEnabled: true,
    sosUpdatesEnabled: true,
    reportsEnabled: true,
    familyCheckinsEnabled: true,
    shelterUpdatesEnabled: true,
  });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        notifications: AppNotification[];
        preferences: NotificationPreferences;
      }>('/api/notifications');
      setNotifications(res.notifications);
      setPrefs(res.preferences);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const markRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const togglePref = async (key: keyof NotificationPreferences) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await apiRequest('/api/notifications/preferences', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
            Notifications & Preferences
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            In-app notifications for alerts, SOS updates, report moderation, and family check-ins.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void markAllRead()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
        >
          <CheckCheck className="h-3.5 w-3.5 text-teal-700" />
          <span>Mark All Read</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-3">
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              <Bell className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2">You are caught up — no notifications.</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-4 ${
                  n.isRead ? 'border-slate-200 bg-white' : 'border-teal-300 bg-teal-50/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0B1F3A]">{n.title}</h2>
                    <p className="mt-1 text-xs text-slate-600">{n.body}</p>
                    <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums">
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                      {n.linkPath && (
                        <Link to={n.linkPath} className="font-semibold text-teal-800 hover:underline">
                          Open Page →
                        </Link>
                      )}
                    </div>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => void markRead(n.id)}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 h-fit">
          <h2 className="font-display text-base font-bold text-[#0B1F3A]">
            Notification Preferences
          </h2>
          <div className="mt-4 space-y-3 text-xs">
            {[
              { key: 'alertsEnabled', label: 'Disaster Alerts & Advisories' },
              { key: 'sosUpdatesEnabled', label: 'SOS Assignment & Status Updates' },
              { key: 'reportsEnabled', label: 'Hazard Report Moderation' },
              { key: 'familyCheckinsEnabled', label: 'Family Safety Check-Ins' },
              { key: 'shelterUpdatesEnabled', label: 'Shelter Capacity Updates' },
            ].map((item) => {
              const k = item.key as keyof NotificationPreferences;
              return (
                <label key={k} className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-slate-700">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[k]}
                    onChange={() => void togglePref(k)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700"
                  />
                </label>
              );
            })}
          </div>
          <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            External push notification providers (FCM/SMS) are inactive unless configured by the
            System Administrator.
          </p>
        </div>
      </div>
    </div>
  );
};
