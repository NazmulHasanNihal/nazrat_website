import React from 'react';
import { useState, useEffect } from 'react';
import { addCartItem } from '../store/cartStore';

export default function StickyCart({ product }) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      // Show sticky cart when scrolled past 500px
      if (window.scrollY > 500) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white shadow-[0_-4px_20px_rgba(0,0,0,0.05)] border-t border-gray-100 z-40 transform transition-transform duration-500 translate-y-0">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <div className="hidden md:flex items-center gap-4">
          <img src={product.imageUrl} alt={product.title} loading="lazy" decoding="async" className="w-12 h-16 object-cover rounded-sm" />
          <div>
            <h4 className="text-sm font-medium text-gray-900">{product.title}</h4>
            <p className="text-xs text-brand-forest font-semibold">{product.price}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4 w-full md:w-auto">
          {product.stock <= 0 && !product.allow_preorder ? (
            <button 
              disabled
              className="flex-1 md:w-64 bg-gray-200 text-gray-500 py-3 font-semibold tracking-widest uppercase text-sm cursor-not-allowed"
            >
              Sold Out
            </button>
          ) : (
            <button 
              onClick={() => addCartItem({ id: product.id, title: product.title, price: product.price, imageUrl: product.imageUrl })}
              className="flex-1 md:w-64 bg-brand-forest text-brand-cream py-3 font-semibold tracking-widest uppercase text-sm hover:bg-brand-gold transition-colors duration-300"
            >
              {product.stock <= 0 ? 'Pre-Order Now' : 'Add To Cart'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

