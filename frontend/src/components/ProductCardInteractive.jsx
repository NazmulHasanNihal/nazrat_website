import React, { useState } from 'react';
import { useStore } from '@nanostores/react';
import { wishlistItems, toggleWishlistItem } from '../store/wishlistStore';
import { addCartItem } from '../store/cartStore';
import { openQuickView } from '../store/uiStore';
import { products as staticProducts } from '../store/productData';
import { getOptimizedImage } from '../lib/image';
import { toast } from 'sonner';
import { Heart, Eye } from 'lucide-react';
import { activeCurrency, formatCurrency } from '../store/currencyStore';
import ProgressiveImage from './ProgressiveImage';

// Lightweight CSS reveal (no animation library) to keep the card chunk small.
// The island is hydrated with client:visible, so a mount-time CSS animation
// gives the same entrance effect without shipping a 40KB animation library.
const cardReveal = "animate-[cardReveal_0.6s_cubic-bezier(0.22,1,0.36,1)_both]";

export default function ProductCardInteractive({ id, title, price, imageUrl, tag, material, images }) {
  const wishlist = useStore(wishlistItems);
  const currency = useStore(activeCurrency);
  const isWishlisted = wishlist.some((item) => item.id === id);
  const [activeIndex, setActiveIndex] = useState(0);

  const productUrl = `/products/${id}`;

  const handleQuickAdd = (e) => {
    e.preventDefault();
    addCartItem({ id, title, price, imageUrl });
    toast.success(`${title} added to cart!`);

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
  const foundStatic = staticProducts.find((p) => p.id === id);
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
  ).map((img) => getOptimizedImage(img, 600));

  return (
    <div className={`h-full w-full ${cardReveal}`}>
      <a href={productUrl} className="group block relative overflow-hidden bg-white/60 backdrop-blur-sm shadow-luxe hover:shadow-luxe-lg transition-all duration-500 rounded-xl h-full w-full">
        {/* Badges */}
        {tag && (
          <div className="absolute top-4 left-4 z-30 glass text-brand-forest-deep text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full shadow-sm">
            {tag}
          </div>
        )}

        {/* Wishlist Button */}
        <button
          onClick={handleWishlistToggle}
          className="absolute top-4 right-4 z-30 p-2 glass rounded-full text-gray-400 hover:text-red-500 active:scale-90 transition-all shadow-sm"
        >
          <Heart className={`h-4 w-4 transition-colors ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`} strokeWidth={2} />
        </button>

        {/* Image Area with Hover Columns */}
        <div className="relative w-full aspect-[3/4] bg-gray-100 overflow-hidden">
          {/* Smooth opacity fade between pre-rendered images */}
          {displayImages.map((img, idx) => (
            <ProgressiveImage
              key={idx}
              src={img}
              alt={`${title} - View ${idx + 1}`}
              className={`absolute inset-0 object-cover w-full h-full transform transition-all duration-700 ease-in-out bg-white ${
                activeIndex === idx ? 'opacity-100 scale-105 z-0' : 'opacity-0 scale-100 pointer-events-none'
              } ${activeIndex === idx ? 'group-hover:scale-110' : ''}`}
              containerClassName="absolute inset-0 w-full h-full"
            />
          ))}

          {/* Hover trigger columns for image swap */}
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
              className="flex-1 bg-brand-forest text-white py-2.5 text-xs font-semibold tracking-widest uppercase rounded-full shadow-luxe hover:bg-brand-gold hover:-translate-y-0.5 active:scale-95 transition-all duration-300"
            >
              Quick Add
            </button>
            <button
              onClick={handleQuickView}
              className="w-12 h-10 bg-white/95 backdrop-blur-md text-brand-forest flex items-center justify-center rounded-full shadow-luxe hover:bg-brand-gold hover:text-white active:scale-95 transition-all duration-300"
              title="Quick View"
            >
              <Eye className="h-4 w-4" strokeWidth={2} />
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
          <p className="mt-2 text-sm text-brand-forest font-semibold">{formatCurrency(price, currency)}</p>
        </div>
      </a>
    </div>
  );
}
