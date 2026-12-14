import { useState, useMemo } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { getBrowserAuthClient } from '../../../lib/supabase';
import { calculateNetProfit } from '../../../lib/erpCalc';

const sb = getBrowserAuthClient();

export default function ErpFinanceHub({
  deliveredOrders = [],
  initialLedger = [],
  unsettledShipments = [],
  canAccess = true,
}) {
  const [ledger, setLedger] = useState(initialLedger);
  const [shipments, setShipments] = useState(unsettledShipments);
  const [selectedShipments, setSelectedShipments] = useState([]);

  const [expType, setExpType] = useState('operating_expense');
  const [expAmount, setExpAmount] = useState('');
  const [expRef, setExpRef] = useState('');
  const [payoutRef, setPayoutRef] = useState('');
  const [busy, setBusy] = useState(false);

  if (!canAccess) {
    return (
      <div className="bg-gray-900 border border-red-800/40 rounded-lg p-8 text-center">
        <h2 className="text-lg font-serif text-red-400">Restricted Financial Ledger</h2>
        <p className="text-xs text-gray-400 mt-2">
          Net P&amp;L, COGS, and COD cash reconciliation are restricted to Founder and Accountant roles.
        </p>
      </div>
    );
  }

  const totals = useMemo(() => {
    const revenue = deliveredOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const cogsFromOrders = deliveredOrders.reduce(
      (s, o) =>
        s +
        (o.order_items || []).reduce(
          (isum, it) => isum + Number(it.cost_price || 0) * Number(it.quantity || 1),
          0
        ),
      0
    );
    const sumLedger = (t) =>
      ledger
        .filter((e) => e.entry_type === t)
        .reduce((s, e) => s + Number(e.amount_bdt || 0), 0);

    const packaging = sumLedger('packaging');
    const delivery = sumLedger('delivery');
    const gatewayFee = sumLedger('gateway_fee');
    const adSpend = sumLedger('ad_spend');
    const opEx = sumLedger('operating_expense');

    const pnl = calculateNetProfit({
      revenue,
      cogs: cogsFromOrders,
      packaging,
      delivery: delivery + opEx,
      gatewayFee,
      adSpend,
    });

    return { revenue, cogs: cogsFromOrders, packaging, delivery, gatewayFee, adSpend, opEx, ...pnl };
  }, [deliveredOrders, ledger]);

  const chartData = useMemo(() => {
    const byDate = {};
    for (const o of deliveredOrders) {
      const day = new Date(o.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      byDate[day] ??= { date: day, revenue: 0, net: 0 };
      const rev = Number(o.total_amount || 0);
      const cogs = (o.order_items || []).reduce(
        (s, it) => s + Number(it.cost_price || 0) * Number(it.quantity || 1),
        0
      );
      byDate[day].revenue += rev;
      byDate[day].net += rev - cogs;
    }
    return Object.values(byDate).slice(-14);
  }, [deliveredOrders]);

  const dueCashTotal = shipments.reduce((s, sh) => s + Number(sh.cod_amount || 0), 0);

  const handleAddExpense = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const { data, error } = await sb
        .from('financial_ledger')
        .insert({
          entry_type: expType,
          direction: 'out',
          amount_bdt: Number(expAmount) || 0,
          reference: expRef || expType,
        })
        .select()
        .single();
      if (error) throw error;
      setLedger([data, ...ledger]);
      setExpAmount('');
      setExpRef('');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const settleSelectedCod = async () => {
    if (selectedShipments.length === 0 || !payoutRef.trim()) {
      return alert('Select unsettled shipments and enter payout bank/invoice reference.');
    }
    const chosen = shipments.filter((s) => selectedShipments.includes(s.id));
    const totalSettled = chosen.reduce((s, sh) => s + Number(sh.cod_amount || 0), 0);
    const provider = chosen[0]?.provider || 'steadfast';

    try {
      setBusy(true);
      const { error: payErr } = await sb.from('courier_payouts').insert({
        provider,
        reference_no: payoutRef.trim(),
        amount_received: totalSettled,
        shipment_ids: selectedShipments,
      });
      if (payErr) throw payErr;

      await sb
        .from('courier_shipments')
        .update({ is_settled: true })
        .in('id', selectedShipments);

      const { data: led } = await sb
        .from('financial_ledger')
        .insert({
          entry_type: 'cod_settlement',
          direction: 'in',
          amount_bdt: totalSettled,
          reference: payoutRef.trim(),
          notes: `Settled ${chosen.length} shipments (${provider})`,
        })
        .select()
        .single();

      setShipments(shipments.filter((s) => !selectedShipments.includes(s.id)));
      setSelectedShipments([]);
      setPayoutRef('');
      if (led) setLedger([led, ...ledger]);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Unit Economics & Live Net P&L Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs uppercase text-gray-400">Delivered Revenue</p>
          <p className="text-2xl font-serif text-gray-100 mt-1">৳ {totals.revenue.toLocaleString()}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs uppercase text-gray-400">COGS + Packaging + Delivery</p>
          <p className="text-2xl font-serif text-amber-400 mt-1">
            ৳ {(totals.cogs + totals.packaging + totals.delivery).toLocaleString()}
          </p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs uppercase text-gray-400">Net Profit ({totals.netMarginPct}%)</p>
          <p className={`text-2xl font-serif mt-1 ${totals.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            ৳ {totals.netProfit.toLocaleString()}
          </p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs uppercase text-gray-400">COD &ldquo;Due Cash&rdquo;</p>
          <p className="text-2xl font-serif text-brand-gold mt-1">৳ {dueCashTotal.toLocaleString()}</p>
        </div>
      </div>

      {/* Recharts Net Profit Trend */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-lg font-serif text-gray-100 mb-4">Revenue vs. Gross Profit Trend</h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="date" stroke="#9ca3af" fontSize={11} />
              <YAxis stroke="#9ca3af" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: '#111827', borderColor: '#374151', color: '#f3f4f6' }} />
              <Area type="monotone" dataKey="revenue" stroke="#C29B4A" fill="#C29B4A" fillOpacity={0.2} name="Revenue (৳)" />
              <Area type="monotone" dataKey="net" stroke="#10b981" fill="#10b981" fillOpacity={0.25} name="Gross Profit (৳)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* COD Due Cash Reconciliation */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 space-y-4">
          <h2 className="text-lg font-serif text-gray-100">COD &ldquo;Due Cash&rdquo; Reconciliation</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={payoutRef}
              onChange={(e) => setPayoutRef(e.target.value)}
              placeholder="Bank / Payout Ref # (e.g. SF-PAY-902)"
              className="flex-1 bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            />
            <button
              disabled={busy}
              onClick={settleSelectedCod}
              className="bg-brand-gold text-gray-950 px-4 py-2 rounded text-xs font-bold uppercase"
            >
              Settle Selected
            </button>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-2">
            {shipments.map((sh) => (
              <label key={sh.id} className="flex items-center justify-between p-2.5 rounded bg-gray-950 border border-gray-800 text-xs cursor-pointer">
                <span className="flex items-center gap-2 text-gray-200">
                  <input
                    type="checkbox"
                    checked={selectedShipments.includes(sh.id)}
                    onChange={() =>
                      setSelectedShipments((prev) =>
                        prev.includes(sh.id) ? prev.filter((x) => x !== sh.id) : [...prev, sh.id]
                      )
                    }
                  />
                  <span className="font-mono text-brand-gold">{sh.provider}</span> {sh.tracking_code || sh.consignment_id}
                </span>
                <span className="font-bold text-gray-100">৳ {Number(sh.cod_amount).toLocaleString()}</span>
              </label>
            ))}
            {shipments.length === 0 && <p className="text-xs text-gray-500">All courier shipments settled.</p>}
          </div>
        </div>

        {/* Operating Expense Logger */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 space-y-4">
          <h2 className="text-lg font-serif text-gray-100">Log Expense / Gateway Fee</h2>
          <form onSubmit={handleAddExpense} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={expType}
              onChange={(e) => setExpType(e.target.value)}
              className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            >
              <option value="operating_expense">Operating Expense</option>
              <option value="gateway_fee">bKash / Gateway Fee</option>
              <option value="delivery">Delivery Loss / Adjustment</option>
              <option value="ad_spend">Ad Spend</option>
            </select>
            <input
              type="number"
              required
              min={1}
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="Amount (৳)"
              className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            />
            <input
              type="text"
              required
              value={expRef}
              onChange={(e) => setExpRef(e.target.value)}
              placeholder="Description"
              className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            />
            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-3 bg-brand-forest text-white py-2 rounded text-xs font-bold uppercase"
            >
              Record Ledger Entry
            </button>
          </form>

          <div className="max-h-48 overflow-y-auto space-y-1.5 text-xs">
            {ledger.slice(0, 12).map((l) => (
              <div key={l.id} className="flex justify-between py-1.5 border-b border-gray-800 text-gray-300">
                <span>{l.entry_type} — {l.reference || l.notes}</span>
                <span className={l.direction === 'in' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {l.direction === 'in' ? '+' : '-'}৳{Number(l.amount_bdt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
