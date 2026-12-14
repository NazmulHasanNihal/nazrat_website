import React, { useState, useEffect, useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react';
import { getOptimizedImage } from '../lib/image';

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
  const [isPaused, setIsPaused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Initialize Embla
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true },
    [Autoplay({ delay: autoPlayInterval, stopOnInteraction: false })]
  );

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const scrollTo = useCallback((index) => {
    if (emblaApi) emblaApi.scrollTo(index);
  }, [emblaApi]);

  const toggleAutoplay = useCallback(() => {
    const autoplay = emblaApi?.plugins()?.autoplay;
    if (!autoplay) return;

    if (autoplay.isPlaying()) {
      autoplay.stop();
      setIsPaused(true);
    } else {
      autoplay.play();
      setIsPaused(false);
    }
  }, [emblaApi]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi, setSelectedIndex]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
  }, [emblaApi, onSelect]);

  useEffect(() => {
    if (initialSlides && initialSlides.length > 0) return;

    async function fetchSliders() {
      try {
        const res = await fetch('/api/v1/store-settings');
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.hero_sliders && data.hero_sliders.length > 0) {
          setSlides(getFormattedSlides(data.hero_sliders));
        }
      } catch (err) {
        console.error("Error fetching hero sliders:", err);
      }
    }
    fetchSliders();
  }, [initialSlides]);

  if (!slides || slides.length === 0) return null;

  return (
    <div className="relative w-full h-[54svh] md:h-[64svh] lg:h-[78svh] overflow-hidden group bg-brand-champagne fade-group">
      
      {/* Embla Viewport */}
      <div className="overflow-hidden h-full w-full" ref={emblaRef}>
        <div className="flex h-full w-full">
          {slides.map((slide, index) => (
            <div key={slide.id || index} className="flex-[0_0_100%] min-w-0 w-full h-full relative">
              <a href={slide.link || '#'} className="block w-full h-full cursor-grab active:cursor-grabbing">
                <picture>
                  <source media="(max-width: 768px)" srcSet={getOptimizedImage(slide.image, 800)} />
                  <img
                    src={getOptimizedImage(slide.image, 1600)}
                    alt={slide.alt || slide.title || 'Slide Image'}
                    width="1600"
                    height="900"
                    className={`w-full h-full ${slide.type === 'banner' ? 'object-cover md:object-fill' : 'object-cover'}`}
                    fetchPriority={index === 0 ? "high" : "low"}
                    loading={index === 0 ? "eager" : "lazy"}
                    decoding={index === 0 ? "sync" : "async"}
                  />
                </picture>

                {/* Optional Text Overlay */}
                {slide.type === 'text' && (
                  <>
                    <div className="absolute inset-0 scrim-luxe-bottom pointer-events-none"></div>
                    <div className={`absolute inset-0 flex flex-col justify-center px-8 md:px-16 container mx-auto 
                      ${slide.align === 'center' ? 'items-center text-center' : slide.align === 'right' ? 'items-end text-right' : 'items-start text-left'}`}>
                      {slide.title && <h2 className="text-4xl md:text-6xl font-serif text-white mb-2 drop-shadow-lg">{slide.title}</h2>}
                      {slide.subtitle && <p className="text-xl md:text-3xl text-brand-cream mb-8 drop-shadow-md">{slide.subtitle}</p>}
                      {slide.buttonText && (
                        <span className="btn-gold">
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
      </div>

      {/* Navigation Arrows */}
      <button
        onClick={scrollPrev}
        className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full bg-white/50 text-neutral-900 backdrop-blur hover:bg-white transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 z-20 shadow-sm"
        aria-label="Previous slide"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <button
        onClick={scrollNext}
        className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full bg-white/50 text-neutral-900 backdrop-blur hover:bg-white transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 z-20 shadow-sm"
        aria-label="Next slide"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Bottom Controls (Dots & Pause) */}
      <div className="absolute bottom-4 left-0 right-0 flex justify-center items-center gap-4 md:gap-6 z-20 bg-white/40 md:bg-white/30 backdrop-blur-md mx-auto w-fit px-4 md:px-6 py-2 rounded-full opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
        <button
          onClick={toggleAutoplay}
          className="text-neutral-800 hover:text-black transition-colors"
          aria-label={isPaused ? "Play" : "Pause"}
        >
          {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4 fill-current" />}
        </button>

        <div className="flex gap-3">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => scrollTo(index)}
              className="w-12 h-12 flex items-center justify-center transition-all group cursor-pointer"
              aria-label={`Go to slide ${index + 1}`}
            >
              <span className={`w-2.5 h-2.5 rounded-full border border-neutral-600 transition-all ${selectedIndex === index ? 'bg-neutral-800 scale-125' : 'bg-transparent group-hover:bg-neutral-400'}`} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
