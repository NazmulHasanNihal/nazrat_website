import React from 'react';
import { useStore } from '@nanostores/react';
import { cartItems } from '../store/cartStore';
import { isCartOpen } from '../store/uiStore';

// Helper to safely parse price
const parsePrice = (price) => {
  if (!price) return 0;
  const priceStr = price.toString().replace(/[^0-9]/g, '');
  return parseInt(priceStr, 10) || 0;
};

export default function FloatingCartWidget() {
  const cart = useStore(cartItems);
  const items = Object.values(cart || {});
  
  const totalItems = items.reduce((sum, item) => sum + (item?.quantity || 0), 0);
  
  const subtotal = items.reduce((sum, item) => {
    return sum + (parsePrice(item?.price) * (item?.quantity || 0));
  }, 0);

  const handleOpenCart = () => {
    isCartOpen.set(true);
  };

  return (
    <div 
      className="fixed right-0 top-1/2 -translate-y-1/2 z-[40] cursor-pointer shadow-2xl hover:-translate-x-1 transition-transform duration-300 rounded-l-xl overflow-hidden flex flex-col w-[72px]"
      onClick={handleOpenCart}
    >
      {/* Top Half (Dark Blue) */}
      <div className="bg-brand-forest text-white flex flex-col items-center justify-center py-3 px-1">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
        <span className="text-[10px] font-bold tracking-wider uppercase text-center leading-tight">
          {totalItems} {totalItems === 1 ? 'Item' : 'Items'}
        </span>
      </div>
      
      {/* Bottom Half (Pink) */}
      <div className="bg-brand-gold text-neutral-900 flex items-center justify-center py-2 px-1 text-xs font-bold tracking-widest">
        ৳ {subtotal.toLocaleString()}
      </div>
    </div>
  );
}
