import React, { useEffect } from 'react';
import { useStore } from '@nanostores/react';
import { isSearchOpen, closeSearch, searchQuery } from '../store/uiStore';
import { activeCurrency, formatCurrency } from '../store/currencyStore';
import algoliasearch from 'algoliasearch/lite';
import { InstantSearch, useSearchBox, useHits } from 'react-instantsearch';

// Initialize the Algolia client
const searchClient = algoliasearch(
  'ICAEE9K8FA',
  import.meta.env.PUBLIC_ALGOLIA_SEARCH_KEY || '8b26daacd7891fcfd20ec500beff9aae'
);

function HitItem({ hit }) {
  const currency = useStore(activeCurrency);
  const fallbackImage = 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=200&auto=format&fit=crop';
  
  return (
    <a href={`/products/${hit.objectID}`} className="flex items-center gap-4 group p-2 hover:bg-gray-50 rounded-sm transition-colors" onClick={closeSearch}>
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

function CustomSearchBox() {
  const { query, refine } = useSearchBox();
  const initialQuery = useStore(searchQuery);

  // Prefill from the inline header field so the search feels connected.
  useEffect(() => {
    if (initialQuery && !query) {
      refine(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  return (
    <div className="search-box-wrapper relative flex items-center w-full">
      <input 
        id="nazrat-search-input"
        type="text"
        value={query}
        onChange={(e) => refine(e.target.value)}
        placeholder="Search for Sarees, Hijabs, Three Pieces..."
        className="w-full text-xl md:text-3xl font-serif text-brand-forest bg-transparent border-b-2 border-gray-200 focus:border-brand-forest focus:outline-none py-4 pr-12 pl-2 placeholder:text-brand-forest/40"
        autoComplete="off"
      />
      <button onClick={closeSearch} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black transition-colors">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

function CustomHits() {
  const { items } = useHits();
  const { query } = useSearchBox();

  // If there's no query, don't show results
  if (!query || query.trim() === '') {
    return null;
  }

  // If query exists but no hits
  if (items.length === 0) {
    return (
      <div className="text-center text-sm text-gray-500 py-10">
        No products found for "{query}"
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
      {items.map(hit => (
        <HitItem key={hit.objectID} hit={hit} />
      ))}
    </div>
  );
}

export default function LiveSearch() {
  const isOpen = useStore(isSearchOpen);

  // Lock body scroll when search is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setTimeout(() => document.getElementById('nazrat-search-input')?.focus(), 100);
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={closeSearch} />
      
      <div className="bg-white w-full shadow-2xl relative z-10 animate-slideDown">
        <div className="container mx-auto px-4 py-6">
          <InstantSearch searchClient={searchClient} indexName="nazrat_products">
            <div className="relative">
              <CustomSearchBox />
            </div>

            {/* Results Area */}
            <div className="mt-8 max-h-[60vh] overflow-y-auto hide-scrollbar pb-6">
              <CustomHits />
            </div>
          </InstantSearch>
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
