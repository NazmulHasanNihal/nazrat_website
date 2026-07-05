import React, { useState } from 'react';
import { useStore } from '@nanostores/react';
import { wishlistItems, toggleWishlistItem } from '../store/wishlistStore';
import { addCartItem } from '../store/cartStore';
import { openQuickView } from '../store/uiStore';
import { products as staticProducts } from '../store/productData';
import { getOptimizedImage } from '../lib/supabase';

export default function ProductCardInteractive({ id, title, price, imageUrl, tag, material, images }) {
  const wishlist = useStore(wishlistItems);
  const isWishlisted = wishlist.some(item => item.id === id);
  const [activeIndex, setActiveIndex] = useState(0);

  const productUrl = `/products/${id}`;

  const handleQuickAdd = (e) => {
    e.preventDefault();
    addCartItem({ id, title, price, imageUrl });
    
    // Klaviyo Tracking
    if (typeof window !== 'undefined' && window._klOnsite) {
      window._klOnsite.push(['track', 'Added to Cart', {
        "ProductName": title,
        "ProductID": id,
        "Categories": tag ? [tag] : ["Shop"],
        "ImageURL": imageUrl,
        "URL": window.location.origin + productUrl,
        "Brand": "NAZRAT",
        "Price": parseFloat(price.toString().replace(/[^0-9.]/g, '')) || 0,
        "Variant": "Default"
      }]);
    }
  };

  const handleQuickView = (e) => {
    e.preventDefault();
    openQuickView(id);
  };

  const handleWishlistToggle = (e) => {
    e.preventDefault();
    toggleWishlistItem({ id, title, price, imageUrl, material });
  };

  // Find static product to check if we have predefined 4 images
  const foundStatic = staticProducts.find(p => p.id === id);
  const displayImages = (foundStatic?.images && foundStatic.images.length === 4
    ? foundStatic.images
    : (images && images.length === 4 
        ? images 
        : [
            imageUrl || 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=600&auto=format&fit=crop',
            imageUrl ? (imageUrl.includes('?') ? imageUrl.replace(/(\?|&)q=\d+/, '$1sig=1') : imageUrl + '?sig=1') : 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=600&auto=format&fit=crop&sig=1',
            imageUrl ? (imageUrl.includes('?') ? imageUrl.replace(/(\?|&)q=\d+/, '$1sig=2') : imageUrl + '?sig=2') : 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=600&auto=format&fit=crop&sig=2',
            imageUrl ? (imageUrl.includes('?') ? imageUrl.replace(/(\?|&)q=\d+/, '$1sig=3') : imageUrl + '?sig=3') : 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=600&auto=format&fit=crop&sig=3',
          ])
  ).map(img => getOptimizedImage(img, 600));

  return (
    <a href={productUrl} className="group block relative overflow-hidden bg-white/50 backdrop-blur-sm shadow-sm hover:shadow-xl transition-all duration-500 rounded-sm h-full w-full">
      {/* Badges */}
      {tag && (
        <div className="absolute top-4 left-4 z-30 bg-brand-forest text-brand-cream text-[10px] font-bold tracking-wider uppercase px-2 py-1">
          {tag}
        </div>
      )}
      
      {/* Wishlist Button */}
      <button 
        onClick={handleWishlistToggle}
        className="absolute top-4 right-4 z-30 p-2 bg-white/80 backdrop-blur-sm rounded-full text-gray-400 hover:text-red-500 transition-colors shadow-sm"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 transition-colors ${isWishlisted ? 'fill-red-500 text-red-500' : 'fill-none'}`} viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      </button>

      {/* Image Area with Hover Columns */}
      <div className="relative w-full h-[300px] md:h-[400px] bg-gray-100 overflow-hidden">
        {/* ZARA-style Smooth Opacity Fade between pre-rendered images */}
        {displayImages.map((img, idx) => (
          <img 
            key={idx}
            src={img} 
            alt={`${title} - View ${idx + 1}`}
            className={`absolute inset-0 object-cover w-full h-full transform transition-all duration-700 ease-in-out bg-white ${
              activeIndex === idx ? 'opacity-100 scale-100 z-0' : 'opacity-0 scale-95 pointer-events-none'
            }`}
            loading="lazy"
          />
        ))}
        
        {/* Hover trigger columns for Zara-style image swap */}
        <div className="absolute inset-0 flex z-10">
          {displayImages.map((_, idx) => (
            <div
              key={idx}
              className="flex-1 h-full cursor-pointer"
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(0)}
            />
          ))}
        </div>
        
        {/* Hover Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-20 pointer-events-none"></div>
        
        {/* Hover Actions */}
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-4 group-hover:translate-y-0 px-4 z-30">
          <button 
            onClick={handleQuickAdd}
            className="flex-1 bg-white/95 backdrop-blur-md text-brand-forest py-2.5 text-xs font-semibold tracking-widest uppercase hover:bg-brand-gold hover:text-white transition-colors"
          >
            Quick Add
          </button>
          <button 
            onClick={handleQuickView}
            className="w-12 bg-white/95 backdrop-blur-md text-brand-forest flex items-center justify-center hover:bg-brand-gold hover:text-white transition-colors"
            title="Quick View"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Indicator Dash Lines (below image, above text) */}
      <div className="flex gap-1 px-5 pt-3 justify-center bg-white">
        {displayImages.map((_, idx) => (
          <div 
            key={idx}
            className={`h-0.5 flex-1 transition-all duration-300 ${
              activeIndex === idx 
                ? 'bg-brand-forest' 
                : 'bg-gray-200'
            }`}
          />
        ))}
      </div>
      
      {/* Info Area */}
      <div className="p-5 pt-3 text-center flex-1 bg-white">
        <h3 className="text-sm font-medium text-gray-900 tracking-wide line-clamp-1">{title}</h3>
        <p className="mt-2 text-sm text-brand-forest font-semibold">{price}</p>
      </div>
    </a>
  );
}
