import React, { useRef, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { quickViewProductId } from '../store/uiStore';
import { products as staticProducts } from '../store/productData';

export default function WhatsNewSlider() {
  const scrollRef = useRef(null);
  const [sliderProducts, setSliderProducts] = useState([]);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const fetchNewProducts = async () => {
      const { data } = await supabase
        .from('products')
        .select('*')
        .eq('is_new', true)
        .limit(6);
      
      let merged = data || [];
      
      // Merge static products with isNew: true
      staticProducts
        .filter(sp => sp.isNew)
        .forEach(sp => {
          if (!merged.some(p => p.id === sp.id)) {
            merged.push({
              id: sp.id,
              title: sp.title,
              price: sp.price,
              description: sp.description,
              image_url: sp.imageUrl,
              sku: sp.sku,
              category: sp.category,
              is_new: sp.isNew,
              colors: sp.colors || []
            });
          }
        });

      setSliderProducts(merged.slice(0, 8)); // Limit to 8 products for slider
    };
    fetchNewProducts();
  }, []);

  const scrollLeft = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: -300, behavior: 'smooth' });
    }
  };



  const scrollRight = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      if (scrollLeft + clientWidth >= scrollWidth - 10) {
        scrollRef.current.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        scrollRef.current.scrollBy({ left: 300, behavior: 'smooth' });
      }
    }
  };

  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      scrollRight();
    }, 3000);
    return () => clearInterval(interval);
  }, [isPaused]);

  return (
    <section className="py-16 bg-white">
      <div 
        className="container mx-auto px-4 max-w-7xl relative group"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <h2 className="text-2xl md:text-3xl font-bold text-center mb-10 tracking-widest uppercase text-black">WHAT'S NEW</h2>
        
        <div className="relative flex items-center">
          <button 
            onClick={scrollLeft}
            className="absolute left-2 md:-left-4 z-10 w-10 h-10 flex items-center justify-center text-black bg-white/80 rounded-full shadow-md hover:bg-white transition-all"
            aria-label="Previous items"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>

          <div 
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory hide-scrollbar w-full"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {sliderProducts.map(product => (
              <div key={product.id} className="w-[80vw] sm:w-[45vw] md:w-[30vw] lg:w-[23%] flex-shrink-0 snap-start relative bg-white border border-gray-100 rounded-sm overflow-hidden flex flex-col justify-between group/card shadow-sm hover:shadow-md transition-shadow">
                <div className="relative">
                  <a href={`/products/${product.id}`} className="block w-full h-[320px] md:h-[380px] overflow-hidden bg-gray-50">
                    <img 
                      src={product.image_url || 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=600&auto=format&fit=crop'} 
                      alt={product.title} 
                      className="w-full h-full object-cover object-top mix-blend-multiply group-hover/card:scale-105 transition-transform duration-700 ease-out" 
                      loading="lazy"
                      decoding="async"
                    />
                  </a>
                  
                  <button 
                    onClick={() => quickViewProductId.set(product.id)}
                    className="absolute top-4 right-4 w-9 h-9 md:w-10 md:h-10 rounded-full bg-white/90 backdrop-blur flex items-center justify-center text-neutral-800 hover:text-brand-forest hover:bg-white shadow-md hover:shadow-lg transition-all cursor-pointer z-20"
                    aria-label="Quick View"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </button>
                </div>
                
                <div className="p-4 bg-white flex flex-col gap-1 border-t border-gray-50">
                  <h3 className="text-xs md:text-sm font-semibold text-neutral-800 truncate uppercase tracking-wider">{product.title}</h3>
                  <p className="text-xs md:text-sm text-brand-forest font-bold">৳ {parseInt(product.price).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Right Arrow */}
          <button 
            onClick={scrollRight}
            className="absolute right-2 md:-right-4 z-10 w-10 h-10 flex items-center justify-center text-black bg-white/80 rounded-full shadow-md hover:bg-white transition-all"
            aria-label="Next items"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        </div>

        {/* View More Button */}
        <div className="flex justify-center mt-10">
          <a href="/products" className="bg-black text-white px-10 py-3 text-xs md:text-sm font-bold tracking-[0.2em] uppercase hover:bg-gray-800 transition-colors">
            View More
          </a>
        </div>
      </div>
    </section>
  );
}
