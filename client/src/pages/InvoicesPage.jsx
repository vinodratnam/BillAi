import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UploadCloud, FileText } from 'lucide-react';
import { invoicesApi, poApi, vendorsApi } from '../api/services';
import { getErrorMessage } from '../api/client';
import { formatCents, formatDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

const STATUS_FILTERS = ['', 'FLAGGED', 'NEEDS_REVIEW', 'VERIFIED', 'APPROVED', 'REJECTED'];

export function InvoicesPage() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [pos, setPos] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showUpload, setShowUpload] = useState(false);
  const [file, setFile] = useState(null);
  const [vendorId, setVendorId] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadInvoices = async (status = statusFilter) => {
    setLoading(true);
    try {
      const data = await invoicesApi.list({
        verificationStatus: status || undefined,
        limit: 50,
      });
      setInvoices(data.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices('');
    Promise.all([vendorsApi.list({ limit: 100 }), poApi.list({ limit: 100 })])
      .then(([v, p]) => {
        setVendors(v.items);
        setPos(p.items);
      })
      .catch(() => {});
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (vendorId) formData.append('vendorId', vendorId);
      if (purchaseOrderId) formData.append('purchaseOrderId', purchaseOrderId);

      const { invoice } = await invoicesApi.upload(formData);
      navigate(`/invoices/${invoice._id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoices</h1>
          <p className="text-sm text-slate-500">
            Upload vendor invoices for AI extraction and deterministic PO verification
          </p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <UploadCloud className="h-4 w-4" />
          Upload Invoice
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showUpload && (
        <form
          onSubmit={handleUpload}
          className="space-y-4 rounded-xl border border-indigo-200 bg-white p-5 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Invoice File (PDF, PNG, JPEG) *
              </label>
              <input
                type="file"
                required
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-indigo-50 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-indigo-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Vendor (optional — auto-matched if blank)
              </label>
              <select
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Auto-detect from invoice</option>
                {vendors.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Purchase Order (optional)
              </label>
              <select
                value={purchaseOrderId}
                onChange={(e) => setPurchaseOrderId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Auto-detect PO #</option>
                {pos.map((po) => (
                  <option key={po._id} value={po._id}>
                    {po.poNumber} ({po.vendorId?.name || 'Vendor'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {uploading ? 'Extracting & Verifying...' : 'Process Invoice'}
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st || 'ALL'}
            onClick={() => {
              setStatusFilter(st);
              loadInvoices(st);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === st
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {st ? st.replace(/_/g, ' ') : 'All'}
          </button>
        ))}
      </div>

      {/* Invoices Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <FileText className="mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-600">No invoices found</p>
            <p className="text-xs text-slate-400">Upload an invoice to start verification.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Invoice #</th>
                  <th className="px-5 py-3 font-medium">Vendor</th>
                  <th className="px-5 py-3 font-medium">Linked PO</th>
                  <th className="px-5 py-3 font-medium">Total</th>
                  <th className="px-5 py-3 font-medium">Discrepancies</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-indigo-600">
                      <Link to={`/invoices/${inv._id}`} className="hover:underline">
                        {inv.invoiceNumber || 'UNNUMBERED'}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{inv.vendorId?.name || '—'}</td>
                    <td className="px-5 py-3 text-slate-600">
                      {inv.purchaseOrderId?.poNumber || '—'}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {formatCents(inv.totalCents, inv.currency)}
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {inv.discrepancies?.length || 0}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={inv.verificationStatus} />
                    </td>
                    <td className="px-5 py-3 text-slate-500">
                      {formatDate(inv.invoiceDate || inv.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
