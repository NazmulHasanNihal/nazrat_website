import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@nanostores/react';
import algoliasearch from 'algoliasearch/lite';
import { Search, X, Clock, Sparkles, ArrowRight, SlidersHorizontal, MessageCircle } from 'lucide-react';
import { isSearchOpen, closeSearch, openConciergeWithQuery } from '../store/uiStore';
import { locale } from '../store/localeStore';
import { products as fallbackCatalog } from '../store/productData';
import { useFocusTrap } from '../lib/useFocusTrap';
import PriceDisplay from './PriceDisplay';
import { trackEvent } from '../lib/tracker';

const ALGOLIA_APP_ID = import.meta.env.PUBLIC_ALGOLIA_APP_ID || '';
const ALGOLIA_SEARCH_KEY = import.meta.env.PUBLIC_ALGOLIA_SEARCH_KEY || '';
const ALGOLIA_INDEX_NAME = import.meta.env.PUBLIC_ALGOLIA_INDEX_NAME || 'nazrat_products';
const RECENT_STORAGE_KEY = 'nazrat-recent-searches';
const MAX_RECENT = 5;
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=240&auto=format&fit=crop';

const hasLiveAlgolia =
  Boolean(ALGOLIA_APP_ID && ALGOLIA_SEARCH_KEY) &&
  !ALGOLIA_APP_ID.includes('your-algolia') &&
  !ALGOLIA_SEARCH_KEY.includes('your-algolia');

const searchIndex = hasLiveAlgolia
  ? algoliasearch(ALGOLIA_APP_ID, ALGOLIA_SEARCH_KEY).initIndex(ALGOLIA_INDEX_NAME)
  : null;

const TRENDING_CHIPS = [
  { id: 'unstitched', query: 'unstitched', en: 'Unstitched 3-Piece', bn: 'আনস্টিচড থ্রি-পিস' },
  { id: 'cotton', query: 'cotton', en: 'Cotton', bn: 'সুতি / কটন' },
  { id: 'festive', query: 'festive', en: 'Festive', bn: 'উৎসবের পোশাক' },
  { id: 'new-arrivals', query: '', category: null, href: '/products', en: 'New Arrivals', bn: 'নতুন কালেকশন' },
];

const QUICK_CATEGORIES = [
  { slug: 'clothing', en: 'Clothing', bn: 'পোশাক' },
  { slug: 'jewellery', en: 'Jewellery', bn: 'গহনা' },
  { slug: 'accessories', en: 'Accessories & Hijab', bn: 'অ্যাক্সেসরিজ ও হিজাব' },
  { slug: 'fragrance', en: 'Fragrance', bn: 'সুগন্ধি' },
  { slug: 'shoes', en: 'Shoes', bn: 'জুতা' },
  { slug: 'self-care', en: 'Self-Care', bn: 'সেল্ফ-কেয়ার' },
];

const PRICE_RANGES = [
  { id: '', en: 'Any Price', bn: 'যেকোনো মূল্য' },
  { id: 'under-2500', en: 'Under ৳2,500', bn: '৳২,৫০০ এর নিচে', numeric: 'price < 2500', min: 0, max: 2499 },
  { id: '2500-6000', en: '৳2,500 – ৳6,000', bn: '৳২,৫০০ – ৳৬,০০০', numeric: 'price >= 2500 AND price <= 6000', min: 2500, max: 6000 },
  { id: '6000-plus', en: '৳6,000+', bn: '৳৬,০০০+', numeric: 'price > 6000', min: 6001, max: Infinity },
];

const LOCAL_SYNONYMS = {
  kamiz: ['kameez', 'three piece', 'kurti', 'unstitched'],
  kameez: ['kamiz', 'three piece', 'kurti', 'unstitched'],
  '3ps': ['three piece', '3pc', 'saree', 'kurti'],
  '3pc': ['three piece', 'kameez', 'kurti'],
  koton: ['cotton', 'lawn'],
  cotton: ['koton', 'lawn', 'khadi'],
  jorjet: ['georgette', 'chiffon'],
  georgette: ['jorjet', 'chiffon'],
  orna: ['dupatta', 'scarf', 'hijab'],
  eid: ['festive', 'party', 'wedding', 'saree'],
};

function trackAnalytics(eventName, payload) {
  if (typeof window === 'undefined') return;
  try {
    if (window.posthog && typeof window.posthog.capture === 'function') {
      window.posthog.capture(eventName, payload);
    }
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: eventName, ...payload });
    }
  } catch {
    // Analytics must never break search UX
  }
}

function readRecentSearches() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((q) => typeof q === 'string' && q.trim()).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term) {
  const clean = term.trim();
  if (!clean || typeof window === 'undefined') return [];
  const existing = readRecentSearches().filter((q) => q.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...existing].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function renderHighlightedText(highlightedValue, fallbackText) {
  const raw = typeof highlightedValue === 'string' && highlightedValue ? highlightedValue : String(fallbackText || '');
  if (!raw.includes('<mark>')) return raw;

  const parts = raw.split(/(<mark>.*?<\/mark>)/gi);
  return parts.map((part, idx) => {
    if (part.toLowerCase().startsWith('<mark>') && part.toLowerCase().endsWith('</mark>')) {
      const inner = part.slice(6, -7);
      return (
        <mark
          key={idx}
          className="bg-brand-gold/25 text-brand-forest-deep font-semibold px-0.5 rounded-xs"
        >
          {inner}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function escapeFacetValue(val) {
  return String(val).replace(/"/g, '\\"');
}

function normalizeFallbackHit(p) {
  const colors = Array.isArray(p.colors)
    ? p.colors.map((c) => String(c).replace(/^bg-/, '').replace(/-\d+$/, ''))
    : [];
  const inStock = (p.stock ?? 5) > 0;
  return {
    objectID: p.id,
    name: p.title,
    slug: p.id,
    sku: p.sku || '',
    category: (p.category || '').toLowerCase(),
    subcategory: p.subCategory || '',
    material: p.material || '',
    color: colors,
    price: Number(p.price) || 0,
    stock_quantity: p.stock ?? 5,
    in_stock: inStock,
    thumbnail_url: p.imageUrl || FALLBACK_IMAGE,
    description: p.description || '',
  };
}

function runOfflineFallbackSearch(queryText, options) {
  const normalizedCatalog = fallbackCatalog.map(normalizeFallbackHit);
  const tokens = queryText
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const expandedTokens = tokens.map((tok) => [tok, ...(LOCAL_SYNONYMS[tok] || [])]);

  const byText = expandedTokens.length === 0
    ? normalizedCatalog
    : normalizedCatalog.filter((item) => {
        const haystack = `${item.sku} ${item.name} ${item.category} ${item.subcategory} ${item.material} ${item.description}`.toLowerCase();
        return expandedTokens.every((alts) => alts.some((alt) => haystack.includes(alt)));
      });

  const facets = { category: {}, material: {}, color: {} };
  for (const item of byText) {
    if (options.inStockOnly && !item.in_stock) continue;
    if (item.category) facets.category[item.category] = (facets.category[item.category] || 0) + 1;
    if (item.material) facets.material[item.material] = (facets.material[item.material] || 0) + 1;
    for (const col of item.color) {
      facets.color[col] = (facets.color[col] || 0) + 1;
    }
  }

  const priceDef = PRICE_RANGES.find((r) => r.id === options.priceRange);
  const hits = byText.filter((item) => {
    if (options.inStockOnly && !item.in_stock) return false;
    if (options.category && item.category !== options.category) return false;
    if (options.material && item.material !== options.material) return false;
    if (options.color && !item.color.includes(options.color)) return false;
    if (priceDef && priceDef.min !== undefined && (item.price < priceDef.min || item.price > priceDef.max)) {
      return false;
    }
    return true;
  });

  return {
    hits: hits.slice(0, 12),
    nbHits: hits.length,
    facets,
    fallbackPopular: normalizedCatalog.filter((p) => p.in_stock).slice(0, 4),
  };
}

export default function LiveSearch() {
  const isOpen = useStore(isSearchOpen);
  const currentLocale = useStore(locale);
  const isBn = currentLocale === 'bn';

  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const lastTrackedSnapshotRef = useRef('');

  const [query, setQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState(() => readRecentSearches());
  const [inStockOnly, setInStockOnly] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedPriceRange, setSelectedPriceRange] = useState('');

  const [hits, setHits] = useState([]);
  const [nbHits, setNbHits] = useState(0);
  const [facets, setFacets] = useState({ category: {}, material: {}, color: {} });
  const [fallbackHits, setFallbackHits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useFocusTrap(dialogRef, isOpen, closeSearch);

  const hasActiveFilters = Boolean(selectedCategory || selectedMaterial || selectedColor || selectedPriceRange);
  const hasSearched = Boolean(query.trim() || hasActiveFilters);

  const activeFiltersObject = useMemo(
    () => ({
      in_stock: inStockOnly,
      category: selectedCategory,
      material: selectedMaterial,
      color: selectedColor,
      price_range: selectedPriceRange || null,
    }),
    [inStockOnly, selectedCategory, selectedMaterial, selectedColor, selectedPriceRange]
  );

  // Sync body scroll lock & auto-focus input cleanly on open
  useEffect(() => {
    if (!isOpen) return;
    setRecentSearches(readRecentSearches());
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow || 'unset';
    };
  }, [isOpen]);

  const buildViewAllUrl = useCallback(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCategory) params.set('category', selectedCategory);
    if (selectedMaterial) params.set('material', selectedMaterial);
    if (inStockOnly) params.set('in_stock', 'true');
    const priceDef = PRICE_RANGES.find((r) => r.id === selectedPriceRange);
    if (priceDef && Number.isFinite(priceDef.max)) {
      params.set('max_price', String(priceDef.max));
    }
    const qs = params.toString();
    return qs ? `/products?${qs}` : '/products';
  }, [query, selectedCategory, selectedMaterial, inStockOnly, selectedPriceRange]);

  const clearAllFilters = useCallback(() => {
    setSelectedCategory(null);
    setSelectedMaterial(null);
    setSelectedColor(null);
    setSelectedPriceRange('');
    setInStockOnly(true);
  }, []);

  // 150ms debounced Algolia search + fallback popular query when 0 hits
  useEffect(() => {
    if (!isOpen) return;
    if (!hasSearched) {
      setHits([]);
      setNbHits(0);
      setFallbackHits([]);
      setActiveIndex(-1);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        if (!searchIndex) {
          const offline = runOfflineFallbackSearch(query, {
            inStockOnly,
            category: selectedCategory,
            material: selectedMaterial,
            color: selectedColor,
            priceRange: selectedPriceRange,
          });
          if (!cancelled) {
            setHits(offline.hits);
            setNbHits(offline.nbHits);
            setFacets(offline.facets);
            setFallbackHits(offline.nbHits === 0 ? offline.fallbackPopular : []);
            setActiveIndex(-1);
          }
          return;
        }

        const facetFilters = [];
        if (selectedCategory) facetFilters.push(`category:${escapeFacetValue(selectedCategory)}`);
        if (selectedMaterial) facetFilters.push(`material:${escapeFacetValue(selectedMaterial)}`);
        if (selectedColor) facetFilters.push(`color:${escapeFacetValue(selectedColor)}`);

        const numericFilters = [];
        const priceDef = PRICE_RANGES.find((r) => r.id === selectedPriceRange);
        if (priceDef?.numeric) numericFilters.push(priceDef.numeric);

        const res = await searchIndex.search(query.trim(), {
          hitsPerPage: 12,
          facets: ['category', 'material', 'color'],
          facetFilters: facetFilters.length > 0 ? facetFilters : undefined,
          numericFilters: numericFilters.length > 0 ? numericFilters : undefined,
          filters: inStockOnly ? 'in_stock:true' : undefined,
        });

        let popular = [];
        if (res.nbHits === 0) {
          try {
            const popRes = await searchIndex.search('', {
              filters: 'in_stock:true',
              hitsPerPage: 4,
            });
            popular = popRes.hits || [];
          } catch {
            popular = [];
          }
        }

        if (!cancelled) {
          setHits(res.hits || []);
          setNbHits(res.nbHits || 0);
          setFacets({
            category: res.facets?.category || {},
            material: res.facets?.material || {},
            color: res.facets?.color || {},
          });
          setFallbackHits(popular);
          setActiveIndex(-1);
        }
      } catch (err) {
        console.warn('Algolia search failed, falling back cleanly:', err);
        const offline = runOfflineFallbackSearch(query, {
          inStockOnly,
          category: selectedCategory,
          material: selectedMaterial,
          color: selectedColor,
          priceRange: selectedPriceRange,
        });
        if (!cancelled) {
          setHits(offline.hits);
          setNbHits(offline.nbHits);
          setFacets(offline.facets);
          setFallbackHits(offline.nbHits === 0 ? offline.fallbackPopular : []);
          setActiveIndex(-1);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, hasSearched, query, inStockOnly, selectedCategory, selectedMaterial, selectedColor, selectedPriceRange]);

  // 800ms pause analytics reporting (PostHog + GTM)
  useEffect(() => {
    if (!isOpen || !query.trim() || loading) return;
    const timer = setTimeout(() => {
      const snapshot = `${query.trim()}::${nbHits}::${JSON.stringify(activeFiltersObject)}`;
      if (lastTrackedSnapshotRef.current === snapshot) return;
      lastTrackedSnapshotRef.current = snapshot;

      trackAnalytics('search_performed', {
        query: query.trim(),
        results_count: nbHits,
        active_filters: activeFiltersObject,
      });
      trackEvent({
        eventName: 'search',
        queryText: query.trim(),
        properties: { results_count: nbHits, active_filters: activeFiltersObject },
      });

      if (nbHits === 0) {
        trackAnalytics('search_zero_results', {
          query: query.trim(),
        });
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [isOpen, query, nbHits, loading, activeFiltersObject]);

  const handleSelectHit = useCallback(
    (hit, index) => {
      const cleanQuery = query.trim();
      if (cleanQuery) {
        setRecentSearches(saveRecentSearch(cleanQuery));
      }
      trackAnalytics('search_result_clicked', {
        query: cleanQuery,
        product_id: hit.objectID,
        product_name: hit.name || hit.title || '',
        position: index + 1,
      });
      trackEvent({
        eventName: 'search_result_click',
        productId: hit.objectID,
        queryText: cleanQuery,
        properties: { position: index + 1 },
      });
      closeSearch();
      window.location.href = `/products/${hit.slug || hit.objectID}`;
    },
    [query]
  );

  const handleSubmitForm = (e) => {
    e.preventDefault();
    if (activeIndex >= 0 && hits[activeIndex]) {
      handleSelectHit(hits[activeIndex], activeIndex);
      return;
    }

    const cleanQuery = query.trim();
    if (cleanQuery) {
      setRecentSearches(saveRecentSearch(cleanQuery));
      trackAnalytics('search_performed', {
        query: cleanQuery,
        results_count: nbHits,
        active_filters: activeFiltersObject,
      });
      if (nbHits === 0) {
        trackAnalytics('search_zero_results', { query: cleanQuery });
      }
    }
    closeSearch();
    window.location.href = buildViewAllUrl();
  };

  const handleInputKeyDown = (e) => {
    if (hits.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1 >= hits.length ? 0 : prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? hits.length - 1 : prev - 1));
    }
  };

  const handleVipFallback = () => {
    const failedQuery = query.trim();
    closeSearch();
    openConciergeWithQuery(failedQuery);
  };

  const handleClearRecent = () => {
    try {
      localStorage.removeItem(RECENT_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    setRecentSearches([]);
  };

  const categoryEntries = useMemo(() => {
    const entries = Object.entries(facets.category || {}).filter(([, count]) => count > 0);
    if (selectedCategory && !entries.some(([name]) => name === selectedCategory)) {
      entries.unshift([selectedCategory, 0]);
    }
    return entries;
  }, [facets.category, selectedCategory]);

  const materialEntries = useMemo(() => {
    const entries = Object.entries(facets.material || {}).filter(([, count]) => count > 0);
    if (selectedMaterial && !entries.some(([name]) => name === selectedMaterial)) {
      entries.unshift([selectedMaterial, 0]);
    }
    return entries;
  }, [facets.material, selectedMaterial]);

  const colorEntries = useMemo(() => {
    const entries = Object.entries(facets.color || {}).filter(([, count]) => count > 0);
    if (selectedColor && !entries.some(([name]) => name === selectedColor)) {
      entries.unshift([selectedColor, 0]);
    }
    return entries;
  }, [facets.color, selectedColor]);

  if (!isOpen) return null;

  const liveAnnouncement = !hasSearched
    ? isBn
      ? 'সাম্প্রতিক অনুসন্ধান ও ট্রেন্ডিং কালেকশন প্রদর্শিত হচ্ছে।'
      : 'Recent searches and trending collections shown.'
    : loading
      ? isBn
        ? 'অনুসন্ধান করা হচ্ছে...'
        : 'Searching boutique catalog...'
      : nbHits === 0
        ? isBn
          ? `"${query}" এর জন্য কোনো ফলাফল পাওয়া যায়নি`
          : `No exact matches found for ${query}`
        : isBn
          ? `${nbHits}টি পণ্য পাওয়া গেছে`
          : `${nbHits} ${nbHits === 1 ? 'product' : 'products'} found`;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? 'নাজরাত বুটিক অনুসন্ধান' : 'Search NAZRAT Boutique'}
      tabIndex={-1}
      className="fixed inset-0 z-[100] flex flex-col items-center md:pt-8 md:px-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-brand-obsidian/65 backdrop-blur-sm transition-opacity duration-300"
        onClick={closeSearch}
        aria-hidden="true"
      />

      {/* Mobile full-screen / Desktop luxury command panel */}
      <div className="relative z-10 w-full max-w-5xl h-[100svh] md:h-auto md:max-h-[88svh] bg-brand-cream text-brand-obsidian md:rounded-3xl shadow-luxe-lg border border-brand-gold/25 flex flex-col overflow-hidden animate-slideDownSearch">
        {/* Top Search Bar */}
        <form onSubmit={handleSubmitForm} className="px-4 sm:px-6 pt-4 pb-3 bg-brand-alabaster border-b border-brand-forest/10 shrink-0">
          <div className="relative flex items-center gap-3">
            <Search className="w-5 h-5 text-brand-forest shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              id="nazrat-search-input"
              type="text"
              role="combobox"
              aria-expanded={hits.length > 0}
              aria-controls="nazrat-search-listbox"
              aria-activedescendant={activeIndex >= 0 ? `search-option-${activeIndex}` : undefined}
              aria-autocomplete="list"
              aria-label={isBn ? 'পণ্য বা এসকেইউ খুঁজুন' : 'Search dresses, sarees, SKUs, or fabrics'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={
                isBn
                  ? 'শাড়ি, থ্রি-পিস, কটন, বা কোড লিখুন...'
                  : 'Search Sarees, Unstitched 3pc, Cotton, or SKU...'
              }
              className="w-full min-w-0 text-base sm:text-xl md:text-2xl font-serif text-brand-forest-deep placeholder:text-brand-muted/70 bg-transparent py-2.5 pr-2 focus:outline-none"
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="min-h-[44px] px-2.5 text-xs font-semibold uppercase tracking-wider text-brand-muted hover:text-brand-forest whitespace-nowrap shrink-0"
              >
                {isBn ? 'মুছুন' : 'Clear'}
              </button>
            )}
            <button
              type="button"
              onClick={closeSearch}
              aria-label={isBn ? 'অনুসন্ধান বন্ধ করুন' : 'Close search'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-brand-forest-deep hover:bg-brand-champagne transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Inline Faceted Filter Strip (Horizontally scrollable thumb targets) */}
          <div className="mt-3 flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1" aria-label="Search filters">
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-brand-muted shrink-0 pr-1">
              <SlidersHorizontal className="w-3.5 h-3.5 text-brand-gold" />
              <span>{isBn ? 'ফিল্টার' : 'Filter'}</span>
            </span>

            {/* In Stock Only toggle */}
            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              aria-pressed={inStockOnly}
              className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 border ${
                inStockOnly
                  ? 'bg-brand-forest text-white border-brand-forest shadow-luxe-soft'
                  : 'bg-white text-brand-ink border-brand-forest/20 hover:border-brand-gold'
              }`}
            >
              {isBn ? 'স্টকে আছে' : 'In Stock Only'}
            </button>

            {/* Category pills with live counts */}
            {categoryEntries.map(([cat, count]) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={`cat-${cat}`}
                  type="button"
                  onClick={() => setSelectedCategory(active ? null : cat)}
                  aria-pressed={active}
                  className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-brand-gold text-white border-brand-gold shadow-luxe-soft'
                      : 'bg-white text-brand-ink border-brand-forest/15 hover:border-brand-gold'
                  }`}
                >
                  {cat} {count > 0 ? `(${count})` : ''}
                </button>
              );
            })}

            {/* Material pills with live counts */}
            {materialEntries.map(([mat, count]) => {
              const active = selectedMaterial === mat;
              return (
                <button
                  key={`mat-${mat}`}
                  type="button"
                  onClick={() => setSelectedMaterial(active ? null : mat)}
                  aria-pressed={active}
                  className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-brand-gold text-white border-brand-gold shadow-luxe-soft'
                      : 'bg-brand-champagne/70 text-brand-forest-deep border-brand-gold/25 hover:border-brand-gold'
                  }`}
                >
                  {mat} {count > 0 ? `(${count})` : ''}
                </button>
              );
            })}

            {/* Color pills with live counts */}
            {colorEntries.map(([col, count]) => {
              const active = selectedColor === col;
              return (
                <button
                  key={`col-${col}`}
                  type="button"
                  onClick={() => setSelectedColor(active ? null : col)}
                  aria-pressed={active}
                  className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-brand-forest text-white border-brand-forest'
                      : 'bg-white text-brand-ink border-brand-forest/15 hover:border-brand-gold'
                  }`}
                >
                  {col} {count > 0 ? `(${count})` : ''}
                </button>
              );
            })}

            {/* Price Range pills */}
            {PRICE_RANGES.filter((r) => r.id !== '').map((range) => {
              const active = selectedPriceRange === range.id;
              return (
                <button
                  key={range.id}
                  type="button"
                  onClick={() => setSelectedPriceRange(active ? '' : range.id)}
                  aria-pressed={active}
                  className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-brand-forest-deep text-brand-gold-soft border-brand-forest-deep'
                      : 'bg-white text-brand-ink border-brand-forest/15 hover:border-brand-gold'
                  }`}
                >
                  {isBn ? range.bn : range.en}
                </button>
              );
            })}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="min-h-[44px] px-3 text-xs font-bold uppercase tracking-wider text-brand-gold-ochre hover:text-brand-forest whitespace-nowrap shrink-0 underline"
              >
                {isBn ? 'সব রিসেট' : 'Reset'}
              </button>
            )}
          </div>
        </form>

        {/* Live screen-reader status announcement */}
        <div className="sr-only" aria-live="polite">
          {liveAnnouncement}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
          {/* 1. Pre-Query State: Recent Searches & Quick Collection Chips */}
          {!hasSearched && (
            <div className="space-y-6">
              {recentSearches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-brand-muted flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-brand-gold" />
                      <span>{isBn ? 'সাম্প্রতিক অনুসন্ধান' : 'Recent Searches'}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={handleClearRecent}
                      className="text-xs font-semibold text-brand-muted hover:text-brand-forest underline"
                    >
                      {isBn ? 'পরিষ্কার করুন' : 'Clear History'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="min-h-[44px] px-4 rounded-full bg-white border border-brand-forest/15 text-xs font-medium text-brand-forest-deep hover:border-brand-gold hover:bg-brand-champagne/60 transition-colors whitespace-nowrap"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-brand-muted flex items-center gap-2 mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-brand-gold" />
                  <span>{isBn ? 'ট্রেন্ডিং ও দ্রুত কালেকশন' : 'Trending & Quick Collections'}</span>
                </h3>
                <div className="flex flex-wrap gap-2.5">
                  {TRENDING_CHIPS.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        if (chip.href) {
                          closeSearch();
                          window.location.href = chip.href;
                          return;
                        }
                        setQuery(chip.query);
                      }}
                      className="min-h-[44px] px-4 rounded-full bg-brand-champagne border border-brand-gold/30 text-xs font-bold tracking-wide text-brand-forest-deep hover:bg-brand-forest hover:text-white transition-colors whitespace-nowrap"
                    >
                      {isBn ? chip.bn : chip.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. Loading Skeleton */}
          {hasSearched && loading && hits.length === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
              {[0, 1, 2].map((s) => (
                <div key={s} className="flex gap-3 p-3 rounded-2xl bg-white shadow-luxe-soft">
                  <div className="w-16 h-20 rounded-xl skeleton-luxe shrink-0" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-3 w-20 rounded skeleton-luxe" />
                    <div className="h-4 w-3/4 rounded skeleton-luxe" />
                    <div className="h-3 w-1/3 rounded skeleton-luxe" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 3. Matching Results Listbox */}
          {hasSearched && hits.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-brand-muted">
                  {isBn ? `${nbHits}টি ফলাফল` : `${nbHits} Matching ${nbHits === 1 ? 'Piece' : 'Pieces'}`}
                </span>
                <a
                  href={buildViewAllUrl()}
                  onClick={() => {
                    if (query.trim()) setRecentSearches(saveRecentSearch(query.trim()));
                    closeSearch();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-forest hover:text-brand-gold whitespace-nowrap"
                >
                  <span>{isBn ? 'সবগুলো দেখুন' : 'View All Results'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>

              <ul
                id="nazrat-search-listbox"
                role="listbox"
                aria-label={isBn ? 'অনুসন্ধানের ফলাফল' : 'Search Results'}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5"
              >
                {hits.map((hit, idx) => {
                  const isSelected = activeIndex === idx;
                  const titleText = hit.name || hit.title || '';
                  const highlightedName = hit._highlightResult?.name?.value || hit._highlightResult?.title?.value;
                  const highlightedSku = hit._highlightResult?.sku?.value;
                  const thumb = hit.thumbnail_url || hit.image_url || FALLBACK_IMAGE;

                  return (
                    <li
                      key={hit.objectID}
                      id={`search-option-${idx}`}
                      role="option"
                      aria-selected={isSelected}
                    >
                      <a
                        href={`/products/${hit.slug || hit.objectID}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handleSelectHit(hit, idx);
                        }}
                        className={`flex items-center gap-3.5 p-3 rounded-2xl transition-[transform,background-color] duration-200 ${
                          isSelected
                            ? 'bg-brand-champagne ring-2 ring-brand-gold translate-x-0.5 shadow-luxe'
                            : 'bg-brand-alabaster hover:bg-brand-champagne/70 shadow-luxe-soft'
                        }`}
                      >
                        <img
                          src={thumb}
                          alt={titleText}
                          width={64}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          className="w-16 h-20 object-cover rounded-xl bg-brand-champagne shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold tracking-wider uppercase text-brand-gold-ochre truncate">
                              {hit.category || 'Collection'}
                            </span>
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                                hit.in_stock !== false
                                  ? 'bg-emerald-50 text-brand-forest'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {hit.in_stock !== false
                                ? isBn ? 'স্টকে আছে' : 'In Stock'
                                : isBn ? 'স্টক শেষ' : 'Sold Out'}
                            </span>
                          </div>
                          <h4 className="text-sm font-semibold text-brand-obsidian line-clamp-1">
                            {renderHighlightedText(highlightedName, titleText)}
                          </h4>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <PriceDisplay
                              amount={hit.price}
                              className="text-sm font-bold text-brand-forest tabular-nums"
                            />
                            {hit.sku && (
                              <span className="font-mono text-xs text-brand-muted truncate">
                                {renderHighlightedText(highlightedSku, hit.sku)}
                              </span>
                            )}
                          </div>
                        </div>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* 4. Zero-Results Handling & Fallbacks */}
          {hasSearched && !loading && hits.length === 0 && (
            <div className="space-y-6 py-2">
              <div className="bg-brand-alabaster rounded-2xl p-6 text-center shadow-luxe-soft space-y-4">
                <h3 className="font-serif text-xl sm:text-2xl text-brand-forest-deep">
                  {isBn
                    ? `“${query.trim() || 'এই ফিল্টার'}” এর জন্য সঠিক মিল পাওয়া যায়নি`
                    : `We couldn't find an exact match for ‘${query.trim() || 'those filters'}’`}
                </h3>
                <p className="text-sm text-brand-muted max-w-lg mx-auto">
                  {isBn
                    ? 'ভিন্ন বানান ব্যবহার করুন, ফিল্টার রিসেট করুন অথবা আমাদের ভিআইপি স্টাইলিং ডেস্কের সাথে সরাসরি কথা বলুন।'
                    : 'Try adjusting your filters, browse a signature collection below, or message our VIP stylists directly for personal sourcing.'}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="btn-ghost min-h-[44px]"
                    >
                      {isBn ? 'ফিল্টার সরান' : 'Reset Filters'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleVipFallback}
                    className="btn-gold min-h-[44px]"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {isBn ? 'ভিআইপি স্টাইলিস্টকে জিজ্ঞাসা করুন' : 'Ask VIP Stylist on WhatsApp'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Quick Category Chips */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-brand-muted mb-3">
                  {isBn ? 'জনপ্রিয় ক্যাটাগরি' : 'Browse by Category'}
                </h4>
                <div className="flex flex-wrap gap-2">
                  {QUICK_CATEGORIES.map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setSelectedCategory(cat.slug);
                        setInStockOnly(true);
                      }}
                      className="min-h-[44px] px-4 rounded-full bg-white border border-brand-forest/15 text-xs font-semibold text-brand-forest-deep hover:border-brand-gold hover:bg-brand-champagne transition-colors whitespace-nowrap"
                    >
                      {isBn ? cat.bn : cat.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Popular In-Stock Pieces Fallback */}
              {fallbackHits.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-brand-muted mb-3">
                    {isBn ? 'জনপ্রিয় ইন-স্টক পিস' : 'Popular In-Stock Pieces'}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {fallbackHits.map((hit, idx) => (
                      <a
                        key={`fallback-${hit.objectID}`}
                        href={`/products/${hit.slug || hit.objectID}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handleSelectHit(hit, idx);
                        }}
                        className="flex sm:flex-col items-center sm:items-stretch gap-3 p-3 rounded-2xl bg-brand-alabaster hover:bg-brand-champagne/70 shadow-luxe-soft transition-colors"
                      >
                        <img
                          src={hit.thumbnail_url || hit.image_url || FALLBACK_IMAGE}
                          alt={hit.name || hit.title || ''}
                          width={180}
                          height={220}
                          loading="lazy"
                          decoding="async"
                          className="w-16 h-20 sm:w-full sm:h-40 object-cover rounded-xl bg-brand-champagne shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="text-xs font-bold uppercase tracking-wider text-brand-gold-ochre block truncate">
                            {hit.category || 'Boutique'}
                          </span>
                          <p className="text-sm font-semibold text-brand-obsidian line-clamp-1">
                            {hit.name || hit.title}
                          </p>
                          <PriceDisplay
                            amount={hit.price}
                            className="text-sm font-bold text-brand-forest tabular-nums"
                          />
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        .animate-slideDownSearch {
          animation: slideDownSearch 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          will-change: transform, opacity;
        }
        @keyframes slideDownSearch {
          from { opacity: 0; transform: translate3d(0, -18px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-slideDownSearch { animation: none !important; }
        }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}
