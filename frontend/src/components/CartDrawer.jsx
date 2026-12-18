import React, { useEffect, useState, useRef } from 'react';
import { useStore } from '@nanostores/react';
import { cartItems, removeCartItem, updateCartItemQuantity, addCartItem } from '../store/cartStore';
import { isCartOpen, closeCart } from '../store/uiStore';
import { useFocusTrap } from '../lib/useFocusTrap';
import { toast } from 'sonner';
import { Plus, ShoppingBag, Sparkles, X, ShieldCheck } from 'lucide-react';
import { trackEvent } from '../lib/tracker';

// Helper to safely parse price
const parsePrice = (price) => {
  if (!price) return 0;
  const priceStr = price.toString().replace(/[^0-9]/g, '');
  return parseInt(priceStr, 10) || 0;
};

// Curated luxury add-ons to bridge the free delivery threshold
const curatedAddOns = [
  {
    id: 'addon-silk-scrunchie',
    title: 'Pure Mulberry Silk Scrunchie',
    price: '৳ 450',
    imageUrl: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?q=80&w=300&auto=format&fit=crop',
    tag: 'Boutique'
  },
  {
    id: 'addon-oud-attar',
    title: 'Royal Dehn Al Oud (3ml)',
    price: '৳ 650',
    imageUrl: 'https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?q=80&w=300&auto=format&fit=crop',
    tag: 'Fragrance'
  },
  {
    id: 'addon-gold-pin',
    title: 'Kundan Pearl Dupatta Pin',
    price: '৳ 550',
    imageUrl: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?q=80&w=300&auto=format&fit=crop',
    tag: 'Jewellery'
  }
];

export default function CartDrawer() {
  const cart = useStore(cartItems);
  const isOpen = useStore(isCartOpen);
  const [isGiftWrap, setIsGiftWrap] = useState(false);

  const drawerRef = useRef(null);
  useFocusTrap(drawerRef, isOpen);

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

  // Delivery is city-based and finalized at checkout (Dhaka ৳80 / outside ৳150).
  const deliveryCharge = isFreeShipping ? 0 : (subtotal > 0 ? 80 : 0);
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

  const handleAddQuickAddon = (addon) => {
    addCartItem({
      id: addon.id,
      title: addon.title,
      price: addon.price,
      imageUrl: addon.imageUrl,
      variant: addon.tag
    });
    toast.success(`${addon.title} added!`);
  };

  if (!mounted) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-50 transition-opacity duration-350 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        style={{ willChange: 'opacity' }}
        onClick={closeCart}
      />
      
      {/* Drawer */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        className={`fixed inset-y-0 right-0 w-full h-[100dvh] max-w-md bg-brand-alabaster/95 backdrop-blur-3xl shadow-luxe-lg z-50 flex flex-col border-l border-white/60 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
        style={{ willChange: 'transform' }}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-black/5 flex items-center justify-between shrink-0 bg-white/70 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <h2 className="text-xl sm:text-2xl font-serif text-brand-forest-deep tracking-wider uppercase drop-shadow-sm font-semibold">Shopping Bag</h2>
            <span className="bg-brand-forest text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center justify-center shadow-sm">
              {totalItems}
            </span>
          </div>
          <button 
            type="button"
            onClick={closeCart} 
            aria-label="Close Shopping Bag"
            className="p-2 text-brand-forest-deep/70 hover:text-brand-gold transition-all duration-300 hover:rotate-90 hover:scale-110 bg-white/80 rounded-full shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Shipping Dynamic Progress Bar */}
        <div className="px-6 py-4 bg-brand-champagne/70 border-b border-brand-forest/10 shrink-0">
          {amountToFreeShipping > 0 ? (
            <p className="text-xs tracking-[0.08em] uppercase text-brand-forest-deep text-center mb-2.5">
              Only <span className="font-bold text-brand-forest tabular-nums">৳ {amountToFreeShipping.toLocaleString()}</span> away from <span className="font-bold text-brand-gold-ochre">Free Delivery</span>
            </p>
          ) : (
            <p className="text-xs tracking-[0.08em] uppercase text-brand-forest font-bold text-center mb-2.5 flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-gold fill-brand-gold" />
              <span>Complimentary Express Delivery Unlocked</span>
            </p>
          )}
          <div className="h-2 w-full bg-brand-forest/10 rounded-full overflow-hidden">
            <div 
              className="h-full w-full bg-gradient-to-r from-brand-gold-soft via-brand-gold to-brand-forest transition-transform duration-700 ease-out rounded-full origin-left"
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, progressPercentage / 100))})` }}
            />
          </div>
        </div>

        {/* Dynamic Screen Reader Announcement */}
        <div className="sr-only" aria-live="polite">
          {items.length} items in shopping bag. Total amount: ৳ {totalAmount.toLocaleString()}
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-6 custom-scrollbar space-y-6">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-24 h-24 rounded-full border border-brand-gold/30 flex items-center justify-center mb-6 bg-white/90 shadow-luxe-soft">
                <img
                  src="/logo/mascot/dragonfly.webp"
                  alt="NAZRAT Dragonfly"
                  width={68}
                  height={53}
                  loading="lazy"
                  decoding="async"
                  className="object-contain mascot-float"
                />
              </div>
              <h3 className="text-xl font-serif text-brand-forest-deep mb-2 font-semibold">Your bag is empty</h3>
              <p className="text-xs text-gray-500 mb-8 max-w-[260px] leading-relaxed">
                Discover our latest unstitched luxury fabrics and signature pret collections.
              </p>
              <button 
                type="button"
                onClick={closeCart}
                className="btn-luxe w-full"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <>
              <ul className="space-y-3.5">
                {items.map(item => {
                  const itemPrice = parsePrice(item?.price);
                  const itemQty = item?.quantity || 1;
                  return (
                    <li key={item.id} className="flex gap-4 group bg-white/85 p-3.5 rounded-2xl shadow-luxe-soft hover:shadow-luxe transition-all duration-300 border border-black/5 hover:-translate-y-0.5">
                      <a href={`/products/${item.productId || item.id}`} className="w-20 h-26 flex-shrink-0 overflow-hidden bg-brand-champagne/40 rounded-xl shadow-inner relative">
                        <img
                          src={item.imageUrl || ''}
                          alt={item.title || 'Product'}
                          loading="lazy" decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                        />
                      </a>
                      
                      <div className="flex-1 flex flex-col py-0.5 min-w-0 justify-between">
                        <div>
                          <div className="flex justify-between items-start gap-2">
                            <h3 className="text-xs font-bold tracking-wider text-brand-forest-deep uppercase leading-tight group-hover:text-brand-gold transition-colors truncate">
                              <a href={`/products/${item.productId || item.id}`}>{item.title || 'Product'}</a>
                            </h3>
                            <button 
                              type="button"
                              onClick={() => {
                                trackEvent({
                                  eventName: 'remove_from_cart',
                                  productId: item.productId || item.id,
                                  properties: { quantity: itemQty },
                                });
                                removeCartItem(item.id);
                              }}
                              className="text-[10px] tracking-widest uppercase text-gray-400 hover:text-red-500 transition-colors shrink-0"
                            >
                              Remove
                            </button>
                          </div>
                          <p className="text-[10px] tracking-widest text-gray-500 mt-1 uppercase truncate font-medium">
                            {item.variant ? item.variant : (item.material || 'Unstitched Edition')}
                          </p>
                        </div>
                        
                        <div className="flex items-center justify-between pt-2">
                          <div className="flex items-center bg-brand-champagne/60 border border-black/5 rounded-full px-1 py-0.5">
                            <button 
                              type="button"
                              onClick={() => updateCartItemQuantity(item.id, Math.max(1, itemQty - 1))}
                              className="w-6 h-6 flex items-center justify-center text-brand-forest-deep/70 hover:text-brand-forest hover:bg-white rounded-full transition-all"
                            >
                              −
                            </button>
                            <span className="px-2 text-xs font-bold text-brand-forest-deep min-w-[1.5rem] text-center tabular-nums">
                              {itemQty}
                            </span>
                            <button 
                              type="button"
                              onClick={() => updateCartItemQuantity(item.id, itemQty + 1)}
                              className="w-6 h-6 flex items-center justify-center text-brand-forest-deep/70 hover:text-brand-forest hover:bg-white rounded-full transition-all"
                            >
                              +
                            </button>
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-brand-forest tabular-nums ml-2 truncate text-right">
                            {item.discountPercentage ? (
                              <>
                                <span className="line-through text-xs text-gray-400 mr-1.5">
                                  ৳ {(parsePrice(item.price) * itemQty).toLocaleString()}
                                </span>
                                ৳ {((itemPrice - (itemPrice * (item.discountPercentage / 100))) * itemQty).toLocaleString()}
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

              {/* Bridge-the-Gap Add-on Recommendations */}
              {amountToFreeShipping > 0 && amountToFreeShipping < 3500 && (
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[10px] font-bold tracking-[0.16em] uppercase text-brand-forest-deep flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-brand-gold fill-brand-gold" />
                      <span>Unlock Free Delivery With</span>
                    </span>
                  </div>
                  <div className="space-y-2">
                    {curatedAddOns.map((addon) => (
                      <div 
                        key={addon.id}
                        className="flex items-center justify-between p-2.5 bg-white/70 rounded-xl border border-black/5 hover:bg-white transition-all shadow-sm group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img 
                            src={addon.imageUrl} 
                            alt={addon.title} 
                            className="w-10 h-10 rounded-lg object-cover bg-brand-champagne/40 shrink-0" 
                          />
                          <div className="min-w-0">
                            <h4 className="text-[11px] font-semibold text-gray-800 truncate uppercase tracking-wider">{addon.title}</h4>
                            <p className="text-[11px] font-bold text-brand-forest tabular-nums">{addon.price}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddQuickAddon(addon)}
                          className="px-2.5 py-1 bg-brand-forest/10 hover:bg-brand-forest text-brand-forest hover:text-white rounded-full text-[10px] font-bold tracking-wider uppercase transition-all duration-300 flex items-center gap-1 shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Gift Wrap & Luxury Packaging Option */}
              <div className="pt-3 border-t border-black/5">
                <label className="flex items-center gap-3 cursor-pointer group bg-white/60 hover:bg-white p-3 rounded-xl transition-all duration-300 border border-black/5 shadow-sm">
                  <div className={`w-5 h-5 flex-shrink-0 rounded-md flex items-center justify-center transition-colors shadow-inner ${isGiftWrap ? 'bg-brand-forest border-brand-forest text-white' : 'border-gray-300 bg-white group-hover:border-brand-forest'}`}>
                    {isGiftWrap && (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <input type="checkbox" className="hidden" checked={isGiftWrap} onChange={() => setIsGiftWrap(!isGiftWrap)} />
                  <div className="flex-1 min-w-0">
                    <span className="block text-xs font-bold tracking-widest uppercase text-brand-forest-deep truncate">Signature Luxe Gift Box</span>
                    <span className="block text-[10px] text-gray-500 uppercase mt-0.5 tracking-wide">+ ৳ 150 (Embossed Box & Ribbon)</span>
                  </div>
                </label>
              </div>
            </>
          )}
        </div>

        {/* Footer & Checkout Action */}
        {items.length > 0 && (
          <div className="p-6 bg-white/90 backdrop-blur-2xl border-t border-black/5 shadow-luxe-lg shrink-0">
            <div className="space-y-2 mb-5">
              <div className="flex justify-between text-[11px] tracking-widest uppercase text-gray-600">
                <span>Subtotal</span>
                <span className="text-gray-900 font-bold tabular-nums">৳ {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[11px] tracking-widest uppercase text-gray-600">
                <span>VAT (5% Included)</span>
                <span className="text-gray-900 font-bold tabular-nums">৳ {vat.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[11px] tracking-widest uppercase text-gray-600">
                <span>Delivery</span>
                <span className="text-brand-forest font-bold tabular-nums">
                  {deliveryCharge === 0 && subtotal > 0 ? 'Complimentary' : `from ৳ ${deliveryCharge.toLocaleString()}`}
                </span>
              </div>
              {isGiftWrap && (
                <div className="flex justify-between text-[11px] tracking-widest uppercase text-gray-600">
                  <span>Gift Box</span>
                  <span className="text-gray-900 font-bold tabular-nums">৳ {giftWrapCharge.toLocaleString()}</span>
                </div>
              )}
              <div className="pt-3 border-t border-black/5 flex justify-between items-end">
                <div>
                  <span className="block text-xs font-bold tracking-[0.14em] uppercase text-brand-forest-deep">Estimated Total</span>
                </div>
                <span className="text-2xl font-serif font-bold text-brand-forest-deep tabular-nums">৳ {totalAmount.toLocaleString()}</span>
              </div>
            </div>
            
            <a href="/checkout" className="btn-luxe w-full shadow-luxe-lg">
              Proceed to Secure Checkout
            </a>
            <p className="text-center text-[9px] text-gray-500 uppercase tracking-widest mt-3 flex items-center justify-center gap-1.5 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-forest" />
              <span>Official NAZRAT Luxury Guarantee & bKash Verified</span>
            </p>
          </div>
        )}
      </div>
    </>
  );
}
