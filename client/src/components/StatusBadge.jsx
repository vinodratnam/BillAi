const STATUS_STYLES = {
  VERIFIED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  APPROVED: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  FLAGGED: 'bg-red-50 text-red-700 ring-red-600/20',
  NEEDS_REVIEW: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  REJECTED: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  PENDING: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  OPEN: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  PARTIALLY_BILLED: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  CLOSED: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  CANCELLED: 'bg-red-50 text-red-700 ring-red-600/20',
  CRITICAL: 'bg-red-50 text-red-700 ring-red-600/20',
  WARNING: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  INFO: 'bg-blue-50 text-blue-700 ring-blue-600/20',
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {String(status || 'UNKNOWN').replace(/_/g, ' ')}
    </span>
  );
}
