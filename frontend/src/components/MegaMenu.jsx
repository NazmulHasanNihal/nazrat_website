import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

// Default category highlights for editorial feel
const categoryCampaigns = {
  clothing: {
    title: 'The Royal Lawn & Silk Edit',
    subtitle: 'Handcrafted unstitched 3-piece luxury formals',
    imageUrl: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?q=80&w=500&auto=format&fit=crop',
    link: '/collections/clothing'
  },
  jewellery: {
    title: 'Heritage Kundan & Polki',
    subtitle: 'Gold-plated bridal jewellery handcrafted for royalty',
    imageUrl: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?q=80&w=500&auto=format&fit=crop',
    link: '/collections/jewellery'
  },
  fragrance: {
    title: 'Private Reserve Attars',
    subtitle: 'Pure Cambodian Oud, Amber & Damascus Rose',
    imageUrl: 'https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?q=80&w=500&auto=format&fit=crop',
    link: '/collections/fragrance'
  },
  shoes: {
    title: 'Artisanal Embellished Juttis',
    subtitle: 'Pure leather memory foam comfort with zardozi craft',
    imageUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?q=80&w=500&auto=format&fit=crop',
    link: '/collections/shoes'
  }
};

export default function MegaMenu({ title, category, align = 'left', menuData }) {
  const [isOpen, setIsOpen] = useState(false);
  const data = menuData || null;
  const campaign = categoryCampaigns[category.toLowerCase()] || categoryCampaigns.clothing;

  return (
    <div 
      className="relative group h-full flex items-center"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsOpen(false);
        }
      }}
    >
      <a 
        href={`/collections/${category}`} 
        className="text-[11px] text-brand-forest hover:text-brand-gold transition-colors font-bold tracking-[0.16em] uppercase py-8 flex items-center gap-1"
        aria-expanded={isOpen}
      >
        <span>{title}</span>
        <span className="w-1 h-1 rounded-full bg-brand-gold opacity-0 group-hover:opacity-100 transition-opacity"></span>
      </a>
      
      {data && data.isMega ? (
        <div 
          className={`absolute top-[calc(100%+0.25rem)] ${
            align === 'right' ? 'right-0' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
          } w-[880px] bg-brand-alabaster/95 backdrop-blur-2xl shadow-luxe-lg border border-black/5 rounded-3xl transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] origin-top z-50 overflow-hidden p-8 ${
            isOpen ? 'opacity-100 translate-y-0 visible' : 'opacity-0 -translate-y-3 invisible pointer-events-none'
          }`}
        >
          <div className="grid grid-cols-12 gap-8">
            {/* Category Groups Columns */}
            <div className="col-span-8 grid grid-cols-2 gap-x-8 gap-y-8 pr-6 border-r border-black/5">
              {data.groups.map((group, groupIdx) => (
                <div 
                  key={group.title}
                  className={`transition-all duration-500 ease-out ${isOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}
                  style={{ transitionDelay: isOpen ? `${groupIdx * 40}ms` : '0ms' }}
                >
                  <h3 className="font-bold text-brand-gold mb-3.5 text-[10px] tracking-[0.22em] uppercase border-b border-black/5 pb-2.5 flex items-center justify-between">
                    <span>{group.title}</span>
                  </h3>
                  <ul className="space-y-2.5">
                    {group.items.map((item) => (
                      <li key={item}>
                        <a 
                          href={`/products?category=${category}&sub_category=${encodeURIComponent(item)}`} 
                          className="relative text-xs text-gray-700 hover:text-brand-forest transition-all duration-200 flex items-center group/link font-medium"
                        >
                          <span className="transform transition-transform duration-200 group-hover/link:translate-x-2">
                            {item}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Editorial Lookbook Feature Card */}
            <div className="col-span-4 flex flex-col justify-between">
              <a 
                href={campaign.link}
                className="group/card block relative overflow-hidden rounded-2xl aspect-[4/5] shadow-luxe-soft border border-black/5 bg-brand-champagne/40"
              >
                <img 
                  src={campaign.imageUrl} 
                  alt={campaign.title} 
                  className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-700 ease-out" 
                />
                <div className="absolute inset-0 bg-gradient-to-t from-brand-obsidian/85 via-brand-obsidian/30 to-transparent flex flex-col justify-end p-4 text-white">
                  <span className="text-[9px] uppercase tracking-[0.2em] text-brand-gold font-bold flex items-center gap-1 mb-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Curated Drop</span>
                  </span>
                  <h4 className="text-sm font-serif font-bold tracking-wide leading-snug mb-1">
                    {campaign.title}
                  </h4>
                  <p className="text-[10px] text-gray-300 line-clamp-2 leading-relaxed font-light mb-3">
                    {campaign.subtitle}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-widest uppercase text-brand-gold group-hover/card:translate-x-1 transition-transform">
                    <span>Explore Edit</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </a>
            </div>
          </div>
        </div>
      ) : data && !data.isMega ? (
        <div 
          className={`absolute top-[calc(100%+0.25rem)] ${
            align === 'right' ? 'right-0' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
          } w-72 bg-brand-alabaster/95 backdrop-blur-2xl shadow-luxe-lg border border-black/5 rounded-2xl transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] origin-top z-50 overflow-hidden ${
            isOpen ? 'opacity-100 translate-y-0 visible' : 'opacity-0 -translate-y-3 invisible pointer-events-none'
          }`}
        >
          <div className="p-3">
            <span className="block px-3 py-1.5 text-[9px] font-bold tracking-[0.2em] uppercase text-brand-gold border-b border-black/5 mb-1.5">
              Categories
            </span>
            <ul className="space-y-1">
              {data.items.map((item, idx) => (
                <li 
                  key={item}
                  className={`transition-all duration-300 ease-out ${isOpen ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2'}`}
                  style={{ transitionDelay: isOpen ? `${idx * 25}ms` : '0ms' }}
                >
                  <a 
                    href={`/products?category=${category}&sub_category=${encodeURIComponent(item)}`} 
                    className="group relative px-3 py-2 text-xs text-gray-700 hover:text-brand-forest font-medium flex items-center justify-between rounded-lg transition-colors hover:bg-black/5"
                  >
                    <span className="transform transition-transform duration-200 group-hover:translate-x-1.5 group-hover:text-brand-forest font-semibold">
                      {item}
                    </span>
                    <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-brand-gold transition-opacity" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
