import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '@nanostores/react';
import { cartItems } from '../store/cartStore';
import { wishlistItems, initWishlistSync } from '../store/wishlistStore';
import { openCart, openSearch, closeSearch, isSearchOpen, searchQuery } from '../store/uiStore';
import { supabase } from '../lib/supabase';
import { Search, Heart, User, ShoppingBag, Settings, LogOut, ChevronDown } from 'lucide-react';
import { activeCurrency, loadCurrencyRates } from '../store/currencyStore';

export default function HeaderActions() {
  const searchOpen = useStore(isSearchOpen);
  const cart = useStore(cartItems);
  const wishlist = useStore(wishlistItems);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [currencyDropdownOpen, setCurrencyDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const currencyRef = useRef(null);
  
  const currency = useStore(activeCurrency);

  const totalCartItems = Object.values(cart).reduce((sum, item) => sum + item.quantity, 0);
  const totalWishlistItems = wishlist.length;

  useEffect(() => {
    // Initialize wishlist DB sync (lazy-loads Supabase only when signed in)
    initWishlistSync();

    // Load admin-managed currency rates (falls back to hardcoded defaults)
    loadCurrencyRates();

    // Check session on mount
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        
        // Sync cookies for server-side checks
        document.cookie = `sb-access-token=${session.access_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
        document.cookie = `sb-refresh-token=${session.refresh_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
        
        // Fetch profile for role
        const { data } = await supabase
          .from('profiles')
          .select('full_name, role')
          .eq('id', session.user.id)
          .single();
        setProfile(data);
      }
    };
    checkSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        
        // Sync cookies for server-side checks
        document.cookie = `sb-access-token=${session.access_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
        document.cookie = `sb-refresh-token=${session.refresh_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
        
        const { data } = await supabase
          .from('profiles')
          .select('full_name, role')
          .eq('id', session.user.id)
          .single();
        setProfile(data);
        
        // Redirect client immediately if they are on a login/register page
        if (window.location.pathname === '/account/login' || window.location.pathname === '/account/register') {
          window.location.href = data?.role === 'admin' ? '/admin' : '/account';
        }
      } else {
        setUser(null);
        setProfile(null);
        document.cookie = 'sb-access-token=; path=/; max-age=0';
        document.cookie = 'sb-refresh-token=; path=/; max-age=0';
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      if (currencyRef.current && !currencyRef.current.contains(e.target)) {
        setCurrencyDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    document.cookie = 'sb-access-token=; path=/; max-age=0';
    document.cookie = 'sb-refresh-token=; path=/; max-age=0';
    setUser(null);
    setProfile(null);
    setDropdownOpen(false);
    window.location.href = '/';
  };

  // Local query mirror so the inline field feels instant; the heavy
  // Algolia results still live in the LiveSearch overlay.
  const [inlineQuery, setInlineQuery] = useState('');

  const submitInlineSearch = (e) => {
    e.preventDefault();
    openSearch(inlineQuery.trim());
  };

  return (
    <div className="flex items-center gap-5 relative">
      {/* Inline expanding search — premium, perfectly aligned */}
      <div
        className={`flex items-center h-10 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          searchOpen
            ? 'w-0 opacity-0 scale-95 pointer-events-none'
            : 'w-auto opacity-100 scale-100'
        }`}
      >
        <form
          onSubmit={submitInlineSearch}
          className="flex items-center h-10 w-[44px] lg:w-[200px] xl:w-[260px] rounded-full border border-gray-200 bg-white/70 backdrop-blur-sm overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus-within:border-brand-forest focus-within:shadow-luxe hover:border-brand-gold/60"
        >
          <button
            type="submit"
            className="flex items-center justify-center w-10 h-10 shrink-0 text-neutral-800 hover:text-brand-forest transition-colors"
            aria-label="Search"
          >
            <Search className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <input
            type="text"
            value={inlineQuery}
            onChange={(e) => setInlineQuery(e.target.value)}
            placeholder="Search..."
            className="flex-1 bg-transparent text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none pr-3 py-2"
            autoComplete="off"
          />
        </form>
      </div>

      {/* Currency Switcher */}
      <div 
        className={`relative transition-all duration-300 ${searchOpen ? 'opacity-0 scale-95 pointer-events-none lg:opacity-100 lg:scale-100 lg:pointer-events-auto' : 'opacity-100 scale-100'}`}
        ref={currencyRef}
      >
        <button 
          onClick={() => setCurrencyDropdownOpen(!currencyDropdownOpen)}
          className="flex items-center gap-1 text-[11px] font-semibold tracking-wider text-neutral-800 hover:text-brand-forest uppercase"
        >
          {currency} <ChevronDown className="w-3 h-3" />
        </button>
        
        {currencyDropdownOpen && (
          <div className="absolute right-0 mt-3 w-20 bg-white border border-gray-200 shadow-xl rounded-sm z-50 animate-fadeIn">
            <div className="py-1 flex flex-col">
              {['BDT', 'USD', 'GBP', 'AED'].map(cur => (
                <button 
                  key={cur}
                  onClick={() => {
                    activeCurrency.set(cur);
                    setCurrencyDropdownOpen(false);
                  }}
                  className={`text-xs text-left px-4 py-2 hover:bg-brand-forest/5 hover:text-brand-forest transition-colors ${currency === cur ? 'font-bold text-brand-forest bg-brand-forest/5' : 'text-gray-600'}`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Wishlist Icon */}
      <a
        href="/wishlist"
        className={`text-neutral-800 hover:text-brand-forest transition-all duration-300 relative ${
          searchOpen ? 'opacity-0 scale-95 pointer-events-none lg:opacity-100 lg:scale-100 lg:pointer-events-auto' : 'opacity-100 scale-100'
        }`}
        aria-label="Wishlist"
      >
        <Heart className="h-5 w-5" strokeWidth={1.5} />
        {totalWishlistItems > 0 && (
          <span className="absolute -top-2 -right-2 bg-brand-gold text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
            {totalWishlistItems}
          </span>
        )}
      </a>

      {/* Account Icon / Dropdown */}
      <div
        className={`relative transition-all duration-300 ${
          searchOpen ? 'opacity-0 scale-95 pointer-events-none lg:opacity-100 lg:scale-100 lg:pointer-events-auto' : 'opacity-100 scale-100'
        }`}
        ref={dropdownRef}
      >
        {user ? (
          <>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-1 text-neutral-800 hover:text-brand-forest transition-colors focus:outline-none cursor-pointer"
              aria-label="Account"
            >
              {profile?.avatar_url ? (
                <img 
                  src={profile.avatar_url} 
                  alt="Avatar" 
                  className="w-7 h-7 rounded-full object-cover border border-brand-forest/20 shadow-sm"
                  onError={(e) => {
                    // Fallback to initials if image fails to load
                    e.currentTarget.style.display = 'none';
                    const fallbackEl = e.currentTarget.nextSibling;
                    if (fallbackEl) fallbackEl.style.display = 'flex';
                  }}
                />
              ) : null}
              <div 
                className="w-7 h-7 bg-brand-forest text-white rounded-full items-center justify-center text-xs font-semibold"
                style={{ display: profile?.avatar_url ? 'none' : 'flex' }}
              >
                {profile?.full_name ? profile.full_name.charAt(0).toUpperCase() : user.email?.charAt(0).toUpperCase()}
              </div>
            </button>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-3 w-56 bg-white border border-gray-200 shadow-xl rounded-sm z-50 animate-fadeIn overflow-hidden">
                {/* User info header */}
                <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/50">
                  <p className="text-sm font-medium text-gray-900 truncate">{profile?.full_name || 'Customer'}</p>
                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                </div>

                <div className="py-1">
                  <a href="/account" className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-brand-forest/5 hover:text-brand-forest transition-colors">
                    <User className="h-4 w-4" strokeWidth={1.5} />
                    My Account
                  </a>
                  <a href="/account/orders" className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-brand-forest/5 hover:text-brand-forest transition-colors">
                    <ShoppingBag className="h-4 w-4" strokeWidth={1.5} />
                    My Orders
                  </a>

                  {/* Admin link (only for admins) */}
                  {profile?.role === 'admin' && (
                    <>
                      <div className="my-1 border-t border-gray-100"></div>
                      <a href="/admin" className="flex items-center gap-3 px-4 py-2.5 text-sm text-brand-gold font-medium hover:bg-brand-gold/5 transition-colors">
                        <Settings className="h-4 w-4" strokeWidth={1.5} />
                        Admin Panel
                      </a>
                    </>
                  )}

                  <div className="my-1 border-t border-gray-100"></div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors w-full"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.5} />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <a href="/account/login" className="text-neutral-800 hover:text-brand-forest transition-colors" aria-label="Sign In">
            <User className="h-5 w-5" strokeWidth={1.5} />
          </a>
        )}
      </div>

      {/* Cart Icon */}
      <button
        onClick={openCart}
        className={`text-neutral-800 hover:text-brand-forest transition-all duration-300 relative ${
          searchOpen ? 'opacity-0 scale-95 pointer-events-none lg:opacity-100 lg:scale-100 lg:pointer-events-auto' : 'opacity-100 scale-100'
        }`}
        aria-label="Cart"
      >
        <ShoppingBag className="h-5 w-5" strokeWidth={1.5} />
        {totalCartItems > 0 && (
          <span className="absolute -top-2 -right-2 bg-brand-forest text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
            {totalCartItems}
          </span>
        )}
      </button>
    </div>
  );
}
