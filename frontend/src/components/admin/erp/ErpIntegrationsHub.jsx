import { useState } from 'react';
import { adminFetch } from './adminFetch';

const ALL_SCOPES = ['orders:read', 'orders:write', 'inventory:write', 'products:sync'];
const ALL_EVENTS = ['order.created', 'order.status_changed', 'inventory.updated', 'inventory.out_of_stock'];

export default function ErpIntegrationsHub({
  initialKeys = [],
  initialWebhooks = [],
  initialDeliveries = [],
  courierStatus = {},
  siteUrl = 'https://nazrat.com',
}) {
  const [keys, setKeys] = useState(initialKeys);
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState(ALL_SCOPES);
  const [newRawKey, setNewRawKey] = useState('');

  const [webhooks, setWebhooks] = useState(initialWebhooks);
  const [deliveries, setDeliveries] = useState(initialDeliveries);
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState(ALL_EVENTS);
  const [newWhSecret, setNewWhSecret] = useState('');

  const [syncResult, setSyncResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const createKey = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const res = await adminFetch('/admin/api/erp-keys', {
        method: 'POST',
        body: JSON.stringify({ name: keyName, scopes: selectedScopes }),
      });
      setKeys([res.key, ...keys]);
      setNewRawKey(res.rawKey);
      setKeyName('');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const revokeKey = async (id) => {
    if (!confirm('Revoke this ERP API key immediately?')) return;
    try {
      await adminFetch('/admin/api/erp-keys', {
        method: 'POST',
        body: JSON.stringify({ action: 'revoke', id }),
      });
      setKeys(keys.map((k) => (k.id === id ? { ...k, is_active: false } : k)));
    } catch (err) {
      alert(err.message);
    }
  };

  const createWebhook = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const res = await adminFetch('/admin/api/erp-webhooks', {
        method: 'POST',
        body: JSON.stringify({ name: whName, target_url: whUrl, events: whEvents }),
      });
      setWebhooks([res.subscription, ...webhooks]);
      setNewWhSecret(res.signingSecret);
      setWhName('');
      setWhUrl('');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const retryDelivery = async (deliveryId) => {
    try {
      setBusy(true);
      const res = await adminFetch('/admin/api/erp-webhooks', {
        method: 'POST',
        body: JSON.stringify({ action: 'retry', deliveryId }),
      });
      setDeliveries(
        deliveries.map((d) =>
          d.id === deliveryId
            ? { ...d, status: res.ok ? 'delivered' : 'failed', status_code: res.statusCode, attempt_count: (d.attempt_count || 1) + 1 }
            : d
        )
      );
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const triggerSync = async () => {
    try {
      setBusy(true);
      const res = await adminFetch('/api/v1/revalidate', { method: 'POST', body: JSON.stringify({}) });
      setSyncResult(res);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Courier & Bridge Health */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs text-gray-400 uppercase tracking-wider">Steadfast Courier</p>
          <p className={`text-sm font-bold mt-2 ${courierStatus.steadfast ? 'text-emerald-400' : 'text-amber-400'}`}>
            {courierStatus.steadfast ? 'Connected (API Keys Active)' : 'Awaiting API Keys in .env'}
          </p>
          <p className="text-[11px] text-gray-500 mt-2 break-all">
            Webhook: {siteUrl}/api/v1/webhooks/steadfast
          </p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
          <p className="text-xs text-gray-400 uppercase tracking-wider">Pathao Courier</p>
          <p className={`text-sm font-bold mt-2 ${courierStatus.pathao ? 'text-emerald-400' : 'text-amber-400'}`}>
            {courierStatus.pathao ? 'Connected (Token Active)' : 'Awaiting Token in .env'}
          </p>
          <p className="text-[11px] text-gray-500 mt-2 break-all">
            Webhook: {siteUrl}/api/v1/webhooks/pathao
          </p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider">ISR &amp; Algolia Bridge</p>
            <p className="text-xs text-gray-400 mt-1">
              Revalidates Vercel cache &amp; syncs product feed.
            </p>
          </div>
          <button
            onClick={triggerSync}
            disabled={busy}
            className="mt-3 bg-brand-gold text-gray-950 font-bold text-xs uppercase tracking-wider px-4 py-2 rounded hover:bg-yellow-400 transition-colors"
          >
            Trigger Revalidate &amp; Sync
          </button>
          {syncResult && (
            <p className="text-[11px] text-emerald-400 mt-2">
              Revalidated: {syncResult.revalidated?.length || 0} paths • Feed: {syncResult.feedUpdated || 0}
            </p>
          )}
        </div>
      </div>

      {/* Scoped ERP API Keys */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-lg font-serif text-gray-100 mb-1">Scoped ERP API Keys</h2>
        <p className="text-xs text-gray-400 mb-4">
          Issue SHA-256 hashed keys for external ERPs, n8n, or warehouse connectors (`x-erp-api-key`).
        </p>

        {newRawKey && (
          <div className="mb-4 p-4 rounded border border-emerald-500/40 bg-emerald-950/40">
            <p className="text-xs font-bold text-emerald-300 uppercase">Copy-Once API Key (save now):</p>
            <code className="block mt-1 text-sm font-mono text-white break-all">{newRawKey}</code>
          </div>
        )}

        <form onSubmit={createKey} className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <input
            type="text"
            required
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="Connector name (e.g. Tally / n8n)"
            className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
          />
          <div className="flex flex-wrap gap-2 items-center">
            {ALL_SCOPES.map((sc) => (
              <label key={sc} className="flex items-center gap-1 text-xs text-gray-300">
                <input
                  type="checkbox"
                  checked={selectedScopes.includes(sc)}
                  onChange={() =>
                    setSelectedScopes((prev) =>
                      prev.includes(sc) ? prev.filter((x) => x !== sc) : [...prev, sc]
                    )
                  }
                />
                {sc}
              </label>
            ))}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="bg-brand-forest text-white text-xs font-bold uppercase tracking-wider px-4 py-2 rounded hover:bg-emerald-700"
          >
            Generate Scoped Key
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-gray-500 border-b border-gray-800">
              <tr>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Prefix</th>
                <th className="py-2 pr-4">Scopes</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {keys.map((k) => (
                <tr key={k.id}>
                  <td className="py-2.5 pr-4 text-gray-200 font-medium">{k.name}</td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-brand-gold">{k.key_prefix}…</td>
                  <td className="py-2.5 pr-4 text-xs text-gray-400">{(k.scopes || []).join(', ')}</td>
                  <td className="py-2.5 pr-4">
                    <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${k.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                      {k.is_active ? 'Active' : 'Revoked'}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    {k.is_active && (
                      <button onClick={() => revokeKey(k.id)} className="text-xs text-red-400 hover:underline">
                        Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {keys.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-xs text-gray-500">No API keys created yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Outbound Webhooks + Delivery Log */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-lg font-serif text-gray-100 mb-1">Outbound ERP Webhooks</h2>
        <p className="text-xs text-gray-400 mb-4">
          Signed with HMAC-SHA256 (`x-nazrat-signature`). Failed deliveries can be retried below.
        </p>

        {newWhSecret && (
          <div className="mb-4 p-4 rounded border border-amber-500/40 bg-amber-950/30">
            <p className="text-xs font-bold text-amber-300 uppercase">Webhook Signing Secret (save now):</p>
            <code className="block mt-1 text-sm font-mono text-white break-all">{newWhSecret}</code>
          </div>
        )}

        <form onSubmit={createWebhook} className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
          <input
            type="text"
            required
            value={whName}
            onChange={(e) => setWhName(e.target.value)}
            placeholder="Subscriber Name"
            className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
          />
          <input
            type="url"
            required
            value={whUrl}
            onChange={(e) => setWhUrl(e.target.value)}
            placeholder="https://erp.example.com/webhook"
            className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200 md:col-span-2"
          />
          <button
            type="submit"
            disabled={busy}
            className="bg-brand-gold text-gray-950 text-xs font-bold uppercase tracking-wider px-4 py-2 rounded"
          >
            Add Webhook
          </button>
        </form>

        <h3 className="text-xs uppercase tracking-wider text-gray-400 mb-2">Recent Webhook Deliveries</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-gray-500 border-b border-gray-800 uppercase">
              <tr>
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">HTTP</th>
                <th className="py-2 pr-3">Attempts</th>
                <th className="py-2 text-right">Retry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {deliveries.map((d) => (
                <tr key={d.id}>
                  <td className="py-2 pr-3 text-gray-200 font-mono">{d.event_type}</td>
                  <td className="py-2 pr-3">
                    <span className={`px-2 py-0.5 rounded uppercase font-bold ${d.status === 'delivered' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                      {d.status}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-gray-400">{d.status_code ?? '-'}</td>
                  <td className="py-2 pr-3 text-gray-400">{d.attempt_count}</td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => retryDelivery(d.id)}
                      className="text-brand-gold hover:underline"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ))}
              {deliveries.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-gray-500">No webhook deliveries yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
