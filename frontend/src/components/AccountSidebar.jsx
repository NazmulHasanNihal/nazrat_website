import React from 'react';
import { supabase } from '../lib/supabase';
import { clearAuthCookies } from '../lib/authCookies';

export default function AccountSidebar({ currentPage = 'dashboard', userName = '', userEmail = '' }) {
  const handleLogout = async () => {
    await supabase.auth.signOut();
    clearAuthCookies();
    window.location.href = '/';
  };

  const links = [
    { id: 'dashboard', label: 'Dashboard', href: '/account', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { id: 'orders', label: 'My Orders', href: '/account/orders', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01' },
    { id: 'wishlist', label: 'My Wishlist', href: '/wishlist', icon: 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z' },
    { id: 'profile', label: 'Edit Profile', href: '/account/profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  ];

  return (
    <div className="w-full md:w-72 flex-shrink-0">
      <div className="bg-white border border-gray-200 rounded-sm overflow-hidden shadow-sm">
        {/* User Info */}
        <div className="bg-brand-forest p-6 text-white">
          <div className="w-14 h-14 bg-brand-gold/20 rounded-full flex items-center justify-center text-brand-gold text-xl font-serif mb-3 border border-brand-gold/30">
            {userName ? userName.charAt(0).toUpperCase() : '?'}
          </div>
          <h3 className="font-medium text-sm">{userName || 'Customer'}</h3>
          <p className="text-xs text-white/60 mt-1">{userEmail}</p>
        </div>

        {/* Navigation */}
        <nav className="p-3">
          {links.map((link) => (
            <a
              key={link.id}
              href={link.href}
              className={`flex items-center gap-3 px-4 py-3 text-sm rounded-sm transition-colors ${
                currentPage === link.id
                  ? 'bg-brand-forest/5 text-brand-forest font-medium'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-brand-forest'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={link.icon} />
              </svg>
              {link.label}
            </a>
          ))}

          {/* Divider */}
          <div className="my-2 border-t border-gray-100"></div>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 text-sm text-red-500 hover:bg-red-50 rounded-sm transition-colors w-full"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign Out
          </button>
        </nav>
      </div>
    </div>
  );
}
