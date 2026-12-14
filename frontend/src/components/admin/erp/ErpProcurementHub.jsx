import { useState } from 'react';
import { getBrowserAuthClient } from '../../../lib/supabase';

const sb = getBrowserAuthClient();

export default function ErpProcurementHub({
  initialSuppliers = [],
  initialPurchaseOrders = [],
  products = [],
  canAccess = true,
}) {
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [pos, setPos] = useState(initialPurchaseOrders);

  const [supName, setSupName] = useState('');
  const [supLocation, setSupLocation] = useState('');
  const [supPhone, setSupPhone] = useState('');

  const [poSupplierId, setPoSupplierId] = useState(initialSuppliers[0]?.id || '');
  const [poNumber, setPoNumber] = useState(`PO-${Date.now().toString().slice(-6)}`);
  const [poProductId, setPoProductId] = useState(products[0]?.id || '');
  const [poQty, setPoQty] = useState(10);
  const [poUnitCost, setPoUnitCost] = useState(1200);
  const [busy, setBusy] = useState(false);

  if (!canAccess) {
    return (
      <div className="bg-gray-900 border border-red-800/40 rounded-lg p-8 text-center">
        <h2 className="text-lg font-serif text-red-400">Restricted Access</h2>
        <p className="text-xs text-gray-400 mt-2">
          Wholesale COGS and supplier ledgers are restricted to Founder and Accountant roles.
        </p>
      </div>
    );
  }

  const createSupplier = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const { data, error } = await sb
        .from('suppliers')
        .insert({ name: supName, location: supLocation, phone: supPhone })
        .select()
        .single();
      if (error) throw error;
      setSuppliers([data, ...suppliers]);
      if (!poSupplierId) setPoSupplierId(data.id);
      setSupName('');
      setSupLocation('');
      setSupPhone('');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const createPo = async (e) => {
    e.preventDefault();
    if (!poSupplierId || !poProductId) return alert('Select supplier and product.');
    const qty = Math.max(1, parseInt(poQty, 10) || 1);
    const unitCost = Math.max(0, Number(poUnitCost) || 0);
    const totalCost = qty * unitCost;

    try {
      setBusy(true);
      const { data: po, error: poErr } = await sb
        .from('purchase_orders')
        .insert({
          supplier_id: poSupplierId,
          po_number: poNumber,
          status: 'ordered',
          total_cost: totalCost,
        })
        .select()
        .single();
      if (poErr) throw poErr;

      const { error: itemErr } = await sb.from('purchase_order_items').insert({
        purchase_order_id: po.id,
        product_id: poProductId,
        quantity: qty,
        unit_cost: unitCost,
      });
      if (itemErr) throw itemErr;

      setPos([{ ...po, supplier: suppliers.find((s) => s.id === poSupplierId) }, ...pos]);
      setPoNumber(`PO-${Date.now().toString().slice(-6)}`);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const receivePo = async (poId) => {
    try {
      setBusy(true);
      const { error } = await sb.rpc('receive_purchase_order', { p_po_id: poId });
      if (error) throw error;
      setPos(pos.map((p) => (p.id === poId ? { ...p, status: 'received' } : p)));
      alert('Stock received, stock_movements logged, and product wholesale COGS updated.');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Supplier Directory */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h2 className="text-lg font-serif text-gray-100 mb-3">Supplier Directory</h2>
          <form onSubmit={createSupplier} className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
            <input
              type="text"
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Atelier / Weaver Name"
              className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            />
            <input
              type="text"
              value={supLocation}
              onChange={(e) => setSupLocation(e.target.value)}
              placeholder="Location (e.g. Narayanganj)"
              className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            />
            <input
              type="text"
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              placeholder="Phone"
              className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            />
            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-3 bg-brand-forest text-white py-2 rounded text-xs font-bold uppercase tracking-wider"
            >
              + Add Supplier
            </button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {suppliers.map((s) => (
              <div key={s.id} className="p-3 rounded bg-gray-950 border border-gray-800 flex justify-between text-xs">
                <div>
                  <p className="font-semibold text-gray-100">{s.name}</p>
                  <p className="text-gray-400">{s.location || 'Bangladesh'} • {s.phone || 'N/A'}</p>
                </div>
                <span className="text-brand-gold font-bold">Due: ৳ {Number(s.due_balance || 0).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Purchase Order Builder */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h2 className="text-lg font-serif text-gray-100 mb-3">New Wholesale Purchase Order</h2>
          <form onSubmit={createPo} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <select
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
                className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <input
                type="text"
                required
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200 font-mono"
              />
            </div>

            <select
              value={poProductId}
              onChange={(e) => setPoProductId(e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku || p.id} — {p.title} (Current COGS: ৳{p.cost_price || 0})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-gray-400">Batch Quantity</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={poQty}
                  onChange={(e) => setPoQty(e.target.value)}
                  className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
                />
              </div>
              <div>
                <label className="text-[11px] text-gray-400">Wholesale Unit COGS (৳)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={poUnitCost}
                  onChange={(e) => setPoUnitCost(e.target.value)}
                  className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full bg-brand-gold text-gray-950 py-2.5 rounded text-xs font-bold uppercase tracking-wider"
            >
              Create PO (Total: ৳ {(Number(poQty) * Number(poUnitCost)).toLocaleString()})
            </button>
          </form>
        </div>
      </div>

      {/* Purchase Orders Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 overflow-x-auto">
        <h2 className="text-lg font-serif text-gray-100 mb-3">Purchase Orders</h2>
        <table className="w-full text-xs text-left">
          <thead className="text-gray-500 border-b border-gray-800 uppercase">
            <tr>
              <th className="py-2 pr-4">PO #</th>
              <th className="py-2 pr-4">Supplier</th>
              <th className="py-2 pr-4">Total Cost</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {pos.map((po) => (
              <tr key={po.id}>
                <td className="py-2.5 pr-4 font-mono text-brand-gold">{po.po_number}</td>
                <td className="py-2.5 pr-4 text-gray-200">{po.supplier?.name || '-'}</td>
                <td className="py-2.5 pr-4 text-gray-100 font-bold">৳ {Number(po.total_cost).toLocaleString()}</td>
                <td className="py-2.5 pr-4">
                  <span className={`px-2 py-0.5 rounded uppercase font-bold ${po.status === 'received' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                    {po.status}
                  </span>
                </td>
                <td className="py-2.5 text-right">
                  {po.status === 'ordered' && (
                    <button
                      disabled={busy}
                      onClick={() => receivePo(po.id)}
                      className="bg-brand-forest text-white px-3 py-1 rounded font-bold"
                    >
                      Receive Stock &amp; Update COGS
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
