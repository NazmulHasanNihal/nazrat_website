import React, { useEffect, useState } from 'react';
import { addCartItem } from '../store/cartStore';
import { openCart } from '../store/uiStore';
import { toast } from 'sonner';
import { useStore } from '@nanostores/react';
import { wishlistItems, toggleWishlistItem } from '../store/wishlistStore';
import { Heart } from 'lucide-react';
import SizeCalculator from './SizeCalculator';
import { trackEvent } from '../lib/tracker';

export default function ProductForm({ product }) {
  const [selectedSize, setSelectedSize] = useState('M'); // Default
  const [selectedColor, setSelectedColor] = useState('Standard');
  const [isSizeCalcOpen, setIsSizeCalcOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);
  
  const wishlist = useStore(wishlistItems);
  const isWishlisted = wishlist.some(item => item.id === product.id);
  
  // Available sizes - typically we would fetch this from the database
  const sizes = ['S', 'M', 'L', 'XL', 'Unstitched'];
  
  // Parse colors if they exist in the product (currently stored as tailwind classes or names)
  const colors = product.colors && product.colors.length > 0 
    ? product.colors 
    : ['Standard'];

  const handleAddToCart = () => {
    // Generate the variant string
    const variantStr = `Size: ${selectedSize}, Color: ${selectedColor}`;
    
    // Klaviyo Tracking
    if (window._klOnsite) {
      window._klOnsite.push(['track', 'Added to Cart', {
        "ProductName": product.title,
        "ProductID": product.id,
        "Categories": ["Shop"],
        "ImageURL": product.imageUrl,
        "URL": window.location.href,
        "Brand": "NAZRAT",
        "Price": parseFloat(product.price.toString().replace(/[^0-9.]/g, '')) || 0,
        "Variant": variantStr
      }]);
    }
    
    addCartItem({
      id: product.id,
      title: product.title,
      price: product.price,
      imageUrl: product.imageUrl,
      variant: variantStr
    });
    trackEvent({
      eventName: 'add_to_cart',
      productId: product.id,
      properties: {
        price: parseFloat(product.price.toString().replace(/[^0-9.]/g, '')) || 0,
        variant: variantStr,
      },
    });
    fetch('/api/track-conversion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventName: 'AddToCart',
        eventId: `atc_${product.id}_${Date.now()}`,
        value: parseFloat(product.price.toString().replace(/[^0-9.]/g, '')) || 0,
        currency: 'BDT',
        contentIds: [product.id],
        eventSourceUrl: window.location.href,
      }),
    }).catch(() => {});
    toast.success(`${product.title} added to cart!`);
    openCart();
  };

  const handleBuyNow = () => {
    const variantStr = `Size: ${selectedSize}, Color: ${selectedColor}`;
    
    // Klaviyo Tracking
    if (window._klOnsite) {
      window._klOnsite.push(['track', 'Added to Cart', {
        "ProductName": product.title,
        "ProductID": product.id,
        "Categories": ["Shop"],
        "ImageURL": product.imageUrl,
        "URL": window.location.href,
        "Brand": "NAZRAT",
        "Price": parseFloat(product.price.toString().replace(/[^0-9.]/g, '')) || 0,
        "Variant": variantStr
      }]);
    }
    
    addCartItem({
      id: product.id,
      title: product.title,
      price: product.price,
      imageUrl: product.imageUrl,
      variant: variantStr
    });
    trackEvent({
      eventName: 'add_to_cart',
      productId: product.id,
      properties: {
        price: parseFloat(product.price.toString().replace(/[^0-9.]/g, '')) || 0,
        variant: variantStr,
      },
    });
    
    window.location.href = '/checkout';
  };

  return (
    <div className="mb-8">
      {/* Variant Selection */}
      <div className="space-y-6 mb-8">
        
        {/* Size Selection */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-bold tracking-widest uppercase text-gray-900">Select Size</span>
            <button 
              onClick={() => setIsSizeCalcOpen(true)}
              className="text-[10px] text-brand-gold underline uppercase tracking-widest hover:text-brand-forest transition-colors font-semibold flex items-center gap-1"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Find Your Size
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {sizes.map(size => (
              <button
                key={size}
                onClick={() => setSelectedSize(size)}
                className={`py-2.5 text-xs font-medium tracking-widest uppercase border rounded-full transition-all duration-300 active:scale-95
                  ${selectedSize === size 
                    ? 'border-brand-forest bg-brand-forest text-white shadow-luxe' 
                    : 'border-gray-200 text-gray-600 hover:border-brand-gold hover:text-brand-forest'}`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        {/* Color Selection */}
        {colors.length > 1 && (
          <div>
            <span className="text-xs font-bold tracking-widest uppercase text-gray-900 mb-2 block">Select Color: <span className="font-normal text-gray-500 capitalize">{selectedColor.replace('bg-', '')}</span></span>
            <div className="flex gap-3">
              {colors.map(color => (
                <button
                  key={color}
                  onClick={() => setSelectedColor(color)}
                  className={`w-8 h-8 rounded-full border-2 transition-all duration-300 relative
                    ${selectedColor === color ? 'border-brand-forest scale-110' : 'border-transparent hover:scale-105 shadow-sm'}`}
                >
                  <span className={`block w-full h-full rounded-full ${color.startsWith('bg-') ? color : 'bg-gray-800'}`}></span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-4">
        {product.stock <= 0 && !product.allow_preorder ? (
          <button 
            disabled
            className="w-full bg-gray-200 text-gray-500 py-4 font-semibold tracking-widest uppercase text-xs cursor-not-allowed"
          >
            Sold Out
          </button>
        ) : (
          <>
            <div className="flex gap-4">
              <button 
                onClick={handleAddToCart}
                data-hydrated={hydrated ? 'true' : 'false'}
                className="btn-luxe flex-1"
              >
                {product.stock <= 0 ? 'Pre-Order Now' : 'Add To Cart'}
              </button>
              <button
                onClick={() => toggleWishlistItem({ id: product.id, title: product.title, price: product.price, imageUrl: product.imageUrl })}
                aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                className={`w-14 h-12 shrink-0 flex items-center justify-center border rounded-full transition-colors duration-300 active:scale-95 ${isWishlisted ? 'border-red-500 bg-red-50 text-red-500' : 'border-brand-forest/20 text-brand-muted hover:border-red-300 hover:text-red-500'}`}
              >
                <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>
            <button 
              onClick={handleBuyNow}
              className="btn-gold w-full"
            >
              {product.stock <= 0 ? 'Pre-Order Checkout' : 'Express Checkout'}
            </button>
          </>
        )}
      </div>

      <SizeCalculator 
        isOpen={isSizeCalcOpen} 
        onClose={() => setIsSizeCalcOpen(false)} 
        onSelectSize={(size) => setSelectedSize(size)} 
      />
    </div>
  );
}
