import React from 'react';
import ProductCardInteractive from './ProductCardInteractive';

// Mock recently viewed items
const recentlyViewed = [
  { id: 'chunri-batik', title: 'Chunri Batik Premium', price: '৳ 3,200', imageUrl: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop' },
  { id: 'muslin-white', title: 'Muslin White Elegance', price: '৳ 5,500', imageUrl: 'https://images.unsplash.com/photo-1596455607563-ad6193f76b17?q=80&w=800&auto=format&fit=crop' },
  { id: 'silk-maroon', title: 'Raw Silk Maroon', price: '৳ 6,200', imageUrl: 'https://images.unsplash.com/photo-1583391733975-c9a929112443?q=80&w=800&auto=format&fit=crop' },
];

export default function RecentlyViewed() {
  return (
    <section className="py-20 border-t border-gray-100">
      <div className="container mx-auto px-4">
        <h2 className="text-2xl font-serif text-brand-forest mb-8 text-center">Recently Viewed</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {recentlyViewed.map(item => (
            <ProductCardInteractive key={item.id} {...item} />
          ))}
        </div>
      </div>
    </section>
  );
}

