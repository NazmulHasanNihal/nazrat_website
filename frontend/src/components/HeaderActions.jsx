import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '@nanostores/react';
import { cartItems } from '../store/cartStore';
import { wishlistItems } from '../store/wishlistStore';
import { openCart, openSearch, closeSearch, isSearchOpen } from '../store/uiStore';
import { supabase } from '../lib/supabase';

const SEARCH_SUGGESTIONS = [
  "Vaseline Intensive Care",
  "The Ordinary Niacinamide @1099",
  "Luxury Unstitched Three Piece",
  "Bridal Saree Collection",
  "Premium Oud Fragrance",
  "Minimalist Gold Choker"
];

function AnimatedSearchBar({ isOpen, onClose }) {
  const [placeholder, setPlaceholder] = useState("");
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentWord = SEARCH_SUGGESTIONS[suggestionIndex];
    let timeout;

    if (isDeleting) {
      if (charIndex > 0) {
        timeout = setTimeout(() => setCharIndex(c => c - 1), 30);
      } else {
        setIsDeleting(false);
        setSuggestionIndex((prev) => (prev + 1) % SEARCH_SUGGESTIONS.length);
      }
    } else {
      if (charIndex < currentWord.length) {
        timeout = setTimeout(() => setCharIndex(c => c + 1), 70);
      } else {
        timeout = setTimeout(() => setIsDeleting(true), 2000);
      }
    }

    setPlaceholder(currentWord.substring(0, charIndex));

    return () => clearTimeout(timeout);
  }, [charIndex, isDeleting, suggestionIndex]);

  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (isOpen && !e.target.closest('.search-container')) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  return (
    <div
      className={`search-container flex items-center h-10 bg-white rounded-full border-[1.5px] border-brand-forest focus-within:border-brand-gold overflow-hidden shadow-md hover:shadow-lg transition-all w-full`}
    >
      <div className="pl-4 pr-3 text-brand-gold">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>
      <input
        ref={inputRef}
        type="text"
        className="w-full h-full bg-transparent outline-none text-[13px] text-slate-800 placeholder-slate-500 font-medium font-serif"
        placeholder={placeholder}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target.value.trim()) {
            window.location.href = `/products?search=${encodeURIComponent(e.target.value)}`;
          }
        }}
      />
      <button onClick={onClose} className="pr-3 text-brand-forest/60 hover:text-brand-forest cursor-pointer" aria-label="Close">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

export default function HeaderActions() {
  const searchOpen = useStore(isSearchOpen);
  const cart = useStore(cartItems);
  const wishlist = useStore(wishlistItems);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const totalCartItems = Object.values(cart).reduce((sum, item) => sum + item.quantity, 0);
  const totalWishlistItems = wishlist.length;

  useEffect(() => {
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

  return (
    <div className="flex items-center gap-5 relative">
      {/* Dynamic Search Container */}
      <div className="flex items-center justify-end h-10 min-w-[24px]">
        <div className={`transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden bg-transparent z-[60] absolute left-0 lg:left-auto lg:right-0 top-1/2 -translate-y-1/2 ${searchOpen ? 'w-full lg:w-72 xl:w-80 opacity-100' : 'w-0 opacity-0 pointer-events-none'}`}>
          <AnimatedSearchBar isOpen={searchOpen} onClose={closeSearch} />
        </div>

        <button
          onClick={openSearch}
          className={`text-neutral-800 hover:text-brand-forest transition-all duration-300 cursor-pointer ${searchOpen ? 'opacity-0 scale-50 pointer-events-none' : 'opacity-100 scale-100'}`}
          aria-label="Search"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </button>
      </div>

      {/* Wishlist Icon */}
      <a
        href="/wishlist"
        className={`text-neutral-800 hover:text-brand-forest transition-all duration-300 relative ${
          searchOpen ? 'opacity-0 scale-95 pointer-events-none lg:opacity-100 lg:scale-100 lg:pointer-events-auto' : 'opacity-100 scale-100'
        }`}
        aria-label="Wishlist"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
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
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                    </svg>
                    My Account
                  </a>
                  <a href="/account/orders" className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-brand-forest/5 hover:text-brand-forest transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                    </svg>
                    My Orders
                  </a>

                  {/* Admin link (only for admins) */}
                  {profile?.role === 'admin' && (
                    <>
                      <div className="my-1 border-t border-gray-100"></div>
                      <a href="/admin" className="flex items-center gap-3 px-4 py-2.5 text-sm text-brand-gold font-medium hover:bg-brand-gold/5 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        Admin Panel
                      </a>
                    </>
                  )}

                  <div className="my-1 border-t border-gray-100"></div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors w-full"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <a href="/account/login" className="text-neutral-800 hover:text-brand-forest transition-colors" aria-label="Sign In">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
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
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
        {totalCartItems > 0 && (
          <span className="absolute -top-2 -right-2 bg-brand-forest text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
            {totalCartItems}
          </span>
        )}
      </button>
    </div>
  );
}
