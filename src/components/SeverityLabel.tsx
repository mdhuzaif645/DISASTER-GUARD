import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateSeverity, translateStatus } from '../i18n/translations';
import type { AlertSeverity, IncidentStatus, ReportStatus } from '../types/domain';

export const SeverityText: React.FC<{ severity: AlertSeverity }> = ({ severity }) => {
  const { language } = useAuth();
  const label = translateSeverity(severity, language);

  switch (severity) {
    case 'Critical':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'Warning':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'Watch':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'Advisory':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
  }
};

export const StatusText: React.FC<{ status: IncidentStatus | ReportStatus | string }> = ({ status }) => {
  const { language } = useAuth();
  const label = translateStatus(status, language);
  const isPositive =
    status === 'Resolved' ||
    status === 'Verified' ||
    status === 'Open' ||
    status === 'delivered' ||
    status === 'safe';
  const isDanger =
    status === 'Critical' ||
    status === 'Rejected' ||
    status === 'Full' ||
    status === 'Cancelled' ||
    status === 'failed' ||
    status === 'need_assistance';
  const isWarning =
    status === 'Submitted' ||
    status === 'Under Review' ||
    status === 'Limited' ||
    status === 'pending' ||
    status === 'queued' ||
    status === 'relocating';

  if (isPositive) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (isDanger) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (isWarning) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
