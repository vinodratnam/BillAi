import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardList, FileText, ArrowRight } from 'lucide-react';
import { analyticsApi } from '../api/services';
import { getErrorMessage } from '../api/client';
import { formatCents, formatDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    analyticsApi
      .summary()
      .then(setSummary)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-sm text-slate-500">Loading dashboard metrics...</div>;
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const flagged = summary?.byStatus?.FLAGGED || { count: 0, totalCents: 0 };
  const verified = summary?.byStatus?.VERIFIED || { count: 0, totalCents: 0 };
  const approved = summary?.byStatus?.APPROVED || { count: 0, totalCents: 0 };

  const cards = [
    {
      label: 'Total Invoices',
      value: summary?.totalInvoices ?? 0,
      sub: 'Processed documents',
      icon: FileText,
      color: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'Flagged Discrepancies',
      value: flagged.count,
      sub: `${formatCents(flagged.totalCents)} at risk`,
      icon: AlertTriangle,
      color: 'text-red-600 bg-red-50',
    },
    {
      label: 'Ready / Approved',
      value: verified.count + approved.count,
      sub: `${formatCents(verified.totalCents + approved.totalCents)} clean`,
      icon: CheckCircle2,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Open Purchase Orders',
      value: summary?.openPoCount ?? 0,
      sub: 'Active POs awaiting billing',
      icon: ClipboardList,
      color: 'text-amber-600 bg-amber-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Finance Overview</h1>
          <p className="text-sm text-slate-500">
            Automated invoice verification and discrepancy monitoring
          </p>
        </div>
        <Link
          to="/invoices"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Upload Invoice
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{card.label}</span>
              <div className={`rounded-lg p-2 ${card.color}`}>
                <card.icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
            <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Recent Flagged Invoices */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Invoices Requiring Attention
          </h2>
          <Link to="/invoices" className="text-xs font-semibold text-indigo-600 hover:underline">
            View all invoices
          </Link>
        </div>

        {summary?.recentFlagged?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Invoice #</th>
                  <th className="px-5 py-3 font-medium">Vendor</th>
                  <th className="px-5 py-3 font-medium">Total</th>
                  <th className="px-5 py-3 font-medium">Issues</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {summary.recentFlagged.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-indigo-600">
                      <Link to={`/invoices/${inv._id}`} className="hover:underline">
                        {inv.invoiceNumber || 'UNNUMBERED'}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{inv.vendorId?.name || '—'}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {formatCents(inv.totalCents)}
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {inv.discrepancies?.length || 0} issue(s)
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={inv.verificationStatus} />
                    </td>
                    <td className="px-5 py-3 text-slate-500">{formatDate(inv.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-slate-500">
            No flagged or pending-review invoices right now.
          </div>
        )}
      </div>
    </div>
  );
}
