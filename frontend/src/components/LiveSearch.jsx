import React, { useEffect, useState, useRef } from 'react';
import { useStore } from '@nanostores/react';
import { isSearchOpen, closeSearch } from '../store/uiStore';
import { supabase } from '../lib/supabase';
import { activeCurrency, formatCurrency } from '../store/currencyStore';

function Hit({ hit }) {
  const currency = useStore(activeCurrency);
  const fallbackImage = 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=200&auto=format&fit=crop';
  
  return (
    <a href={`/products/${hit.id}`} className="flex items-center gap-4 group p-2 hover:bg-gray-50 rounded-sm transition-colors" onClick={closeSearch}>
      <img 
        src={hit.image_url || fallbackImage} 
        alt={hit.title} 
        className="w-16 h-20 object-cover rounded-sm border border-gray-100" 
      />
      <div>
        <p className="text-xs text-brand-gold tracking-widest uppercase mb-1">{hit.category}</p>
        <h4 className="text-sm font-medium text-gray-900 group-hover:text-brand-forest line-clamp-1">{hit.title}</h4>
        <p className="text-sm font-semibold text-gray-500 mt-1">
          {formatCurrency(hit.price, currency)}
        </p>
      </div>
    </a>
  );
}

export default function LiveSearch() {
  const isOpen = useStore(isSearchOpen);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const searchTimeoutRef = useRef(null);

  // Lock body scroll when search is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      // Refocus input if needed
      setTimeout(() => document.getElementById('nazrat-search-input')?.focus(), 100);
    } else {
      document.body.style.overflow = 'unset';
      setQuery('');
      setResults([]);
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    setLoading(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const { data, error } = await supabase.rpc('search_products', { search_term: query.trim() });
        if (error) {
          console.error('Search error:', error);
          setResults([]);
        } else {
          setResults(data || []);
        }
      } catch (err) {
        console.error('Search exception:', err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300); // 300ms debounce
    
    return () => clearTimeout(searchTimeoutRef.current);
  }, [query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={closeSearch} />
      
      <div className="bg-white w-full shadow-2xl relative z-10 animate-slideDown">
        <div className="container mx-auto px-4 py-6">
            
          <div className="relative">
            <div className="search-box-wrapper relative flex items-center w-full">
              <input 
                id="nazrat-search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for Sarees, Hijabs, Three Pieces..."
                className="w-full text-xl md:text-3xl font-serif text-brand-forest bg-transparent border-b-2 border-gray-200 focus:border-brand-forest focus:outline-none py-4 pr-12 pl-2"
                autoComplete="off"
              />
              <button onClick={closeSearch} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Results Area */}
          <div className="mt-8 max-h-[60vh] overflow-y-auto hide-scrollbar pb-6">
            {loading && query.length > 0 && (
              <div className="text-center text-sm tracking-widest text-brand-forest uppercase animate-pulse py-10">
                Searching...
              </div>
            )}
            
            {!loading && query.length > 0 && results.length === 0 && (
              <div className="text-center text-sm text-gray-500 py-10">
                No products found for "{query}"
              </div>
            )}

            {!loading && results.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                {results.map(hit => (
                  <Hit key={hit.id} hit={hit} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      
      <style>{`
        .animate-slideDown {
          animation: slideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes slideDown {
          from { transform: translateY(-100%); }
          to { transform: translateY(0); }
        }
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}
