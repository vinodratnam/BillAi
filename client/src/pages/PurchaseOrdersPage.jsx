import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { poApi, vendorsApi } from '../api/services';
import { getErrorMessage } from '../api/client';
import { dollarsToCents, formatCents, formatDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function PurchaseOrdersPage() {
  const [pos, setPos] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    poNumber: '',
    vendorId: '',
    taxDollars: '0',
    lineItems: [{ sku: '', description: '', quantity: 1, unitPriceDollars: '' }],
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [poData, vendorData] = await Promise.all([
        poApi.list({ limit: 50 }),
        vendorsApi.list({ limit: 100 }),
      ]);
      setPos(poData.items);
      setVendors(vendorData.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const addLineItem = () => {
    setForm({
      ...form,
      lineItems: [...form.lineItems, { sku: '', description: '', quantity: 1, unitPriceDollars: '' }],
    });
  };

  const removeLineItem = (idx) => {
    if (form.lineItems.length <= 1) return;
    setForm({
      ...form,
      lineItems: form.lineItems.filter((_, i) => i !== idx),
    });
  };

  const updateLineItem = (idx, field, value) => {
    const next = form.lineItems.map((item, i) => (i === idx ? { ...item, [field]: value } : item));
    setForm({ ...form, lineItems: next });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await poApi.create({
        poNumber: form.poNumber,
        vendorId: form.vendorId,
        taxCents: dollarsToCents(form.taxDollars),
        lineItems: form.lineItems.map((item) => ({
          sku: item.sku,
          description: item.description,
          quantity: Number(item.quantity),
          unitPriceCents: dollarsToCents(item.unitPriceDollars),
        })),
      });
      setShowForm(false);
      setForm({
        poNumber: '',
        vendorId: '',
        taxDollars: '0',
        lineItems: [{ sku: '', description: '', quantity: 1, unitPriceDollars: '' }],
      });
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Purchase Orders</h1>
          <p className="text-sm text-slate-500">Baseline POs used for deterministic invoice matching</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Purchase Order
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">PO Number *</label>
              <input
                required
                value={form.poNumber}
                onChange={(e) => setForm({ ...form, poNumber: e.target.value })}
                placeholder="PO-2026-001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Vendor *</label>
              <select
                required
                value={form.vendorId}
                onChange={(e) => setForm({ ...form, vendorId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select vendor...</option>
                {vendors.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tax ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.taxDollars}
                onChange={(e) => setForm({ ...form, taxDollars: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Line Items
              </span>
              <button
                type="button"
                onClick={addLineItem}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                + Add Line Item
              </button>
            </div>

            {form.lineItems.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  placeholder="SKU"
                  value={item.sku}
                  onChange={(e) => updateLineItem(idx, 'sku', e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Description *"
                  value={item.description}
                  onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                  className="col-span-5 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) => updateLineItem(idx, 'quantity', e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Unit $"
                  value={item.unitPriceDollars}
                  onChange={(e) => updateLineItem(idx, 'unitPriceDollars', e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeLineItem(idx)}
                  className="col-span-1 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Creating...' : 'Create PO'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading purchase orders...</div>
        ) : pos.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No purchase orders yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">PO Number</th>
                  <th className="px-5 py-3 font-medium">Vendor</th>
                  <th className="px-5 py-3 font-medium">Items</th>
                  <th className="px-5 py-3 font-medium">Total</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pos.map((po) => (
                  <tr key={po._id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-slate-900">{po.poNumber}</td>
                    <td className="px-5 py-3 text-slate-700">{po.vendorId?.name || '—'}</td>
                    <td className="px-5 py-3 text-slate-600">{po.lineItems?.length || 0}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {formatCents(po.totalCents, po.currency)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={po.status} />
                    </td>
                    <td className="px-5 py-3 text-slate-500">{formatDate(po.issuedAt)}</td>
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
