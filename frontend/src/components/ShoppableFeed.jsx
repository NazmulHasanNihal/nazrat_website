import React, { useState } from 'react';
import { addCartItem } from '../store/cartStore';
import { openCart } from '../store/uiStore';
import { toast } from 'sonner';

const SOCIAL_POSTS = [
  {
    id: 1,
    imageUrl: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop',
    username: '@tasnia_style',
    product: {
      id: 'saree-midnight',
      title: 'Midnight Elegance Saree',
      price: 4500,
      imageUrl: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop'
    },
    colSpan: 'col-span-1 md:col-span-2',
    rowSpan: 'row-span-2'
  },
  {
    id: 2,
    imageUrl: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop',
    username: '@nusrat_fashion',
    product: {
      id: 'saree-emerald',
      title: 'Emerald Green Silk Saree',
      price: 5200,
      imageUrl: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop'
    },
    colSpan: 'col-span-1',
    rowSpan: 'row-span-1'
  },
  {
    id: 3,
    imageUrl: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?q=80&w=800&auto=format&fit=crop',
    username: '@zara_daily',
    product: {
      id: 'kurtis-floral',
      title: 'Floral Summer Kurti',
      price: 2100,
      imageUrl: 'https://images.unsplash.com/photo-1561414927-6d86591d0c4f?q=80&w=800&auto=format&fit=crop'
    },
    colSpan: 'col-span-1',
    rowSpan: 'row-span-1'
  },
  {
    id: 4,
    imageUrl: 'https://images.unsplash.com/photo-1599839619722-39751411ea63?q=80&w=800&auto=format&fit=crop',
    username: '@mim_vibes',
    product: {
      id: 'saree-crimson',
      title: 'Crimson Red Wedding Saree',
      price: 12000,
      imageUrl: 'https://images.unsplash.com/photo-1599839619722-39751411ea63?q=80&w=800&auto=format&fit=crop'
    },
    colSpan: 'col-span-1 md:col-span-2',
    rowSpan: 'row-span-1'
  }
];

export default function ShoppableFeed({ /** @type {any[]|null} */ initialPosts = null }) {
  // Use admin-managed feed from the DB when available, else the built-in demo posts.
  const SOCIAL_POSTS = initialPosts && initialPosts.length > 0 ? initialPosts : [
    {
      id: 1,
      imageUrl: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop',
      username: '@tasnia_style',
      product: {
        id: 'saree-midnight',
        title: 'Midnight Elegance Saree',
        price: 4500,
        imageUrl: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop'
      },
      colSpan: 'col-span-1 md:col-span-2',
      rowSpan: 'row-span-2'
    },
    {
      id: 2,
      imageUrl: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop',
      username: '@nusrat_fashion',
      product: {
        id: 'saree-emerald',
        title: 'Emerald Green Silk Saree',
        price: 5200,
        imageUrl: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop'
      },
      colSpan: 'col-span-1',
      rowSpan: 'row-span-1'
    },
    {
      id: 3,
      imageUrl: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?q=80&w=800&auto=format&fit=crop',
      username: '@zara_daily',
      product: {
        id: 'kurtis-floral',
        title: 'Floral Summer Kurti',
        price: 2100,
        imageUrl: 'https://images.unsplash.com/photo-1561414927-6d86591d0c4f?q=80&w=800&auto=format&fit=crop'
      },
      colSpan: 'col-span-1',
      rowSpan: 'row-span-1'
    },
    {
      id: 4,
      imageUrl: 'https://images.unsplash.com/photo-1599839619722-39751411ea63?q=80&w=800&auto=format&fit=crop',
      username: '@mim_vibes',
      product: {
        id: 'saree-crimson',
        title: 'Crimson Red Wedding Saree',
        price: 12000,
        imageUrl: 'https://images.unsplash.com/photo-1599839619722-39751411ea63?q=80&w=800&auto=format&fit=crop'
      },
      colSpan: 'col-span-1 md:col-span-2',
      rowSpan: 'row-span-1'
    }
  ];

  const [hoveredId, setHoveredId] = useState(null);

  const handleQuickAdd = (e, product) => {
    e.stopPropagation();
    if (!product) return;
    addCartItem({
      id: product.id,
      title: product.title,
      price: product.price,
      imageUrl: product.imageUrl,
      variant: 'Size: M, Color: Standard'
    });
    toast.success(`${product.title} added to cart!`);
    openCart();
  };

  return (
    <section className="py-16 md:py-24 bg-brand-cream overflow-hidden perf-section">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl md:text-4xl font-serif text-gray-900 mb-4 tracking-wide">
            Spotted in <span className="text-brand-forest">NAZRAT</span>
          </h2>
          <p className="text-gray-600">
            See how our beautiful community styles their favorite NAZRAT pieces. 
            Hover to instantly shop the look.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 grid-rows-2 gap-2 md:gap-4 h-[600px] md:h-[800px]">
          {SOCIAL_POSTS.map((post) => (
            <div 
              key={post.id}
              className={`relative group fade-group overflow-hidden rounded-2xl cursor-pointer shadow-luxe-soft ${post.colSpan} ${post.rowSpan}`}
              onMouseEnter={() => setHoveredId(post.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => window.location.href = `/products/${post.product.id}`}
            >
              <img
                src={post.imageUrl}
                alt={`Worn by ${post.username}`}
                loading="lazy" decoding="async"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              
              {/* Instagram/Social handle overlay */}
              <div className="absolute top-4 left-4 flex items-center gap-2 bg-black/40 backdrop-blur-sm text-white px-3 py-1.5 rounded-full text-xs font-medium z-10 transition-opacity duration-300">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                </svg>
                {post.username}
              </div>

              {/* Eased Gradient Overlay for text readability */}
              <div className="absolute inset-0 scrim-luxe-bottom opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

              {/* Shoppable Hotspot details */}
              <div 
                className={`absolute bottom-0 left-0 right-0 p-4 md:p-6 transform transition-transform duration-500 ease-out flex flex-col justify-end
                  ${hoveredId === post.id ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}
                `}
              >
                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-4 flex items-center justify-between shadow-2xl">
                  <div className="flex items-center gap-3">
                    <img
                      src={post.product.imageUrl}
                      alt={post.product.title}
                      loading="lazy" decoding="async"
                      className="w-12 h-12 rounded object-cover border border-white/30"
                    />
                    <div>
                      <h4 className="text-white text-sm font-bold tracking-wide truncate max-w-[120px] md:max-w-[200px]">{post.product.title}</h4>
                      <p className="text-white/80 text-xs mt-0.5">৳ {post.product.price.toLocaleString()}</p>
                    </div>
                  </div>
                  <button 
                    onClick={(e) => handleQuickAdd(e, post.product)}
                    className="bg-brand-gold text-brand-forest px-4 py-2 text-xs font-bold uppercase tracking-widest rounded hover:bg-white transition-colors shadow-lg whitespace-nowrap"
                  >
                    Shop Now
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        
        <div className="text-center mt-12">
          <a href="/products" className="inline-block border-b-2 border-brand-forest text-brand-forest font-bold uppercase tracking-widest pb-1 hover:text-brand-gold hover:border-brand-gold transition-colors">
            View All Styles
          </a>
        </div>
      </div>
    </section>
  );
}
