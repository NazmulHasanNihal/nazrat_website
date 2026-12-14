import { useState, useMemo } from 'react';
import { getBrowserAuthClient } from '../../../lib/supabase';
import { adminFetch } from './adminFetch';

const sb = getBrowserAuthClient();

export default function ErpFulfillmentHub({
  initialOrders = [],
  initialShipments = [],
  recipes = [],
  allCustomerOrders = [],
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [shipments, setShipments] = useState(initialShipments);
  const [selectedRecipe, setSelectedRecipe] = useState(recipes[0]?.id || '');
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [busyId, setBusyId] = useState('');

  // Compute COD Fraud / Delivery-Success Ratio by normalized phone
  const customerTrustMap = useMemo(() => {
    const map = {};
    for (const o of allCustomerOrders) {
      const p = String(o.phone || '').replace(/\D/g, '').slice(-11);
      if (!p) continue;
      map[p] ??= { delivered: 0, returnedOrCancelled: 0, total: 0 };
      map[p].total += 1;
      if (o.status === 'Delivered') map[p].delivered += 1;
      if (o.status === 'Returned' || o.status === 'Cancelled') map[p].returnedOrCancelled += 1;
    }
    return map;
  }, [allCustomerOrders]);

  const getTrustBadge = (phone) => {
    const p = String(phone || '').replace(/\D/g, '').slice(-11);
    const stats = customerTrustMap[p];
    if (!stats || stats.delivered + stats.returnedOrCancelled === 0) {
      return { label: 'New Buyer', cls: 'bg-gray-800 text-gray-300' };
    }
    const decided = stats.delivered + stats.returnedOrCancelled;
    const rate = Math.round((stats.delivered / decided) * 100);
    if (rate >= 80) return { label: `${rate}% Success (${stats.delivered}/${decided})`, cls: 'bg-emerald-500/20 text-emerald-400' };
    if (rate >= 50) return { label: `${rate}% Success (${stats.delivered}/${decided})`, cls: 'bg-amber-500/20 text-amber-400' };
    return { label: `High RTO Risk (${rate}%)`, cls: 'bg-red-500/20 text-red-400' };
  };

  const handlePackWithBom = async (orderId) => {
    if (!selectedRecipe) return alert('Create a packaging recipe in Stock & Packing BOM first.');
    try {
      setBusyId(orderId);
      const { data, error } = await sb.rpc('pack_order_with_bom', {
        p_order_id: orderId,
        p_recipe_id: selectedRecipe,
      });
      if (error) throw error;
      setOrders(orders.map((o) => (o.id === orderId ? { ...o, status: 'Packed' } : o)));
      alert(`Packed with ${data.recipe} (Packaging Cost: ৳${data.packaging_cost})`);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleBookCourier = async (orderId, provider) => {
    try {
      setBusyId(orderId);
      const res = await adminFetch('/api/v1/couriers/book', {
        method: 'POST',
        body: JSON.stringify({ orderId, provider }),
      });
      setShipments([res.shipment, ...shipments]);
      setOrders(
        orders.map((o) =>
          o.id === orderId
            ? { ...o, status: 'Shipped', courier_name: provider, tracking_number: res.trackingCode }
            : o
        )
      );
      alert(
        res.mode === 'live'
          ? `Booked ${provider}! Tracking: ${res.trackingCode}`
          : `Saved local booking (${res.trackingCode}). Add ${provider.toUpperCase()} API keys in .env for live dispatch.`
      );
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleRto = async (orderId) => {
    const feeStr = prompt('Courier return fee (BDT) to record as delivery loss:', '80');
    if (feeStr === null) return;
    try {
      setBusyId(orderId);
      const { error } = await sb.rpc('process_order_rto', {
        p_order_id: orderId,
        p_return_fee: Number(feeStr) || 0,
        p_restock: true,
      });
      if (error) throw error;
      setOrders(orders.map((o) => (o.id === orderId ? { ...o, status: 'Returned' } : o)));
      alert('RTO processed, stock restored, and loyalty points clawed back if applicable.');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Packing Recipe Selector Bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs uppercase tracking-wider text-gray-400">Active Packing Recipe:</span>
          <select
            value={selectedRecipe}
            onChange={(e) => setSelectedRecipe(e.target.value)}
            className="bg-gray-950 border border-gray-700 rounded px-3 py-1.5 text-xs text-gray-200"
          >
            {recipes.length === 0 && <option value="">No recipes configured</option>}
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>{r.tier_name} (Min ৳{r.min_order_value})</option>
            ))}
          </select>
        </div>
        <span className="text-xs text-gray-400">
          Orders shown: {orders.length}
        </span>
      </div>

      {/* Fulfillment Queue */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-gray-500 border-b border-gray-800 uppercase">
            <tr>
              <th className="py-3 px-4">Order</th>
              <th className="py-3 px-4">Customer &amp; Trust Ratio</th>
              <th className="py-3 px-4">Items</th>
              <th className="py-3 px-4">Total</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {orders.map((o) => {
              const trust = getTrustBadge(o.phone);
              const ship = shipments.find((s) => s.order_id === o.id);
              return (
                <tr key={o.id} className="hover:bg-gray-800/30">
                  <td className="py-3 px-4">
                    <span className="font-mono text-brand-gold font-bold">#{o.id.slice(0, 8).toUpperCase()}</span>
                    <span className="block text-[10px] text-gray-500">{o.order_source || 'web'}</span>
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-gray-200 font-medium">{o.full_name}</p>
                    <p className="text-gray-400">{o.phone} • {o.area || o.city}</p>
                    <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${trust.cls}`}>
                      {trust.label}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-300">
                    {(o.order_items || []).map((it) => `${it.title} ×${it.quantity}`).join(', ')}
                  </td>
                  <td className="py-3 px-4 font-bold text-gray-100">৳ {Number(o.total_amount).toLocaleString()}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-gray-800 text-gray-200 font-bold uppercase text-[10px]">
                      {o.status}
                    </span>
                    {(o.tracking_number || ship?.tracking_code) && (
                      <span className="block text-[10px] font-mono text-emerald-400 mt-1">
                        {o.courier_name || ship?.provider}: {o.tracking_number || ship?.tracking_code}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    {o.status === 'Pending' && (
                      <button
                        disabled={busyId === o.id}
                        onClick={() => handlePackWithBom(o.id)}
                        className="bg-brand-forest text-white px-2.5 py-1 rounded text-[11px] font-bold"
                      >
                        Pack (BOM)
                      </button>
                    )}
                    {(o.status === 'Pending' || o.status === 'Packed' || o.status === 'Processing') && (
                      <>
                        <button
                          disabled={busyId === o.id}
                          onClick={() => handleBookCourier(o.id, 'steadfast')}
                          className="bg-emerald-700 text-white px-2.5 py-1 rounded text-[11px]"
                        >
                          Steadfast
                        </button>
                        <button
                          disabled={busyId === o.id}
                          onClick={() => handleBookCourier(o.id, 'pathao')}
                          className="bg-rose-700 text-white px-2.5 py-1 rounded text-[11px]"
                        >
                          Pathao
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setInvoiceOrder(o)}
                      className="bg-gray-800 text-gray-200 px-2.5 py-1 rounded text-[11px]"
                    >
                      Label / Invoice
                    </button>
                    {o.status !== 'Returned' && o.status !== 'Cancelled' && (
                      <button
                        disabled={busyId === o.id}
                        onClick={() => handleRto(o.id)}
                        className="text-red-400 hover:underline text-[11px]"
                      >
                        RTO
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Thermal Label & Branded NAZRAT Invoice Print Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-white text-gray-900 rounded-lg max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-start border-b pb-3">
              <div>
                <h3 className="font-serif text-xl tracking-widest text-brand-forest">NAZRAT</h3>
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Dispatch Label &amp; Invoice</p>
              </div>
              <span className="font-mono text-xs font-bold">#{invoiceOrder.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <div className="text-xs space-y-1">
              <p><strong>To:</strong> {invoiceOrder.full_name} ({invoiceOrder.phone})</p>
              <p><strong>Address:</strong> {invoiceOrder.address}, {invoiceOrder.area || ''} {invoiceOrder.city}</p>
              {invoiceOrder.tracking_number && <p><strong>Tracking:</strong> {invoiceOrder.tracking_number}</p>}
            </div>
            <div className="border-t border-b py-2 text-xs space-y-1">
              {(invoiceOrder.order_items || []).map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{it.title} × {it.quantity}</span>
                  <span>৳ {(Number(it.price) * Number(it.quantity)).toLocaleString()}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-bold text-sm">
              <span>COD / Total Amount</span>
              <span>৳ {Number(invoiceOrder.total_amount).toLocaleString()}</span>
            </div>
            <div className="flex justify-end gap-3 pt-2 print:hidden">
              <button onClick={() => setInvoiceOrder(null)} className="px-4 py-2 text-xs border rounded">Close</button>
              <button onClick={() => window.print()} className="px-4 py-2 text-xs bg-brand-forest text-white rounded font-bold">Print</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
