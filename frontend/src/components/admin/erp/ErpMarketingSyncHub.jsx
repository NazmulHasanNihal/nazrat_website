import { useState } from 'react';
import { getBrowserAuthClient } from '../../../lib/supabase';
import { adminFetch } from './adminFetch';

const sb = getBrowserAuthClient();

export default function ErpMarketingSyncHub({
  initialFeed = [],
  initialAdSpend = [],
  totalRevenue = 0,
  totalOrders = 0,
}) {
  const [feed, setFeed] = useState(initialFeed);
  const [adEntries, setAdEntries] = useState(initialAdSpend);
  const [platform, setPlatform] = useState('Meta Ads');
  const [spend, setSpend] = useState('');
  const [busy, setBusy] = useState(false);

  const totalAdSpend = adEntries.reduce((s, e) => s + Number(e.amount_bdt || 0), 0);
  const roas = totalAdSpend > 0 ? (totalRevenue / totalAdSpend).toFixed(2) : '0.00';
  const cpo = totalOrders > 0 ? Math.round(totalAdSpend / totalOrders) : 0;

  const syncAllFeed = async () => {
    try {
      setBusy(true);
      await adminFetch('/api/v1/revalidate', {
        method: 'POST',
        body: JSON.stringify({ productIds: feed.map((f) => f.product_id) }),
      });
      alert('Inventory feed & ISR revalidated.');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const logAdSpend = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const { data, error } = await sb
        .from('financial_ledger')
        .insert({
          entry_type: 'ad_spend',
          direction: 'out',
          amount_bdt: Number(spend) || 0,
          reference: platform,
          notes: `Daily ${platform} spend`,
        })
        .select()
        .single();
      if (error) throw error;
      setAdEntries([data, ...adEntries]);
      setSpend('');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs uppercase text-gray-400">Logged Ad Spend</p>
          <p className="text-2xl font-serif text-gray-100 mt-1">৳ {totalAdSpend.toLocaleString()}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs uppercase text-gray-400">Blended ROAS</p>
          <p className="text-2xl font-serif text-emerald-400 mt-1">{roas}x</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs uppercase text-gray-400">Cost Per Order (CPO)</p>
          <p className="text-2xl font-serif text-brand-gold mt-1">৳ {cpo.toLocaleString()}</p>
        </div>
      </div>

      {/* Daily Meta / TikTok Ad Spend Entry */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-lg font-serif text-gray-100 mb-3">Log Daily Ad Spend</h2>
        <form onSubmit={logAdSpend} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
          >
            <option value="Meta Ads">Meta Ads (Facebook / IG)</option>
            <option value="TikTok Ads">TikTok Ads</option>
            <option value="Google Ads">Google Ads</option>
          </select>
          <input
            type="number"
            min={1}
            required
            value={spend}
            onChange={(e) => setSpend(e.target.value)}
            placeholder="Spend (৳ BDT)"
            className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
          />
          <button
            type="submit"
            disabled={busy}
            className="bg-brand-gold text-gray-950 rounded px-4 py-2 text-xs font-bold uppercase"
          >
            Record Ad Spend
          </button>
        </form>
      </div>

      {/* Live Inventory Feed for n8n / Ads */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-lg font-serif text-gray-100">n8n / Ad Inventory Feed</h2>
            <p className="text-xs text-gray-400">Prevents automated campaigns from promoting `stock = 0` SKUs.</p>
          </div>
          <button
            disabled={busy}
            onClick={syncAllFeed}
            className="bg-brand-forest text-white px-4 py-2 rounded text-xs font-bold uppercase"
          >
            Sync Feed Now
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-gray-500 border-b border-gray-800 uppercase">
              <tr>
                <th className="py-2 pr-4">SKU</th>
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Stock</th>
                <th className="py-2 pr-4">Sellable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {feed.map((f) => (
                <tr key={f.product_id}>
                  <td className="py-2 pr-4 font-mono text-brand-gold">{f.sku || f.product_id}</td>
                  <td className="py-2 pr-4 text-gray-200">{f.title}</td>
                  <td className="py-2 pr-4 text-gray-100">{f.stock}</td>
                  <td className="py-2 pr-4">
                    <span className={`px-2 py-0.5 rounded uppercase font-bold ${f.is_sellable ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                      {f.is_sellable ? 'Promote' : 'Paused (OOS)'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
