import { useState, useMemo } from 'react';
import { BD_DIVISIONS, calculateBdShippingFee, normalizeBdPhone, isValidBdPhone } from '../../../data/bdLocations';
import { adminFetch } from './adminFetch';

export default function ErpPosTerminal({ products = [] }) {
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [division, setDivision] = useState(BD_DIVISIONS[0].name);
  const [district, setDistrict] = useState(BD_DIVISIONS[0].districts[0].name);
  const [area, setArea] = useState(BD_DIVISIONS[0].districts[0].areas[0].name);
  const [address, setAddress] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [notes, setNotes] = useState('Facebook / WhatsApp DM Order');
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);

  const divObj = BD_DIVISIONS.find((d) => d.name === division) || BD_DIVISIONS[0];
  const distObj = divObj.districts.find((d) => d.name === district) || divObj.districts[0];

  const matchingProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 10);
    return products
      .filter(
        (p) =>
          (p.title || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.id || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, products]);

  const addLine = (p) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product_id === p.id);
      if (existing) {
        return prev.map((item) =>
          item.product_id === p.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          product_id: p.id,
          sku: p.sku || p.id,
          title: p.title,
          price: Number(String(p.price).replace(/[^\d.]/g, '')) || 0,
          quantity: 1,
          variant: 'DM Order',
          image_url: p.image_url,
        },
      ];
    });
  };

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product_id === productId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shipping = calculateBdShippingFee({ division, district, area });
  const total = subtotal + shipping.fee;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return alert('Add at least one SKU to the order.');
    const normalizedPhone = normalizeBdPhone(phone);
    if (!isValidBdPhone(normalizedPhone)) {
      return alert('Please enter a valid Bangladesh mobile number (01XXXXXXXXX).');
    }

    try {
      setSubmitting(true);
      const res = await adminFetch('/admin/api/pos-order', {
        method: 'POST',
        body: JSON.stringify({
          items: cart,
          full_name: fullName,
          phone: normalizedPhone,
          email: email || null,
          division,
          district,
          area,
          delivery_zone: shipping.zone,
          shipping_fee: shipping.fee,
          address,
          coupon_code: couponCode || null,
          order_notes: notes,
          payment_method: 'cod',
          include_vat: false,
        }),
      });
      setCreatedOrder(res.order);
      setCart([]);
      setFullName('');
      setPhone('');
      setAddress('');
      setCouponCode('');
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Instant SKU Search & Cart */}
      <div className="lg:col-span-7 bg-gray-900 border border-gray-800 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-lg font-serif text-gray-100">Quick SKU / Product Search</h2>
          <p className="text-xs text-gray-400">Type code (e.g. NZ-CT-CYN-261) or product name to add.</p>
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search SKU, ID, or title..."
          className="w-full bg-gray-950 border border-gray-700 rounded px-4 py-2.5 text-sm text-gray-100 focus:border-brand-gold focus:outline-none"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
          {matchingProducts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => addLine(p)}
              disabled={(p.stock ?? 0) <= 0 && !p.allow_preorder}
              className="text-left p-3 rounded border border-gray-800 bg-gray-950/60 hover:border-brand-gold transition-colors flex items-center justify-between gap-3 disabled:opacity-40"
            >
              <div className="min-w-0">
                <p className="text-xs font-mono text-brand-gold truncate">{p.sku || p.id}</p>
                <p className="text-sm text-gray-100 font-medium truncate">{p.title}</p>
                <p className="text-xs text-gray-400">৳ {Number(p.price).toLocaleString()} • Stock: {p.stock ?? 0}</p>
              </div>
              <span className="text-xs font-bold text-emerald-400 shrink-0">+ Add</span>
            </button>
          ))}
        </div>

        {/* Selected Items */}
        <div className="border-t border-gray-800 pt-4">
          <h3 className="text-xs uppercase tracking-wider text-gray-400 mb-3">Order Bag ({cart.length} SKUs)</h3>
          {cart.length === 0 ? (
            <p className="text-xs text-gray-500">Click products above to build a DM order.</p>
          ) : (
            <div className="space-y-2">
              {cart.map((item) => (
                <div key={item.product_id} className="flex items-center justify-between bg-gray-950 p-3 rounded border border-gray-800">
                  <div>
                    <p className="text-sm text-gray-100 font-medium">{item.title}</p>
                    <p className="text-xs text-gray-500 font-mono">{item.sku} • ৳{item.price}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => updateQty(item.product_id, -1)} className="px-2 py-0.5 bg-gray-800 rounded text-gray-200">-</button>
                    <span className="text-sm font-bold text-gray-100 w-6 text-center">{item.quantity}</span>
                    <button type="button" onClick={() => updateQty(item.product_id, 1)} className="px-2 py-0.5 bg-gray-800 rounded text-gray-200">+</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Customer & Delivery Form */}
      <div className="lg:col-span-5 bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-lg font-serif text-gray-100 mb-4">15-Second DM Order Entry</h2>

        {createdOrder && (
          <div className="mb-4 p-4 rounded bg-emerald-950/60 border border-emerald-500/40">
            <p className="text-xs font-bold text-emerald-300 uppercase">DM Order Created &amp; Stock Deducted</p>
            <p className="text-xs text-gray-200 mt-1 font-mono">ID: {createdOrder.order_id}</p>
            <p className="text-xs text-gray-200">Total: ৳ {Number(createdOrder.total_amount).toLocaleString()}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Customer Full Name"
            className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm text-gray-100"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => setPhone(normalizeBdPhone(phone))}
            placeholder="BD Phone (01XXXXXXXXX)"
            className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm text-gray-100"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (optional)"
            className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm text-gray-100"
          />

          <div className="grid grid-cols-3 gap-2">
            <select
              value={division}
              onChange={(e) => {
                const nextDiv = BD_DIVISIONS.find((d) => d.name === e.target.value) || BD_DIVISIONS[0];
                setDivision(nextDiv.name);
                setDistrict(nextDiv.districts[0].name);
                setArea(nextDiv.districts[0].areas[0].name);
              }}
              className="bg-gray-950 border border-gray-700 rounded px-2 py-2 text-xs text-gray-200"
            >
              {BD_DIVISIONS.map((d) => (
                <option key={d.name} value={d.name}>{d.name}</option>
              ))}
            </select>
            <select
              value={district}
              onChange={(e) => {
                const nextDist = divObj.districts.find((d) => d.name === e.target.value) || divObj.districts[0];
                setDistrict(nextDist.name);
                setArea(nextDist.areas[0].name);
              }}
              className="bg-gray-950 border border-gray-700 rounded px-2 py-2 text-xs text-gray-200"
            >
              {divObj.districts.map((d) => (
                <option key={d.name} value={d.name}>{d.name}</option>
              ))}
            </select>
            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="bg-gray-950 border border-gray-700 rounded px-2 py-2 text-xs text-gray-200"
            >
              {distObj.areas.map((a) => (
                <option key={a.name} value={a.name}>{a.name}</option>
              ))}
            </select>
          </div>

          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Full House / Road Address"
            className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm text-gray-100"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Coupon (optional)"
              className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-100 uppercase"
            />
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Channel Note"
              className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-100"
            />
          </div>

          <div className="border-t border-gray-800 pt-3 space-y-1 text-xs text-gray-300">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>৳ {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery ({shipping.label})</span>
              <span>৳ {shipping.fee.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-brand-gold pt-1">
              <span>Collectible COD</span>
              <span>৳ {total.toLocaleString()}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-brand-forest text-white py-3 rounded font-bold uppercase tracking-wider text-xs hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting ? 'Creating Order...' : 'Create DM Order Atomically'}
          </button>
        </form>
      </div>
    </div>
  );
}
