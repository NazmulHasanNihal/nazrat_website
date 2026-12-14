import React from 'react';
import { useStore } from '@nanostores/react';
import { wishlistItems, removeWishlistItem, clearWishlist } from '../store/wishlistStore';
import { addCartItem } from '../store/cartStore';

export default function WishlistPage() {
  const items = useStore(wishlistItems);

  const handleAddToCart = (item) => {
    addCartItem({ id: item.id, title: item.title, price: item.price, imageUrl: item.imageUrl });
    removeWishlistItem(item.id);
  };

  if (items.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="w-24 h-24 rounded-full border border-brand-gold/25 bg-brand-cream flex items-center justify-center mx-auto mb-6 shadow-luxe-soft">
          <img
            src="/logo/mascot/dragonfly.webp"
            alt="NAZRAT Dragonfly"
            width={72}
            height={57}
            loading="lazy"
            decoding="async"
            className="object-contain mascot-float"
          />
        </div>
        <h2 className="text-xl font-serif text-gray-900 mb-3">Your wishlist is empty</h2>
        <p className="text-sm text-gray-500 mb-8 max-w-md mx-auto">
          Save your favorite pieces by tapping the heart icon on any product. They'll appear here for easy access.
        </p>
        <a
          href="/products"
          className="inline-block bg-brand-forest text-white px-8 py-3 font-semibold tracking-widest uppercase text-sm hover:bg-brand-gold transition-colors duration-300"
        >
          Browse Collections
        </a>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <p className="text-sm text-gray-500">
          {items.length} {items.length === 1 ? 'item' : 'items'} saved
        </p>
        <button
          onClick={clearWishlist}
          className="text-xs text-red-500 hover:text-red-700 font-medium uppercase tracking-wider transition-colors"
        >
          Clear All
        </button>
      </div>

      {/* Wishlist Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {items.map((item) => (
          <div key={item.id} className="group bg-white border border-gray-200 rounded-sm overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300">
            {/* Image */}
            <a href={`/products/${item.id}`} className="block aspect-[3/4] overflow-hidden bg-gray-100 relative">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-300">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              )}
              {/* Remove Button */}
              <button
                onClick={(e) => { e.preventDefault(); removeWishlistItem(item.id); }}
                className="absolute top-3 right-3 p-2 bg-white/90 backdrop-blur-sm rounded-full text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-sm"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </button>
            </a>

            {/* Info */}
            <div className="p-4">
              <a href={`/products/${item.id}`}>
                <h3 className="text-sm font-medium text-gray-900 hover:text-brand-forest transition-colors">{item.title}</h3>
              </a>
              <p className="text-sm text-brand-forest font-semibold mt-1">৳ {item.price ? item.price.toLocaleString() : '0'}</p>
              
              {/* Add to Cart Button */}
              <button
                onClick={() => handleAddToCart(item)}
                className="w-full mt-3 py-2.5 bg-brand-forest text-white text-xs font-semibold tracking-wider uppercase hover:bg-brand-gold transition-colors duration-300"
              >
                Move to Cart
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
