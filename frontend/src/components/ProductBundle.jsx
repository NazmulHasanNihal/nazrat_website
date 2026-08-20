import React, { useState } from 'react';
import { addCartItem } from '../store/cartStore';
import { openCart } from '../store/uiStore';

export default function ProductBundle({ primaryProduct, bundle }) {
  const [isAdding, setIsAdding] = useState(false);

  // If no bundle data or bundle product details are missing, don't render anything
  if (!bundle || !bundle.bundle_product) return null;

  const bundleProduct = bundle.bundle_product;

  const primaryPrice = parseInt(primaryProduct.price.toString().replace(/[^\d]/g, ''), 10);
  const bundleProductPrice = parseInt(bundleProduct.price.toString().replace(/[^\d]/g, ''), 10);
  const discountAmount = bundleProductPrice * (bundle.discount_percentage / 100);
  const discountedBundlePrice = bundleProductPrice - discountAmount;
  
  const totalPrice = primaryPrice + discountedBundlePrice;

  const handleAddBundleToCart = () => {
    setIsAdding(true);
    
    // 1. Add primary product (normal price)
    addCartItem({
      productId: primaryProduct.id,
      title: primaryProduct.title,
      price: primaryPrice,
      imageUrl: primaryProduct.image_url || primaryProduct.images?.[0] || '',
      isBundleItem: true, // We can flag it, though discount is only on the addon
    });

    // 2. Add bundled product (discounted)
    addCartItem({
      productId: bundleProduct.id,
      title: bundleProduct.title,
      price: bundleProductPrice,
      imageUrl: bundleProduct.image_url || '',
      isBundleItem: true,
      discountPercentage: bundle.discount_percentage
    });

    setTimeout(() => {
      setIsAdding(false);
      openCart();
    }, 600);
  };

  return (
    <div className="mt-10 p-5 bg-[#F9F8F6] border border-[#E5E0D8] rounded-md relative overflow-hidden group">
      <div className="absolute top-0 left-0 w-1 h-full bg-brand-gold"></div>
      
      <div className="flex justify-between items-start mb-4">
        <div>
          <span className="text-[10px] font-bold tracking-widest text-brand-gold uppercase mb-1 block">
            Complete The Look
          </span>
          <h3 className="font-serif text-xl text-brand-forest">
            {bundle.title || 'Perfect Pairing'}
          </h3>
          <p className="text-xs text-brand-forest/70 mt-1 max-w-sm">
            {bundle.description || `Add the ${bundleProduct.title} for a complete ensemble.`}
          </p>
        </div>
        <div className="bg-brand-gold text-white text-[10px] font-bold px-2 py-1 uppercase tracking-widest">
          Save {bundle.discount_percentage}%
        </div>
      </div>

      <div className="flex items-center gap-4 my-6">
        {/* Primary Product */}
        <div className="relative w-20 h-28 flex-shrink-0">
          <img
            src={primaryProduct.image_url || primaryProduct.images?.[0] || ''}
            alt={primaryProduct.title}
            loading="lazy" decoding="async"
            className="w-full h-full object-cover rounded shadow-sm"
          />
        </div>

        <div className="text-brand-forest/40 text-xl font-light">+</div>

        {/* Bundle Product */}
        <div className="relative w-20 h-28 flex-shrink-0 group-hover:scale-105 transition-transform duration-500">
          <img
            src={bundleProduct.image_url || ''}
            alt={bundleProduct.title}
            loading="lazy" decoding="async"
            className="w-full h-full object-cover rounded shadow-sm"
          />
        </div>

        <div className="ml-4 flex-1">
          <h4 className="text-sm font-bold text-brand-forest line-clamp-1">{bundleProduct.title}</h4>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs line-through text-brand-forest/50">৳ {bundleProductPrice.toLocaleString()}</span>
            <span className="text-sm font-bold text-brand-forest">৳ {discountedBundlePrice.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-[#E5E0D8]">
        <div>
          <span className="text-[10px] text-brand-forest/70 uppercase tracking-widest block">Bundle Total</span>
          <span className="text-lg font-bold text-brand-forest">৳ {totalPrice.toLocaleString()}</span>
        </div>
        <button
          onClick={handleAddBundleToCart}
          disabled={isAdding}
          className="bg-brand-forest text-white px-6 py-3 text-xs font-bold uppercase tracking-widest hover:bg-brand-gold transition-colors disabled:opacity-70 flex items-center gap-2 shadow-sm"
        >
          {isAdding ? (
            <>
              <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Adding...
            </>
          ) : (
            'Add Bundle To Cart'
          )}
        </button>
      </div>
    </div>
  );
}
