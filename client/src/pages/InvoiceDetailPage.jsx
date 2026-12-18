import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { invoicesApi, poApi } from '../api/services';
import { API_ORIGIN, getErrorMessage } from '../api/client';
import { formatCents, formatDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function InvoiceDetailPage() {
  const { id } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [pos, setPos] = useState([]);
  const [selectedPoId, setSelectedPoId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState('');

  const loadDetail = async () => {
    setLoading(true);
    try {
      const [invData, poData] = await Promise.all([
        invoicesApi.get(id),
        poApi.list({ limit: 100 }),
      ]);
      setInvoice(invData.invoice);
      setAuditLogs(invData.auditLogs || []);
      setPos(poData.items || []);
      setSelectedPoId(invData.invoice.purchaseOrderId?._id || '');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleLinkAndReverify = async () => {
    setActing(true);
    setError('');
    try {
      await invoicesApi.update(id, { purchaseOrderId: selectedPoId || null });
      await loadDetail();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleDecision = async (decision) => {
    setActing(true);
    setError('');
    try {
      await invoicesApi.decide(id, { decision, notes });
      setNotes('');
      await loadDetail();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  if (loading) return <div className="text-sm text-slate-500">Loading invoice details...</div>;
  if (!invoice) return <div className="text-sm text-red-600">{error || 'Invoice not found.'}</div>;

  const isFinalized =
    invoice.verificationStatus === 'APPROVED' || invoice.verificationStatus === 'REJECTED';
  const fileSrc = invoice.fileUrl
    ? invoice.fileUrl.startsWith('http')
      ? invoice.fileUrl
      : `${API_ORIGIN}${invoice.fileUrl}`
    : '';
  const isPdf = fileSrc.toLowerCase().endsWith('.pdf');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/invoices"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">
                Invoice {invoice.invoiceNumber || 'UNNUMBERED'}
              </h1>
              <StatusBadge status={invoice.verificationStatus} />
            </div>
            <p className="text-xs text-slate-500">
              Vendor: {invoice.vendorId?.name || 'Unknown'} • AI Confidence:{' '}
              {Math.round((invoice.aiConfidence || 0) * 100)}%
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Document Preview + AI Summary + Discrepancies */}
        <div className="space-y-5 lg:col-span-5">
          {invoice.aiSummary && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                AI Verification Summary
              </div>
              <p className="text-sm text-slate-800">{invoice.aiSummary}</p>
            </div>
          )}

          {/* Discrepancies */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Deterministic Rule Checks ({invoice.discrepancies?.length || 0})
            </h2>
            {invoice.discrepancies?.length ? (
              <div className="space-y-2.5">
                {invoice.discrepancies.map((d, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        {d.type.replace(/_/g, ' ')}
                      </span>
                      <StatusBadge status={d.severity} />
                    </div>
                    <p className="text-slate-600">{d.message}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                No discrepancies detected.
              </div>
            )}
          </div>

          {/* Document Preview */}
          {fileSrc && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Source Document
                </span>
                <a
                  href={fileSrc}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Open full file
                </a>
              </div>
              {isPdf ? (
                <iframe
                  src={fileSrc}
                  title="Invoice PDF"
                  className="h-80 w-full rounded border border-slate-200"
                />
              ) : (
                <img
                  src={fileSrc}
                  alt="Invoice preview"
                  className="max-h-80 w-full rounded border border-slate-200 object-contain"
                />
              )}
            </div>
          )}
        </div>

        {/* Right Column: PO Linking, Line Items, Decision & Audit Trail */}
        <div className="space-y-5 lg:col-span-7">
          {/* Link PO */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Purchase Order Matching</h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                disabled={isFinalized}
                value={selectedPoId}
                onChange={(e) => setSelectedPoId(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              >
                <option value="">No Purchase Order linked</option>
                {pos.map((po) => (
                  <option key={po._id} value={po._id}>
                    {po.poNumber} — {po.vendorId?.name} ({formatCents(po.totalCents)})
                  </option>
                ))}
              </select>
              {!isFinalized && (
                <button
                  onClick={handleLinkAndReverify}
                  disabled={acting}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-4 w-4" />
                  Link & Re-verify
                </button>
              )}
            </div>
          </div>

          {/* Line Items & Totals */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Extracted Line Items</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">SKU</th>
                    <th className="px-4 py-2.5">Description</th>
                    <th className="px-4 py-2.5 text-right">Qty</th>
                    <th className="px-4 py-2.5 text-right">Unit Price</th>
                    <th className="px-4 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(invoice.lineItems || []).map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2.5 text-xs text-slate-500">{item.sku || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-800">{item.description}</td>
                      <td className="px-4 py-2.5 text-right text-slate-700">{item.quantity}</td>
                      <td className="px-4 py-2.5 text-right text-slate-700">
                        {formatCents(item.unitPriceCents, invoice.currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                        {formatCents(item.lineTotalCents, invoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-1 border-t border-slate-200 bg-slate-50 px-5 py-3 text-right text-sm">
              <div className="text-slate-600">
                Subtotal: <span className="font-medium">{formatCents(invoice.subtotalCents)}</span>
              </div>
              <div className="text-slate-600">
                Tax: <span className="font-medium">{formatCents(invoice.taxCents)}</span>
              </div>
              <div className="text-base font-bold text-slate-900">
                Total: {formatCents(invoice.totalCents, invoice.currency)}
              </div>
            </div>
          </div>

          {/* Approval Decision */}
          {!isFinalized ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Reviewer Decision</h2>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add approval notes or mandatory rejection reason..."
                className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  onClick={() => handleDecision('REJECTED')}
                  disabled={acting}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" />
                  Reject Invoice
                </button>
                <button
                  onClick={() => handleDecision('APPROVED')}
                  disabled={acting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve Invoice
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-1 text-sm font-semibold text-slate-900">Final Decision</h2>
              <p className="text-sm text-slate-600">
                Marked <strong>{invoice.verificationStatus}</strong> by{' '}
                {invoice.reviewedBy?.name || 'Reviewer'} on {formatDate(invoice.reviewedAt)}.
              </p>
              {invoice.reviewNotes && (
                <p className="mt-1 text-xs text-slate-500">Notes: {invoice.reviewNotes}</p>
              )}
            </div>
          )}

          {/* Audit Trail */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Audit Trail</h2>
            <div className="space-y-2.5">
              {auditLogs.map((log) => (
                <div key={log._id} className="flex items-start justify-between text-xs">
                  <div>
                    <span className="font-semibold text-slate-800">
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    <span className="text-slate-500">
                      {' '}
                      by {log.performedBy?.name || 'System'}
                    </span>
                  </div>
                  <span className="text-slate-400">{formatDate(log.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
