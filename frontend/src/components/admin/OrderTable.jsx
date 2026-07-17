import React, { useState } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
const sb = getBrowserAuthClient();

const statusColors = {
  pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  processing: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  shipped: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  delivered: 'bg-green-500/10 text-green-400 border-green-500/20',
  cancelled: 'bg-red-500/10 text-red-400 border-red-500/20',
};

const statusFlow = ['pending', 'processing', 'shipped', 'delivered'];

export default function OrderTable({ orders: initialOrders = [] }) {
  const [orders, setOrders] = useState(initialOrders);
  const [updatingId, setUpdatingId] = useState(null);

  const updateStatus = async (orderId, newStatus) => {
    setUpdatingId(orderId);
    try {
      const { error } = await sb
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);

      if (error) throw error;

      setOrders(orders.map(o =>
        o.id === orderId ? { ...o, status: newStatus } : o
      ));
    } catch (err) {
      alert('Failed to update status: ' + err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  if (orders.length === 0) {
    return (
      <div className="text-center py-16">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-700 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
        <p className="text-gray-500 text-sm">No orders yet</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-800">
            <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Order</th>
            <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
            <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Items</th>
            <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
            <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
            <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
            <th className="text-right py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-800/50">
          {orders.map((order) => (
            <tr key={order.id} className="hover:bg-gray-800/30 transition-colors">
              <td className="py-3 px-4">
                <span className="text-sm font-mono text-brand-gold">#{order.id.slice(0, 8).toUpperCase()}</span>
              </td>
              <td className="py-3 px-4">
                <p className="text-sm text-gray-300">{order.shipping_name || 'N/A'}</p>
                <p className="text-xs text-gray-600">{order.shipping_phone || ''}</p>
              </td>
              <td className="py-3 px-4">
                <span className="text-sm text-gray-400">{order.order_items?.length || 0} items</span>
              </td>
              <td className="py-3 px-4">
                <span className="text-sm font-medium text-gray-200">৳ {Number(order.total).toLocaleString()}</span>
              </td>
              <td className="py-3 px-4">
                <span className={`inline-flex text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded border ${statusColors[order.status] || 'bg-gray-800 text-gray-400 border-gray-700'}`}>
                  {order.status}
                </span>
              </td>
              <td className="py-3 px-4">
                <span className="text-xs text-gray-500">
                  {new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </td>
              <td className="py-3 px-4 text-right">
                {order.status !== 'delivered' && order.status !== 'cancelled' ? (
                  <div className="flex items-center justify-end gap-2">
                    <select
                      value={order.status}
                      onChange={(e) => updateStatus(order.id, e.target.value)}
                      disabled={updatingId === order.id}
                      className="px-2 py-1 bg-gray-800 border border-gray-700 text-gray-300 text-xs rounded cursor-pointer focus:outline-none focus:border-brand-gold disabled:opacity-50"
                    >
                      {statusFlow.map(s => (
                        <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                      ))}
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                ) : (
                  <span className="text-xs text-gray-600">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
