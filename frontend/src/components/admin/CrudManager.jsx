import React, { useState } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
const sb = getBrowserAuthClient();

/**
 * Generic, data-driven admin CRUD manager.
 * `columns`: [{ key, label, type?: 'text'|'number'|'textarea'|'checkbox'|'json'|'select', options? }]
 * `table`: Supabase table name.
 * `title`, `description`: header text.
 * Editing happens entirely client-side against the authenticated Supabase client.
 */
export default function CrudManager({ table, columns, title, description, /** @type {any[]} */ initialRows = [], orderBy = 'created_at', idKey = 'id' }) {
  const [rows, setRows] = useState(initialRows);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [message, setMessage] = useState('');

  const blank = () => {
    const f = {};
    columns.forEach((c) => { if (c.type === 'checkbox') f[c.key] = false; else if (c.type === 'number') f[c.key] = 0; else f[c.key] = ''; });
    return f;
  };

  const refresh = async () => {
    const { data } = await sb.from(table).select('*').order(orderBy, { ascending: false });
    setRows(data || []);
  };

  const openCreate = () => { setEditing(null); setForm(blank()); setShowForm(true); };
  const openEdit = (r) => { setEditing(r); setForm({ ...r }); setShowForm(true); };

  const save = async () => {
    setMessage('');
    const payload = { ...form };
    columns.forEach((c) => { if (c.type === 'json' && typeof payload[c.key] === 'string') { try { payload[c.key] = JSON.parse(payload[c.key] || '[]'); } catch { payload[c.key] = []; } } });
    if (editing) {
      const { error } = await sb.from(table).update(payload).eq(idKey, editing[idKey]);
      if (error) setMessage(error.message); else setMessage('Updated.');
    } else {
      const { error } = await sb.from(table).insert([payload]);
      if (error) setMessage(error.message); else setMessage('Created.');
    }
    setShowForm(false); setEditing(null); refresh();
  };

  const remove = async (id) => {
    if (!confirm('Delete this item?')) return;
    await sb.from(table).delete().eq(idKey, id);
    refresh();
  };

  const toggle = async (r, key) => {
    await sb.from(table).update({ [key]: !r[key] }).eq(idKey, r[idKey]);
    refresh();
  };

  const renderCell = (r, c) => {
    const v = r[c.key];
    if (c.type === 'checkbox') return v ? 'Yes' : 'No';
    if (c.type === 'json') return Array.isArray(v) ? `${v.length} items` : '—';
    if (c.type === 'number' && c.key.includes('rate')) return v;
    return String(v ?? '');
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-8">
      <div className="sm:flex sm:items-center mb-6">
        <div className="sm:flex-auto">
          <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
          <p className="mt-2 text-sm text-gray-700">{description}</p>
        </div>
        <div className="mt-4 sm:mt-0">
          <button onClick={openCreate} className="inline-flex items-center rounded-md border border-transparent bg-brand-forest px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-gold">Add</button>
        </div>
      </div>

      {message && <div className="mb-4 rounded-md bg-green-50 px-4 py-2 text-sm text-green-700">{message}</div>}

      {showForm && (
        <div className="mb-6 rounded-lg border border-gray-200 bg-white p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {columns.map((c) => (
              <div key={c.key} className={c.type === 'textarea' || c.type === 'json' ? 'md:col-span-2' : ''}>
                <label className="block text-sm font-medium text-gray-700">{c.label}</label>
                {c.type === 'textarea' ? (
                  <textarea value={form[c.key] ?? ''} onChange={(e) => setForm({ ...form, [c.key]: e.target.value })} rows={2}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest" />
                ) : c.type === 'json' ? (
                  <textarea value={typeof form[c.key] === 'string' ? form[c.key] : JSON.stringify(form[c.key] ?? [], null, 2)} onChange={(e) => setForm({ ...form, [c.key]: e.target.value })} rows={3}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest font-mono text-xs" />
                ) : c.type === 'checkbox' ? (
                  <input type="checkbox" checked={!!form[c.key]} onChange={(e) => setForm({ ...form, [c.key]: e.target.checked })} className="mt-2" />
                ) : c.type === 'select' ? (
                  <select value={form[c.key] ?? ''} onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest">
                    <option value="">Select…</option>
                    {c.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <input type={c.type === 'number' ? 'number' : 'text'} value={form[c.key] ?? ''} onChange={(e) => setForm({ ...form, [c.key]: c.type === 'number' ? parseFloat(e.target.value) : e.target.value })}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-forest" />
                )}
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={save} className="rounded-md bg-brand-forest px-4 py-2 text-sm font-medium text-white hover:bg-brand-gold">Save</button>
            <button onClick={() => setShowForm(false)} className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700">Cancel</button>
          </div>
        </div>
      )}

      <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
        <table className="min-w-full divide-y divide-gray-300">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((c) => <th key={c.key} className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">{c.label}</th>)}
              <th className="relative py-3.5 pl-3 pr-4 text-right"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {rows.map((r) => (
              <tr key={r.id}>
                {columns.map((c) => (
                  <td key={c.key} className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                    {c.type === 'checkbox' ? (
                      <button onClick={() => toggle(r, c.key)} className={`rounded-full px-2 text-xs font-semibold ${r[c.key] ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>{r[c.key] ? 'On' : 'Off'}</button>
                    ) : renderCell(r, c)}
                  </td>
                ))}
                <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium">
                  <button onClick={() => openEdit(r)} className="text-brand-forest hover:text-brand-gold mr-3">Edit</button>
                  <button onClick={() => remove(r.id)} className="text-red-600 hover:text-red-800">Delete</button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={columns.length + 1} className="py-10 text-center text-sm text-gray-500">No items yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
