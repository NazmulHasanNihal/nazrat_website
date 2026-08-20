import React, { useState, useEffect } from 'react';
import { useStore } from '@nanostores/react';
import { cartItems, clearCart } from '../store/cartStore';
import { supabase } from '../lib/supabase';
import { activeCurrency, formatCurrency } from '../store/currencyStore';

declare global {
  interface Window {
    _klOnsite: any;
    __klaviyoProductData: any;
  }
}

interface CartItem {
  productId: string;
  title: string;
  price: string | number;
  quantity: number;
  imageUrl: string;
  variant?: string;
  isBundleItem?: boolean;
  discountPercentage?: number;
}

interface FormData {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  notes?: string;
  postalCode?: string;
  paymentMethod?: string;
}

interface Coupon {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  used_count?: number;
}

// Helper to safely parse price (removes currency symbols, commas)
const parsePrice = (price: string | number): number => {
  if (!price) return 0;
  const priceStr = price.toString().replace(/[^\d]/g, '');
  return parseInt(priceStr, 10) || 0;
};

export default function CheckoutFlow() {
  const cart = useStore(cartItems);
  const currency = useStore(activeCurrency);
  const [isClient, setIsClient] = useState(false);
  
  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    phone: '',
    email: '',
    address: '',
    city: 'Dhaka',
    notes: '',
    postalCode: '',
    paymentMethod: 'cod'
  });
  
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [isBkashRedirect, setIsBkashRedirect] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [userPoints, setUserPoints] = useState(0);

  useEffect(() => {
    setIsClient(true);
    
    // Trigger Klaviyo Checkout Started Event
    if (typeof window !== 'undefined' && window._klOnsite && Object.keys(cart).length > 0) {
      const cartItemsArray = Object.values(cart);
      const cartValue = cartItemsArray.reduce((sum, item) => sum + (parsePrice(item.price) * item.quantity), 0);
      
      window._klOnsite.push(['track', 'Checkout Started', {
        '$value': cartValue,
        'ItemNames': cartItemsArray.map(item => item.title),
        'Items': cartItemsArray.map(item => ({
          'ProductID': item.productId,
          'SKU': item.productId,
          'ProductName': item.title,
          'Quantity': item.quantity,
          'ItemPrice': parsePrice(item.price),
          'RowTotal': parsePrice(item.price) * item.quantity,
          'ProductURL': window.location.origin + `/products/${item.productId}`,
          'ImageURL': item.imageUrl
        }))
      }]);
    }
    
    // Fetch user points for VIP Free Shipping
    const fetchPoints = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('loyalty_points')
          .eq('id', session.user.id)
          .single();
        if (profile) {
          setUserPoints(profile.loyalty_points || 0);
        }
      }
    };
    fetchPoints();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleEmailBlur = async () => {
    if (!formData.email || !formData.email.includes('@')) return;
    
    try {
      const cartItemsArray = Object.values(cart);
      const subtotalVal = cartItemsArray.reduce((sum, item) => {
        const rawPrice = parsePrice(item.price);
        const itemPrice = item.discountPercentage 
          ? rawPrice - (rawPrice * (item.discountPercentage / 100)) 
          : rawPrice;
        return sum + (itemPrice * item.quantity);
      }, 0);

      await supabase
        .from('abandoned_carts')
        .upsert({ 
          email: formData.email, 
          cart_data: cartItemsArray,
          subtotal: subtotalVal
        }, { onConflict: 'email' });
    } catch (e) {
      // Silently fail for cart tracking
      console.error("Cart track error:", e);
    }
  };

  const cartArray = Object.values(cart);
  const subtotal = cartArray.reduce((sum, item) => {
    const rawPrice = parsePrice(item.price);
    const itemPrice = item.discountPercentage 
      ? rawPrice - (rawPrice * (item.discountPercentage / 100)) 
      : rawPrice;
    return sum + (itemPrice * item.quantity);
  }, 0);
  
  const shippingFee = formData.city === 'Dhaka' ? 80 : 150;
  const vat = Math.round(subtotal * 0.05);
  
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMessage, setCouponMessage] = useState('');

  const handleApplyCoupon = async () => {
    if (!couponCode) return;
    setCouponMessage('');
    try {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', couponCode.toUpperCase())
        .eq('is_active', true)
        .single();
        
      if (error || !data) {
        setCouponMessage('Invalid or expired coupon.');
        setAppliedCoupon(null);
        return;
      }
      
      setAppliedCoupon(data);
      setCouponMessage('Coupon applied successfully!');
    } catch (err) {
      console.error(err);
      setCouponMessage('Error verifying coupon.');
    }
  };

  const discountAmount = appliedCoupon 
    ? (appliedCoupon.discount_type === 'percentage' 
        ? (subtotal * (appliedCoupon.discount_value / 100)) 
        : appliedCoupon.discount_value)
    : 0;

  const total = Math.max(0, subtotal - discountAmount) + shippingFee + vat;

  const [orderId, setOrderId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // 1. Get current authenticated user (if any)
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id || null;

      // 1. Send all data to secure Edge Function for validation and insertion
      const response = await supabase.functions.invoke('create-order', {
        body: {
          cartItems: cartArray,
          formData: { ...formData, paymentMethod },
          couponCode: appliedCoupon ? appliedCoupon.code : couponCode,
          userId,
          currency
        }
      });

      if (response.error) throw response.error;
      const { orderId: newOrderId, bkashURL } = response.data;

      // bKash: send the customer to the bKash gateway to complete payment.
      if (bkashURL) {
        window.location.href = bkashURL;
        return;
      }

      // 2. Trigger Email Receipt (Fire and forget, with CSRF protection)
      if (formData.email && newOrderId) {
        const csrfMeta = document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null;
        const csrfToken = csrfMeta ? csrfMeta.content : '';

        fetch('/api/send-receipt', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            ...(csrfToken ? { 'x-csrf-token': csrfToken } : {})
          },
          body: JSON.stringify({
            orderId: newOrderId,
            email: formData.email,
            fullName: formData.fullName,
            subtotal: subtotal.toLocaleString(),
            total: total.toLocaleString(),
            items: cartArray
          })
        }).catch(err => console.error("Email send failed:", err));
      }

      // 3. Mark Abandoned Cart as Recovered if applicable
      if (formData.email) {
        supabase
          .from('abandoned_carts')
          .update({ recovered: true })
          .eq('email', formData.email)
          .then(({ error }) => {
            if (error) console.error("Failed to recover cart:", error);
          });
      }

      // 4. Success! Clear cart and show confirmation
      setOrderId(newOrderId);
      setOrderSuccess(true);
      clearCart();
    } catch (error: any) {
      console.error("Checkout failed:", error);
      alert("Failed to place order: " + (error.message || 'Unknown error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isClient) return <div className="min-h-screen"></div>;

  if (orderSuccess) {
    return (
      <div className="max-w-2xl mx-auto py-24 text-center">
        <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-4xl font-serif text-brand-forest mb-4">Order Confirmed</h1>
        <p className="text-gray-600 mb-2">Thank you for shopping with NAZRAT. Your luxury pieces are being prepared.</p>
        <p className="text-sm font-medium text-brand-forest mb-8">Order ID: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{orderId}</span></p>
        <a href="/" className="bg-brand-forest text-white px-8 py-3 font-semibold tracking-widest uppercase text-xs hover:bg-brand-gold transition-colors">
          Return to Boutique
        </a>
      </div>
    );
  }

  if (cartArray.length === 0) {
    return (
      <div className="max-w-2xl mx-auto py-24 text-center">
        <h1 className="text-3xl font-serif text-brand-forest mb-4">Your Bag is Empty</h1>
        <p className="text-gray-600 mb-8">Discover our latest unstitched collections.</p>
        <a href="/products" className="bg-brand-gold text-brand-forest px-8 py-3 font-semibold tracking-widest uppercase text-xs hover:bg-black hover:text-white transition-colors">
          Shop Now
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-12 max-w-6xl mx-auto">
      {/* Left Column: Shipping Form */}
      <div className="w-full lg:w-[55%]">
        <h2 className="text-2xl font-serif text-brand-forest mb-6">Shipping Details</h2>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold tracking-widest uppercase text-gray-500 mb-2">Full Name</label>
              <input required type="text" name="fullName" value={formData.fullName} onChange={handleInputChange} className="w-full border-b border-gray-300 py-2 focus:outline-none focus:border-brand-gold bg-transparent transition-colors" placeholder="Jane Doe" />
            </div>
            <div>
              <label className="block text-xs font-semibold tracking-widest uppercase text-gray-500 mb-2">Phone Number</label>
              <input required type="tel" name="phone" value={formData.phone} onChange={handleInputChange} className="w-full border-b border-gray-300 py-2 focus:outline-none focus:border-brand-gold bg-transparent transition-colors" placeholder="+880 1..." />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold tracking-widest uppercase text-gray-500 mb-2">Email Address (Optional but recommended for receipts)</label>
            <input type="email" name="email" value={formData.email} onChange={handleInputChange} onBlur={handleEmailBlur} className="w-full border-b border-gray-300 py-2 focus:outline-none focus:border-brand-gold bg-transparent transition-colors" placeholder="jane@example.com" />
          </div>

          <div>
            <label className="block text-xs font-semibold tracking-widest uppercase text-gray-500 mb-2">Delivery Address</label>
            <input required type="text" name="address" value={formData.address} onChange={handleInputChange} className="w-full border-b border-gray-300 py-2 focus:outline-none focus:border-brand-gold bg-transparent transition-colors" placeholder="House/Flat No, Street, Area" />
          </div>

          <div>
            <label className="block text-xs font-semibold tracking-widest uppercase text-gray-500 mb-2">City</label>
            <select name="city" value={formData.city} onChange={handleInputChange} className="w-full border-b border-gray-300 py-2 focus:outline-none focus:border-brand-gold bg-transparent transition-colors">
              <option value="Dhaka">Inside Dhaka (৳80)</option>
              <option value="Outside Dhaka">Outside Dhaka (৳150)</option>
            </select>
          </div>

          <h2 className="text-2xl font-serif text-brand-forest mb-4 mt-10">Payment Method</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* COD Option */}
            <div 
              onClick={() => setPaymentMethod('cod')}
              className={`border p-4 cursor-pointer transition-all ${paymentMethod === 'cod' ? 'border-brand-gold bg-brand-gold/5' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-sm">Cash on Delivery</span>
                <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${paymentMethod === 'cod' ? 'border-brand-gold' : 'border-gray-300'}`}>
                  {paymentMethod === 'cod' && <div className="w-2 h-2 bg-brand-gold rounded-full"></div>}
                </div>
              </div>
              <p className="text-xs text-gray-500">Pay with cash upon delivery.</p>
            </div>
            
            {/* bKash Option */}
            <div 
              onClick={() => setPaymentMethod('bkash')}
              className={`border p-4 cursor-pointer transition-all ${paymentMethod === 'bkash' ? 'border-pink-500 bg-pink-50' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-sm text-pink-600">bKash</span>
                <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${paymentMethod === 'bkash' ? 'border-pink-500' : 'border-gray-300'}`}>
                  {paymentMethod === 'bkash' && <div className="w-2 h-2 bg-pink-500 rounded-full"></div>}
                </div>
              </div>
              <p className="text-xs text-gray-500">Secure mobile payment.</p>
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="w-full bg-brand-forest text-white py-4 font-bold tracking-widest uppercase text-sm hover:bg-brand-gold transition-colors mt-8 disabled:opacity-70 flex justify-center items-center gap-2"
          >
            {isSubmitting ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </>
            ) : (
              `Complete Order • ${formatCurrency(total, currency)}`
            )}
          </button>
        </form>
      </div>

      {/* Right Column: Order Summary */}
      <div className="w-full lg:w-[45%]">
        <div className="bg-gray-50 p-6 md:p-8 rounded-sm sticky top-28">
          <h2 className="text-xl font-serif text-brand-forest mb-6">Order Summary</h2>
          
          <div className="space-y-4 mb-6 max-h-[40vh] overflow-y-auto pr-2">
            {cartArray.map(item => (
              <div key={item.id} className="flex gap-4">
                <div className="w-16 h-20 bg-white border border-gray-100 flex-shrink-0">
                  <img src={item.imageUrl} alt={item.title} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 flex flex-col justify-center">
                  <h4 className="text-sm font-medium text-gray-900 line-clamp-1">{item.title}</h4>
                  {item.variant && <p className="text-[10px] text-gray-500 mt-0.5">{item.variant}</p>}
                  {item.discountPercentage && <p className="text-[10px] text-brand-gold font-bold mt-0.5">Bundle Discount (-{item.discountPercentage}%)</p>}
                  <p className="text-xs text-gray-500 mt-1">Qty: {item.quantity}</p>
                </div>
                <div className="flex items-center justify-end text-right">
                  <span className="text-sm font-semibold text-brand-forest">
                    {item.discountPercentage ? (
                      <>
                        <span className="line-through text-xs text-gray-400 mr-2">
                          {formatCurrency(parsePrice(item.price) * item.quantity, currency)}
                        </span>
                        {formatCurrency((parsePrice(item.price) - (parsePrice(item.price) * (item.discountPercentage / 100))) * item.quantity, currency)}
                      </>
                    ) : (
                      formatCurrency(parsePrice(item.price) * item.quantity, currency)
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-200 pt-4 space-y-3 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal, currency)}</span>
            </div>
            {appliedCoupon && (
              <div className="flex justify-between text-brand-forest font-medium">
                <span>Discount ({appliedCoupon.code})</span>
                <span>- {formatCurrency(discountAmount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span>Shipping ({formData.city})</span>
              <span>{formatCurrency(shippingFee, currency)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>VAT (5%)</span>
              <span>{formatCurrency(vat, currency)}</span>
            </div>
          </div>
          
          <div className="border-t border-gray-200 mt-4 pt-4 pb-4">
            <div className="flex gap-2">
              <input 
                type="text" 
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Gift card or discount code" 
                className="flex-1 border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:border-brand-gold uppercase"
              />
              <button 
                type="button"
                onClick={handleApplyCoupon}
                className="bg-gray-900 text-white px-4 py-2 text-sm font-medium hover:bg-brand-gold hover:text-black transition-colors"
              >
                Apply
              </button>
            </div>
            {couponMessage && <p className={`text-xs mt-2 ${appliedCoupon ? 'text-green-600' : 'text-red-500'}`}>{couponMessage}</p>}
          </div>
          
          <div className="border-t border-gray-200 mt-4 pt-4 flex justify-between items-center">
            <span className="text-base font-semibold tracking-widest uppercase text-gray-900">Total</span>
            <span className="text-xl font-bold text-brand-forest">{formatCurrency(total, currency)}</span>
          </div>
          <div className="mt-2 text-right">
             <span className="text-[10px] text-brand-gold uppercase tracking-widest font-bold">✨ Earn {Math.floor(total / 100)} Loyalty Points</span>
          </div>
        </div>
      </div>
    </div>
  );
}
