import { useState } from 'react';
import { adminFetch } from '../erp/adminFetch';

const REQUIRED_EVENTS = [
  'product_impression',
  'product_viewed',
  'add_to_cart',
  'remove_from_cart',
  'wishlist_add',
  'search',
  'search_result_click',
  'checkout_start',
  'order_placed',
  'order_delivered',
  'order_refused',
  'return_requested',
  'review_submitted',
];

export default function DataQualityHub({ metrics }) {
  const [busy, setBusy] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const runJob = async (job) => {
    try {
      setBusy(job);
      setStatusMsg('');
      const res = await adminFetch('/api/engine/cron', {
        method: 'POST',
        body: JSON.stringify({ job }),
      });
      setStatusMsg(`Job "${job}" completed: ${JSON.stringify(res.result)}`);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setBusy('');
    }
  };

  const seedSynthetic = async () => {
    try {
      setBusy('synthetic');
      setStatusMsg('');
      const res = await adminFetch('/api/engine/synthetic-seed', {
        method: 'POST',
        body: JSON.stringify({ sessionsCount: 150 }),
      });
      setStatusMsg(`Seeded ${res.insertedEvents} synthetic events (${res.identityLinks} stitched links). Reload to inspect.`);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setBusy('');
    }
  };

  const missingEvents = REQUIRED_EVENTS.filter((ev) => !(metrics.eventCounts?.[ev] > 0));

  return (
    <div className="space-y-6">
      {!metrics.schemaReady && (
        <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-sm">
          Run <code className="text-amber-300 font-mono">database/migrations/schema_v32_growth_foundation.sql</code> in Supabase SQL Editor to activate the first-party telemetry warehouse.
        </div>
      )}

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-900 border border-gray-800 rounded-xl p-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-100">Warehouse Maintenance &amp; Synthetic Testing</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Run historical order backfill, nightly RFM/co-occurrence recompute, or deterministic synthetic traffic seeding.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!!busy}
            onClick={() => runJob('backfill')}
            className="px-3.5 py-2 rounded-lg bg-brand-forest hover:bg-brand-forest-deep text-white text-xs font-semibold disabled:opacity-50"
          >
            {busy === 'backfill' ? 'Running Backfill...' : 'Run Historical Backfill'}
          </button>
          <button
            type="button"
            disabled={!!busy}
            onClick={() => runJob('recompute')}
            className="px-3.5 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-100 border border-gray-700 text-xs font-semibold disabled:opacity-50"
          >
            {busy === 'recompute' ? 'Recomputing...' : 'Recompute Features'}
          </button>
          <button
            type="button"
            disabled={!!busy}
            onClick={seedSynthetic}
            className="px-3.5 py-2 rounded-lg bg-brand-gold/20 hover:bg-brand-gold/30 text-brand-gold border border-brand-gold/40 text-xs font-semibold disabled:opacity-50"
          >
            {busy === 'synthetic' ? 'Seeding...' : 'Generate Synthetic Traffic'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-200 text-xs font-mono break-all">
          {statusMsg}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-gray-400">Events (Last 30d)</p>
          <p className="text-2xl font-bold text-white mt-1 tabular-nums">{metrics.totalEvents}</p>
          <p className="text-xs text-gray-500 mt-1">Unique sessions: {metrics.uniqueSessions}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-gray-400">Identity-Match Rate</p>
          <p className="text-2xl font-bold text-brand-gold mt-1 tabular-nums">{metrics.identityMatchRate}%</p>
          <p className="text-xs text-gray-500 mt-1">{metrics.stitchedCount} stitched links (anon → hashed phone)</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-gray-400">Global Holdout Ratio</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1 tabular-nums">{metrics.actualHoldoutPct}%</p>
          <p className="text-xs text-gray-500 mt-1">Target control group: {metrics.targetHoldoutPct}%</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-gray-400">Duplicate Sessions / Events</p>
          <p className="text-2xl font-bold text-white mt-1 tabular-nums">{metrics.duplicateEventsEstimate}</p>
          <p className="text-xs text-gray-500 mt-1">Unique event_id enforced at DB layer</p>
        </div>
      </div>

      {/* Stage Readiness Gate */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-gray-100 mb-3">Recommender Stage Readiness</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-lg bg-emerald-950/30 border border-emerald-500/30">
            <div className="font-bold text-emerald-400 uppercase tracking-wider">Stage A — Active Day 1</div>
            <p className="text-gray-300 mt-1">Wilson popularity + attribute similarity + DB recently viewed. Active SKUs: {metrics.productCount}.</p>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-950 border border-gray-800">
            <div className="font-bold text-brand-gold uppercase tracking-wider">
              Stage B — {metrics.ordersCount >= 500 && metrics.uniqueSessions >= 5000 ? 'Ready' : 'Accumulating'}
            </div>
            <p className="text-gray-400 mt-1">
              Threshold: 500 orders &amp; 5,000 sessions. Current: {metrics.ordersCount} orders / {metrics.uniqueSessions} sessions.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-950 border border-gray-800">
            <div className="font-bold text-gray-300 uppercase tracking-wider">
              Stage C — {metrics.ordersCount >= 5000 && metrics.uniqueSessions >= 50000 ? 'Eligible' : 'Gated'}
            </div>
            <p className="text-gray-400 mt-1">
              Threshold: 5,000 orders &amp; 50,000 sessions + 150 SKUs. Prevents sparse ALS overfitting.
            </p>
          </div>
        </div>
      </div>

      {/* 13 Event Types Coverage */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-100">Event Completeness (13 Core Schema Events)</h3>
          {missingEvents.length > 0 && (
            <span className="text-xs text-amber-400">{missingEvents.length} event types have 0 rows yet</span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {REQUIRED_EVENTS.map((ev) => {
            const count = metrics.eventCounts?.[ev] || 0;
            return (
              <div
                key={ev}
                className={`p-3 rounded-lg border text-xs ${
                  count > 0 ? 'bg-gray-950 border-gray-800' : 'bg-amber-950/20 border-amber-500/30'
                }`}
              >
                <p className="font-mono text-[11px] text-gray-300 truncate">{ev}</p>
                <p className={`text-lg font-bold mt-1 tabular-nums ${count > 0 ? 'text-white' : 'text-amber-400'}`}>
                  {count}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
