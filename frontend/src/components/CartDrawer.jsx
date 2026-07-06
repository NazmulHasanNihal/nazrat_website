import React, { useEffect, useState } from 'react';
import { useStore } from '@nanostores/react';
import { cartItems, removeCartItem, updateCartItemQuantity } from '../store/cartStore';
import { isCartOpen, closeCart } from '../store/uiStore';

// Helper to safely parse price
const parsePrice = (price) => {
  if (!price) return 0;
  const priceStr = price.toString().replace(/[^0-9]/g, '');
  return parseInt(priceStr, 10) || 0;
};

export default function CartDrawer() {
  const cart = useStore(cartItems);
  const isOpen = useStore(isCartOpen);
  const [isGiftWrap, setIsGiftWrap] = useState(false);

  const items = Object.values(cart || {});
  const totalItems = items.reduce((sum, item) => sum + (item?.quantity || 0), 0);
  
  const subtotal = items.reduce((sum, item) => {
    const rawPrice = parsePrice(item?.price);
    const itemPrice = item?.discountPercentage 
      ? rawPrice - (rawPrice * (item.discountPercentage / 100)) 
      : rawPrice;
    return sum + (itemPrice * (item?.quantity || 0));
  }, 0);

  const freeShippingThreshold = 5000;
  const amountToFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const isFreeShipping = subtotal >= freeShippingThreshold;
  
  const deliveryCharge = isFreeShipping ? 0 : (subtotal > 0 ? 120 : 0);
  const vat = Math.round(subtotal * 0.05);
  const giftWrapCharge = isGiftWrap ? 150 : 0;
  const totalAmount = subtotal + deliveryCharge + vat + giftWrapCharge;

  const progressPercentage = Math.min(100, (subtotal / freeShippingThreshold) * 100);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isOpen) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = 'unset';
      }
    }
    return () => { 
      if (typeof document !== 'undefined') document.body.style.overflow = 'unset'; 
    };
  }, [isOpen]);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
    }
  }, [isOpen]);

  if (!mounted) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 bg-black/40 backdrop-blur-sm z-50 transition-opacity duration-350 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        style={{ willChange: 'opacity' }}
        onClick={closeCart}
      />
      
      {/* Drawer */}
      <div 
        className={`fixed inset-y-0 right-0 w-full h-[100dvh] max-w-md bg-white/90 backdrop-blur-3xl shadow-[0_0_50px_rgba(0,0,0,0.1)] z-50 flex flex-col border-l border-white/40 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
        style={{ willChange: 'transform' }}
      >
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/30 flex items-center justify-between shrink-0 bg-white/10 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <h2 className="text-xl sm:text-2xl font-serif text-brand-forest tracking-wider uppercase drop-shadow-sm">Shopping Bag</h2>
            <span className="bg-brand-forest/90 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center justify-center shadow-inner">
              {totalItems}
            </span>
          </div>
          <button 
            onClick={closeCart} 
            className="p-2 -mr-2 text-brand-forest/70 hover:text-brand-gold transition-all duration-300 hover:rotate-90 hover:scale-110 bg-white/20 rounded-full"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Free Shipping Bar */}
        <div className="px-6 py-4 bg-white/20 border-b border-white/20 shrink-0 backdrop-blur-md">
          {amountToFreeShipping > 0 ? (
            <p className="text-[10px] sm:text-xs tracking-widest uppercase text-brand-forest/80 text-center mb-3 drop-shadow-sm">
              You are <span className="font-bold text-brand-forest">৳ {amountToFreeShipping.toLocaleString()}</span> away from free shipping
            </p>
          ) : (
            <p className="text-[10px] sm:text-xs tracking-widest uppercase text-brand-forest font-bold text-center mb-3 flex items-center justify-center gap-2 drop-shadow-sm">
              ✨ Free Shipping Unlocked ✨
            </p>
          )}
          <div className="h-1.5 w-full bg-white/30 rounded-full overflow-hidden backdrop-blur-sm shadow-inner">
            <div 
              className="h-full bg-gradient-to-r from-brand-forest/50 to-brand-forest transition-all duration-700 ease-out"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-6 custom-scrollbar">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-20 h-20 rounded-full border border-white/50 flex items-center justify-center mb-6 bg-white/20 backdrop-blur-md shadow-lg transform transition-transform hover:scale-110 duration-500">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-brand-forest/80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <h3 className="text-xl font-serif text-brand-forest mb-3 drop-shadow-sm">Your bag is empty</h3>
              <p className="text-xs text-brand-forest/70 mb-8 max-w-[250px] leading-relaxed drop-shadow-sm">Discover our latest arrivals and elevate your wardrobe with our signature pieces.</p>
              <button 
                onClick={closeCart}
                className="px-8 py-4 bg-brand-forest/90 backdrop-blur-md text-brand-cream text-xs font-bold tracking-[0.2em] uppercase hover:bg-brand-gold hover:text-brand-forest transition-all duration-300 w-full shadow-xl hover:-translate-y-1 hover:shadow-2xl"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <ul className="space-y-4">
                {items.map(item => {
                  const itemPrice = parsePrice(item?.price);
                  const itemQty = item?.quantity || 1;
                  return (
                    <li key={item.id} className="flex gap-4 sm:gap-5 group bg-white/40 hover:bg-white/60 backdrop-blur-lg p-3 rounded-xl shadow-sm hover:shadow-lg transition-all duration-300 border border-white/50 hover:-translate-y-1">
                      <a href={`/products/${item.productId}`} className="w-20 h-28 flex-shrink-0 overflow-hidden bg-white/50 rounded-lg shadow-inner">
                        <img 
                          src={item.imageUrl || ''} 
                          alt={item.title || 'Product'} 
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out mix-blend-multiply" 
                        />
                      </a>
                      
                      <div className="flex-1 flex flex-col py-1 min-w-0">
                        <div className="flex justify-between items-start mb-2">
                          <div className="pr-3 flex-1 min-w-0">
                            <h3 className="text-xs font-bold tracking-widest text-brand-forest uppercase leading-tight group-hover:text-brand-gold transition-colors truncate drop-shadow-sm">
                              <a href={`/products/${item.productId}`}>{item.title || 'Product'}</a>
                            </h3>
                            <p className="text-[10px] tracking-wider text-brand-forest/60 mt-1.5 uppercase truncate">
                              {item.variant ? item.variant : (item.material || 'Premium Fabric')}
                            </p>
                          </div>
                          <button 
                            onClick={() => removeCartItem(item.id)}
                            className="text-[10px] tracking-widest flex-shrink-0 uppercase text-brand-forest/40 hover:text-red-500 transition-colors pt-1"
                          >
                            Remove
                          </button>
                        </div>
                        
                        <div className="mt-auto flex items-center justify-between">
                          <div className="flex items-center bg-white/50 border border-white/60 rounded-full backdrop-blur-sm shadow-inner px-1">
                            <button 
                              onClick={() => updateCartItemQuantity(item.id, Math.max(1, itemQty - 1))}
                              className="w-6 h-6 flex items-center justify-center text-brand-forest/60 hover:text-brand-forest hover:bg-white/50 rounded-full transition-all"
                            >
                              −
                            </button>
                            <span className="px-2 text-xs font-bold text-brand-forest min-w-[1.5rem] text-center">
                              {itemQty}
                            </span>
                            <button 
                              onClick={() => updateCartItemQuantity(item.id, itemQty + 1)}
                              className="w-6 h-6 flex items-center justify-center text-brand-forest/60 hover:text-brand-forest hover:bg-white/50 rounded-full transition-all"
                            >
                              +
                            </button>
                          </div>
                          <p className="text-sm font-bold text-brand-forest drop-shadow-md ml-2 truncate text-right">
                            {item.discountPercentage ? (
                              <>
                                <span className="line-through text-xs text-brand-forest/50 mr-2">
                                  ৳ {(parsePrice(item.price) * itemQty).toLocaleString()}
                                </span>
                                ৳ {((itemPrice - (itemPrice * (item.discountPercentage / 100))) * itemQty).toLocaleString()}
                                <span className="block text-[9px] text-brand-gold uppercase tracking-wider mt-0.5">
                                  Bundle Discount
                                </span>
                              </>
                            ) : (
                              `৳ ${(itemPrice * itemQty).toLocaleString()}`
                            )}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Extra Features / Upsells */}
              <div className="pt-6 border-t border-white/30">
                <label className="flex items-center gap-3 cursor-pointer group bg-white/20 hover:bg-white/40 p-3 rounded-lg backdrop-blur-md transition-all duration-300 border border-white/30 hover:shadow-md">
                  <div className={`w-5 h-5 flex-shrink-0 rounded flex items-center justify-center transition-colors shadow-inner ${isGiftWrap ? 'bg-brand-forest border-brand-forest text-white' : 'border-white/60 bg-white/50 group-hover:border-brand-forest'}`}>
                    {isGiftWrap && (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <input type="checkbox" className="hidden" checked={isGiftWrap} onChange={() => setIsGiftWrap(!isGiftWrap)} />
                  <div className="flex-1 min-w-0">
                    <span className="block text-xs font-bold tracking-widest uppercase text-brand-forest truncate drop-shadow-sm">Add Signature Gift Wrap</span>
                    <span className="block text-[10px] text-brand-forest/70 uppercase mt-0.5">+ ৳ 150</span>
                  </div>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="p-6 bg-white/40 backdrop-blur-2xl border-t border-white/50 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] shrink-0">
            <div className="space-y-2.5 mb-5">
              <div className="flex justify-between text-[10px] tracking-widest uppercase text-brand-forest/80">
                <span>Subtotal</span>
                <span className="text-brand-forest font-bold drop-shadow-sm">৳ {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[10px] tracking-widest uppercase text-brand-forest/80">
                <span>VAT (5%)</span>
                <span className="text-brand-forest font-bold drop-shadow-sm">৳ {vat.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[10px] tracking-widest uppercase text-brand-forest/80">
                <span>Delivery</span>
                <span className="text-brand-forest font-bold drop-shadow-sm">{deliveryCharge === 0 && subtotal > 0 ? 'Complimentary' : `৳ ${deliveryCharge.toLocaleString()}`}</span>
              </div>
              {isGiftWrap && (
                <div className="flex justify-between text-[10px] tracking-widest uppercase text-brand-forest/80">
                  <span>Gift Wrap</span>
                  <span className="text-brand-forest font-bold drop-shadow-sm">৳ {giftWrapCharge.toLocaleString()}</span>
                </div>
              )}
              <div className="pt-3 border-t border-white/40 flex justify-between items-end">
                <div>
                  <span className="block text-xs font-bold tracking-widest uppercase text-brand-forest drop-shadow-sm">Total</span>
                </div>
                <span className="text-2xl font-serif text-brand-forest drop-shadow-md">৳ {totalAmount.toLocaleString()}</span>
              </div>
            </div>
            
            <a href="/checkout" className="block text-center w-full bg-brand-forest/90 backdrop-blur-md text-brand-cream py-4 font-bold tracking-[0.2em] uppercase text-xs hover:bg-brand-gold hover:text-brand-forest transition-all duration-300 shadow-xl hover:-translate-y-1 hover:shadow-2xl">
              Secure Checkout
            </a>
            <p className="text-center text-[9px] text-brand-forest/60 uppercase tracking-widest mt-3 flex items-center justify-center gap-1 drop-shadow-sm">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Encrypted & Secure Payment
            </p>
          </div>
        )}
      </div>
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slideInRight {
          animation: slideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.4); border-radius: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.6); }
      `}</style>
    </>
  );
}
