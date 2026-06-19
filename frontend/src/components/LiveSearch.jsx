import React from 'react';
import { useStore } from '@nanostores/react';
import { isSearchOpen, closeSearch } from '../store/uiStore';
import { useState, useEffect } from 'react';

// Mock catalog for search
const searchCatalog = [
  { id: 'aarong-cotton-pink', title: 'Aarong Cotton Pink Saree', category: 'Saree', price: '৳ 2,450', imageUrl: 'https://images.unsplash.com/photo-1610419363520-21a1f0a2ba89?q=80&w=100&auto=format&fit=crop' },
  { id: 'georgette-emerald', title: 'Georgette Emerald Three Piece', category: 'Unstitched', price: '৳ 4,500', imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=100&auto=format&fit=crop' },
  { id: 'premium-chiffon-hijab', title: 'Premium Chiffon Hijab Black', category: 'Hijab', price: '৳ 850', imageUrl: 'https://images.unsplash.com/photo-1589810635657-232948472d98?q=80&w=100&auto=format&fit=crop' },
];

export default function LiveSearch() {
  return null; // Disabled in favor of the new inline AnimatedSearchBar
  
  const isOpen = useStore(isSearchOpen);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (query.trim() === '') {
      setResults([]);
    } else {
      const q = query.toLowerCase();
      setResults(searchCatalog.filter(item => 
        item.title.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)
      ));
    }
  }, [query]);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 transition-opacity" onClick={closeSearch} />
      <div className="fixed top-0 left-0 right-0 bg-white z-50 shadow-xl transform transition-transform duration-300">
        <div className="container mx-auto px-4 py-6">
          <div className="relative">
            <input 
              type="text" 
              autoFocus
              placeholder="Search for Sarees, Hijabs, Three Pieces..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full text-2xl md:text-4xl font-serif text-brand-forest bg-transparent border-b-2 border-gray-200 focus:border-brand-forest focus:outline-none py-4 pr-12"
            />
            <button onClick={closeSearch} className="absolute right-0 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Results Area */}
          <div className="mt-8 max-h-[60vh] overflow-y-auto">
            {query && results.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No results found for "{query}"</p>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {results.map(item => (
                  <li key={item.id}>
                    <a href={`/products/${item.id}`} className="flex items-center gap-4 group p-2 hover:bg-gray-50 rounded-sm transition-colors" onClick={closeSearch}>
                      <img src={item.imageUrl} alt={item.title} className="w-16 h-20 object-cover rounded-sm" />
                      <div>
                        <p className="text-xs text-brand-gold tracking-widest uppercase mb-1">{item.category}</p>
                        <h4 className="text-sm font-medium text-gray-900 group-hover:text-brand-forest">{item.title}</h4>
                        <p className="text-sm font-semibold text-gray-500 mt-1">{item.price}</p>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

