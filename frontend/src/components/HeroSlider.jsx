import React, { useState, useEffect, useRef } from 'react';
import { supabase, getOptimizedImage } from '../lib/supabase';

const defaultSlides = [
  {
    id: 1,
    type: 'banner',
    image: 'https://images.unsplash.com/photo-1550614000-4b9e782a20b0?q=80&w=2000&auto=format&fit=crop',
    link: '/products',
    alt: 'Summer Collection'
  },
  {
    id: 2,
    type: 'text',
    image: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=2000&auto=format&fit=crop',
    title: 'The Imperial',
    subtitle: 'Eid Collection',
    buttonText: 'Explore Collection',
    link: '/products',
    align: 'center'
  }
];

export default function HeroSlider({ autoPlayInterval = 5000, initialSlides }) {
  const getFormattedSlides = (rawSlides) => {
    if (!rawSlides || rawSlides.length === 0) return defaultSlides;
    return rawSlides.map((s, idx) => ({
      id: idx + 1,
      type: s.heading || s.subtext ? 'text' : 'banner',
      image: s.image_url,
      title: s.heading,
      subtitle: s.subtext,
      buttonText: 'Shop Now',
      link: '/products',
      align: 'center'
    }));
  };

  const [slides, setSlides] = useState(() => getFormattedSlides(initialSlides));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef(null);

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  };

  const goToSlide = (index) => {
    setCurrentIndex(index);
  };

  useEffect(() => {
    if (initialSlides && initialSlides.length > 0) return;

    async function fetchSliders() {
      try {
        const { data, error } = await supabase
          .from('store_settings')
          .select('hero_sliders')
          .eq('id', 1)
          .single();

        if (data && data.hero_sliders && data.hero_sliders.length > 0) {
          setSlides(getFormattedSlides(data.hero_sliders));
        }
      } catch (err) {
        console.error("Error fetching hero sliders:", err);
      }
    }
    fetchSliders();
  }, [initialSlides]);

  useEffect(() => {
    if (isPaused) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      nextSlide();
    }, autoPlayInterval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, currentIndex, autoPlayInterval, slides.length]);

  if (!slides || slides.length === 0) return null;

  return (
    <div
      className="relative w-full h-[50vh] md:h-[60vh] lg:h-[75vh] overflow-hidden group bg-gray-100"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Slides Container */}
      <div
        className="flex h-full w-full transition-transform duration-700 ease-in-out"
        style={{ transform: `translateX(-${currentIndex * 100}%)` }}
      >
        {slides.map((slide, index) => (
          <div key={slide.id || index} className="w-full h-full flex-shrink-0 relative">
            <a href={slide.link || '#'} className="block w-full h-full">
              <img
                src={getOptimizedImage(slide.image, 1600)}
                alt={slide.alt || slide.title || 'Slide Image'}
                className={`w-full h-full ${slide.type === 'banner' ? 'object-cover md:object-fill' : 'object-cover'}`}
                fetchPriority={index === 0 ? "high" : "low"}
                loading={index === 0 ? "eager" : "lazy"}
              />

              {/* Optional Text Overlay (Only shows if type is 'text') */}
              {slide.type === 'text' && (
                <>
                  <div className="absolute inset-0 bg-black/30 pointer-events-none"></div>
                  <div className={`absolute inset-0 flex flex-col justify-center px-8 md:px-16 container mx-auto 
                    ${slide.align === 'center' ? 'items-center text-center' : slide.align === 'right' ? 'items-end text-right' : 'items-start text-left'}`}>
                    {slide.title && <h2 className="text-4xl md:text-6xl font-serif text-white mb-2 drop-shadow-lg">{slide.title}</h2>}
                    {slide.subtitle && <p className="text-xl md:text-3xl text-white/90 mb-8 drop-shadow-md">{slide.subtitle}</p>}
                    {slide.buttonText && (
                      <span className="bg-brand-gold text-brand-forest px-8 py-3 font-bold tracking-widest uppercase text-sm hover:bg-white transition-all shadow-xl hover:-translate-y-1">
                        {slide.buttonText}
                      </span>
                    )}
                  </div>
                </>
              )}
            </a>
          </div>
        ))}
      </div>

      {/* Navigation Arrows */}
      <button
        onClick={prevSlide}
        className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full bg-white/50 text-neutral-900 backdrop-blur hover:bg-white transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 z-20 shadow-sm"
        aria-label="Previous slide"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 md:w-5 md:h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
        </svg>
      </button>

      <button
        onClick={nextSlide}
        className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full bg-white/50 text-neutral-900 backdrop-blur hover:bg-white transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 z-20 shadow-sm"
        aria-label="Next slide"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 md:w-5 md:h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
        </svg>
      </button>

      {/* Bottom Controls (Dots & Pause) */}
      <div className="absolute bottom-4 left-0 right-0 flex justify-center items-center gap-4 md:gap-6 z-20 bg-white/40 md:bg-white/30 backdrop-blur-md mx-auto w-fit px-4 md:px-6 py-2 rounded-full opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
        <button
          onClick={() => setIsPaused(!isPaused)}
          className="text-neutral-800 hover:text-black transition-colors"
          aria-label={isPaused ? "Play" : "Pause"}
        >
          {isPaused ? (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 010 1.972l-11.54 6.347a1.125 1.125 0 01-1.667-.986V5.653z" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5" />
            </svg>
          )}
        </button>

        <div className="flex gap-3">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className="w-12 h-12 flex items-center justify-center transition-all group cursor-pointer"
              aria-label={`Go to slide ${index + 1}`}
            >
              <span className={`w-2.5 h-2.5 rounded-full border border-neutral-600 transition-all ${currentIndex === index ? 'bg-neutral-800 scale-125' : 'bg-transparent group-hover:bg-neutral-400'}`} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
