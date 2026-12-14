import React, { useRef } from 'react';

export default function StyledByYou({ /** @type {any[]|null} */ initialItems = null }) {
  const sliderRef = useRef(null);

  // Only show real, admin-managed submissions. Never fabricate social proof.
  const styledData = initialItems && initialItems.length > 0 ? initialItems : [];

  const scrollLeft = () => {
    if (sliderRef.current) {
      sliderRef.current.scrollBy({ left: -300, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (sliderRef.current) {
      sliderRef.current.scrollBy({ left: 300, behavior: 'smooth' });
    }
  };

  return (
    <section className="py-16 lg:py-24 bg-brand-cream overflow-hidden relative perf-section">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap');
        .font-cursive {
          font-family: 'Great Vibes', cursive;
        }
        .styled-slider::-webkit-scrollbar {
          display: none;
        }
        .styled-slider {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
      
      <div className="container mx-auto px-4 max-w-[1400px]">
        {/* Title Section */}
        <div className="flex flex-col items-center justify-center mb-12">
          <div className="flex items-center justify-center w-full max-w-4xl">
            <div className="h-[1px] divider-gold-eased-l flex-1"></div>
            <div className="px-6 text-center">
              <h2 className="text-7xl md:text-[5.5rem] font-cursive text-brand-obsidian leading-none tracking-normal" style={{ transform: 'rotate(-4deg)' }}>
                Styled
              </h2>
            </div>
            <div className="h-[1px] divider-gold-eased-r flex-1"></div>
          </div>
          <p className="text-xl md:text-2xl font-sans text-brand-forest tracking-wide mt-1 -ml-4">by you</p>
        </div>

        {/* Slider Section */}
        <div className="relative group">
          {/* Left Arrow */}
          <button 
            onClick={scrollLeft}
            className="absolute left-0 md:-left-12 top-1/2 -translate-y-1/2 z-10 p-2 text-black hover:text-brand-gold transition-colors"
            aria-label="Scroll left"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          {/* Cards Container */}
          <div
            ref={sliderRef}
            className="styled-slider flex overflow-x-auto snap-x snap-mandatory gap-4 md:gap-6 px-2 md:px-0"
          >
            {styledData.length === 0 ? (
              <div className="w-full py-16 text-center">
                <p className="text-gray-500 text-sm">Be the first to be featured — tag us in your NAZRAT look!</p>
              </div>
            ) : (
              styledData.map((item) => (
              <div key={item.id} className="w-[80vw] sm:w-[45vw] md:w-[30vw] lg:w-[22vw] xl:w-[18.5vw] flex-shrink-0 snap-center group/card cursor-pointer flex flex-col">

                {/* Image Area */}
                <div className="relative aspect-square overflow-hidden bg-gray-100 shadow-sm">
                  <img
                    src={item.image}
                    alt={item.customerName}
                    loading="lazy" decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover/card:scale-105"
                  />

                  {/* Shopping Bag Icon Overlay */}
                  <div className="absolute top-3 right-3 bg-black text-white rounded-full p-2 shadow-sm opacity-90 group-hover/card:bg-brand-gold transition-all">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                    </svg>
                  </div>

                  {/* Eased Gradient & Name Overlay */}
                  <div className="absolute inset-x-0 bottom-0 pt-16 pb-3 px-4 scrim-luxe-bottom flex items-end justify-center">
                    <p className="text-white text-center text-xs md:text-sm font-medium tracking-widest uppercase">{item.customerName}</p>
                  </div>
                </div>

                {/* Text Below */}
                <div className="mt-5 text-center">
                  <p className="text-[9px] md:text-[10px] text-gray-500 uppercase tracking-widest mb-1.5 font-semibold">Wearing Our</p>
                  <h3 className="text-[15px] md:text-[17px] font-sans font-light text-gray-900 uppercase tracking-wide group-hover/card:text-brand-gold transition-colors">{item.productName}</h3>
                </div>

              </div>
              ))
            )}
          </div>

          {/* Right Arrow */}
          <button 
            onClick={scrollRight}
            className="absolute right-0 md:-right-12 top-1/2 -translate-y-1/2 z-10 p-2 text-black hover:text-brand-gold transition-colors"
            aria-label="Scroll right"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
