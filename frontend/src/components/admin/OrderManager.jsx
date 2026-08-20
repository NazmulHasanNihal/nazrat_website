import React, { useState, useEffect } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
import { logAudit } from '../../lib/audit';
const sb = getBrowserAuthClient();

export default function OrderManager() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const statuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

  const statusColors = {
    Pending: 'bg-yellow-500/10 text-yellow-400',
    Processing: 'bg-blue-500/10 text-blue-400',
    Shipped: 'bg-purple-500/10 text-purple-400',
    Delivered: 'bg-green-500/10 text-green-400',
    Cancelled: 'bg-red-500/10 text-red-400',
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const { data, error } = await sb
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrders(data || []);
    } catch (err) {
      console.error('Error fetching orders:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      setStatusUpdating(true);
      const { error } = await sb
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);

      if (error) throw error;

      await logAudit({ action: 'update-order-status', entity: 'order', entityId: orderId, detail: `Set to ${newStatus}` });
      
      // Update local state
      setOrders(orders.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder({ ...selectedOrder, status: newStatus });
      }
    } catch (err) {
      alert('Failed to update status: ' + err.message);
    } finally {
      setStatusUpdating(false);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden flex flex-col md:flex-row min-h-[600px]">
      
      {/* Left side: Orders List */}
      <div className={`w-full ${selectedOrder ? 'md:w-1/2 lg:w-5/12 hidden md:block' : ''} border-r border-gray-800 flex flex-col`}>
        <div className="p-5 border-b border-gray-800 bg-gray-900/80 backdrop-blur sticky top-0 z-10">
          <h2 className="text-lg font-semibold tracking-wider text-gray-100">Orders Manager</h2>
          <p className="text-xs text-gray-500 mt-1">Manage and update customer orders.</p>
        </div>
        
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="p-10 text-center text-gray-500 text-sm">Loading orders...</div>
          ) : orders.length === 0 ? (
            <div className="p-10 text-center text-gray-500 text-sm">No orders found.</div>
          ) : (
            <ul className="divide-y divide-gray-800">
              {orders.map((order) => (
                <li 
                  key={order.id} 
                  onClick={() => setSelectedOrder(order)}
                  className={`p-5 cursor-pointer transition-colors ${selectedOrder?.id === order.id ? 'bg-gray-800/80 border-l-4 border-l-brand-gold' : 'hover:bg-gray-800/40 border-l-4 border-l-transparent'}`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-sm font-mono text-brand-gold font-bold">#{order.id.slice(0, 8).toUpperCase()}</span>
                    <span className={`text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded ${statusColors[order.status] || 'bg-gray-800 text-gray-400'}`}>
                      {order.status}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm text-gray-300">
                    <span className="font-medium">{order.full_name}</span>
                    <span className="font-semibold text-gray-100">৳ {Number(order.total_amount).toLocaleString()}</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {new Date(order.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Right side: Order Details */}
      <div className={`w-full ${selectedOrder ? 'md:w-1/2 lg:w-7/12 flex flex-col' : 'hidden md:flex flex-col items-center justify-center bg-gray-900/50'}`}>
        {!selectedOrder ? (
          <div className="text-center">
            <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <p className="text-gray-500">Select an order to view details</p>
          </div>
        ) : (
          <>
            {/* Details Header */}
            <div className="p-5 border-b border-gray-800 flex items-center justify-between bg-gray-900/80 backdrop-blur sticky top-0 z-10">
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setSelectedOrder(null)}
                  className="md:hidden text-gray-400 hover:text-white"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <div>
                  <h3 className="text-lg font-mono text-brand-gold font-bold uppercase">Order #{selectedOrder.id.slice(0, 8)}</h3>
                  <p className="text-xs text-gray-500 mt-1">{new Date(selectedOrder.created_at).toLocaleString()}</p>
                </div>
              </div>
              
              <select 
                value={selectedOrder.status}
                onChange={(e) => handleUpdateStatus(selectedOrder.id, e.target.value)}
                disabled={statusUpdating}
                className={`bg-gray-800 border border-gray-700 text-sm rounded px-3 py-1.5 focus:outline-none focus:border-brand-gold ${statusUpdating ? 'opacity-50' : ''}`}
              >
                {statuses.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Details Content */}
            <div className="p-6 overflow-y-auto flex-1">
              
              {/* Customer Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-800">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Customer Information</h4>
                  <p className="text-sm text-gray-200 font-medium">{selectedOrder.full_name}</p>
                  <p className="text-sm text-gray-400 mt-1">{selectedOrder.phone}</p>
                  {selectedOrder.email && <p className="text-sm text-gray-400 mt-1">{selectedOrder.email}</p>}
                </div>
                
                <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-800">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Shipping Address</h4>
                  <p className="text-sm text-gray-200">{selectedOrder.address}</p>
                  <p className="text-sm text-gray-400 mt-1">{selectedOrder.city}</p>
                </div>
              </div>

              {/* Order Items */}
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4 border-b border-gray-800 pb-2">Purchased Items</h4>
              <div className="space-y-4 mb-8">
                {selectedOrder.order_items?.map(item => (
                  <div key={item.id} className="flex items-center gap-4 bg-gray-800/30 p-3 rounded-lg border border-gray-800/50">
                    <div className="w-16 h-20 bg-gray-800 rounded overflow-hidden flex-shrink-0">
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-600 text-xs">No img</div>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-200 line-clamp-1">{item.title}</p>
                      {item.variant && <p className="text-[10px] text-gray-400 mt-1">{item.variant}</p>}
                      <p className="text-xs text-gray-500 mt-1">Qty: {item.quantity}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-brand-gold">৳ {(Number(item.price) * item.quantity).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Financial Summary */}
              <div className="bg-gray-800/50 rounded-lg p-5 border border-gray-800">
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between text-gray-400">
                    <span>Subtotal</span>
                    <span>৳ {Number(selectedOrder.subtotal).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-gray-400">
                    <span>Shipping</span>
                    <span>৳ {Number(selectedOrder.shipping_fee).toLocaleString()}</span>
                  </div>
                  {Number(selectedOrder.discount_amount) > 0 && (
                    <div className="flex justify-between text-green-400">
                      <span>Discount</span>
                      <span>- ৳ {Number(selectedOrder.discount_amount).toLocaleString()}</span>
                    </div>
                  )}
                  <div className="pt-3 mt-3 border-t border-gray-700 flex justify-between items-center">
                    <span className="font-semibold text-gray-200">Total</span>
                    <span className="text-lg font-bold text-brand-gold">৳ {Number(selectedOrder.total_amount).toLocaleString()}</span>
                  </div>
                </div>
                
                <div className="mt-4 pt-4 border-t border-gray-700 flex justify-between items-center">
                  <span className="text-xs text-gray-500 uppercase tracking-wider">Payment Method</span>
                  <span className="text-sm font-medium text-gray-300 uppercase">{selectedOrder.payment_method}</span>
                </div>
              </div>

            </div>
          </>
        )}
      </div>
      
    </div>
  );
}
