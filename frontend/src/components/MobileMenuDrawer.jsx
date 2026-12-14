import React, { useEffect, useState } from 'react';
import { useStore } from '@nanostores/react';
import { isMobileMenuOpen, closeMobileMenu } from '../store/uiStore';

const defaultCategories = [
  {
    title: 'Clothing',
    slug: 'clothing',
    is_mega: true,
    menu_data: {
      groups: [
        { title: 'Traditional & Festive', items: ['Three Piece', 'Two Piece', 'Saree'] },
        { title: 'Western Tops', items: ['Tops & T-Shirts', 'Co-ord Sets'] }
      ]
    }
  },
  {
    title: 'Jewellery',
    slug: 'jewellery',
    is_mega: false,
    menu_data: {
      items: ['Earrings & Jhumkas', 'Necklaces & Pendants', 'Rings']
    }
  },
  {
    title: 'Shoes',
    slug: 'shoes',
    is_mega: false,
    menu_data: {
      items: ['Party Heels', 'Casual Flats & Sandals', 'Mules & Slides']
    }
  },
  {
    title: 'Fragrance',
    slug: 'fragrance',
    is_mega: false,
    menu_data: {
      items: ['Perfume (EDP / EDT)', 'Body Mist & Spray', 'Attar & Concentrated Oils']
    }
  },
  {
    title: 'Accessories',
    slug: 'accessories',
    is_mega: true,
    menu_data: {
      groups: [
        { title: 'Hijabs & Scarves', items: ['Hijabs', 'Scarves', 'Hijab Caps'] },
        { title: 'Bags & Accents', items: ['Clutches & Potli Bags', 'Handbags & Totes'] }
      ]
    }
  },
  {
    title: 'Self-Care',
    slug: 'self-care',
    is_mega: true,
    menu_data: {
      groups: [
        { title: 'Skincare', items: ['Cleanser & Face Wash', 'Moisturizer', 'Sunscreen'] },
        { title: 'Haircare', items: ['Shampoo', 'Conditioner', 'Hair Oil'] }
      ]
    }
  }
];

const bottomItems = [
  {
    name: 'Client Services',
    hasSubmenu: true,
    items: [
      { label: 'Track Order', href: '/track-order' },
      { label: 'Editorial Journal', href: '/blog' },
      { label: 'Our Story', href: '/about' },
      { label: 'Store Locations', href: '/store-locations' },
      { label: 'Contact Us', href: '/contact' },
    ],
  },
];

export default function MobileMenuDrawer({ initialCategories }) {
  const isOpen = useStore(isMobileMenuOpen);
  const [categories, setCategories] = useState(initialCategories || defaultCategories);
  const [openAccordion, setOpenAccordion] = useState(null);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isOpen) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = 'unset';
      }
    }
    return () => { 
      if (typeof document !== 'undefined') document.body.style.overflow = 'unset'; 
    };
  }, [isOpen]);

  const toggleAccordion = (slug) => {
    setOpenAccordion(openAccordion === slug ? null : slug);
  };

  const slugify = (text) => text.toString().toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');

  return (
    <div 
      className={`fixed inset-0 z-50 transition-all duration-500 ${isOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible'}`}
      aria-hidden={!isOpen}
    >
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-500 ease-in-out ${isOpen ? 'opacity-100' : 'opacity-0'}`}
        onClick={closeMobileMenu}
      />
      
      {/* Drawer */}
      <div className={`fixed inset-y-0 left-0 h-[100dvh] w-[85%] max-w-sm bg-brand-cream shadow-2xl z-50 flex flex-col transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] transform ${isOpen ? 'translate-x-0' : '-translate-x-full'} overflow-hidden`}>
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-5 border-b border-brand-forest/10 bg-white/50 backdrop-blur-md">
          <a href="/" onClick={closeMobileMenu} className="shrink-0 flex items-center h-7">
            <img src="/wordmark.svg" alt="NAZRAT Wordmark" loading="lazy" decoding="async" className="h-5 w-auto object-contain mix-blend-multiply" />
          </a>
          <button 
            onClick={closeMobileMenu}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-brand-forest/5 text-brand-forest hover:bg-brand-forest/10 hover:text-brand-gold transition-all duration-300"
            aria-label="Close Mobile Menu"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar space-y-8">
          {/* Categories Navigation */}
          <div>
            <div className="text-[10px] font-bold text-brand-gold uppercase tracking-[0.25em] mb-4">Shop Categories</div>
            <ul className="divide-y divide-brand-forest/5">
              {categories.map((cat) => (
                <li key={cat.id || cat.slug} className="py-3.5">
                  <button 
                    onClick={() => toggleAccordion(cat.slug)}
                    className="w-full flex justify-between items-center text-left text-brand-forest hover:text-brand-gold transition-colors duration-300 group"
                  >
                    <span className="text-xs font-bold tracking-widest uppercase">{cat.title}</span>
                    <span className={`text-brand-forest/60 group-hover:text-brand-gold text-lg leading-none transition-transform duration-300 transform ${openAccordion === cat.slug ? 'rotate-180' : ''}`}>
                      {openAccordion === cat.slug ? '−' : '+'}
                    </span>
                  </button>
                  
                  {/* Accordion Content */}
                  {openAccordion === cat.slug && (
                    <div className="mt-3 pl-4 space-y-4 border-l-2 border-brand-gold/20 ml-1 py-1 animate-fadeIn overflow-hidden">
                      {cat.menu_data?.groups ? (
                        // Mega menu structure
                        cat.menu_data.groups.map((group) => (
                          <div key={group.title} className="space-y-2">
                            <a 
                              href={`/collections/${cat.slug}/${slugify(group.title)}`}
                              onClick={closeMobileMenu}
                              className="block text-[10px] font-bold text-brand-gold hover:text-brand-forest uppercase tracking-widest transition-colors"
                            >
                              {group.title}
                            </a>
                            <div className="pl-2 space-y-2">
                              {group.items?.map((subItem) => (
                                <a
                                  key={subItem}
                                  href={`/products?category=${cat.slug}&sub_category=${encodeURIComponent(subItem)}`}
                                  onClick={closeMobileMenu}
                                  className="block text-xs font-semibold text-neutral-600 hover:text-brand-forest transition-colors"
                                >
                                  {subItem}
                                </a>
                              ))}
                            </div>
                          </div>
                        ))
                      ) : cat.menu_data?.items ? (
                        // Simple list structure
                        <div className="space-y-2">
                          {cat.menu_data.items.map((subItem) => (
                            <a
                              key={subItem}
                              href={`/products?category=${cat.slug}&sub_category=${encodeURIComponent(subItem)}`}
                              onClick={closeMobileMenu}
                              className="block text-xs font-semibold text-neutral-600 hover:text-brand-forest transition-colors"
                            >
                              {subItem}
                            </a>
                          ))}
                        </div>
                      ) : null}
                      
                      {/* View All link */}
                      <div className="pt-2 border-t border-brand-forest/5">
                        <a 
                          href={`/collections/${cat.slug}`}
                          onClick={closeMobileMenu}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-forest hover:text-brand-gold uppercase tracking-wider transition-colors"
                        >
                          Explore All {cat.title}
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                          </svg>
                        </a>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
          
          {/* Secondary Menu */}
          <div className="pt-6 border-t border-brand-forest/10 space-y-6">
            <ul className="divide-y divide-brand-forest/5">
              {bottomItems.map((item) => (
                <li key={item.name} className="py-3.5">
                  <button 
                    onClick={() => item.hasSubmenu ? toggleAccordion(item.name) : null}
                    className="w-full flex justify-between items-center text-left text-brand-forest hover:text-brand-gold transition-colors duration-300 group"
                  >
                    <span className="text-xs font-bold tracking-widest uppercase">{item.name}</span>
                    {item.hasSubmenu && (
                      <span className={`text-brand-forest/60 group-hover:text-brand-gold text-lg leading-none transition-transform duration-300 transform ${openAccordion === item.name ? 'rotate-180' : ''}`}>
                        {openAccordion === item.name ? '−' : '+'}
                      </span>
                    )}
                  </button>
                  {item.hasSubmenu && openAccordion === item.name && (
                    <div className="mt-3 pl-4 space-y-2 border-l-2 border-brand-gold/20 ml-1 py-1 animate-fadeIn overflow-hidden">
                      {item.items.map((sub) => (
                        <a 
                          key={sub.label}
                          href={sub.href} 
                          onClick={closeMobileMenu}
                          className="block text-xs font-semibold text-neutral-600 hover:text-brand-forest transition-colors"
                        >
                          {sub.label}
                        </a>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>

            {/* Premium Credits / Designer Accent */}
            <div className="flex items-center justify-between pt-6 border-t border-brand-forest/5">
              <div className="flex items-center gap-2 text-brand-forest font-semibold text-xs tracking-wider">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-gold animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
                <span className="font-serif italic font-bold tracking-widest text-brand-forest">By NAZRAT</span>
              </div>
              <span className="text-[10px] text-neutral-400 font-medium tracking-wider">v1.2.0</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
