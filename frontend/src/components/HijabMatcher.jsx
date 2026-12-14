import { useState } from 'react';
import { addCartItem } from '../store/cartStore';
import { openCart } from '../store/uiStore';
import { toast } from 'sonner';
import { Sparkles, Plus, Check } from 'lucide-react';
import { useStore } from '@nanostores/react';
import { activeCurrency, formatCurrency } from '../store/currencyStore';

export default function HijabMatcher({
  primaryTitle,
  suggestions = [],
}) {
  const currency = useStore(activeCurrency);
  const [addedIds, setAddedIds] = useState([]);

  if (!suggestions || suggestions.length === 0) return null;

  const handlePair = (item) => {
    addCartItem({
      id: item.id,
      title: item.title,
      price: Number(String(item.price).replace(/[^\d.]/g, '')) || 0,
      imageUrl: item.imageUrl,
      variant: 'Matched Hijab / Accessory',
    });
    setAddedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    toast.success(`${item.title} paired with ${primaryTitle}`);
    openCart();
  };

  return (
    <div className="mt-8 p-5 rounded-2xl bg-brand-champagne/55 border border-brand-gold/25 shadow-luxe-soft">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-brand-gold" />
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-brand-forest-deep">
            Hijab &amp; Accessory Matcher
          </h3>
        </div>
        <span className="text-[10px] uppercase tracking-widest text-brand-gold-ochre font-semibold">
          Curated Pairing
        </span>
      </div>
      <p className="text-xs text-gray-600 mb-4">
        Complete your drape with tonal solid hijabs and finishing accents from our boutique.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {suggestions.slice(0, 2).map((item) => {
          const isAdded = addedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className="flex items-center gap-3 p-2.5 bg-white/90 rounded-xl border border-black/5"
            >
              <a href={`/products/${item.id}`} className="w-14 h-16 shrink-0 rounded-lg overflow-hidden bg-gray-100">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  width={56}
                  height={64}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </a>
              <div className="flex-1 min-w-0">
                <a
                  href={`/products/${item.id}`}
                  className="text-xs font-semibold text-gray-900 hover:text-brand-forest line-clamp-1 block"
                >
                  {item.title}
                </a>
                <p className="text-xs font-bold text-brand-forest tabular-nums mt-0.5">
                  {formatCurrency(item.price, currency)}
                </p>
                <button
                  type="button"
                  onClick={() => handlePair(item)}
                  className={`mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    isAdded
                      ? 'bg-brand-gold text-white'
                      : 'bg-brand-forest/10 text-brand-forest hover:bg-brand-forest hover:text-white'
                  }`}
                >
                  {isAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                  <span>{isAdded ? 'Paired' : 'Add Pairing'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
