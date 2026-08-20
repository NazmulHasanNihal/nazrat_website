import React from 'react';
import { useState, useEffect } from 'react';
import ProductCardInteractive from './ProductCardInteractive';

export default function CatalogGrid({ 
  initialProducts = [], 
  subCategories = [], 
  currentCategory = '', 
  initialSubCategory = '', 
  categories = [] 
}) {
  const [selectedSub, setSelectedSub] = useState(initialSubCategory || 'All');
  const [sortOrder, setSortOrder] = useState('recommended');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [maxPrice, setMaxPrice] = useState(10000);
  const [selectedColors, setSelectedColors] = useState([]);
  const [selectedMaterials, setSelectedMaterials] = useState([]);
  const [visibleCount, setVisibleCount] = useState(12);

  // Reset the visible window whenever the filter set changes.
  useEffect(() => {
    setVisibleCount(12);
  }, [selectedSub, selectedColors, selectedMaterials, maxPrice, sortOrder]);

  // Extract unique colors and materials
  const allColors = [...new Set(initialProducts.flatMap(p => p.colors || []))];
  const allMaterials = [...new Set(initialProducts.map(p => p.material).filter(Boolean))];

  const parsePrice = (priceStr) => {
    if (typeof priceStr === 'number') return priceStr;
    if (!priceStr) return 0;
    const cleaned = priceStr.replace(/[^0-9]/g, '');
    return parseInt(cleaned) || 0;
  };

  let filtered = initialProducts.filter(p => {
    const matchSub = selectedSub === 'All' || p.subCategory === selectedSub;
    const matchPrice = parsePrice(p.price) <= maxPrice;
    const matchColor = selectedColors.length === 0 || (p.colors && p.colors.some(c => selectedColors.includes(c)));
    const matchMaterial = selectedMaterials.length === 0 || selectedMaterials.includes(p.material);
    return matchSub && matchPrice && matchColor && matchMaterial;
  });
  
  if (sortOrder === 'price-low') {
    filtered.sort((a, b) => parsePrice(a.price) - parsePrice(b.price));
  } else if (sortOrder === 'price-high') {
    filtered.sort((a, b) => parsePrice(b.price) - parsePrice(a.price));
  }

  return (
    <div className="flex flex-col md:flex-row gap-8">
      {/* Mobile filter accordion toggle button */}
      <div className="w-full md:hidden">
        <button 
          onClick={() => setFiltersOpen(!filtersOpen)}
          className="flex items-center justify-between w-full border border-gray-200 bg-white py-3 px-4 text-sm font-medium text-gray-700 hover:border-brand-forest transition-colors rounded-md mb-2 shadow-sm"
        >
          <span className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-forest" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            {filtersOpen ? 'Hide Filters' : 'Show Filters & Categories'}
          </span>
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            className={`h-4 w-4 transform transition-transform duration-300 ${filtersOpen ? 'rotate-180' : ''}`} 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* Filters Sidebar */}
      <aside className={`w-full md:w-64 flex-shrink-0 md:block ${filtersOpen ? 'block' : 'hidden'} transition-all duration-300`}>
        <div className="sticky top-24 bg-white md:bg-transparent p-4 md:p-0 rounded-md border border-gray-200 md:border-none shadow-md md:shadow-none">
          <h3 className="hidden md:block text-lg font-semibold tracking-wider uppercase mb-6 border-b border-gray-200 pb-2 text-brand-forest">Filters</h3>
          
          {/* Categories Filter */}
          <div className="mb-8">
            <h4 className="text-sm font-semibold mb-3 text-gray-800 tracking-wide uppercase border-b border-gray-100 pb-1">Categories</h4>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <label className="flex items-center cursor-pointer hover:text-brand-forest transition-colors py-1">
                  <input 
                    type="radio" 
                    name="category"
                    className="mr-2 accent-brand-forest h-4 w-4 cursor-pointer" 
                    checked={!currentCategory || currentCategory.toLowerCase() === 'all'}
                    onChange={() => {
                      window.location.href = '/products';
                    }}
                  /> 
                  All Collections
                </label>
              </li>
              {categories.map(cat => {
                const isSelected = currentCategory && (
                  currentCategory.toLowerCase() === cat.slug.toLowerCase() ||
                  (cat.slug.toLowerCase() === 'selfcare' && (currentCategory.toLowerCase() === 'self-care' || currentCategory.toLowerCase() === 'selfcare'))
                );
                return (
                  <li key={cat.id}>
                    <label className="flex items-center cursor-pointer hover:text-brand-forest transition-colors py-1">
                      <input 
                        type="radio" 
                        name="category"
                        className="mr-2 accent-brand-forest h-4 w-4 cursor-pointer" 
                        checked={isSelected}
                        onChange={() => {
                          window.location.href = `/products?category=${encodeURIComponent(cat.slug)}`;
                        }}
                      /> 
                      {cat.title}
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Sub Categories Filter */}
          {subCategories && subCategories.length > 0 && (
            <div className="mb-8">
              <h4 className="text-sm font-semibold mb-3 text-gray-800 tracking-wide uppercase border-b border-gray-100 pb-1">Sub Categories</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>
                  <label className="flex items-center cursor-pointer hover:text-brand-forest transition-colors py-1">
                    <input 
                      type="radio" 
                      name="subcategory"
                      className="mr-2 accent-brand-forest h-4 w-4 cursor-pointer" 
                      checked={selectedSub === 'All'}
                      onChange={() => {
                        setSelectedSub('All');
                        window.history.pushState({}, '', `/products?category=${currentCategory || 'All'}`);
                      }}
                    /> 
                    All
                  </label>
                </li>
                {subCategories.map(sub => (
                  <li key={sub}>
                    <label className="flex items-center cursor-pointer hover:text-brand-forest transition-colors py-1">
                      <input 
                        type="radio" 
                        name="subcategory"
                        className="mr-2 accent-brand-forest h-4 w-4 cursor-pointer" 
                        checked={selectedSub === sub}
                        onChange={() => {
                          setSelectedSub(sub);
                          window.history.pushState({}, '', `/products?category=${currentCategory || 'All'}&sub_category=${encodeURIComponent(sub)}`);
                        }}
                      /> 
                      {sub}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Price Range Filter */}
          <div className="mb-8">
            <h4 className="text-sm font-semibold mb-3 text-gray-800 tracking-wide uppercase border-b border-gray-100 pb-1 flex justify-between">
              <span>Price</span>
              <span className="text-brand-forest font-bold">Up to ৳{maxPrice}</span>
            </h4>
            <input 
              type="range" 
              min="0" 
              max="20000" 
              step="500" 
              value={maxPrice} 
              onChange={(e) => setMaxPrice(parseInt(e.target.value))}
              className="w-full accent-brand-forest h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          {/* Color Filter */}
          {allColors.length > 0 && (
            <div className="mb-8">
              <h4 className="text-sm font-semibold mb-3 text-gray-800 tracking-wide uppercase border-b border-gray-100 pb-1">Colors</h4>
              <div className="flex flex-wrap gap-3">
                {allColors.map(color => {
                  const isSelected = selectedColors.includes(color);
                  return (
                    <button
                      key={color}
                      onClick={() => {
                        if (isSelected) setSelectedColors(selectedColors.filter(c => c !== color));
                        else setSelectedColors([...selectedColors, color]);
                      }}
                      className={`w-8 h-8 rounded-full border-2 transition-all duration-300 relative
                        ${isSelected ? 'border-brand-forest scale-110 shadow-md' : 'border-transparent hover:scale-105 shadow-sm'}`}
                      title={color.replace('bg-', '')}
                    >
                      <span className={`block w-full h-full rounded-full ${color.startsWith('bg-') ? color : 'bg-gray-800'}`}></span>
                      {isSelected && (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <svg className="w-4 h-4 text-white drop-shadow-md" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Material Filter */}
          {allMaterials.length > 0 && (
            <div className="mb-8">
              <h4 className="text-sm font-semibold mb-3 text-gray-800 tracking-wide uppercase border-b border-gray-100 pb-1">Fabric / Material</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                {allMaterials.map(material => (
                  <li key={material}>
                    <label className="flex items-center cursor-pointer hover:text-brand-forest transition-colors py-1">
                      <input 
                        type="checkbox" 
                        className="mr-2 accent-brand-forest h-4 w-4 cursor-pointer" 
                        checked={selectedMaterials.includes(material)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedMaterials([...selectedMaterials, material]);
                          else setSelectedMaterials(selectedMaterials.filter(m => m !== material));
                        }}
                      /> 
                      {material}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>

      {/* Grid */}
      <div className="flex-grow">
        <div className="flex justify-between items-center mb-6 text-sm text-gray-500">
          <span>Showing {filtered.length} products</span>
          <select 
            className="border border-gray-200 bg-transparent py-2 px-4 focus:outline-none focus:border-brand-forest cursor-pointer rounded-md shadow-sm"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          >
            <option value="recommended">Sort by: Recommended</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
          </select>
        </div>
        
        {filtered.length > 0 ? (
          <>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 lg:gap-8 reveal-group">
            {filtered.slice(0, visibleCount).map(product => (
              <ProductCardInteractive
                key={product.id}
                id={product.id}
                title={product.title}
                price={product.price}
                imageUrl={product.imageUrl}
                tag={product.tag}
              />
            ))}
          </div>

          {visibleCount < filtered.length && (
            <div className="flex justify-center mt-12">
              <button
                onClick={() => setVisibleCount(c => c + 12)}
                className="bg-white text-brand-forest border border-brand-forest px-10 py-3 text-xs font-semibold tracking-widest uppercase hover:bg-brand-forest hover:text-white transition-colors duration-300"
              >
                Load More ({filtered.length - visibleCount} more)
              </button>
            </div>
          )}
          </>
        ) : (
          <div className="text-center py-20 bg-gray-50 rounded-lg border border-dashed border-gray-200">
            <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <p className="text-gray-500 font-medium">No products found in this category.</p>
            <a href="/products" className="inline-block mt-4 text-sm text-brand-forest hover:text-brand-gold font-semibold underline">
              View All Collections
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

