import React, { useEffect, useState, useRef } from 'react';
import { useStore } from '@nanostores/react';
import { quickViewProductId, closeQuickView } from '../store/uiStore';
import { addCartItem } from '../store/cartStore';
import { supabase } from '../lib/supabase';
import { products as staticProducts } from '../store/productData';
import { useFocusTrap } from '../lib/useFocusTrap';

export default function QuickViewModal() {
  const productId = useStore(quickViewProductId);
  const [product, setProduct] = useState(null);
  
  const [isOpen, setIsOpen] = useState(false);
  const [isRendered, setIsRendered] = useState(false);

  const modalRef = useRef(null);
  useFocusTrap(modalRef, isOpen && isRendered, closeQuickView);

  useEffect(() => {
    if (productId) {
      setIsRendered(true);
      const timer = setTimeout(() => setIsOpen(true), 10);
      return () => clearTimeout(timer);
    } else {
      setIsOpen(false);
      const timer = setTimeout(() => setIsRendered(false), 300);
      return () => clearTimeout(timer);
    }
  }, [productId]);

  useEffect(() => {
    if (!productId) return;
    const fetchProduct = async () => {
      const { data } = await supabase
        .from('products')
        .select('id, title, price, description, image_url, sku')
        .eq('id', productId)
        .maybeSingle();
      if (data) {
        setProduct({
          id: data.id,
          title: data.title,
          price: Number(data.price),
          description: data.description,
          imageUrl: data.image_url,
          sku: data.sku
        });
      } else {
        // Fallback to static products
        const foundStatic = staticProducts.find(p => p.id === productId);
        if (foundStatic) {
          setProduct({
            id: foundStatic.id,
            title: foundStatic.title,
            price: foundStatic.price,
            description: foundStatic.description,
            imageUrl: foundStatic.imageUrl,
            sku: foundStatic.sku
          });
        }
      }
    };
    fetchProduct();
  }, [productId]);

  if (!isRendered || !product) return null;

  return (
    <>
      <div 
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-50 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0'}`} 
        onClick={closeQuickView} 
      />
      <div ref={modalRef} className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className={`bg-white rounded-sm shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col md:flex-row relative transition-transform duration-300 ${isOpen ? 'scale-100' : 'scale-95'}`}>
          
          <button 
            onClick={closeQuickView}
            className="absolute top-4 right-4 z-10 p-2 bg-white/80 rounded-full text-gray-500 hover:text-black transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="w-full md:w-1/2 h-64 md:h-auto bg-gray-100">
            <img src={product.imageUrl} alt={product.title} loading="lazy" decoding="async" className="w-full h-full object-cover" />
          </div>
          
          <div className="w-full md:w-1/2 p-8 overflow-y-auto">
            <h2 className="text-3xl font-serif text-gray-900 mb-2">{product.title}</h2>
            <p className="text-2xl font-medium text-brand-forest mb-6">৳ {product.price.toLocaleString()}</p>
            <p className="text-gray-600 text-sm leading-relaxed mb-8">{product.description}</p>
            
            <div className="space-y-4">
              <button 
                onClick={() => {
                  addCartItem({ id: product.id, title: product.title, price: product.price, imageUrl: product.imageUrl });
                  closeQuickView();
                }}
                className="w-full bg-brand-forest text-brand-cream py-3 font-semibold tracking-widest uppercase text-sm hover:bg-brand-gold transition-colors duration-300"
              >
                Add To Cart
              </button>
              <a href={`/products/${product.id}`} className="block text-center w-full border border-gray-300 text-gray-700 py-3 font-semibold tracking-widest uppercase text-sm hover:bg-gray-50 transition-colors duration-300">
                View Full Details
              </a>
            </div>
            
            <div className="mt-8 pt-6 border-t border-gray-100 text-xs text-gray-500 uppercase tracking-wide">
              <p>SKU: {product.sku}</p>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}

