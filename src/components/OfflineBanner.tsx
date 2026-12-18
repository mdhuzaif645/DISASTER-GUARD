import React from 'react';
import { WifiOff, PhoneCall } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { t, health } = useAuth();

  if (isOnline) return null;

  const primaryHelpline = health?.emergencyHelplines.primary || '112';
  const disasterHelpline = health?.emergencyHelplines.disaster || '1078';

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium">
          <WifiOff className="h-4 w-4 text-amber-800 shrink-0" aria-hidden="true" />
          <span>{t.offlineBanner}</span>
        </div>
        <div className="flex items-center gap-3 font-mono tabular-nums text-amber-900">
          <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.common.emergencyShort}: {primaryHelpline} · {t.common.disasterShort}: {disasterHelpline}</span>
        </div>
      </div>
    </div>
  );
};
