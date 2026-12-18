import React, { useState } from 'react';
import { useStore } from '@nanostores/react';
import { wishlistItems, toggleWishlistItem } from '../store/wishlistStore';
import { addCartItem } from '../store/cartStore';
import { openQuickView } from '../store/uiStore';
import { products as staticProducts } from '../store/productData';
import { getOptimizedImage } from '../lib/image';
import { toast } from 'sonner';
import { Heart, Eye, ShoppingBag } from 'lucide-react';
import { activeCurrency, formatCurrency } from '../store/currencyStore';
import ProgressiveImage from './ProgressiveImage';

// Lightweight CSS reveal to keep card chunk minimal
const cardReveal = "animate-[cardReveal_0.6s_cubic-bezier(0.22,1,0.36,1)_both]";

export default function ProductCardInteractive({ id, title, price, imageUrl, tag, material, images }) {
  const wishlist = useStore(wishlistItems);
  const currency = useStore(activeCurrency);
  const isWishlisted = wishlist.some((item) => item.id === id);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isBouncing, setIsBouncing] = useState(false);

  const productUrl = `/products/${id}`;

  const handleQuickAdd = (e, selectedSize = null) => {
    e.preventDefault();
    e.stopPropagation();
    addCartItem({ id, title, price, imageUrl, size: selectedSize || 'Unstitched' });
    toast.success(`${title} added to bag!`, {
      description: selectedSize ? `Size: ${selectedSize}` : 'Standard Edition'
    });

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
        "Variant": selectedSize || "Default"
      }]);
    }
  };

  const handleQuickView = (e) => {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(id);
  };

  const handleWishlistToggle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsBouncing(true);
    setTimeout(() => setIsBouncing(false), 500);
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
    <div className={`h-full w-full ${cardReveal}`} data-track-product-id={id}>
      <a 
        href={productUrl} 
        className="card-luxe-120 fade-group group block relative overflow-hidden bg-brand-alabaster shadow-luxe rounded-2xl h-full w-full"
      >
        {/* Luxury Tag Badge */}
        {tag && (
          <div className="absolute top-3.5 left-3.5 z-30 glass-luxe text-brand-forest-deep text-[11px] font-bold tracking-[0.14em] uppercase px-3 py-1 rounded-full shadow-luxe-soft whitespace-nowrap">
            {tag}
          </div>
        )}

        {/* Wishlist Button with Micro-Bounce */}
        <button
          type="button"
          onClick={handleWishlistToggle}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className={`absolute top-3.5 right-3.5 z-30 p-2 glass-luxe rounded-full text-gray-500 hover:text-red-500 hover:scale-110 active:scale-95 transition-all shadow-sm ${
            isBouncing ? 'animate-heart-bounce' : ''
          }`}
        >
          <Heart 
            className={`h-4 w-4 transition-colors ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`} 
            strokeWidth={2} 
          />
        </button>

        {/* Image Area with Multi-view Hover Columns */}
        <div
          className="relative w-full aspect-[3/4] bg-brand-champagne/40 overflow-hidden"
          style={{ viewTransitionName: `product-img-${id}` }}
        >
          {/* Smooth opacity crossfade between views */}
          {displayImages.map((img, idx) => (
            <ProgressiveImage
              key={idx}
              src={img}
              alt={`${title} - Angle ${idx + 1}`}
              className={`absolute inset-0 object-cover w-full h-full transform transition-all duration-700 ease-out ${
                activeIndex === idx ? 'opacity-100 scale-100 z-0' : 'opacity-0 scale-95 pointer-events-none'
              } ${activeIndex === idx ? 'group-hover:scale-105' : ''}`}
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

          {/* Subtle Bottom Vignette (Eased Scrim) */}
          <div className="absolute inset-0 scrim-luxe-bottom opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-20 pointer-events-none" />

          {/* Floating Quick Actions Overlay */}
          <div className="absolute inset-x-0 bottom-3.5 flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-[opacity,transform] duration-300 transform translate-y-3 group-hover:translate-y-0 px-3.5 z-30">
            <button
              type="button"
              onClick={(e) => handleQuickAdd(e)}
              className="flex-1 bg-brand-forest text-white py-2.5 px-3 text-[11px] font-bold tracking-widest uppercase rounded-full shadow-luxe hover:bg-brand-gold active:scale-95 transition-[background-color,transform] duration-300 flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>Quick Bag</span>
            </button>
            <button
              type="button"
              onClick={handleQuickView}
              className="w-10 h-10 bg-white/95 backdrop-blur-md text-brand-forest-deep flex items-center justify-center rounded-full shadow-luxe hover:bg-brand-gold hover:text-white active:scale-95 transition-all duration-300 shrink-0"
              title="Quick View"
              aria-label="Quick View"
            >
              <Eye className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Minimal Progress Indicator Lines */}
        <div className="flex gap-1 px-5 pt-3 justify-center bg-brand-alabaster">
          {displayImages.map((_, idx) => (
            <div
              key={idx}
              className={`h-[2px] flex-1 rounded-full transition-colors duration-300 ${
                activeIndex === idx ? 'bg-brand-gold' : 'bg-brand-forest/15'
              }`}
            />
          ))}
        </div>

        {/* Product Details Section */}
        <div className="p-4 pt-2.5 text-center flex-1 bg-brand-alabaster flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold text-brand-obsidian tracking-wide uppercase line-clamp-1 group-hover:text-brand-forest transition-colors">
              {title}
            </h3>
            {material && (
              <p className="text-xs text-brand-muted font-medium mt-0.5 tracking-wider uppercase">
                {material}
              </p>
            )}
          </div>
          <p className="mt-2 text-sm text-brand-forest font-bold tracking-wide tabular-nums">
            {formatCurrency(price, currency)}
          </p>
        </div>
      </a>
    </div>
  );
}
