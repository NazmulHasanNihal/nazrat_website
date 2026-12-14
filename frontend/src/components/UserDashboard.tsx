import React, { useState, useEffect } from 'react';
import { useStore } from '@nanostores/react';
import { supabase } from '../lib/supabase';
import { clearAuthCookies } from '../lib/authCookies';
import { wishlistItems } from '../store/wishlistStore';
import ProfileForm from './ProfileForm';

interface UserProfile {
  id?: string;
  full_name?: string;
  loyalty_points?: number;
  role?: string;
  address?: string;
  city?: string;
}

interface Order {
  id: string;
  total_amount: number;
  status: string;
  created_at: string;
  tracking_number?: string;
  address?: string;
  payment_method?: string;
}

interface UserDashboardProps {
  initialUser?: any;
  initialProfile?: UserProfile;
}

// 5-Tier Gamification Logic
const TIERS = [
  {
    name: 'Member',
    min: 0,
    max: 500,
    icon: (props: any) => (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <path d="M12 2a3 3 0 0 0-3 3h6a3 3 0 0 0-3-3z"/>
        <path d="m21 16-9-7-9 7a2 2 0 0 0 1 3h16a2 2 0 0 0 1-3z"/>
      </svg>
    ),
    bgGradient: 'from-[#2A5C38] to-[#1A3A2A]',
    textColor: 'text-emerald-100',
    borderColor: 'border-emerald-500/30',
    glowColor: 'group-hover:shadow-[0_0_15px_rgba(42,92,56,0.3)]',
    hoverAnimation: 'group-hover:rotate-12',
    perks: ['1x Points Earning']
  },
  {
    name: 'Silver',
    min: 501,
    max: 1000,
    icon: (props: any) => (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <path d="m12 3-1.912 5.886L4.2 9.174l4.988 3.624L7.276 18.68 12 15l4.724 3.68-1.912-5.882 4.988-3.624-5.888-.288z"/>
        <path d="m5 3 1 2.5L8.5 6 6 7 5 9.5 4 7 1.5 6 4 5.5z"/>
        <path d="m19 17 1 2.5 2.5.5-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z"/>
      </svg>
    ),
    bgGradient: 'from-gray-300 to-gray-500',
    textColor: 'text-gray-100',
    borderColor: 'border-gray-400/50',
    glowColor: 'group-hover:shadow-[0_0_15px_rgba(156,163,175,0.4)]',
    hoverAnimation: 'group-hover:scale-110 group-hover:rotate-6',
    perks: ['1.2x Points Earning']
  },
  {
    name: 'Gold',
    min: 1001,
    max: 2000,
    icon: (props: any) => (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <path d="M2 4 5 12h14l3-8-5 4-5-6-5 6-5-4z"/>
        <path d="M5 16h14a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z"/>
      </svg>
    ),
    bgGradient: 'from-[#D4AF37] to-[#AA8C2C]',
    textColor: 'text-yellow-50',
    borderColor: 'border-yellow-300/50',
    glowColor: 'group-hover:shadow-[0_0_15px_rgba(212,175,55,0.4)]',
    hoverAnimation: 'group-hover:-translate-y-1.5 group-hover:scale-105',
    perks: ['1.5x Points Earning', 'Early Access']
  },
  {
    name: 'Platinum',
    min: 2001,
    max: 4000,
    icon: (props: any) => (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <circle cx="12" cy="8" r="6"/>
        <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>
      </svg>
    ),
    bgGradient: 'from-slate-700 to-slate-900',
    textColor: 'text-slate-200',
    borderColor: 'border-slate-500/50',
    glowColor: 'group-hover:shadow-[0_0_15px_rgba(100,116,139,0.5)]',
    hoverAnimation: 'group-hover:-rotate-6 group-hover:scale-105',
    perks: ['2x Points Earning', 'Early Access']
  },
  {
    name: 'Diamond',
    min: 4001,
    max: Infinity,
    icon: (props: any) => (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <path d="M6 3h12l4 6-10 12L2 9z"/>
        <path d="M11 3 8 9l4 12 4-12-3-6"/>
        <path d="M2 9h20"/>
      </svg>
    ),
    bgGradient: 'from-gray-950 via-gray-900 to-black',
    textColor: 'text-cyan-200',
    borderColor: 'border-cyan-500/50',
    glowColor: 'group-hover:shadow-[0_0_20px_rgba(34,211,238,0.4)]',
    hoverAnimation: 'group-hover:rotate-[360deg] group-hover:scale-110 duration-700',
    perks: ['3x Points Earning', 'Early Access', 'Dedicated VIP Support']
  }
];

// Visual styling keyed by tier name. Admin manages tier *data* (name, min_points,
// perks, badge_color) in the `loyalty_tiers` table; the rich icon/gradient UI
// stays here so the dashboard keeps its premium look.
const TIER_STYLES: Record<string, any> = {
  Member: TIERS[0],
  Silver: TIERS[1],
  Gold: TIERS[2],
  Platinum: TIERS[3],
  Diamond: TIERS[4],
};

// Normalize a DB loyalty_tiers row into the shape the UI expects, falling back
// to the hardcoded defaults if the table is empty or a field is missing.
function normalizeTier(row: any, fallback: any) {
  const style = TIER_STYLES[row?.name] || fallback;
  return {
    name: row?.name || fallback.name,
    min: typeof row?.min_points === 'number' ? row.min_points : fallback.min,
    max: fallback.max, // ranges are derived from neighbours below
    icon: style.icon,
    bgGradient: style.bgGradient,
    textColor: style.textColor,
    borderColor: style.borderColor,
    glowColor: style.glowColor,
    hoverAnimation: style.hoverAnimation,
    perks: Array.isArray(row?.perks) ? row.perks : (fallback.perks || []),
  };
}

export default function UserDashboard({ initialUser, initialProfile }: UserDashboardProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [userData, setUserData] = useState({
    name: initialProfile?.full_name || 'User',
    email: initialUser?.email || '',
    points: initialProfile?.loyalty_points || 0,
    orders: [] as Order[],
    addresses: [] as any[]
  });
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(!initialUser);
  const [user, setUser] = useState<any>(initialUser || null);
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile || null);
  const [tiers, setTiers] = useState<any[]>(TIERS);
  const [voucherCount, setVoucherCount] = useState<number | null>(null);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const wishlist = useStore(wishlistItems);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        let activeUser = user;
        let activeProfile = profile;

        if (!activeUser) {
          const { data: { user: supabaseUser } } = await supabase.auth.getUser();
          if (supabaseUser) {
            activeUser = supabaseUser;
            setUser(supabaseUser);
            const { data: userProfile } = await supabase.from('profiles').select('*').eq('id', supabaseUser.id).single();
            if (userProfile) {
              activeProfile = userProfile;
              setProfile(userProfile);
            }
          }
        }

        if (activeUser) {
          // Fetch orders, posts, tiers, and active coupons in parallel (eliminates waterfall)
          const [ordersResult, postsResult, tierResult, voucherResult] = await Promise.all([
            supabase
              .from('orders')
              .select('*')
              .eq('user_id', activeUser.id)
              .order('created_at', { ascending: false }),
            supabase
              .from('posts')
              .select('*')
              .eq('status', 'Published')
              .order('created_at', { ascending: false })
              .limit(5),
            supabase
              .from('loyalty_tiers')
              .select('*')
              .order('order_index', { ascending: true }),
            supabase
              .from('coupons')
              .select('*')
              .eq('is_active', true),
          ]);

          const realOrders = ordersResult.data || [];
          const latestPosts = postsResult.data || [];

          setUserData({
            name: activeProfile?.full_name || 'User',
            email: activeUser.email,
            points: activeProfile?.loyalty_points || 0,
            orders: realOrders,
            addresses: []
          });

          if (latestPosts.length > 0) {
            setPosts(latestPosts);
          }

          if (!tierResult.error && tierResult.data && tierResult.data.length > 0) {
            const normalized = tierResult.data.map((r: any, i: number) =>
              normalizeTier(r, TIERS[i] || TIERS[TIERS.length - 1])
            );
            normalized.forEach((t: any, i: number) => {
              t.max = i < normalized.length - 1 ? normalized[i + 1].min - 1 : Infinity;
            });
            setTiers(normalized);
          }

          if (!voucherResult.error) {
            const now = new Date().toISOString();
            const available = (voucherResult.data || []).filter((c: any) => {
              const validFrom = !c.valid_from || c.valid_from <= now;
              const validUntil = !c.valid_until || c.valid_until >= now;
              const usageOk = !c.usage_limit || (c.used_count || 0) < c.usage_limit;
              return validFrom && validUntil && usageOk;
            });
            setVoucherCount(available.length);
            setCoupons(available);
          } else {
            setVoucherCount(0);
          }
        }
      } catch (err) {
        console.error("Error loading dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, [initialUser, initialProfile]);

  const currentTierIndex = tiers.findIndex(t => userData.points >= t.min && userData.points <= t.max);
  const currentTier = currentTierIndex >= 0 ? tiers[currentTierIndex] : tiers[0];
  const nextTier = tiers[currentTierIndex + 1];
  const progressPercentage = nextTier 
    ? ((userData.points - currentTier.min) / (nextTier.min - currentTier.min)) * 100 
    : 100;

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg> },
    { id: 'loyalty', label: 'Loyalty Program', icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" /></svg> },
    { id: 'vouchers', label: 'E-Vouchers', icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg> },
    { id: 'orders', label: 'Orders', icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg> },
    { id: 'address', label: 'Address', icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" /></svg> },
    { id: 'account', label: 'Account Details', icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg> },
  ];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    clearAuthCookies();
    window.location.href = '/account/login';
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <div className="p-6 md:p-8 space-y-8">
            {/* Welcome Banner */}
            <div className="bg-gradient-to-br from-brand-forest to-[#1A3A2A] rounded-2xl p-6 md:p-8 text-white relative overflow-hidden shadow-xl">
              <div className="absolute top-0 right-0 w-64 h-64 bg-brand-gold/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4"></div>
              
              <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
                <div className={`w-20 h-20 rounded-full bg-gradient-to-br ${currentTier.bgGradient} flex items-center justify-center shadow-[0_0_20px_rgba(194,155,74,0.4)] border-4 border-brand-gold/50 ${currentTier.textColor || 'text-white'}`}>
                  {currentTier.icon({ className: "w-10 h-10" })}
                </div>
                <div className="text-center md:text-left flex-1">
                  <h2 className="text-2xl md:text-3xl font-serif mb-1">Welcome back, {userData.name.split(' ')[0]}!</h2>
                  <p className="text-brand-cream/80 text-sm flex items-center justify-center md:justify-start gap-2">
                    Member Tier: <span className="text-brand-gold font-bold uppercase tracking-wider">{currentTier.name}</span>
                  </p>
                </div>
                <div className="text-center md:text-right hidden sm:block">
                  <button onClick={handleLogout} className="text-xs text-white/50 hover:text-white transition-colors uppercase tracking-widest border border-white/20 hover:border-brand-gold px-4 py-2 rounded-full">
                    Sign Out
                  </button>
                </div>
              </div>

              {/* Gamification Progress Bar */}
              {nextTier && (
                <div className="mt-8 relative z-10">
                  <div className="flex justify-between text-xs text-brand-cream/80 mb-2 font-medium">
                    <span>{userData.points} Points</span>
                    <span>{nextTier.min - userData.points} Points to {nextTier.name}</span>
                  </div>
                  <div className="h-2 w-full bg-black/40 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-brand-gold/50 to-brand-gold relative transition-all duration-1000"
                      style={{ width: `${progressPercentage}%` }}
                    >
                      <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm hover:shadow-md hover:border-brand-forest/30 transition-all group cursor-pointer" onClick={() => setActiveTab('orders')}>
                <div className="w-10 h-10 bg-brand-forest/5 text-brand-forest rounded-lg flex items-center justify-center mb-3 group-hover:bg-brand-forest group-hover:text-white transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
                </div>
                <p className="text-2xl font-serif text-brand-forest">{userData.orders.length}</p>
                <p className="text-[10px] text-gray-600 uppercase tracking-widest mt-1">Total Orders</p>
              </div>
              
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm hover:shadow-md hover:border-brand-gold/50 transition-all group cursor-pointer" onClick={() => setActiveTab('loyalty')}>
                <div className="w-10 h-10 bg-brand-gold/10 text-brand-gold rounded-lg flex items-center justify-center mb-3 group-hover:bg-brand-gold group-hover:text-white transition-colors">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                </div>
                <p className="text-2xl font-serif text-brand-forest">{userData.points}</p>
                <p className="text-[10px] text-gray-600 uppercase tracking-widest mt-1">Loyalty Points</p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm hover:shadow-md hover:border-brand-forest/30 transition-all group cursor-pointer" onClick={() => setActiveTab('vouchers')}>
                <div className="w-10 h-10 bg-brand-forest/5 text-brand-forest rounded-lg flex items-center justify-center mb-3 group-hover:bg-brand-forest group-hover:text-white transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
                </div>
                <p className="text-2xl font-serif text-brand-forest">{voucherCount ?? 0}</p>
                <p className="text-[10px] text-gray-600 uppercase tracking-widest mt-1">Active Vouchers</p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm hover:shadow-md hover:border-brand-forest/30 transition-all group cursor-pointer" onClick={() => window.location.href='/wishlist'}>
                <div className="w-10 h-10 bg-brand-forest/5 text-brand-forest rounded-lg flex items-center justify-center mb-3 group-hover:bg-brand-forest group-hover:text-white transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
                </div>
                <p className="text-2xl font-serif text-brand-forest">{wishlist.length}</p>
                <p className="text-[10px] text-gray-600 uppercase tracking-widest mt-1">Wishlist Items</p>
              </div>
            </div>

            {/* Recent Activity Mini-View */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-medium text-gray-900">Recent Activity</h3>
                <button onClick={() => setActiveTab('orders')} className="text-brand-gold text-sm hover:underline font-medium">View All</button>
              </div>
              <div className="space-y-4">
                {userData.orders.length > 0 ? userData.orders.slice(0, 1).map(order => (
                  <div key={order.id} className="flex items-center justify-between p-4 bg-brand-cream rounded-lg border border-gray-200">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-brand-forest rounded flex items-center justify-center text-white">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">Order #{order.id.slice(0, 8)}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{new Date(order.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-brand-forest">৳ {Number(order.total_amount).toLocaleString()}</p>
                      <span className="inline-block mt-1 text-[10px] uppercase tracking-wider font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded">
                        {order.status}
                      </span>
                    </div>
                  </div>
                )) : null}
                {userData.orders.length === 0 && (
                  <p className="text-gray-500 text-sm py-4">No recent activity.</p>
                )}
              </div>
            </div>

            {/* News & Announcements */}
            {posts.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mt-6">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-medium text-gray-900">News & Announcements</h3>
                </div>
                <div className="space-y-4">
                  {posts.map(post => (
                    <div key={post.id} className="p-4 bg-brand-cream/30 rounded-lg border border-gray-100 flex gap-4">
                      {post.image_url && (
                        <div className="w-16 h-16 shrink-0 rounded overflow-hidden">
                          <img src={post.image_url} alt={post.title || 'Announcement'} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div>
                        <h4 className="font-medium text-gray-900">{post.title}</h4>
                        <p className="text-xs text-gray-500 mt-1 mb-2">{new Date(post.created_at).toLocaleDateString()}</p>
                        <p className="text-sm text-gray-700 line-clamp-2">{post.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      
      case 'loyalty':
        return (
          <div className="p-8">
            <div className="bg-brand-forest text-white text-center py-10 rounded-t-xl mb-8 shadow-sm relative overflow-hidden">
              <div className="mb-3 flex justify-center">
                <img
                  src="/logo/mascot/dragonfly.webp"
                  alt="NAZRAT VIP Crest"
                  width={56}
                  height={44}
                  loading="lazy"
                  decoding="async"
                  className="object-contain mascot-float"
                />
              </div>
              <h2 className="text-2xl font-serif mb-2 tracking-wide">Loyalty Program</h2>
              <p className="text-sm text-brand-cream/80 mb-6">Your Redeemable Points</p>
              <div className="w-16 h-16 bg-gradient-to-br from-[#FFDF00] to-[#D4AF37] rounded-full mx-auto flex items-center justify-center shadow-lg border-2 border-[#FFDF00] mb-4">
                <svg className="w-8 h-8 text-white drop-shadow-md" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
              </div>
              <p className="text-3xl font-bold text-brand-gold">{userData.points} <span className="text-xl font-normal text-white">Points</span></p>
            </div>
            
            <div className="px-2 mb-12">
              <h3 className="text-2xl text-gray-900 mb-4 font-serif">How to Redeem Loyalty Points?</h3>
              <p className="text-gray-600 text-sm leading-relaxed mb-6 max-w-4xl">
                You can redeem your Loyalty Points for E-Vouchers and apply them during checkout for instant discounts and complimentary delivery on future orders.
              </p>
              <button 
                onClick={() => setActiveTab('vouchers')}
                className="bg-brand-gold text-white px-8 py-3 rounded text-sm font-semibold tracking-wide hover:opacity-90 transition-opacity shadow-md"
              >
                PURCHASE E-VOUCHERS
              </button>
            </div>

            {/* 5-Tier Loyalty Roadmap */}
            <div className="px-2 border-t border-gray-200 pt-12">
              <h3 className="text-2xl text-gray-900 mb-2 font-serif text-center">Your Membership Journey</h3>
              <p className="text-center text-gray-500 text-sm mb-12">Earn points on purchases to level up and unlock exclusive luxury perks.</p>
              <div className="relative">
                {/* Connecting Line */}
                <div className="absolute top-12 left-10 right-10 h-[2px] bg-gray-200 -z-10 hidden md:block">
                  <div 
                    className="h-full bg-gradient-to-r from-brand-forest to-brand-gold transition-all duration-1000" 
                    style={{ width: `${(currentTierIndex / 4) * 100}%` }}
                  ></div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                  {tiers.map((tier, index) => {
                    const isAchieved = userData.points >= tier.min;
                    const isCurrent = currentTier.name === tier.name;
                    return (
                      <div 
                        key={index} 
                        className={`relative flex flex-col items-center text-center p-6 rounded-2xl transition-all duration-300 group hover:-translate-y-2 hover:shadow-xl cursor-pointer
                          ${isCurrent 
                            ? 'bg-gradient-to-b from-brand-gold/15 to-brand-gold/5 border-2 border-brand-gold scale-105 shadow-lg shadow-brand-gold/10' 
                            : isAchieved 
                              ? 'bg-white border border-gray-200 hover:border-brand-forest/30' 
                              : 'bg-white/80 border border-gray-150 opacity-60 hover:opacity-90 hover:border-gray-300'
                          }`}
                      >
                        {/* Status Badge */}
                        {isCurrent && (
                          <span className="absolute -top-3 px-3 py-1 bg-brand-gold text-white text-[9px] uppercase tracking-widest rounded-full font-bold shadow-md shadow-brand-gold/20 animate-pulse">
                            Current
                          </span>
                        )}
                        {!isCurrent && isAchieved && (
                          <span className="absolute -top-3 px-3 py-1 bg-brand-forest text-white text-[9px] uppercase tracking-widest rounded-full font-bold shadow-md shadow-brand-forest/10">
                            Achieved
                          </span>
                        )}

                        {/* Icon Circle */}
                        <div 
                          className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 transition-all duration-300 group-hover:scale-110 shadow-md
                            ${isAchieved 
                              ? `bg-gradient-to-br ${tier.bgGradient} ${tier.textColor} ${tier.glowColor || ''}` 
                              : 'bg-gray-100 text-gray-400 group-hover:bg-gray-200'
                            }`}
                        >
                          {tier.icon({ className: `w-8 h-8 transition-transform duration-300 ${tier.hoverAnimation}` })}
                        </div>

                        {/* Text Details */}
                        <h4 className={`font-bold mb-1 tracking-wide ${isCurrent ? 'text-brand-gold text-base' : 'text-gray-800'}`}>{tier.name}</h4>
                        <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">{tier.min} - {tier.max === Infinity ? 'MAX' : tier.max} Pts</p>
                        
                        {/* Perks List */}
                        <ul className="mt-5 space-y-2.5 w-full border-t border-gray-100 pt-5 text-left">
                          {tier.perks.map((perk: any, pIdx: number) => (
                            <li key={pIdx} className="flex items-center gap-2 text-[11px] text-gray-600 font-medium">
                              <svg className={`w-3.5 h-3.5 shrink-0 ${isAchieved ? 'text-brand-forest' : 'text-gray-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                              <span className={isAchieved ? 'text-gray-700' : 'text-gray-400'}>{perk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        );

      case 'vouchers':
        return (
          <div className="p-8">
            <div className="bg-brand-forest text-white text-center py-10 rounded-t-xl mb-8 shadow-sm">
              <h2 className="text-2xl font-serif mb-2 tracking-wide">E-Vouchers</h2>
              <p className="text-sm text-brand-cream/80 mb-6">Available Points</p>
              <div className="w-16 h-16 bg-gradient-to-br from-[#FFDF00] to-[#D4AF37] rounded-full mx-auto flex items-center justify-center shadow-lg border-2 border-[#FFDF00] mb-4">
                <svg className="w-8 h-8 text-white drop-shadow-md" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
              </div>
              <p className="text-3xl font-bold text-brand-gold">{userData.points} <span className="text-xl font-normal text-white">Points</span></p>
            </div>

            {voucherCount === 0 ? (
              <p className="text-gray-500 text-center py-8">No vouchers available right now. Keep shopping to unlock exclusive offers!</p>
            ) : (
              <div className="flex flex-col gap-4 px-2">
                {coupons.map((c: any) => (
                  <div key={c.id} className="bg-brand-gold/5 border border-brand-gold/20 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                    <div>
                      <h4 className="text-gray-900 font-medium mb-1">
                        {c.discount_type === 'percentage'
                          ? `${c.discount_amount}% Off`
                          : `৳ ${Number(c.discount_amount).toLocaleString()} Flat Discount`}
                      </h4>
                      <p className="text-brand-gold font-bold text-sm mb-1">Code: <span className="font-mono">{c.code}</span></p>
                      <p className="text-xs text-gray-500">Redeem at checkout using this code.</p>
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(c.code);
                        window.alert(`Copied voucher code "${c.code}" — apply it at checkout.`);
                      }}
                      className="bg-brand-forest text-white px-8 py-2.5 rounded text-sm font-semibold hover:bg-[#1A3A2A] transition-colors shadow-md w-full sm:w-auto shrink-0"
                    >
                      COPY CODE
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'orders':
        return (
          <div className="p-8 flex flex-col gap-8">
            {userData.orders.length === 0 && <p className="text-gray-500">No orders found.</p>}
            {userData.orders.map((order) => (
              <div key={order.id} className="bg-white rounded-xl shadow-[0_2px_15px_rgba(0,0,0,0.04)] overflow-hidden border border-gray-200">
                <div className="bg-brand-forest px-6 py-4 flex items-center justify-between">
                  <h3 className="text-white font-medium tracking-wide">ORDER ID <span className="text-brand-gold ml-2">#{order.id.slice(0, 8).toUpperCase()}</span></h3>
                  <button
                    onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
                    className="bg-white text-brand-forest border border-transparent px-6 py-1.5 rounded text-sm font-bold hover:bg-brand-gold hover:text-white transition-colors"
                  >
                    {expandedOrder === order.id ? 'Hide Details' : 'View Details'}
                  </button>
                </div>
                {expandedOrder === order.id && (
                  <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="text-gray-500 text-sm uppercase tracking-wider mb-2 font-bold">Shipping Address</h4>
                      <p className="text-gray-700 text-sm leading-relaxed">{order.address}</p>
                    </div>
                    <div className="flex flex-col gap-2 text-sm text-gray-500 bg-brand-cream/50 p-4 rounded-lg">
                      <div className="flex justify-between">
                        <span>Order Date:</span>
                        <span className="text-gray-900 font-medium">{new Date(order.created_at).toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Status:</span>
                        <span className="text-green-600 font-bold">{order.status}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Payment Method:</span>
                        <span className="text-gray-900 uppercase font-medium">{order.payment_method}</span>
                      </div>
                      <div className="flex justify-between mt-3 pt-3 border-t border-gray-200 font-bold text-lg">
                        <span className="text-brand-forest">Total:</span>
                        <span className="text-brand-forest">৳ {Number(order.total_amount).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        );

      case 'address':
        return (
          <div className="p-6 md:p-8">
            <div className="flex justify-between items-center mb-6 px-2">
              <h2 className="text-2xl font-serif text-gray-900">Primary Shipping Address</h2>
              <button 
                onClick={() => setActiveTab('account')}
                className="text-brand-forest bg-brand-forest/10 px-4 py-2 rounded font-medium text-sm hover:bg-brand-forest hover:text-white transition-colors"
              >
                Manage Address
              </button>
            </div>
            
            <div className="flex flex-col gap-6 px-2">
              {profile?.address ? (
                <div className="bg-white rounded-xl shadow-[0_2px_10px_rgba(0,0,0,0.05)] overflow-hidden border border-gray-200 max-w-3xl">
                  <div className="bg-brand-forest px-6 py-4 flex justify-between items-center">
                    <h3 className="text-white font-medium">Primary Address</h3>
                    <button 
                      onClick={() => setActiveTab('account')}
                      className="text-brand-gold text-sm font-bold hover:text-white transition-colors tracking-wide"
                    >
                      EDIT
                    </button>
                  </div>
                  <div className="p-6 bg-brand-cream/30 space-y-2">
                    <p className="text-gray-700 text-sm whitespace-pre-line leading-relaxed font-medium">
                      {profile.address}
                    </p>
                    {profile.city && (
                      <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                        City: {profile.city}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-10 bg-white border border-gray-200 rounded-xl max-w-3xl">
                  <p className="text-gray-500 text-sm mb-4">No primary shipping address set yet.</p>
                  <button 
                    onClick={() => setActiveTab('account')}
                    className="bg-brand-forest text-white px-6 py-2.5 rounded text-sm font-semibold hover:bg-brand-gold transition-colors"
                  >
                    Set Shipping Address
                  </button>
                </div>
              )}
            </div>
          </div>
        );

      case 'account':
        return (
          <div className="p-6 md:p-8 bg-white">
            <h2 className="text-2xl font-serif text-gray-900 mb-8">Account Details</h2>
            {user && (
              <ProfileForm 
                userId={user.id} 
                userEmail={user.email} 
                initialProfile={profile} 
              />
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-8 lg:gap-12">
      {/* Sidebar Navigation */}
      <div className="w-full md:w-64 flex-shrink-0">
        <nav className="flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible pb-3 md:pb-0 gap-2 md:gap-0 md:space-y-2 no-scrollbar">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-3 md:gap-4 px-4 md:px-5 py-3 md:py-4 text-[14px] md:text-[15px] rounded-xl transition-all text-left whitespace-nowrap md:w-full shrink-0
                ${activeTab === tab.id 
                  ? 'bg-brand-forest text-white font-medium shadow-md scale-[1.02]' 
                  : 'text-gray-600 hover:text-brand-forest hover:bg-brand-forest/5'
                }`}
            >
              <span className={activeTab === tab.id ? 'text-brand-gold' : 'text-gray-400'}>
                {tab.icon}
              </span>
              {tab.label}
            </button>
          ))}
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 md:gap-4 px-4 md:px-5 py-3 md:py-4 text-[14px] md:text-[15px] rounded-xl transition-all text-left whitespace-nowrap md:w-full shrink-0 text-red-500 hover:bg-red-50 hover:text-red-600 md:mt-6 border border-red-100"
          >
            <span className="text-red-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </span>
            Logout
          </button>
        </nav>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-[500px] md:min-h-[600px] bg-brand-cream rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden border border-brand-forest/5">
        {renderContent()}
      </div>
    </div>
  );
}
