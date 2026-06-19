import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function MegaMenu({ title, category, align = 'left' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState(null);

  useEffect(() => {
    async function fetchMenuData() {
      try {
        const isSelfCare = category && (category.toLowerCase() === 'self-care' || category.toLowerCase() === 'selfcare');
        const slugQuery = isSelfCare ? ['self-care', 'selfcare', 'selfCare'] : [category];

        const { data: catData, error } = await supabase
          .from('categories')
          .select('is_mega, menu_data')
          .in('slug', slugQuery)
          .maybeSingle();
        
        if (catData) {
          setData({
            isMega: catData.is_mega,
            ...catData.menu_data
          });
        }
      } catch (err) {
        console.error("Error fetching mega menu:", err);
      }
    }
    fetchMenuData();
  }, [category]);

  return (
    <div 
      className="relative group h-full flex items-center"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <a href={`/collections/${category}`} className="text-xs text-brand-forest hover:text-brand-gold transition-colors font-bold tracking-widest uppercase py-8 flex items-center gap-1">
        {title}
      </a>
      
      {data && data.isMega ? (
        <div 
          className={`absolute top-[calc(100%+0.5rem)] ${align === 'right' ? 'right-0' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'} w-[800px] bg-white/95 backdrop-blur-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] border border-gray-100/50 rounded-2xl transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] origin-top z-50 overflow-y-auto overflow-x-hidden max-h-[80vh] p-8 ${
            isOpen ? 'opacity-100 translate-y-0 visible' : 'opacity-0 -translate-y-4 invisible pointer-events-none'
          }`}
        >
          <div className="grid grid-cols-3 gap-x-8 gap-y-10">
            {data.groups.map((group, groupIdx) => (
              <div 
                key={group.title}
                className={`transition-all duration-500 ease-out ${isOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                style={{ transitionDelay: isOpen ? `${groupIdx * 50}ms` : '0ms' }}
              >
                <h3 className="font-bold text-brand-gold mb-4 text-xs tracking-[0.2em] uppercase border-b border-gray-100 pb-3">{group.title}</h3>
                <ul className="space-y-3">
                  {group.items.map((item) => (
                    <li key={item}>
                      <a href={`/products?category=${category}&sub_category=${encodeURIComponent(item)}`} className="relative text-sm text-brand-forest hover:text-brand-gold transition-all duration-300 flex items-center group/link font-medium">
                        <span className="transform transition-transform duration-300 group-hover/link:translate-x-3">
                          {item}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ) : data && !data.isMega ? (
        <div 
          className={`absolute top-[calc(100%+0.5rem)] ${align === 'right' ? 'right-0' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'} w-64 bg-white/95 backdrop-blur-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] border border-gray-100/50 rounded-2xl transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] origin-top z-50 overflow-y-auto overflow-x-hidden max-h-[80vh] ${
            isOpen ? 'opacity-100 translate-y-0 visible' : 'opacity-0 -translate-y-4 invisible pointer-events-none'
          }`}
        >
          <ul className="py-3">
            {data.items.map((item, idx) => (
              <li 
                key={item}
                className={`transition-all duration-300 ease-out ${isOpen ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4'}`}
                style={{ transitionDelay: isOpen ? `${idx * 30}ms` : '0ms' }}
              >
                <a 
                  href={`/products?category=${category}&sub_category=${encodeURIComponent(item)}`} 
                  className="group relative px-6 py-2.5 text-sm text-brand-forest font-medium flex items-center justify-between transition-all duration-300 hover:bg-gray-50/50"
                >
                  <span className="relative z-10 transform transition-transform duration-300 group-hover:translate-x-1 group-hover:text-brand-gold">
                    {item}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
