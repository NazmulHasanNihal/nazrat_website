import React, { useState, useEffect } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
const sb = getBrowserAuthClient();

export default function BundleManager({ initialBundles, products }) {
  const [bundles, setBundles] = useState(initialBundles || []);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    title: '', description: '', primary_product_id: '', bundle_product_id: '', discount_percentage: 10, active: true,
  });
  const [message, setMessage] = useState('');

  const refresh = async () => {
    setLoading(true);
    const { data } = await sb.from('bundles').select('*').order('created_at', { ascending: false });
    setBundles(data || []);
    setLoading(false);
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', description: '', primary_product_id: '', bundle_product_id: '', discount_percentage: 10, active: true });
    setShowForm(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({
      title: b.title, description: b.description || '', primary_product_id: b.primary_product_id,
      bundle_product_id: b.bundle_product_id, discount_percentage: b.discount_percentage, active: b.active,
    });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.title || !form.primary_product_id || !form.bundle_product_id) {
      setMessage('Title, primary product, and add-on product are required.');
      return;
    }
    setLoading(true);
    if (editing) {
      const { error } = await sb.from('bundles').update({ ...form }).eq('id', editing.id);
      if (error) setMessage(error.message); else setMessage('Bundle updated.');
    } else {
      const { error } = await sb.from('bundles').insert([{ ...form }]);
      if (error) setMessage(error.message); else setMessage('Bundle created.');
    }
    setLoading(false);
    setShowForm(false);
    setEditing(null);
    refresh();
  };

  const remove = async (id) => {
    if (!confirm('Delete this bundle?')) return;
    await sb.from('bundles').delete().eq('id', id);
    refresh();
  };

  const toggleActive = async (b) => {
    await sb.from('bundles').update({ active: !b.active }).eq('id', b.id);
    refresh();
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-8">
      <div className="sm:flex sm:items-center mb-6">
        <div className="sm:flex-auto">
          <h1 className="text-xl font-semibold text-gray-900">Dynamic Bundles</h1>
          <p className="mt-2 text-sm text-gray-700">Create upsell bundles shown on product pages.</p>
        </div>
        <div className="mt-4 sm:mt-0">
          <button onClick={openCreate} className="inline-flex items-center rounded-md border border-transparent bg-brand-forest px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-gold">
            Add bundle
          </button>
        </div>
      </div>

      {message && <div className="mb-4 rounded-md bg-green-50 px-4 py-2 text-sm text-green-700">{message}</div>}

      {showForm && (
        <div className="mb-6 rounded-lg border border-gray-200 bg-white p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700">Title</label>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Discount %</label>
              <input type="number" value={form.discount_percentage}
                onChange={(e) => setForm({ ...form, discount_percentage: parseFloat(e.target.value) })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Primary Product</label>
              <select value={form.primary_product_id} onChange={(e) => setForm({ ...form, primary_product_id: e.target.value })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest">
                <option value="">Select…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Add-on Product</label>
              <select value={form.bundle_product_id} onChange={(e) => setForm({ ...form, bundle_product_id: e.target.value })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest">
                <option value="">Select…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest" rows={2} />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
              <label className="text-sm text-gray-700">Active</label>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={save} disabled={loading}
              className="rounded-md bg-brand-forest px-4 py-2 text-sm font-medium text-white hover:bg-brand-gold disabled:opacity-50">
              {editing ? 'Update' : 'Create'}
            </button>
            <button onClick={() => setShowForm(false)}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700">Cancel</button>
          </div>
        </div>
      )}

      <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
        <table className="min-w-full divide-y divide-gray-300">
          <thead className="bg-gray-50">
            <tr>
              <th className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900">Bundle</th>
              <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Discount</th>
              <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Status</th>
              <th className="relative py-3.5 pl-3 pr-4 text-right"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {bundles.map((b) => (
              <tr key={b.id}>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900">{b.title}</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{b.discount_percentage}% OFF</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm">
                  <button onClick={() => toggleActive(b)} className={`rounded-full px-2 text-xs font-semibold ${b.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                    {b.active ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium">
                  <button onClick={() => openEdit(b)} className="text-brand-forest hover:text-brand-gold mr-3">Edit</button>
                  <button onClick={() => remove(b.id)} className="text-red-600 hover:text-red-800">Delete</button>
                </td>
              </tr>
            ))}
            {bundles.length === 0 && (
              <tr><td colSpan={4} className="py-10 text-center text-sm text-gray-500">No bundles yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
