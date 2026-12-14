import React, { useState } from 'react';
import { Package, Truck, CheckCircle, Search, AlertCircle } from 'lucide-react';

export default function OrderTracking() {
  const [orderId, setOrderId] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [order, setOrder] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!orderId || !email) return;

    setLoading(true);
    setError(null);
    setOrder(null);

    try {
      const csrfMeta = document.querySelector('meta[name="csrf-token"]');
      const csrfToken = csrfMeta ? csrfMeta.getAttribute('content') : '';
      const res = await fetch('/api/track-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ orderId: orderId.trim(), email: email.trim() }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload?.order) {
        throw new Error(payload?.error || 'Order not found. Please check your Order ID and Email.');
      }

      setOrder(payload.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getStatusStep = (status) => {
    const s = (status || '').toLowerCase();
    if (s === 'pending') return 1;
    if (s === 'processing' || s === 'packed') return 2;
    if (s === 'shipped') return 3;
    if (s === 'delivered') return 4;
    return 1;
  };

  return (
    <div className="bg-gray-50 p-6 md:p-10 rounded-lg border border-gray-100 shadow-sm">
      {!order ? (
        <form onSubmit={handleSearch} className="space-y-6 max-w-md mx-auto">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-widest mb-2">Order ID</label>
            <input
              type="text"
              required
              placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 focus:border-brand-forest focus:ring-1 focus:ring-brand-forest outline-none text-sm bg-white"
            />
            <p className="text-[10px] text-gray-500 mt-1">You can find this in your confirmation email.</p>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-widest mb-2">Email Address</label>
            <input
              type="email"
              required
              placeholder="Your billing email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 focus:border-brand-forest focus:ring-1 focus:ring-brand-forest outline-none text-sm bg-white"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 text-red-600 text-sm rounded">
              <AlertCircle className="w-4 h-4" />
              <p>{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand-forest text-white py-4 font-semibold tracking-widest uppercase text-xs hover:bg-neutral-900 transition-all duration-300 shadow-md flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {loading ? 'Searching...' : (
              <>
                <Search className="w-4 h-4" />
                Track Order
              </>
            )}
          </button>
        </form>
      ) : (
        <div className="space-y-10 animate-fade-in">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-6">
            <div>
              <p className="text-sm text-gray-500 uppercase tracking-widest mb-1">Order Summary</p>
              <h2 className="text-xl font-serif text-gray-900">ID: <span className="text-brand-forest text-sm font-sans truncate inline-block max-w-[200px] align-bottom">{order.id}</span></h2>
              <p className="text-sm text-gray-500 mt-1">Placed on {new Date(order.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
            </div>
            <button 
              onClick={() => setOrder(null)}
              className="text-xs uppercase tracking-widest text-brand-gold hover:text-brand-forest transition-colors font-semibold"
            >
              Track Another Order
            </button>
          </div>

          {/* Timeline */}
          {order.status.toLowerCase() !== 'cancelled' ? (
            <div className="relative">
              <div className="absolute top-1/2 left-0 w-full h-1 bg-gray-200 -translate-y-1/2 z-0 hidden md:block rounded-full"></div>
              
              <div className="absolute top-1/2 left-0 h-1 bg-brand-forest -translate-y-1/2 z-0 hidden md:block rounded-full transition-all duration-1000" style={{ width: `${(getStatusStep(order.status) - 1) * 33.33}%` }}></div>

              <div className="relative z-10 flex flex-col md:flex-row justify-between gap-8 md:gap-0">
                {[
                  { step: 1, label: 'Order Placed', icon: Package },
                  { step: 2, label: 'Processing', icon: Package },
                  { step: 3, label: 'Shipped', icon: Truck },
                  { step: 4, label: 'Delivered', icon: CheckCircle },
                ].map((item) => {
                  const currentStep = getStatusStep(order.status);
                  const isCompleted = currentStep >= item.step;
                  const isActive = currentStep === item.step;
                  const Icon = item.icon;

                  return (
                    <div key={item.step} className="flex md:flex-col items-center gap-4 md:gap-3 flex-1 md:text-center">
                      <div className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-500 shrink-0 ${
                        isCompleted ? 'bg-brand-forest text-white shadow-lg' : 'bg-white border-2 border-gray-200 text-gray-400'
                      }`}>
                        <Icon className={`w-5 h-5 md:w-6 md:h-6 ${isActive ? 'animate-pulse' : ''}`} />
                      </div>
                      <div>
                        <p className={`text-sm font-bold uppercase tracking-widest ${isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>
                          {item.label}
                        </p>
                        {isActive && item.step === 3 && order.tracking_number && (
                          <p className="text-xs text-brand-forest mt-1 font-medium">In Transit</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-red-50 text-red-700 p-6 rounded-lg text-center border border-red-100">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-red-500" />
              <h3 className="font-bold text-lg uppercase tracking-widest">Order Cancelled</h3>
              <p className="text-sm mt-1">This order has been cancelled. Please contact support if you believe this is an error.</p>
            </div>
          )}

          {/* Tracking Details */}
          {order.tracking_number && (
            <div className="bg-white border border-gray-200 p-6 rounded-lg shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4 border-b border-gray-100 pb-2">Tracking Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Courier</p>
                  <p className="font-semibold text-gray-900">{order.courier_name || 'Standard Shipping'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Tracking Number</p>
                  <p className="font-mono text-gray-900">{order.tracking_number}</p>
                </div>
              </div>
              {order.tracking_url && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" className="text-brand-forest hover:text-brand-gold font-semibold text-sm underline flex items-center gap-1">
                    Track on Courier Website <Truck className="w-4 h-4" />
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Items */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4 border-b border-gray-200 pb-2">Order Items</h3>
            <div className="space-y-4">
              {order.order_items?.map((item) => (
                <div key={item.id} className="flex gap-4 items-center bg-white p-3 rounded border border-gray-100 shadow-sm">
                  {item.image_url && (
                    <img src={item.image_url} alt={item.title} loading="lazy" decoding="async" className="w-16 h-20 object-cover bg-gray-100 rounded" />
                  )}
                  <div className="flex-1">
                    <p className="font-medium text-gray-900 text-sm">{item.title}</p>
                    <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-brand-forest">৳ {parseFloat(item.price).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-6 border-t border-gray-200 pt-4 flex flex-col items-end gap-2 text-sm">
              <div className="flex justify-between w-48 text-gray-500">
                <span>Subtotal:</span>
                <span>৳ {parseFloat(order.subtotal).toLocaleString()}</span>
              </div>
              <div className="flex justify-between w-48 text-gray-500">
                <span>Shipping:</span>
                <span>৳ {parseFloat(order.shipping_fee).toLocaleString()}</span>
              </div>
              {order.discount_amount > 0 && (
                <div className="flex justify-between w-48 text-brand-gold">
                  <span>Discount:</span>
                  <span>- ৳ {parseFloat(order.discount_amount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between w-48 font-bold text-gray-900 text-base pt-2 border-t border-gray-100 mt-1">
                <span>Total:</span>
                <span className="text-brand-forest">৳ {parseFloat(order.total_amount).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
