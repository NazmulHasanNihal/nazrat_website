import React, { useState } from 'react';
import ProductCardInteractive from './ProductCardInteractive.jsx';

export default function EditorialBentoGrid({ products }) {
  const [activeTab, setActiveTab] = useState('Traditional & Festive');

  const tabs = [
    'Traditional & Festive',
    'Fusion & Western',
    'Modest Wear',
    'Bottoms',
    'Essentials'
  ];

  // Client-side filtering logic based on tabs
  const filteredProducts = products.filter(product => {
    // Basic fallback matching since we are using mock products for now
    return true;
  });

  // If filter returns nothing (due to mock data limitations), fall back to all products
  const displayProducts = filteredProducts.length > 0 ? filteredProducts : products;

  return (
    <section className="py-16 px-4 container mx-auto perf-section">
      
      {/* Contextual Collection Tabs */}
      <div className="flex flex-wrap justify-center gap-4 md:gap-8 mb-12">
        {tabs.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`text-xs md:text-sm font-semibold tracking-widest uppercase transition-colors duration-300 pb-2 border-b-2 ${
              activeTab === tab 
                ? 'border-brand-gold text-brand-forest' 
                : 'border-transparent text-gray-400 hover:text-brand-forest'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Editorial Bento-Grid Layout */}
      {/* 
        We use an asymmetrical grid to mimic a high-fashion magazine display.
        The layout uses grid-cols-2 on mobile, grid-cols-4 on desktop.
        Cards are sized dynamically based on their index in the array.
      */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 auto-rows-[300px] md:auto-rows-[400px] transition-opacity duration-200">
        {displayProducts.map((product, index) => {
          // Asymmetrical sizing logic
          let spanClass = "col-span-1 row-span-1"; // Standard Card
          
          if (index === 0) {
            spanClass = "col-span-2 row-span-1"; // Double-Width Card
          } else if (index === 3) {
            spanClass = "col-span-1 row-span-2"; // Double-Height Card
          } else if (index === 4) {
             spanClass = "col-span-2 row-span-1 md:col-span-2 md:row-span-2"; // Large Featured Card
          }

          return (
            <div key={product.id} className={`${spanClass} animate-fadeIn`}>
              <ProductCardInteractive {...product} />
            </div>
          );
        })}
      </div>
      
    </section>
  );
}
